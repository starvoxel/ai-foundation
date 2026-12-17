#!/usr/bin/env node

// ------------------------------
// merge.mjs
//
// Author: Starvoxel AI Agent - 2026-11-25
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * The `/merge` bot's I/O wrapper, for .github/workflows/merge.yml (docs/plans/merge-bot.md).
 * It gathers the PR's state from the GitHub API, hands it to the pure decisions in
 * merge-logic.mjs, and reports the result as a PR comment. This milestone is dry-run only:
 * it pushes nothing and merges nothing, and refuses to run with DRY_RUN other than `true`.
 *
 * Input (environment): GITHUB_TOKEN, GITHUB_REPOSITORY (`owner/repo`), PR_NUMBER, COMMENT_BODY,
 * COMMENTER_LOGIN, COMMENTER_TYPE, DRY_RUN, VERSION_PATHS (comma-separated directories whose changes
 * need a version bump; empty for a project without versioned releases), and EVENT_NAME (`workflow_run` makes it settle the PRs
 * waiting for checks instead of handling a comment; no other input is read then).
 *
 * The comment body reaches this script only through the environment and is matched exactly; the
 * script never runs PR code.
 */

import { pathToFileURL } from 'node:url';

import {
  BOT_COMMIT_MAX,
  QUEUE_LABEL,
  UNSUPPORTED_REPLY,
  applyVersion,
  classifyBotCommit,
  classifyComment,
  decideAuthorization,
  decideMerge,
  firstParentIs,
  isBotCommenter,
  isVersionOnlyPaths,
  isStillWaiting,
  isWaitingOnly,
  parseQueueMarker,
  queueExpired,
  renderQueued,
  nextVersion,
  parseVersionPaths,
  renderApiFailure,
  renderDryRun,
  renderRefusal,
  renderSuccess,
  requiredChecksFromRules,
  toGateInput,
  updateCommitMessage,
  verifyVersionOnly,
  versionCommitMessage,
} from './merge-logic.mjs';

const API = 'https://api.github.com';
const PAGE_SIZE = 100;
const MERGEABLE_TRIES = 3;
const MERGEABLE_WAIT_MS = 2000;
/** After the bot moves the branch GitHub recomputes mergeability; wait for it before merging. */
const SETTLE_TRIES = 10;
const SETTLE_WAIT_MS = 2000;
/** A merge refused with 405 is retried, since mergeability can still be settling. */
const MERGE_ATTEMPTS = 3;
const MERGE_RETRY_WAIT_MS = 3000;

/** A stacked PR is merged through the asynchronous endpoint, which is polled until it settles. */
const ASYNC_POLLS = 30;
const ASYNC_POLL_WAIT_MS = 4000;

/** The longest part of GitHub's error message that is kept, so a comment stays short. */
const MAX_ERROR_DETAIL = 300;

/**
 * A GitHub REST call. `fetch` is global in Node 22. The token is sent only as a header and never logged.
 * A failed call's error carries GitHub's own `message`, since the status text alone (for example a bare
 * `405 Method Not Allowed` on a merge) does not say what blocked it.
 * @param {string} token
 * @param {typeof fetch} [fetchImpl] - Injectable for tests
 * @returns {(method: string, path: string, body?: unknown) => Promise<any>}
 * @throws {Error} From the returned function, on a non-2xx response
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
      /** @type {Error & { status?: number, detail?: string }} */
      const err = new Error(
        `GitHub ${method} ${path} failed: ${response.status} ${response.statusText}${detail ? `: ${detail}` : ''}`,
      );
      err.status = response.status;
      err.detail = detail || undefined;
      throw err;
    }
    return response.status === 204 ? null : response.json();
  };
}

/**
 * Collect every page of a list endpoint.
 * @param {(method: string, path: string) => Promise<any>} api
 * @param {string} path - Path without `per_page`/`page`
 * @param {string} [key] - Property holding the list when the response is an object
 * @returns {Promise<any[]>}
 */
export async function paginate(api, path, key) {
  const items = [];
  for (let page = 1; ; page++) {
    const separator = path.includes('?') ? '&' : '?';
    const response = await api('GET', `${path}${separator}per_page=${PAGE_SIZE}&page=${page}`);
    const list = key ? (response?.[key] ?? []) : (response ?? []);
    items.push(...list);
    if (list.length < PAGE_SIZE) return items;
  }
}

