// ------------------------------
// mermaid-version.test.js
//
// Author: Starvoxel AI Agent - 2026-12-30
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseMentions,
  parseVersion,
  planIssue,
} from '../../.github/scripts/mermaid-version-logic.mjs';
import { buildMap } from '../../skills/findings/scripts/findings.js';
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

const check = (actual, open, extra) => {
  const { api, calls } = fakeApi(open);
  return run({
    env: { ...env, ...extra },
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
  assert.deepEqual(writes[0].body.labels, [
    'mermaid-version',
    'finding',
    'severity:high',
    'source:scan',
  ]);
  // Read back the way `skill/findings` reads it.
  const map = buildMap([{ number: 7, state: 'open', ...writes[0].body }]);
  const [found] = map['lib/diagrams/version.json'];
  assert.deepEqual([found.severity, found.effort, found.source], ['high', 'M', 'scan']);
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

test('parseMentions keeps team and user names and drops the rest', () => {
  assert.deepEqual(parseMentions('@org/team, @someone team @a/b/c'), {
    mentions: ['@org/team', '@someone'],
    invalid: ['team', '@a/b/c'],
  });
  assert.deepEqual(parseMentions(undefined), { mentions: [], invalid: [] });
});

test('NOTIFY is pinged in a new issue and by comment for a newer version', async () => {
  const notify = { NOTIFY: '@org/team' };
  const opened = await check('13.0.0', [], notify);
  assert.match(opened.writes[0].body.body, /cc @org\/team/);
  assert.equal(opened.writes.length, 1);

  const { title } = planIssue({ expected: '12.4.1', actual: '13.0.0' });
  const { writes } = await check('13.1.0', [{ number: 7, title }], notify);
  assert.equal(writes[0].path, '/repos/o/r/issues/7/comments');
  assert.match(writes[0].body.body, /^@org\/team /);
  assert.equal(writes[1].method, 'PATCH');
});

test('a failed ping leaves the title alone, so the next run retries it', async () => {
  const { title } = planIssue({ expected: '12.4.1', actual: '13.0.0' });
  const writes = [];
  const api = async (method) => {
    if (method === 'GET') return [{ number: 7, title }];
    writes.push(method);
    throw new Error('refused');
  };
  const io = { env: { ...env, NOTIFY: '@org/team' }, api, expected: '12.4.1', log: () => {} };
  await assert.rejects(run({ ...io, readVersion: async () => '13.1.0' }), /refused/);
  assert.deepEqual(writes, ['POST']);
});

test('a change with nobody to ping is warned about', async () => {
  const lines = [];
  const { api } = fakeApi();
  const log = (line) => lines.push(line);
  await run({ env, api, expected: '12.4.1', readVersion: async () => '13.0.0', log });
  assert.ok(lines.some((line) => /Nobody was pinged/.test(line)));
});
