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

const { parsePrRequest, pickPrRequest, TITLE_MAX } = await import(
  pathToFileURL(resolve(import.meta.dirname, '../../.github/scripts/open-pr-logic.mjs')).href
);

describe('parsePrRequest', () => {
  it('reads title, lists and body, stopping the body at PR-End', () => {
    const message = [
      'Add the thing',
      '',
      'PR-Title: Add the thing',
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

describe('pickPrRequest', () => {
  const commit = (message) => ({ commit: { message } });

  it('uses the newest commit that has a request', () => {
    const picked = pickPrRequest([
      commit('PR-Title: old'),
      commit('PR-Title: new'),
      commit('fix typo'),
    ]);
    assert.equal(picked.title, 'new');
  });

  it('returns null when no commit has one', () => {
    assert.equal(pickPrRequest([commit('a'), {}]), null);
    assert.equal(pickPrRequest([]), null);
  });
});
