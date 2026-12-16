// ------------------------------
// update-bundles-workflow.test.js
//
// Author: Starvoxel AI Agent - 2026-11-25
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Plan: aif-project-integrations (Milestone 1). The reusable update workflow runs in other
 * repositories with a Bitwarden-held token, so it must be callable, take its token as an explicit
 * secret and input, hold the least permissions, and pin every third-party action to a full commit
 * SHA with the release in a comment. aif itself is never pinned inside the workflow: it is checked
 * out at the workflow's own commit, so the update runs the same release as the CI drift check.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import YAML from 'yaml';

import { refreshedPaths } from '../../lib/integrations.js';
import { PROJECT_HARNESS_DIRS } from '../../lib/scope.js';

const FILE = resolve(import.meta.dirname, '../../.github/workflows/update-bundles.yml');
const text = readFileSync(FILE, 'utf8');
const workflow = YAML.parse(text);
const steps = Object.values(workflow.jobs).flatMap((job) => job.steps);
const read = (/** @type {string} */ relative) =>
  readFileSync(resolve(import.meta.dirname, '../..', relative), 'utf8');

/** Where the workflow puts its own checkout of ai-foundation, inside the caller's workspace. */
const AIF_SRC = '.aif-src';
const isLocal = (/** @type {{ uses?: string }} */ step) => String(step.uses ?? '').startsWith('./');

