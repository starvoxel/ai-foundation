/**
 * The Desktop tool guard's decisions, its per-agent configuration and the
 * settings-rule merge.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

import { decide, blockedInTerminal } from '../../lib/harnesses/assets/tool-guard/logic.js';
import { guardFor, mergeRules, removeRules, SETTINGS_RULES } from '../../lib/harnesses/claude.js';

const START = 'mcp__ccd_session__start_session';
const MONITOR = 'mcp__ccd_pr__set_monitor';
const TERMINAL = 'mcp__terminal__run_in_terminal';
const READ_TERMINAL = 'mcp__terminal__read_terminal';

const config = { ask: [READ_TERMINAL], fullStart: false, autoArchive: false, blocked: ['git *'] };
const call = (tool_name, tool_input, over = {}) =>
  decide({ tool_name, tool_input }, { ...config, ...over }).action;

const proposal = {
  initiation: 'own_initiative',
  title: 't',
  prompt: 'p',
  background: 'b',
  name: 'n',
  use_worktree: true,
};

describe('guard: start_session', () => {
  it('allows a proposal', () => assert.equal(call(START, proposal), 'allow'));

  for (const [label, input] of [
    ['user_asked', { ...proposal, initiation: 'user_asked' }],
    ['offer', { ...proposal, initiation: 'offer' }],
    ['no initiation', { title: 't' }],
    ['proposal_id', { ...proposal, proposal_id: 'x' }],
    ['permission_mode', { ...proposal, permission_mode: 'auto' }],
    ['use_worktree false', { ...proposal, use_worktree: false }],
  ]) {
    it(`rejects ${label}`, () => assert.equal(call(START, input), 'deny'));
    it(`asks about ${label} for a session_start_desktop holder`, () =>
      assert.equal(call(START, input, { fullStart: true }), 'ask'));
  }
});

describe('guard: set_monitor', () => {
  it('allows a call without auto_archive_on_close', () =>
    assert.equal(call(MONITOR, { url: 'u', address_comments: true }), 'allow'));

  it('rejects auto_archive_on_close whatever its value', () => {
    assert.equal(call(MONITOR, { auto_archive_on_close: true }), 'deny');
    assert.equal(call(MONITOR, { auto_archive_on_close: false }), 'deny');
  });

  it('allows it for a pr_auto_archive holder', () =>
    assert.equal(call(MONITOR, { auto_archive_on_close: true }, { autoArchive: true }), 'allow'));
});

describe('guard: run_in_terminal', () => {
  for (const command of [
    'git status',
    'cd x && git push',
    '& git status',
    'git.exe status',
    'GIT status',
    '@git status',
    'g^it status',
    'cmd /c git status',
    'powershell -c "git status"',
    'C:\\Git\\bin\\git.exe status',
  ]) {
    it(`blocks ${command}`, () => assert.equal(call(TERMINAL, { command }), 'deny'));
  }

  for (const command of ['npm run serve', 'cd git-repo', 'echo digit', 'node .gitignore.js']) {
    it(`allows ${command}`, () => assert.equal(blockedInTerminal(command, ['git *']), null));
  }

  it('throws without a command, so the call is rejected', () =>
    assert.throws(() => call(TERMINAL, {})));
});

describe('guard: prompts and unreadable input', () => {
  it('asks for a listed tool and allows any other', () => {
    assert.equal(call(READ_TERMINAL, {}), 'ask');
    assert.equal(call('mcp__terminal__list_terminal_tabs', {}), 'allow');
  });

  it('throws on a payload without tool_name or tool_input', () => {
    assert.throws(() => decide(null, config));
    assert.throws(() => decide({ tool_name: START }, config));
    assert.throws(() => decide({ tool_input: {} }, config));
  });
});

describe('guardFor', () => {
  it('is null for an agent with nothing guarded', () =>
    assert.equal(guardFor({ tools: ['read', 'app_layout'] }), null));

  it('asks for every call of a prompted group except run_in_terminal', () => {
    const { config: c, matcher } = guardFor({ tools: ['terminal_run'] });
    assert.deepEqual(c.ask.toSorted(), [
      'mcp__terminal__open_terminal_tab',
      'mcp__terminal__stop_terminal_tab',
    ]);
    assert.match(TERMINAL, new RegExp(matcher));
  });

  it('asks for read_terminal, not list_terminal_tabs', () =>
    assert.deepEqual(guardFor({ tools: ['terminal_read'] }).config.ask, [READ_TERMINAL]));

  it('lets the broader group win', () => {
    const narrow = guardFor({ tools: ['task_proposal', 'pr_follow_through'] }).config;
    assert.equal(narrow.fullStart, false);
    assert.equal(narrow.autoArchive, false);
    const broad = guardFor({
      tools: ['task_proposal', 'session_start_desktop', 'pr_follow_through', 'pr_auto_archive'],
    }).config;
    assert.equal(broad.fullStart, true);
    assert.equal(broad.autoArchive, true);
  });
});

describe('settings rules', () => {
  const theirs = { permissions: { ask: [TERMINAL, 'Bash(rm *)'], allow: ['Read'] }, model: 'm' };

  it('adds every rule, keeping existing entries, and owns only what it added', () => {
    const { settings, added } = mergeRules(theirs, SETTINGS_RULES, {});
    for (const rule of SETTINGS_RULES.ask) assert.ok(settings.permissions.ask.includes(rule));
    assert.deepEqual(settings.permissions.deny, SETTINGS_RULES.deny);
    assert.ok(settings.permissions.ask.includes('Bash(rm *)'));
    assert.ok(!added.ask.includes(TERMINAL));
  });

  it('keeps ownership across a reinstall and removes only its own rules', () => {
    const first = mergeRules(theirs, SETTINGS_RULES, {});
    const second = mergeRules(first.settings, SETTINGS_RULES, first.added);
    assert.deepEqual(second, first);
    assert.deepEqual(removeRules(second.settings, second.added), theirs);
  });

  it('retires a rule it added that is no longer wanted', () => {
    const first = mergeRules({}, { ask: ['a', 'b'] }, {});
    const second = mergeRules(first.settings, { ask: ['a'] }, first.added);
    assert.deepEqual(second.settings.permissions.ask, ['a']);
  });

  it('leaves no empty permissions block behind', () => {
    const { settings, added } = mergeRules({}, SETTINGS_RULES, {});
    assert.deepEqual(removeRules(settings, added), {});
  });
});
