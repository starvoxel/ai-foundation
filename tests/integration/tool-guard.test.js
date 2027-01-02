/**
 * The guard as Claude Code runs it, and its install and uninstall at project
 * scope.
 */

import { describe, it, beforeEach, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { runInstall } from '../../lib/commands/install.js';
import { runUninstall } from '../../lib/commands/uninstall.js';
import { SETTINGS_RULES } from '../../lib/harnesses/claude.js';
import { parseFrontmatter } from '../../lib/file-utils.js';

const REPO = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const ASSETS = join(REPO, 'lib', 'harnesses', 'assets');
const config = Buffer.from(
  JSON.stringify({ ask: [], fullStart: false, autoArchive: false, blocked: ['git *'] }),
).toString('base64url');

const run = (cli, input, arg = config) =>
  spawnSync(process.execPath, [cli, arg], { input, encoding: 'utf8' });
const payload = (command) =>
  JSON.stringify({ tool_name: 'mcp__terminal__run_in_terminal', tool_input: { command } });

describe('guard cli', () => {
  const cli = join(ASSETS, 'tool-guard', 'cli.js');

  it('exits 0 for an allowed call', () => assert.equal(run(cli, payload('npm test')).status, 0));

  it('exits 2 and says why for a rejected call', () => {
    const result = run(cli, payload('git push'));
    assert.equal(result.status, 2);
    assert.match(result.stderr, /blocked for this agent/);
  });

  for (const [label, input, arg] of [
    ['bad JSON', 'not json', config],
    ['a missing tool_input', '{"tool_name":"x"}', config],
    ['a bad config', payload('npm test'), '!!!'],
  ]) {
    it(`fails closed on ${label}`, () => {
      const result = run(cli, input, arg);
      assert.equal(result.status, 2);
      assert.match(result.stderr, /could not check/);
    });
  }

  it('still rejects after install into a CommonJS project', () => {
    const dir = mkdtempSync(join(tmpdir(), 'aif-guard-cjs-'));
    const { log } = console;
    try {
      mkdirSync(join(dir, '.git'));
      writeFileSync(join(dir, 'package.json'), '{ "type": "commonjs" }');
      console.log = () => {};
      const args = { bundle: 'engineering', harness: 'claude', scope: 'project' };
      assert.equal(runInstall({ args, positional: [] }, REPO, dir), 0);
      const installed = join(dir, '.claude', 'scripts', 'tool-guard', 'cli.js');
      assert.equal(run(installed, payload('git push')).status, 2);
      assert.equal(run(installed, payload('npm test')).status, 0);
    } finally {
      console.log = log;
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails closed when the shared parser is missing', () => {
    const dir = mkdtempSync(join(tmpdir(), 'aif-guard-'));
    try {
      cpSync(join(ASSETS, 'tool-guard'), join(dir, 'tool-guard'), { recursive: true });
      assert.equal(run(join(dir, 'tool-guard', 'cli.js'), payload('npm test')).status, 2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe('guard install at project scope', () => {
  let project;
  const settingsFile = () => join(project, '.claude', 'settings.json');
  const settings = () => JSON.parse(readFileSync(settingsFile(), 'utf8'));
  const args = { bundle: 'engineering', harness: 'claude', scope: 'project' };
  const quietly = (fn) => {
    const { log, error } = console;
    console.log = console.error = () => {};
    try {
      return fn();
    } finally {
      Object.assign(console, { log, error });
    }
  };
  const install = () => quietly(() => runInstall({ args, positional: [] }, REPO, project));
  const uninstall = () => quietly(() => runUninstall({ args, positional: [] }, REPO, project));

  beforeEach(() => {
    project = mkdtempSync(join(tmpdir(), 'aif-guard-project-'));
    mkdirSync(join(project, '.git'));
    mkdirSync(join(project, '.claude'));
  });
  afterEach(() => rmSync(project, { recursive: true, force: true }));

  it('installs the hook and rules, and uninstall keeps what the user had', () => {
    const mine = { permissions: { ask: ['mcp__terminal__run_in_terminal'] }, model: 'm' };
    writeFileSync(settingsFile(), JSON.stringify(mine));

    assert.equal(install(), 0);
    assert.equal(install(), 0);
    assert.deepEqual(settings().permissions.ask.toSorted(), SETTINGS_RULES.ask.toSorted());
    assert.deepEqual(settings().permissions.deny, SETTINGS_RULES.deny);
    const agent = readFileSync(join(project, '.claude', 'agents', 'engineer.md'), 'utf8');
    const hooks = parseFrontmatter(agent).frontmatter.hooks.PreToolUse;
    assert.equal(hooks.length, 2);
    assert.match(hooks[1].hooks[0].command, /scripts\/tool-guard\/cli\.js/);
    assert.ok(existsSync(join(project, '.claude', 'scripts', 'tool-guard', 'cli.js')));

    assert.equal(uninstall(), 0);
    assert.deepEqual(settings(), mine);
    assert.ok(!existsSync(join(project, '.claude', 'scripts', 'tool-guard')));
  });

  for (const [label, text] of [
    ['broken JSON', '{ broken'],
    ['a non-list ask', '{"permissions":{"ask":"x"}}'],
  ]) {
    it(`installs nothing over ${label}`, () => {
      writeFileSync(settingsFile(), text);
      assert.equal(install(), 1);
      assert.equal(readFileSync(settingsFile(), 'utf8'), text);
      assert.ok(!existsSync(join(project, '.claude', 'agents')));
    });
  }

  it('accepts a byte-order mark', () => {
    writeFileSync(settingsFile(), '\uFEFF{"model":"m"}');
    assert.equal(install(), 0);
    assert.equal(settings().model, 'm');
  });

  it('uninstalls nothing while the settings file cannot be read', () => {
    assert.equal(install(), 0);
    writeFileSync(settingsFile(), '{ broken');
    assert.equal(uninstall(), 1);
    assert.ok(existsSync(join(project, '.claude', 'agents', 'engineer.md')));
  });

  it('is reported by --check when a rule is deleted', () => {
    assert.equal(install(), 0);
    const edited = settings();
    delete edited.permissions.deny;
    writeFileSync(settingsFile(), JSON.stringify(edited));
    const lines = [];
    const { log, error } = console;
    console.log = console.error = (line) => lines.push(String(line));
    try {
      runInstall({ args: { scope: 'project', check: true }, positional: [] }, REPO, project);
    } finally {
      Object.assign(console, { log, error });
    }
    assert.match(lines.join('\n'), /set_auto_merge/);
  });

  it('has --check report, not crash on, an unreadable settings file', () => {
    assert.equal(install(), 0);
    writeFileSync(settingsFile(), '{ broken');
    const check = { args: { scope: 'project', check: true }, positional: [] };
    assert.equal(
      quietly(() => runInstall(check, REPO, project)),
      0,
    );
  });
});