describe('.github/workflows/update-bundles.yml', () => {
  it('is callable and takes the token as an explicit input and secret', () => {
    const call = workflow.on?.workflow_call;
    assert.ok(call, 'must trigger on workflow_call');
    assert.equal(call.inputs?.['token-secret-id']?.required, true);
    assert.equal(call.secrets?.BWS_ACCESS_TOKEN?.required, true);
  });

  it('holds read-only contents permission and no job widens it', () => {
    assert.deepEqual(workflow.permissions, { contents: 'read' });
    for (const [name, job] of Object.entries(workflow.jobs)) {
      for (const [scope, level] of Object.entries(job.permissions ?? {})) {
        assert.equal(level, 'read', `job "${name}" widens ${scope} to ${level}`);
      }
    }
  });

  it('runs one update at a time without cancelling a run in progress', () => {
    for (const [name, job] of Object.entries(workflow.jobs)) {
      assert.ok(job.concurrency?.group, `job "${name}" needs a concurrency group`);
      assert.equal(job.concurrency['cancel-in-progress'], false);
    }
  });

  it('pins every remote action to a full commit SHA with a release comment', () => {
    const used = steps.filter((step) => 'uses' in step && !isLocal(step));
    assert.ok(used.length > 0);
    for (const step of used) {
      assert.match(step.uses, /^[^@]+@[0-9a-f]{40}$/, `unpinned: ${step.uses}`);
      // The comment is not part of the parsed value, so look for it in the text of the file.
      const commented = new RegExp(`uses: ${step.uses} # v\\d+\\.\\d+\\.\\d+\\s*$`, 'm');
      assert.match(text, commented, `no release comment on ${step.uses}`);
    }
  });

  it('never pins ai-foundation inside itself, which would always lag its own release', () => {
    for (const step of steps) {
      assert.doesNotMatch(
        String(step.uses ?? ''),
        /^starvoxel\/ai-foundation\//,
        `self-pin in "${step.name}"`,
      );
    }
  });

  it("checks out ai-foundation at the workflow's own commit", () => {
    const checkout = steps.find((step) => step.with?.path === AIF_SRC);
    assert.ok(checkout, `a checkout into ${AIF_SRC} is required`);
    assert.match(String(checkout.uses), /^actions\/checkout@/);
    assert.equal(checkout.with.repository, '${{ job.workflow_repository }}');
    assert.equal(checkout.with.ref, '${{ job.workflow_sha }}');
    assert.equal(checkout.with['persist-credentials'], false);
  });

  it('runs the update through the bundles action of that checkout, after the checkout', () => {
    const checkoutAt = steps.findIndex((step) => step.with?.path === AIF_SRC);
    const bundles = steps.findIndex((step) => step.id === 'bundles');
    assert.ok(
      checkoutAt >= 0 && bundles > checkoutAt,
      'bundles must follow the ai-foundation checkout',
    );
    assert.equal(steps[bundles].uses, `./${AIF_SRC}/.github/actions/bundles`);
    assert.equal(steps[bundles].with.mode, 'update');
    for (const step of steps.filter(isLocal)) {
      assert.ok(
        step.uses.startsWith(`./${AIF_SRC}/`),
        `local action outside ${AIF_SRC}: ${step.uses}`,
      );
    }
  });

  it('runs the same aif for the update as the CI drift check', () => {
    // The update and the check differ only in `mode`: both derive the aif root from the action's
    // own path, so the version is whatever the action was loaded from. A path that named another
    // checkout, or a pinned release, would let the two drift apart.
    const rootOf = (/** @type {string} */ file) =>
      read(file).match(/AIF_ROOT="\$\(cd "\$ACTION_PATH\/\.\.\/\.\.\/\.\." && pwd\)"/g) ?? [];
    for (const action of ['bundles', 'checks']) {
      const file = `.github/actions/${action}/action.yml`;
      const runs = read(file).match(/bin\/aif\.js/g) ?? [];
      assert.ok(runs.length > 0, `${file} must run aif`);
      assert.ok(
        rootOf(file).length >= runs.length,
        `${file} must derive AIF_ROOT from its own path`,
      );
      assert.doesNotMatch(read(file), /starvoxel\/ai-foundation@|npx aif|npm (i|install) .*aif/);
    }
    const bundles = read('.github/actions/bundles/action.yml');
    assert.match(bundles, /bin\/aif\.js" install --scope project --check/);
    assert.match(bundles, /bin\/aif\.js" install --scope project --update/);
    assert.match(bundles, /\.github\/scripts\/harness-changes\.mjs/);
  });

  it('keeps no checkout credentials and never inlines the token into a script', () => {
    const checkout = steps.find((step) => String(step.uses ?? '').startsWith('actions/checkout@'));
    assert.equal(checkout.with['persist-credentials'], false);
    for (const step of steps.filter((candidate) => 'run' in candidate)) {
      assert.doesNotMatch(step.run, /\$\{\{/, `step "${step.name}" interpolates in its script`);
    }
  });

  it('fetches the token after the bundles action, which runs npm ci', () => {
    const bundles = steps.findIndex((step) => step.id === 'bundles');
    const token = steps.findIndex((step) =>
      String(step.uses ?? '').startsWith('bitwarden/sm-action@'),
    );
    assert.ok(bundles >= 0, 'the bundles step must have id: bundles');
    assert.ok(token >= 0, 'the token must come from bitwarden/sm-action');
    assert.ok(token > bundles, 'the token must be fetched after the bundles action');
  });

  it('sets `shell: bash` on every run step', () => {
    const runSteps = steps.filter((step) => 'run' in step);
    assert.ok(runSteps.length > 0);
    for (const step of runSteps) {
      assert.equal(step.shell, 'bash', `step "${step.name}" must set shell: bash`);
    }
  });

  it('checks out the default branch, not whichever ref triggered the run', () => {
    const checkout = steps.find((step) => String(step.uses ?? '').startsWith('actions/checkout@'));
    assert.match(checkout.with.ref, /default_branch/);
  });

  it('commits exactly the paths `aif install --update` may change, and no workflow file', () => {
    const script = steps.find((step) => step.name === 'Replace update PR').run;
    const listed = /for path in ([^;]+); do/.exec(script)[1].trim().split(/\s+/);
    const expected = [...Object.values(PROJECT_HARNESS_DIRS), ...refreshedPaths()];
    assert.deepEqual(listed, expected);
    for (const path of listed) assert.ok(!path.startsWith('.github/'), path);
  });
});
