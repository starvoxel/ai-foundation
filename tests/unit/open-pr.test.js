// ------------------------------
// open-pr.test.js
//
// Author: Starvoxel AI Agent - 2026-12-18
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/** Tests for .github/scripts/open-pr.mjs, with the GitHub API replaced by a recording fake. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { run, createApi } = await import(
  pathToFileURL(resolve(import.meta.dirname, '../../.github/scripts/open-pr.mjs')).href
);

const SHA = 'a'.repeat(40);
const env = { PR_TOKEN: 't', GITHUB_REPOSITORY: 'o/r', BRANCH: 'claude/x', HEAD_SHA: SHA };
const REQUEST = [
  'PR-Title: Add x',
  'PR-Label: bump:minor',
  'PR-Assignee: jo',
  'PR-Reviewer: jo',
  'PR-Body:',
  'Why.',
].join('\n');

/** @param {Record<string, any>} table keyed by `METHOD path`; a function value is called, an Error thrown */
function fake(table) {
  const calls = [];
  const api = async (method, path, body) => {
    calls.push({ method, path, body });
    const value = table[`${method} ${path}`];
    if (value === undefined) throw new Error(`unexpected ${method} ${path}`);
    if (value instanceof Error) throw value;
    return value;
  };
  return { api, calls };
}

const COMPARE = `GET /repos/o/r/compare/main...${SHA}`;
const OPEN = 'GET /repos/o/r/pulls?state=open&head=o%3Aclaude%2Fx';
const happy = (extra = {}) => ({
  'GET /repos/o/r': { default_branch: 'main' },
  [OPEN]: [],
  [COMPARE]: { commits: [{ commit: { message: REQUEST } }] },
  'POST /repos/o/r/pulls': { number: 5, html_url: 'https://github.com/o/r/pull/5' },
  'PATCH /repos/o/r/issues/5': {},
  'POST /repos/o/r/issues/5/labels': [],
  'POST /repos/o/r/pulls/5/requested_reviewers': {},
  ...extra,
});

describe('run', () => {
  it('opens the PR from the request, then sets assignee, labels and reviewers', async () => {
    const { api, calls } = fake(happy());
    const outputs = {};
    const result = await run({ env, api, log() {}, setOutput: (k, v) => (outputs[k] = v) });
    assert.deepEqual(result, { number: 5, url: 'https://github.com/o/r/pull/5' });
    assert.deepEqual(outputs, { 'pr-number': '5', 'pr-url': 'https://github.com/o/r/pull/5' });
    assert.deepEqual(calls.find((c) => c.path === '/repos/o/r/pulls' && c.method === 'POST').body, {
      title: 'Add x',
      head: 'claude/x',
      base: 'main',
      body: 'Why.',
    });
    assert.deepEqual(
      calls.slice(-3).map((c) => `${c.method} ${c.path}`),
      [
        'PATCH /repos/o/r/issues/5',
        'POST /repos/o/r/issues/5/labels',
        'POST /repos/o/r/pulls/5/requested_reviewers',
      ],
    );
  });

  it('does nothing without a token', async () => {
    const { api, calls } = fake({});
    const logs = [];
    assert.equal(await run({ env: { ...env, PR_TOKEN: '' }, api, log: (l) => logs.push(l) }), null);
    assert.equal(calls.length, 0);
    assert.match(logs[0], /::notice::/);
  });

  it('does nothing when a PR is already open, or no commit has a request', async () => {
    const open = fake(happy({ [OPEN]: [{ number: 3 }] }));
    assert.equal(await run({ env, api: open.api, log() {} }), null);
    assert.ok(!open.calls.some((c) => c.method === 'POST'));

    const none = fake(happy({ [COMPARE]: { commits: [{ commit: { message: 'fix' } }] } }));
    assert.equal(await run({ env, api: none.api, log() {} }), null);
    assert.ok(!none.calls.some((c) => c.method === 'POST'));
  });

  it('does nothing on the base branch', async () => {
    const { api, calls } = fake(happy());
    assert.equal(await run({ env: { ...env, BRANCH: 'main' }, api, log() {} }), null);
    assert.equal(calls.length, 1);
  });

  it('warns, and still succeeds, when labels fail', async () => {
    const { api } = fake(happy({ 'POST /repos/o/r/issues/5/labels': new Error('nope') }));
    const logs = [];
    const result = await run({ env, api, log: (l) => logs.push(l) });
    assert.equal(result.number, 5);
    assert.ok(logs.some((l) => l.startsWith('::warning::') && l.includes('labels')));
  });

  it('fails when the PR itself cannot be opened', async () => {
    const { api } = fake(happy({ 'POST /repos/o/r/pulls': new Error('422') }));
    await assert.rejects(run({ env, api, log() {} }), /422/);
  });

  it('rejects malformed inputs', async () => {
    await assert.rejects(run({ env: { ...env, HEAD_SHA: 'x' }, api: fake({}).api }), /required/);
  });
});

describe('createApi', () => {
  it('sends the token as a header and reports GitHub’s message on failure', async () => {
    let seen;
    const api = createApi('secret', async (url, init) => {
      seen = init;
      return { ok: false, status: 422, json: async () => ({ message: 'Validation Failed' }) };
    });
    await assert.rejects(api('POST', '/x', { a: 1 }), /422: Validation Failed/);
    assert.equal(seen.headers.Authorization, 'Bearer secret');
  });
});