/**
 * The text of `package.json` at a ref, or null when it is absent there.
 * @param {(method: string, path: string) => Promise<any>} api
 * @param {string} repo - `owner/repo`
 * @param {string} ref - Commit SHA or branch
 * @returns {Promise<string|null>}
 */
async function readPackageJson(api, repo, ref) {
  try {
    const file = await api(
      'GET',
      `/repos/${repo}/contents/package.json?ref=${encodeURIComponent(ref)}`,
    );
    return Buffer.from(file.content, 'base64').toString('utf8');
  } catch {
    return null;
  }
}

/**
 * Fetch the PR, retrying while GitHub is still computing `mergeable`.
 * @param {(method: string, path: string) => Promise<any>} api
 * @param {string} repo
 * @param {number} number
 * @param {(ms: number) => Promise<void>} sleep
 * @returns {Promise<any>}
 */
async function fetchPull(api, repo, number, sleep) {
  let pull = await api('GET', `/repos/${repo}/pulls/${number}`);
  for (let attempt = 1; pull.mergeable === null && attempt < MERGEABLE_TRIES; attempt++) {
    await sleep(MERGEABLE_WAIT_MS);
    pull = await api('GET', `/repos/${repo}/pulls/${number}`);
  }
  return pull;
}

/** The version files the bot may rewrite, in the order it reads them. */
const VERSION_FILES = ['package.json', 'package-lock.json'];

/**
 * Encode a branch name for a ref path, keeping its `/` separators.
 * @param {string} branch
 * @returns {string}
 */
function refPath(branch) {
  return branch.split('/').map(encodeURIComponent).join('/');
}

/**
 * Read a file's text at a commit through the blob API, which has no size limit, or null if the file
 * does not exist there.
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} api
 * @param {string} repo
 * @param {string} path
 * @param {string} ref
 * @returns {Promise<{ sha: string, text: string }|null>}
 */
