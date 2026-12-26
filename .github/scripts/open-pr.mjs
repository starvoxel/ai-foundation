#!/usr/bin/env node

// ------------------------------
// open-pr.mjs
//
// Author: Starvoxel AI Agent - 2026-12-18
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * The I/O wrapper of the `open-pr` action. A cloud session pushes a branch whose commit message
 * carries a `PR-Title:` request naming that branch (see open-pr-logic.mjs); this opens the PR with
 * the bot's token, so the bot, not the person who owns the session, is the author, then sets labels,
 * assignee and reviewers. A PR for the branch that is already open is left alone.
 *
 * Input (environment): PR_TOKEN (the bot's token; empty means do nothing), GITHUB_REPOSITORY
 * (`owner/repo`), BRANCH, HEAD_SHA, BASE (optional; default branch when empty; a request's
 * `PR-Base:` wins over it), GITHUB_OUTPUT.
 *
 * Labels, assignee and reviewers are best effort: a failure is a warning, never a failed run, since
 * the PR already exists.
 */

import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { describeBranch, isBranchName, pickPrRequest } from './open-pr-logic.mjs';

const API = 'https://api.github.com';
const MAX_ERROR_DETAIL = 300;

/**
 * A GitHub REST call. The token is sent only as a header and never logged.
 * @param {string} token
 * @param {typeof fetch} [fetchImpl] - Injectable for tests
 * @returns {(method: string, path: string, body?: unknown) => Promise<any>} Rejects with an Error
 *   carrying the HTTP `status` when GitHub refuses the call
 */
export function createApi(token, fetchImpl = fetch) {
  return async (method, path, body) => {
    const response = await fetchImpl(`${API}${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'X-GitHub-Api-Version': '2022-11-28',
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!response.ok) {
      /** @type {{ message?: unknown } | null} */
      const data = await response.json().catch(() => null);
      const detail =
        typeof data?.message === 'string' ? data.message.slice(0, MAX_ERROR_DETAIL) : '';
      const error = new Error(
        `GitHub ${method} ${path} failed: ${response.status}${detail ? `: ${detail}` : ''}`,
      );
      throw Object.assign(error, { status: response.status });
    }
    return response.status === 204 ? null : response.json();
  };
}

/**
 * The base to open the PR against: the one the request names when it can be used, otherwise the
 * fallback with a warning, since a parent that merged and was deleted is the usual reason.
 * @param {object} input
 * @param {string} input.wanted - The request's `PR-Base:`, empty when it has none
 * @param {string} input.fallback
 * @param {string} input.branch
 * @param {string} input.repo
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} input.api
 * @param {(line: string) => void} input.log
 * @returns {Promise<string>}
 */
async function resolveBase({ wanted, fallback, branch, repo, api, log }) {
  if (wanted === '' || wanted === fallback) return fallback;
  let problem;
  if (!isBranchName(wanted)) problem = 'cannot be used';
  else if (wanted === branch) problem = 'is the pushed branch itself';
  else {
    try {
      await api('GET', `/repos/${repo}/branches/${encodeURIComponent(wanted)}`);
      return wanted;
    } catch (err) {
      if (err.status !== 404) throw err;
      problem = 'does not exist (merged and deleted?)';
    }
  }
  log(
    `::warning::PR-Base ${describeBranch(wanted)} ${problem}, so the PR is opened against ${fallback}.`,
  );
  return fallback;
}

/**
 * Open the PR a branch asks for.
 * @param {object} input
 * @param {Record<string, string|undefined>} input.env
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} input.api
 * @param {(line: string) => void} [input.log]
 * @param {(name: string, value: string) => void} [input.setOutput]
 * @returns {Promise<{ number: number, url: string } | null>} The PR, or null when none was opened
 */
export async function run({ env, api, log = console.log, setOutput = () => {} }) {
  if (!env.PR_TOKEN) {
    log('::notice::No bot token configured, so no pull request is opened. Open it by hand.');
    return null;
  }
  const repo = env.GITHUB_REPOSITORY ?? '';
  const branch = env.BRANCH ?? '';
  const sha = env.HEAD_SHA ?? '';
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || branch === '' || !/^[0-9a-f]{40}$/.test(sha)) {
    throw new Error('GITHUB_REPOSITORY, BRANCH and a 40-character HEAD_SHA are required');
  }

  const defaultBase = env.BASE || (await api('GET', `/repos/${repo}`)).default_branch;
  if (branch === defaultBase) {
    log(`${branch} is the base branch: nothing to open.`);
    return null;
  }

  const open = await api(
    'GET',
    `/repos/${repo}/pulls?state=open&head=${encodeURIComponent(`${repo.split('/')[0]}:${branch}`)}`,
  );
  if (open.length > 0) {
    log(`PR #${open[0].number} is already open for ${branch}.`);
    return null;
  }

  const compare = await api(
    'GET',
    `/repos/${repo}/compare/${encodeURIComponent(defaultBase)}...${sha}`,
  );
  const { request, ignored } = pickPrRequest(compare.commits ?? [], branch);
  for (const { sha: commit, branch: other } of ignored) {
    log(
      other === ''
        ? `::warning::Ignored the PR request in commit ${commit}: it has no PR-Branch: line. ` +
            `If it is for this branch, repeat it in a new commit with "PR-Branch: ${branch}".`
        : `Ignored the PR request in commit ${commit}: it is for ${describeBranch(other)}, not ${branch}.`,
    );
  }
  if (!request) {
    log(`No commit on ${branch} has a PR request naming it, so no pull request is opened yet.`);
    return null;
  }
  const base = await resolveBase({
    wanted: request.base,
    fallback: defaultBase,
    branch,
    repo,
    api,
    log,
  });

  const pr = await api('POST', `/repos/${repo}/pulls`, {
    title: request.title,
    head: branch,
    base,
    body: request.body,
  });
  log(`Opened PR #${pr.number}: ${pr.html_url}`);
  setOutput('pr-number', String(pr.number));
  setOutput('pr-url', pr.html_url);

  /** @type {[string, boolean, () => Promise<unknown>][]} */
  const extras = [
    [
      'assignees',
      request.assignees.length > 0,
      () => api('PATCH', `/repos/${repo}/issues/${pr.number}`, { assignees: request.assignees }),
    ],
    [
      'labels',
      request.labels.length > 0,
      () => api('POST', `/repos/${repo}/issues/${pr.number}/labels`, { labels: request.labels }),
    ],
    [
      'reviewers',
      request.reviewers.length > 0,
      () =>
        api('POST', `/repos/${repo}/pulls/${pr.number}/requested_reviewers`, {
          reviewers: request.reviewers,
        }),
    ],
  ];
  for (const [name, wanted, call] of extras) {
    if (!wanted) continue;
    try {
      await call();
    } catch (err) {
      log(`::warning::Could not set ${name} on PR #${pr.number}: ${err.message}`);
    }
  }
  return { number: pr.number, url: pr.html_url };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await run({
      env: process.env,
      api: createApi(process.env.PR_TOKEN ?? ''),
      setOutput: (name, value) => {
        if (process.env.GITHUB_OUTPUT)
          appendFileSync(process.env.GITHUB_OUTPUT, `${name}=${value}\n`);
      },
    });
  } catch (err) {
    console.error(`open-pr.mjs failed: ${err.message}`);
    process.exitCode = 1;
  }
}
