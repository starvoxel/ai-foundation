// ------------------------------
// open-pr-logic.test.js
//
// Author: Starvoxel AI Agent - 2026-12-18
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/** Tests for .github/scripts/open-pr-logic.mjs: reading a PR request from commit messages. */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const { describeBranch, isBranchName, parsePrRequest, pickPrRequest, TITLE_MAX } = await import(
  pathToFileURL(resolve(import.meta.dirname, '../../.github/scripts/open-pr-logic.mjs')).href
);

describe('parsePrRequest', () => {
  it('reads title, lists and body, stopping the body at PR-End', () => {
    const message = [
      'Add the thing',
      '',
      'PR-Title: Add the thing',
      'PR-Branch: claude/thing',
      'PR-Base:  claude/parent ',
      'PR-Label: bump:minor, needs review',
      'PR-Label: bump:minor',
      'PR-Assignee: octocat',
      'PR-Reviewer: octocat hubot',
      'PR-Body:',
      '## Summary',
      '',
      'Why.',
      'PR-End',
      'Co-Authored-By: Someone <a@b.c>',
    ].join('\n');
    assert.deepEqual(parsePrRequest(message), {
      title: 'Add the thing',
      branch: 'claude/thing',
      base: 'claude/parent',
      body: '## Summary\n\nWhy.',
      labels: ['bump:minor', 'needs review'],
      assignees: ['octocat'],
      reviewers: ['octocat', 'hubot'],
    });
  });

  it('returns null without a PR-Title, or with an empty one', () => {
    assert.equal(parsePrRequest('Just a commit'), null);
    assert.equal(parsePrRequest('PR-Title:   '), null);
  });

  it('leaves branch and base empty when the request has neither', () => {
    const { branch, base } = parsePrRequest('PR-Title: T');
    assert.deepEqual({ branch, base }, { branch: '', base: '' });
  });

  it('takes the body to the end of the message when there is no PR-End, and handles CRLF', () => {
    const request = parsePrRequest('PR-Title: T\r\nPR-Body:\r\nline one\r\nline two\r\n');
    assert.equal(request.body, 'line one\nline two');
  });

  it('drops logins that are not valid, and bounds the title and lists', () => {
    const request = parsePrRequest(
      `PR-Title: ${'x'.repeat(TITLE_MAX + 50)}\nPR-Assignee: ok-user, -bad, a/b, $(rm)\nPR-Reviewer: ${Array.from({ length: 30 }, (_, i) => `u${i}`).join(',')}`,
    );
    assert.equal(request.title.length, TITLE_MAX);
    assert.deepEqual(request.assignees, ['ok-user']);
    assert.equal(request.reviewers.length, 10);
  });

  it('does not read a PR- line inside the body as a field', () => {
    const request = parsePrRequest('PR-Title: T\nPR-Body:\nPR-Label: sneaky\nPR-Title: other');
    assert.deepEqual(request.labels, []);
    assert.equal(request.title, 'T');
    assert.match(request.body, /PR-Label: sneaky/);
  });
});

describe('isBranchName', () => {
  it('accepts ordinary branch names', () => {
    for (const name of ['main', 'claude/add-x', 'release/1.2', 'fix#3']) {
      assert.equal(isBranchName(name), true, name);
    }
  });

  it('refuses empty, over-long, path-like and git-forbidden names', () => {
    const bad = ['', 'x'.repeat(256), '.', '..', 'a/../b', 'a/.b', '/a', 'a/', 'a//b', '-a', 'a b'];
    for (const name of [...bad, 'a:b', 'a?b', 'a\\b', 'a[b', 'a\u0007b']) {
      assert.equal(isBranchName(name), false, name);
    }
  });
});

describe('describeBranch', () => {
  it('returns a plausible name and replaces anything else', () => {
    assert.equal(describeBranch('claude/x'), 'claude/x');
    assert.equal(describeBranch('##[set-output'), '(invalid branch name)');
    assert.equal(describeBranch(''), '(invalid branch name)');
  });
});

describe('pickPrRequest', () => {
  const commit = (message, sha) => ({ sha, commit: { message } });
  const asks = (title, branch) => `PR-Title: ${title}\nPR-Branch: ${branch}`;

  it('uses the newest commit that has a request for the branch', () => {
    const { request, ignored } = pickPrRequest(
      [commit(asks('old', 'b')), commit(asks('new', 'b')), commit('fix typo')],
      'b',
    );
    assert.equal(request.title, 'new');
    assert.deepEqual(ignored, []);
  });

  it('passes over a request inherited from a parent branch', () => {
    const inherited = commit(asks('parent', 'claude/parent'), '1234567890');
    assert.deepEqual(pickPrRequest([inherited, commit('work')], 'claude/child'), {
      request: null,
      ignored: [{ sha: '1234567', branch: 'claude/parent' }],
    });
  });

  it('finds an older request for the branch behind a newer one for another', () => {
    const { request } = pickPrRequest([commit(asks('mine', 'b')), commit(asks('other', 'c'))], 'b');
    assert.equal(request.title, 'mine');
  });

  it('compares branch names exactly', () => {
    assert.equal(pickPrRequest([commit(asks('t', 'claude/X'))], 'claude/x').request, null);
  });

  it('ignores a request that names no branch', () => {
    const { request, ignored } = pickPrRequest([commit('PR-Title: old format', 'abcdef012')], 'b');
    assert.equal(request, null);
    assert.deepEqual(ignored, [{ sha: 'abcdef0', branch: '' }]);
  });

  it('returns no request when no commit has one', () => {
    assert.deepEqual(pickPrRequest([commit('a'), {}], 'b'), { request: null, ignored: [] });
    assert.deepEqual(pickPrRequest([], 'b'), { request: null, ignored: [] });
  });
});