async function readFileAt(api, repo, path, ref) {
  let file;
  try {
    file = await api('GET', `/repos/${repo}/contents/${path}?ref=${encodeURIComponent(ref)}`);
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
  const blob = await api('GET', `/repos/${repo}/git/blobs/${file.sha}`);
  return { sha: file.sha, text: Buffer.from(blob.content, 'base64').toString('utf8') };
}

/**
 * Commit the new version on top of `headSha` through the Git Data API, never checking out PR code.
 * Each file is rewritten by `applyVersion` and verified to differ only in its version fields, and the
 * branch ref moves forward without force, so a push made since `headSha` makes it fail.
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} api
 * @param {string} repo
 * @param {string} branch - The PR branch
 * @param {string} headSha - The head the commit is built on
 * @param {string} version - Plain `x.y.z`
 * @returns {Promise<string>} The new head SHA
 * @throws {Error} When a rewritten file differs by more than its version, or the ref cannot advance
 */
async function commitVersion(api, repo, branch, headSha, version) {
  const parent = await api('GET', `/repos/${repo}/git/commits/${headSha}`);
  const entries = [];
  for (const path of VERSION_FILES) {
    const before = await readFileAt(api, repo, path, headSha);
    if (before === null) continue;
    const after = applyVersion(before.text, version);
    const check = verifyVersionOnly(before.text, after, version);
    if ('reason' in check) throw new Error(`${path}: ${check.reason}`);
    if (after === before.text) continue;
    const blob = await api('POST', `/repos/${repo}/git/blobs`, {
      content: after,
      encoding: 'utf-8',
    });
    entries.push({ path, mode: '100644', type: 'blob', sha: blob.sha });
  }
  if (entries.length === 0) return headSha;
  if (!isVersionOnlyPaths(entries.map((entry) => entry.path))) {
    throw new Error('The version commit would touch a file other than the version files');
  }
  const tree = await api('POST', `/repos/${repo}/git/trees`, {
    base_tree: parent.tree.sha,
    tree: entries,
  });
  const commit = await api('POST', `/repos/${repo}/git/commits`, {
    message: versionCommitMessage(version),
    tree: tree.sha,
    parents: [headSha],
  });
  await api('PATCH', `/repos/${repo}/git/refs/heads/${refPath(branch)}`, {
    sha: commit.sha,
    force: false,
  });
  return commit.sha;
}

/**
 * Wait until GitHub has computed the PR's mergeability, which it does asynchronously after a commit.
 * Gives up quietly after a while: the merge call itself then decides.
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} api
 * @param {string} repo
 * @param {number} number
 * @param {(ms: number) => Promise<void>} sleep
 * @param {(line: string) => void} log
 * @returns {Promise<void>}
 */
async function waitForMergeable(api, repo, number, sleep, log) {
  for (let attempt = 1; attempt <= SETTLE_TRIES; attempt++) {
    const pull = await api('GET', `/repos/${repo}/pulls/${number}`);
    if (pull.mergeable !== null) return;
    log(`waiting for GitHub to compute mergeability of #${number} (${attempt}/${SETTLE_TRIES})`);
    await sleep(SETTLE_WAIT_MS);
  }
}

/**
 * Merge a PR that sits in a stack through GitHub's asynchronous merge endpoint, pinned to `head`, and
 * poll until it settles. Only the bottom PR of a stack reaches this: the gate refuses a PR with another
 * open PR below it. The endpoint is not in the
 * usual client libraries; its request and result shapes come from user reports, so an unexpected
 * result is an error rather than a guess. `bypass_rules` is what lets the bot, a ruleset bypass actor,
 * merge a head whose last commits carry no checks.
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} api
 * @param {string} repo
 * @param {number} number
 * @param {string} head - The head SHA the merge is pinned to
 * @param {(ms: number) => Promise<void>} sleep
 * @param {(line: string) => void} log
 * @returns {Promise<void>}
 * @throws {Error} When the merge fails, is not merged directly, or does not settle in time
 */
async function mergeStacked(api, repo, number, head, sleep, log) {
  const base = `/repos/${repo}/pulls/${number}/merge-async`;
  // The ordinary merge lets the ruleset's bypass actor through on its own; this endpoint needs it asked
  // for, or the bot's checkless head is refused. Only an actor allowed to bypass gets it.
  const started = await api('PUT', base, {
    sha: head,
    merge_method: 'merge',
    merge_action: 'direct_merge',
    bypass_rules: true,
  });
  if (started?.merged === true || started?.status === 'merged') return;
  const id = started?.details?.uuid;
  if (typeof id !== 'string' || id === '') {
    throw new Error('The asynchronous merge did not return a request id');
  }
  log(`merging stacked #${number} asynchronously (${id})`);
  for (let attempt = 1; attempt <= ASYNC_POLLS; attempt++) {
    await sleep(ASYNC_POLL_WAIT_MS);
    const state = await api('GET', `${base}/${encodeURIComponent(id)}`);
    if (state?.status === 'merged') return;
    if (state?.status === 'failed') {
      const reason = state.details?.message ?? state.details?.reason ?? 'no reason given';
      throw new Error(
        `The asynchronous merge failed: ${String(reason).slice(0, MAX_ERROR_DETAIL)}`,
      );
    }
    if (state?.status === 'enqueued') {
      throw new Error('The asynchronous merge was queued instead of merged');
    }
  }
  throw new Error('The asynchronous merge did not finish in time');
}

/**
 * Merge the PR at exactly `head`, retrying a 405 a couple of times because it can mean mergeability is
 * still being computed. A 403 saying the PR is stacked switches to the asynchronous endpoint. Any other
 * error, and the last 405, is thrown with GitHub's message.
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} api
 * @param {string} repo
 * @param {number} number
 * @param {string} head - The head SHA the merge is pinned to
 * @param {(ms: number) => Promise<void>} sleep
 * @param {(line: string) => void} log
 * @returns {Promise<void>}
 * @throws {Error} When the merge is refused on every attempt or fails for another reason
 */
async function mergeWithRetry(api, repo, number, head, sleep, log) {
  for (let attempt = 1; ; attempt++) {
    try {
      await api('PUT', `/repos/${repo}/pulls/${number}/merge`, {
        sha: head,
        merge_method: 'merge',
      });
      return;
    } catch (err) {
      if (err.status === 403 && /stacked/i.test(err.detail ?? '')) {
        log(`#${number} is in a stack; using the asynchronous merge`);
        return mergeStacked(api, repo, number, head, sleep, log);
      }
      if (err.status !== 405 || attempt >= MERGE_ATTEMPTS) throw err;
      log(`merge of #${number} refused (attempt ${attempt}/${MERGE_ATTEMPTS}); retrying`);
      await sleep(MERGE_RETRY_WAIT_MS);
    }
  }
}

/**
 * The live half of `/merge`: re-check the head, then either merge `main` into the branch when behind and
 * wait for CI on the new head, or commit the version and merge. The update commit runs CI, since GitHub
 * refuses a head without the required checks, so the merge itself happens in a later run, once the checks
 * on that head pass. The workflow's `merge` concurrency group serialises runs, and `main`'s version is
 * read again here so the number is assigned against `main` as it is now.
 * @param {{ api: (method: string, path: string, body?: unknown) => Promise<any>, repo: string,
 *   number: number, pull: any, defaultBranch: string, decision: { bump: { level: string, from: string, to: string } | null,
 *   updateBranch: boolean, versioned: boolean }, headSha: string, login: string, log: (line: string) => void,
 *   comment: (text: string) => Promise<any>, sleep: (ms: number) => Promise<void>,
 *   now: () => number }} input
 * @returns {Promise<'merged'|'refused'|'queued'>}
 * @throws {Error} When an API call fails; the caller reports it
 */
async function mergeLive({
  api,
  repo,
  number,
  pull,
  defaultBranch,
  decision,
  headSha,
  login,
  log,
  comment,
  sleep,
  now,
}) {
  const branch = pull.head.ref;
  const fresh = await api('GET', `/repos/${repo}/pulls/${number}`);
  if (fresh.head.sha !== headSha) {
    log(`refused: #${number} head moved from ${headSha} to ${fresh.head.sha}`);
    await comment(renderRefusal(['head-moved']));
    return 'refused';
  }

  let head = headSha;
  if (decision.updateBranch) {
    let merged;
    try {
      merged = await api('POST', `/repos/${repo}/merges`, {
        base: branch,
        head: defaultBranch,
        commit_message: updateCommitMessage(branch, defaultBranch),
      });
    } catch (err) {
      if (err.status !== 409) throw err;
      log(`refused: merging ${defaultBranch} into ${branch} conflicts`);
      await comment(renderRefusal(['update-conflict']));
      return 'refused';
    }
    if (merged !== null) {
      if (!firstParentIs(merged.parents, headSha)) {
        throw new Error(
          'The branch moved while merging the default branch into it; nothing else was changed',
        );
      }
      log(`updated ${branch} from ${defaultBranch}: ${merged.sha}`);
      // CI starts on the new head; the wake-up after it merges, so wait for it pinned to this head.
      await api('POST', `/repos/${repo}/issues/${number}/labels`, { labels: [QUEUE_LABEL] });
      await comment(renderQueued({ login, sha: merged.sha, at: now(), updated: true }));
      return 'queued';
    }
  }

  let bump = decision.bump;
  if (bump) {
    const mainFile = await readFileAt(api, repo, 'package.json', defaultBranch);
    const mainVersion = JSON.parse(mainFile?.text ?? '{}').version ?? '';
    bump = { level: bump.level, from: mainVersion, to: nextVersion(mainVersion, bump.level) };
    head = await commitVersion(api, repo, branch, head, bump.to);
    log(`version ${bump.from} -> ${bump.to}: ${head}`);
  }

  await waitForMergeable(api, repo, number, sleep, log);
  await mergeWithRetry(api, repo, number, head, sleep, log);
  log(`merged: #${number} at ${head} requested by @${login}`);
  await comment(renderSuccess({ bump, updatedBranch: false, versioned: decision.versioned }));
  return 'merged';
}

/**
 * The commit whose checks and version the gate reads: the branch head, unless the bot's own commits
 * (the update from `main` and the version commit) sit on top of it, as after a merge that failed
 * part-way. Those carry `[skip ci]`, so the checks ran on the commit beneath them. Each bot commit is
 * verified: the exact message, a bot author, a version-only diff, and an update whose second parent is
 * already in `main`. Anything else stops the walk there, which leaves the head without checks and so
 * refuses the merge.
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} api
 * @param {string} repo
 * @param {string} headSha
 * @param {string} branch
 * @param {string} defaultBranch
 * @returns {Promise<string>} `headSha` itself when it is not a bot commit
 */
async function findTestedHead(api, repo, headSha, branch, defaultBranch) {
  let sha = headSha;
  for (let step = 0; step < BOT_COMMIT_MAX; step++) {
    const commit = await api('GET', `/repos/${repo}/commits/${sha}`);
    const parents = (commit.parents ?? []).map((/** @type {{ sha: string }} */ p) => p.sha);
    const kind = classifyBotCommit(
      {
        message: commit.commit?.message ?? '',
        authorLogin: commit.author?.login ?? '',
        parents,
        files: (commit.files ?? []).map((/** @type {{ filename: string }} */ f) => f.filename),
      },
      branch,
      defaultBranch,
    );
    if (kind === null) return sha;
    if (kind === 'update') {
      const fromMain = await api(
        'GET',
        `/repos/${repo}/compare/${encodeURIComponent(defaultBranch)}...${parents[1]}`,
      );
      if (fromMain.ahead_by !== 0) return headSha;
    }
    sha = parents[0];
  }
  return headSha;
}

/**
 * The open PR below this one in a stack: the one whose head is this PR's base branch. Looked up only
 * for a PR that does not target the default branch, so the refusal can name it. Reads only.
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} api
 * @param {string} repo
 * @param {any} pull - This PR
 * @param {string} defaultBranch
 * @returns {Promise<number|null>} The lower PR's number, or null when there is none
 */
async function findBasePull(api, repo, pull, defaultBranch) {
  const baseRef = pull.base?.ref;
  if (!baseRef || baseRef === defaultBranch) return null;
  const owner = repo.split('/')[0];
  const below = await api(
    'GET',
    `/repos/${repo}/pulls?state=open&head=${encodeURIComponent(`${owner}:${baseRef}`)}`,
  );
  return Array.isArray(below) && below.length > 0 ? (below[0].number ?? null) : null;
}

/**
 * Read everything the gate needs about a PR from the API and decide. Reads only; never writes.
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} api
 * @param {string} repo
 * @param {number} number
 * @param {(ms: number) => Promise<void>} sleep
 * @param {string[]} versionPaths - Directories whose changes need a version bump; empty for none
 * @returns {Promise<{ pull: any, defaultBranch: string, headSha: string, decision: ReturnType<typeof decideMerge> }>}
 */
async function gather(api, repo, number, sleep, versionPaths) {
  const pull = await fetchPull(api, repo, number, sleep);
  const defaultBranch = pull.base?.repo?.default_branch ?? 'main';
  const headSha = pull.head.sha;
  const testedSha = await findTestedHead(api, repo, headSha, pull.head.ref, defaultBranch);
  const compareWith = (/** @type {string} */ sha) =>
    api('GET', `/repos/${repo}/compare/${encodeURIComponent(defaultBranch)}...${sha}`);
  const [files, checkRuns, rules, comparison, mainJson] = await Promise.all([
    paginate(api, `/repos/${repo}/pulls/${number}/files`),
    paginate(api, `/repos/${repo}/commits/${testedSha}/check-runs`, 'check_runs'),
    api('GET', `/repos/${repo}/rules/branches/${encodeURIComponent(defaultBranch)}`),
    compareWith(headSha),
    readPackageJson(api, repo, defaultBranch),
  ]);
  const baseBranchPr = await findBasePull(api, repo, pull, defaultBranch);
  const testedComparison = testedSha === headSha ? comparison : await compareWith(testedSha);
  const [mergeBaseJson, headJson] = await Promise.all([
    readPackageJson(api, repo, testedComparison.merge_base_commit.sha),
    readPackageJson(api, repo, testedSha),
  ]);

  const input = toGateInput({
    pull,
    files,
    checkRuns,
    requiredChecks: requiredChecksFromRules(rules),
    mergeBaseJson,
    headJson,
    defaultBranch,
    baseBranchPr,
  });
  const mainVersion = JSON.parse(mainJson ?? '{}').version ?? '';
  const decision = decideMerge({
    ...input,
    versionPaths,
    mainVersion,
    behind: comparison.behind_by > 0,
  });
  return { pull, defaultBranch, headSha, decision };
}

/**
 * Remove the waiting label; a label that is already gone is fine.
 * @param {(method: string, path: string, body?: unknown) => Promise<any>} api
 * @param {string} repo
 * @param {number} number
 * @returns {Promise<void>}
 */
async function dropQueueLabel(api, repo, number) {
  try {
    await api(
      'DELETE',
      `/repos/${repo}/issues/${number}/labels/${encodeURIComponent(QUEUE_LABEL)}`,
    );
  } catch (err) {
    if (err.status !== 404) throw err;
  }
}

/**
 * Handle one PR that is waiting for checks: drop the wait when it is stale, changed or no longer
 * allowed, keep waiting while checks run, and merge when the gate now passes. The wait is trusted only
 * through the label plus a marker comment written by a bot, and the requester is authorised again.
 * @param {{ api: (method: string, path: string, body?: unknown) => Promise<any>, repo: string,
 *   number: number, log: (line: string) => void, sleep: (ms: number) => Promise<void>,
 *   now: () => number, versionPaths: string[] }} io
 * @returns {Promise<void>}
 * @throws {Error} When the live merge fails; it has been reported on the PR
 */
async function processQueued({ api, repo, number, log, sleep, now, versionPaths }) {
  const comment = (/** @type {string} */ text) =>
    api('POST', `/repos/${repo}/issues/${number}/comments`, { body: text });
  const cancel = async (/** @type {string} */ code) => {
    await dropQueueLabel(api, repo, number);
    await comment(renderRefusal([code]));
    log(`cancelled: waiting merge of #${number} (${code})`);
  };

  const comments = await paginate(api, `/repos/${repo}/issues/${number}/comments`);
  const request = comments
    .filter((c) => c.user?.type === 'Bot' || String(c.user?.login ?? '').includes('[bot]'))
    .map((c) => parseQueueMarker(c.body))
    .filter((marker) => marker !== null)
    .pop();
  if (!request) return cancel('queue-lost');
  if (queueExpired(request.at, now())) return cancel('queue-expired');

  const { pull, defaultBranch, headSha, decision } = await gather(
    api,
    repo,
    number,
    sleep,
    versionPaths,
  );
  if (pull.state !== 'open') {
    await dropQueueLabel(api, repo, number);
    log(`dropped: waiting merge of #${number}, the PR is no longer open`);
    return;
  }
  if (headSha !== request.sha) return cancel('queue-head-moved');

  const access = await api(
    'GET',
    `/repos/${repo}/collaborators/${encodeURIComponent(request.login)}/permission`,
  );
  const auth = decideAuthorization({
    commenterType: 'User',
    permission: access?.permission ?? 'none',
  });
  if ('reason' in auth) return cancel(auth.reason);

  if (decision.action === 'refuse') {
    if (isStillWaiting(decision.reasons)) {
      log(`waiting: #${number} still has checks running or not yet started`);
      return;
    }
    await dropQueueLabel(api, repo, number);
    await comment(renderRefusal(decision.reasons));
    log(`refused: waiting merge of #${number} (${decision.reasons.join(', ')})`);
    return;
  }

  await dropQueueLabel(api, repo, number);
  try {
    await mergeLive({
      api,
      repo,
      number,
      pull,
      defaultBranch,
      decision,
      headSha,
      login: request.login,
      log,
      comment,
      sleep,
      now,
    });
  } catch (err) {
    await comment(renderApiFailure(err));
    throw err;
  }
}

/**
 * The wake-up after a CI run: look at every open PR still waiting and settle each. One PR's failure
 * does not stop the others; the first failure is thrown at the end so the job shows red.
 * @param {{ repo: string, api: (method: string, path: string, body?: unknown) => Promise<any>,
 *   log: (line: string) => void, sleep: (ms: number) => Promise<void>, now: () => number,
 *   versionPaths: string[] }} io
 * @returns {Promise<void>}
 * @throws {Error} The first live-merge failure
 */
async function runQueue({ repo, api, log, sleep, now, versionPaths }) {
  const items = await paginate(
    api,
    `/repos/${repo}/issues?labels=${encodeURIComponent(QUEUE_LABEL)}&state=open`,
  );
  const waiting = items.filter((item) => item.pull_request).map((item) => item.number);
  log(`queue: ${waiting.length} PR(s) waiting for checks`);
  let failure = null;
  for (const number of waiting) {
    try {
      await processQueued({ api, repo, number, log, sleep, now, versionPaths });
    } catch (err) {
      failure ??= err;
    }
  }
  if (failure) throw failure;
}

/**
 * Handle one `/merge` comment: authorize, gather, decide, then report (dry run) or merge (live).
 * @param {{ env: Record<string, string|undefined>,
 *   api: (method: string, path: string, body?: unknown) => Promise<any>,
 *   log?: (line: string) => void, sleep?: (ms: number) => Promise<void>, now?: () => number }} io - Injectable I/O
 * @returns {Promise<'ignored'|'unsupported'|'refused'|'would-merge'|'queued'|'merged'|'queue-checked'>} What happened, for the caller and tests
 * @throws {Error} When DRY_RUN is neither `true` nor `false`, or on an API failure
 */
export async function run({
  env,
  api,
  log = console.log,
  sleep = (ms) => new Promise((done) => setTimeout(done, ms)),
  now = Date.now,
}) {
  if (env.DRY_RUN !== 'true' && env.DRY_RUN !== 'false') {
    throw new Error(`DRY_RUN must be 'true' or 'false', not '${env.DRY_RUN}'`);
  }
  if (env.VERSION_PATHS === undefined) {
    throw new Error("VERSION_PATHS must be set; use '' for a project without versioned releases");
  }
  const versionPaths = parseVersionPaths(env.VERSION_PATHS);
  const repo = env.GITHUB_REPOSITORY ?? '';
  if (env.EVENT_NAME === 'workflow_run') {
    if (!/^[\w.-]+\/[\w.-]+$/.test(repo)) throw new Error(`Bad repository '${repo}'`);
    if (env.DRY_RUN === 'true') {
      log('ignored: nothing waits in dry-run mode');
      return 'ignored';
    }
    await runQueue({ repo, api, log, sleep, now, versionPaths });
    return 'queue-checked';
  }
  const number = Number(env.PR_NUMBER);
  if (!/^[\w.-]+\/[\w.-]+$/.test(repo) || !Number.isInteger(number) || number < 1) {
    throw new Error(`Bad repository '${repo}' or PR number '${env.PR_NUMBER}'`);
  }
  const comment = (/** @type {string} */ text) =>
    api('POST', `/repos/${repo}/issues/${number}/comments`, { body: text });

  const login = env.COMMENTER_LOGIN ?? '';
  if (isBotCommenter(login, env.COMMENTER_TYPE ?? '')) {
    log(`ignored: comment on #${number} is from a bot`);
    return 'ignored';
  }
  const kind = classifyComment(env.COMMENT_BODY);
  if (kind === 'none') {
    log(`ignored: comment on #${number} is not a /merge command`);
    return 'ignored';
  }

  const access = await api(
    'GET',
    `/repos/${repo}/collaborators/${encodeURIComponent(login)}/permission`,
  );
  const auth = decideAuthorization({
    commenterType: env.COMMENTER_TYPE ?? '',
    permission: access?.permission ?? 'none',
  });
  if ('reason' in auth && kind === 'unsupported') {
    log(`ignored: @${login} may not merge #${number} and sent an unsupported command`);
    return 'ignored';
  }
  if ('reason' in auth) {
    log(`refused: @${login} may not merge #${number} (${auth.reason})`);
    await comment(renderRefusal([auth.reason]));
    return 'refused';
  }

  if (kind === 'unsupported') {
    log(`unsupported: @${login} sent an unsupported command on #${number}`);
    await comment(UNSUPPORTED_REPLY);
    return 'unsupported';
  }

  const { pull, defaultBranch, headSha, decision } = await gather(
    api,
    repo,
    number,
    sleep,
    versionPaths,
  );

  log(`${decision.action}: #${number} at ${headSha} requested by @${login}`);
  if (decision.action === 'refuse' && env.DRY_RUN === 'false' && isWaitingOnly(decision.reasons)) {
    await api('POST', `/repos/${repo}/issues/${number}/labels`, { labels: [QUEUE_LABEL] });
    await comment(renderQueued({ login, sha: headSha, at: now() }));
    log(`queued: #${number} at ${headSha} requested by @${login}`);
    return 'queued';
  }
  if (decision.action === 'refuse') {
    await comment(
      env.DRY_RUN === 'true' ? renderDryRun(decision) : renderRefusal(decision.reasons),
    );
    return 'refused';
  }
  if (env.DRY_RUN === 'true') {
    await comment(renderDryRun(decision));
    return 'would-merge';
  }
  try {
    return await mergeLive({
      api,
      repo,
      number,
      pull,
      defaultBranch,
      decision,
      headSha,
      login,
      log,
      comment,
      sleep,
      now,
    });
  } catch (err) {
    await comment(renderApiFailure(err));
    throw err;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await run({ env: process.env, api: createApi(process.env.GITHUB_TOKEN ?? '') });
  } catch (err) {
    console.error(`merge.mjs failed: ${err.message}`);
    process.exitCode = 1;
  }
}
