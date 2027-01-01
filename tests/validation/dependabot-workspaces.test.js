// ------------------------------
// dependabot-workspaces.test.js
//
// Author: Starvoxel AI Agent - 2027-01-01
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Dependabot must open npm pull requests from the repo root only: run in a workspace folder, it does
 * not see the root lockfile, so its pull request changes package.json alone and `npm ci` refuses it
 * (https://github.com/dependabot/dependabot-core/issues/6346).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

import { parse } from 'yaml';

const ROOT = resolve(import.meta.dirname, '../..');
const read = (path) => readFileSync(join(ROOT, path), 'utf8');

describe('dependabot.yml npm workspaces', () => {
  it('ignores every dependency in exactly the workspace folders', () => {
    const { updates } = parse(read('.github/dependabot.yml'));
    const ignoresEverything = (update) =>
      update.ignore?.some(
        (rule) => rule['dependency-name'] === '*' && Object.keys(rule).length === 1,
      );
    const ignored = updates
      .filter((update) => update['package-ecosystem'] === 'npm' && ignoresEverything(update))
      .flatMap((update) => update.directories ?? []);
    const workspaces = JSON.parse(read('package.json')).workspaces.map((folder) => `/${folder}`);
    assert.deepEqual(ignored.sort(), workspaces.sort());
  });
});
