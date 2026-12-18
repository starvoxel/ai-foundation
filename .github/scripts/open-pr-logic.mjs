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
 *   PR-Label: bump:minor
 *   PR-Assignee: octocat
 *   PR-Reviewer: octocat
 *   PR-Body:
 *   Everything up to a `PR-End` line (or the end of the message) is the PR description.
 *   PR-End
 *
 * Commit messages are untrusted text: every value is bounded and validated here, and nothing in
 * this module executes or interpolates it.
 */

export const TITLE_MAX = 256;
export const BODY_MAX = 60000;
const LIST_MAX = 10;
const LABEL_MAX = 50;

const LOGIN = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

/**
 * @typedef {object} PrRequest
 * @property {string} title
 * @property {string} body
 * @property {string[]} labels
 * @property {string[]} assignees
 * @property {string[]} reviewers
 */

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
  const fields = { label: [], assignee: [], reviewer: [] };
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
    const field = /^PR-(Label|Assignee|Reviewer):(.*)$/i.exec(line);
    if (field) fields[field[1].toLowerCase()].push(field[2]);
  }

  const isLogin = (/** @type {string} */ entry) => LOGIN.test(entry);
  return {
    title,
    body: body.join('\n').trim().slice(0, BODY_MAX),
    labels: toList(fields.label, (entry) => entry.length <= LABEL_MAX, /,/),
    assignees: toList(fields.assignee, isLogin, /[,\s]+/),
    reviewers: toList(fields.reviewer, isLogin, /[,\s]+/),
  };
}

/**
 * The request of the newest commit that has one. Commits are oldest first, as the compare API
 * returns them, so a later commit can correct an earlier request before the PR exists.
 * @param {{ commit?: { message?: string } }[]} commits
 * @returns {PrRequest|null}
 */
export function pickPrRequest(commits) {
  for (let index = commits.length - 1; index >= 0; index--) {
    const request = parsePrRequest(commits[index]?.commit?.message ?? '');
    if (request) return request;
  }
  return null;
}
