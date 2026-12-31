// ------------------------------
// mermaid-version.test.js
//
// Author: Starvoxel AI Agent - 2026-12-30
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseVersion, planIssue } from '../../.github/scripts/mermaid-version-logic.mjs';
import { createApi, run } from '../../.github/scripts/mermaid-version.mjs';

const env = { GITHUB_REPOSITORY: 'o/r', PROBE_URL: 'https://example.test/probe' };

function fakeApi(open = []) {
  const calls = [];
  const api = async (method, path, body) => {
    calls.push({ method, path, body });
    return method === 'GET' ? open : {};
  };
  return { api, calls };
}

const check = (actual, open) => {
  const { api, calls } = fakeApi(open);
  return run({
    env,
    api,
    expected: '12.4.1',
    readVersion: async () => actual,
    log: () => {},
  }).then((action) => ({ action, writes: calls.filter((c) => c.method !== 'GET') }));
};

test('parseVersion reads the version from the info diagram text', () => {
  assert.equal(parseVersion('v12.4.1'), '12.4.1');
  assert.equal(parseVersion('Syntax error in text'), undefined);
  assert.equal(parseVersion('v12.4'), undefined);
});

test('a matching version writes nothing', async () => {
  assert.deepEqual(await check('12.4.1'), { action: 'none', writes: [] });
});

test('a changed version opens a labelled issue', async () => {
  const { action, writes } = await check('13.0.0');
  assert.equal(action, 'open');
  assert.equal(writes[0].method, 'POST');
  assert.deepEqual(writes[0].body.labels, ['mermaid-version']);
  assert.match(writes[0].body.title, /13\.0\.0.*12\.4\.1/);
});

test('an open issue is not repeated, and is updated for a newer version', async () => {
  const { title } = planIssue({ expected: '12.4.1', actual: '13.0.0' });
  const open = [{ number: 7, title }];
  assert.equal((await check('13.0.0', open)).action, 'none');
  const { action, writes } = await check('13.1.0', open);
  assert.equal(action, 'update');
  assert.equal(writes[0].path, '/repos/o/r/issues/7');
});

test('the issue closes once the recorded version matches', async () => {
  const { writes } = await check('12.4.1', [{ number: 7, title: 'old' }]);
  assert.deepEqual(writes[0].body, { state: 'closed' });
});

test('an unreadable version fails the run', async () => {
  await assert.rejects(check(undefined), /could not read/);
});

test('createApi reports a refused request without the token', async () => {
  const api = createApi('secret', async () => ({ ok: false, status: 403 }));
  await assert.rejects(api('GET', '/x'), { message: 'GET /x failed: 403' });
});
