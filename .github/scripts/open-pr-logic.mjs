// ------------------------------
// open-pr-logic.mjs
//
// Author: Starvoxel AI Agent - 2026-12-18
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Pure logic for .github/scripts/open-pr.mjs: finding the pull request a pushed branch asks for in
 * its commit messages. A cloud session can push a branch but cannot open the PR as the bot, so the
 * request rides in a commit message:
 *
 *   PR-Title: Add the thing
 *   PR-Branch: claude/add-the-thing
 *   PR-Base: claude/the-parent
 *   PR-Label: bump:minor
 *   PR-Assignee: octocat
 *   PR-Reviewer: octocat
 *   PR-Body:
 *   Everything up to a `PR-End` line (or the end of the message) is the PR description.
 *   PR-End
 *
 * `PR-Branch` is required and must name the pushed branch: a branch made from another unmerged branch
 * carries its parent's request too, and that one must not open a second PR. `PR-Base` is optional.
 *
 * Commit messages are untrusted text: every value is bounded and validated here, except `branch` and
 * `base`, which callers check with isBranchName and log only through describeBranch. Nothing in this
 * module executes or interpolates a value.
 */

export const TITLE_MAX = 256;
export const BODY_MAX = 60000;
const LIST_MAX = 10;
const LABEL_MAX = 50;
const BRANCH_MAX = 255;

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

/**
 * @typedef {object} PrRequest
 * @property {string} title
 * @property {string} branch - The branch the request is for, unvalidated; empty when it names none
 * @property {string} base - The base it asks for, unvalidated (see isBranchName); empty when none
 * @property {string} body
 * @property {string[]} labels
 * @property {string[]} assignees
 * @property {string[]} reviewers
 */

/**
 * @typedef {object} IgnoredRequest
 * @property {string} sha - Short SHA of the commit, empty when unknown
 * @property {string} branch - The branch it names, unvalidated; empty for a request with no `PR-Branch:`
 */

/**
 * Whether a value is safe and plausible as a branch name. It becomes part of an API path, so `.` and
 * `..` segments, which a URL parser would resolve, are refused along with the characters git forbids.
 * Not a full git ref-name check.
 * @param {string} value
 * @returns {boolean}
 */
export function isBranchName(value) {
  return (
    value.length <= BRANCH_MAX &&
    /^[^\s\p{Cc}~^:?*[\\]+$/u.test(value) &&
    !/^[-/]|\/$|\/\/|\.\.|(?:^|\/)\./.test(value)
  );
}

/**
 * A branch name from a commit message, made safe to log: the Actions runner reads commands from log
 * lines, so anything that is not a plausible branch name is replaced, never printed.
 * @param {string} value
 * @returns {string}
 */
export function describeBranch(value) {
  return isBranchName(value) ? value : '(invalid branch name)';
}

/**
 * Split a comma-separated value and keep the entries that pass `valid`.
 * @param {string[]} values - One entry per `PR-*:` line
 * @param {(entry: string) => boolean} valid
 * @param {RegExp} separator
 * @returns {string[]}
 */
function toList(values, valid, separator) {
  const entries = values
    .flatMap((value) => value.split(separator))
    .map((entry) => entry.trim())
    .filter((entry) => entry !== '' && valid(entry));
  return [...new Set(entries)].slice(0, LIST_MAX);
}

/**
 * The PR a commit message asks for, or null when it has no `PR-Title:` line.
 * @param {string} message
 * @returns {PrRequest|null}
 */
export function parsePrRequest(message) {
  const lines = String(message).replaceAll('\r\n', '\n').split('\n');
  const start = lines.findIndex((line) => /^PR-Title:/i.test(line));
  if (start === -1) return null;
  const title = lines[start]
    .replace(/^PR-Title:/i, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, TITLE_MAX);
  if (title === '') return null;

  /** @type {Record<string, string[]>} */
  const fields = { branch: [], base: [], label: [], assignee: [], reviewer: [] };
  /** @type {string[]} */
  const body = [];
  let inBody = false;
  for (const line of lines.slice(start + 1)) {
    if (inBody) {
      if (/^PR-End\s*$/i.test(line)) break;
      body.push(line);
      continue;
    }
    if (/^PR-Body:/i.test(line)) {
      inBody = true;
      continue;
    }
    const field = /^PR-(Branch|Base|Label|Assignee|Reviewer):(.*)$/i.exec(line);
    if (field) fields[field[1].toLowerCase()].push(field[2]);
  }

  const isLogin = (/** @type {string} */ entry) => LOGIN.test(entry);
  return {
    title,
    branch: (fields.branch.at(-1) ?? '').trim(),
    base: (fields.base.at(-1) ?? '').trim(),
    body: body.join('\n').trim().slice(0, BODY_MAX),
    labels: toList(fields.label, (entry) => entry.length <= LABEL_MAX, /,/),
    assignees: toList(fields.assignee, isLogin, /[,\s]+/),
    reviewers: toList(fields.reviewer, isLogin, /[,\s]+/),
  };
}

/**
 * The request of the newest commit that has one for `branch`. Commits are oldest first, as the
 * compare API returns them, so a later commit can correct an earlier request before the PR exists.
 * Requests for another branch, or for none, are passed over and reported in `ignored`.
 * @param {{ sha?: string, commit?: { message?: string } }[]} commits
 * @param {string} branch - The pushed branch
 * @returns {{ request: PrRequest|null, ignored: IgnoredRequest[] }}
 */
export function pickPrRequest(commits, branch) {
  /** @type {IgnoredRequest[]} */
  const ignored = [];
  for (const { sha = '', commit } of [...commits].reverse()) {
    const request = parsePrRequest(commit?.message ?? '');
    if (!request) continue;
    if (request.branch !== '' && request.branch === branch) return { request, ignored };
    ignored.push({ sha: sha.slice(0, 7), branch: request.branch });
  }
  return { request: null, ignored };
}
