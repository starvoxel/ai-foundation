// ------------------------------
// open-pr-action.test.js
//
// Author: Starvoxel AI Agent - 2026-12-18
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * The `open-pr` action holds the bot's token, so it must run its script from its own pinned checkout,
 * keep every input out of the shell, and the workflows that call it must grant the job token nothing
 * and trigger only on pushes to session branches.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import YAML from 'yaml';

const ROOT = resolve(import.meta.dirname, '../..');
const DIR = resolve(ROOT, '.github/actions/open-pr');
const action = YAML.parse(readFileSync(resolve(DIR, 'action.yml'), 'utf8'));
const text = readFileSync(resolve(DIR, 'action.yml'), 'utf8');
const step = action.runs.steps[1];

const template = readFileSync(resolve(ROOT, 'lib/integrations/assets/aif-open-pr.yml'), 'utf8');
const caller = YAML.parse(
  template.replaceAll('{{AIF_SHA}}', 'a'.repeat(40)).replaceAll('{{AIF_VERSION}}', 'v1.0.0'),
);
const own = YAML.parse(readFileSync(resolve(ROOT, '.github/workflows/open-pr.yml'), 'utf8'));

describe('.github/actions/open-pr', () => {
  it('is a composite action with a name, a description and a README', () => {
    assert.equal(action.runs.using, 'composite');
    assert.ok(action.name && action.description);
    assert.ok(existsSync(resolve(DIR, 'README.md')));
  });

  it('takes the documented inputs, all optional, and exposes the PR it opened', () => {
    assert.deepEqual(Object.keys(action.inputs), [
      'bws-access-token',
      'token-secret-id',
      'cloud-region',
      'token',
      'branch',
      'sha',
      'base',
    ]);
    for (const input of Object.values(action.inputs)) assert.equal(input.required, false);
    assert.deepEqual(Object.keys(action.outputs), ['pr-number', 'pr-url']);
  });

  it("runs the script from the action's own checkout, never the caller's workspace", () => {
    assert.equal(step.shell, 'bash');
    assert.equal(step.env.ACTION_PATH, '${{ github.action_path }}');
    assert.match(step.run, /"\$ACTION_PATH\/\.\.\/\.\.\/\.\."/);
    assert.match(step.run, /node "\$AIF_ROOT\/\.github\/scripts\/open-pr\.mjs"/);
  });

  it('keeps every input out of the shell text and uses no third-party action', () => {
    assert.doesNotMatch(step.run, /\$\{\{/);
    assert.equal(step.env.PR_TOKEN, '${{ env.BOT_TOKEN || inputs.token }}');
  });
});

describe('the Bitwarden token step', () => {
  const bws = action.runs.steps[0];

  it('runs only when both Bitwarden inputs are set, pinned to a SHA with a release comment', () => {
    assert.match(bws.uses, /^bitwarden\/sm-action@[0-9a-f]{40}$/);
    assert.match(text, new RegExp(`uses: ${bws.uses} # v\\d+\\.\\d+\\.\\d+\\s*$`, 'm'));
    assert.match(bws.if, /inputs\.bws-access-token != ''/);
    assert.match(bws.if, /inputs\.token-secret-id != ''/);
  });

  it('maps the secret ID to BOT_TOKEN, and is the only third-party action', () => {
    assert.match(bws.with.secrets, /\$\{\{ inputs\.token-secret-id \}\} > BOT_TOKEN/);
    assert.equal(action.runs.steps.filter((s) => 'uses' in s).length, 1);
  });
});

describe('the callers of the action', () => {
  it('trigger only on pushes to session branches and grant the job token nothing', () => {
    for (const workflow of [caller, own]) {
      assert.deepEqual(Object.keys(workflow.on), ['push']);
      assert.deepEqual(workflow.on.push.branches, ['claude/**', 'ccr-**']);
      assert.deepEqual(workflow.permissions, {});
    }
  });

  it('serialise runs per branch without cancelling one', () => {
    for (const workflow of [caller, own]) {
      assert.equal(workflow.concurrency.group, 'open-pr-${{ github.ref }}');
      assert.equal(workflow.concurrency['cancel-in-progress'], false);
    }
  });

  it('pass the Bitwarden settings, never the bot token itself', () => {
    for (const inputs of [
      caller.jobs['open-pr'].steps[0].with,
      own.jobs['open-pr'].steps[1].with,
    ]) {
      assert.equal(inputs['bws-access-token'], '${{ secrets.BWS_ACCESS_TOKEN }}');
      assert.equal(
        inputs['token-secret-id'],
        '${{ vars.AIF_BOT_TOKEN_SECRET_ID || vars.BOT_TOKEN_SECRET_ID || vars.AIF_UPDATE_TOKEN_SECRET_ID }}',
      );
      assert.equal(inputs['cloud-region'], "${{ vars.BWS_CLOUD_REGION || 'us' }}");
      assert.ok(!('token' in inputs));
    }
  });

  it('use the pin line Dependabot owns in the template, and the local action in this repo', () => {
    assert.match(
      caller.jobs['open-pr'].steps[0].uses,
      /^starvoxel\/ai-foundation\/\.github\/actions\/open-pr@[0-9a-f]{40}$/,
    );
    assert.equal(template.match(/\{\{AIF_SHA\}\}/g).length, 1);
    assert.equal(template.match(/\{\{AIF_VERSION\}\}/g).length, 1);
    assert.equal(own.jobs['open-pr'].steps[1].uses, './.github/actions/open-pr');
  });

  it('check out only the action and its scripts in this repository, with no credentials kept', () => {
    const checkout = own.jobs['open-pr'].steps[0];
    assert.equal(checkout.with['persist-credentials'], false);
    for (const path of ['/.github/actions/open-pr/', '/.github/scripts/']) {
      assert.ok(checkout.with['sparse-checkout'].includes(path), path);
    }
  });
});
