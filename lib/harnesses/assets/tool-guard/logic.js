/**
 * Decision logic for the Desktop tool guard (a PreToolUse hook). Pure.
 *
 * Plan: docs/plans/desktop-tools.md, milestone 3
 *
 * The guard protects against mistakes, not a determined bypass.
 */

import { checkCommand } from '../block-command/logic.js';

const START_SESSION = 'mcp__ccd_session__start_session';
const SET_MONITOR = 'mcp__ccd_pr__set_monitor';
const RUN_IN_TERMINAL = 'mcp__terminal__run_in_terminal';

/** The only `start_session` parameters a proposal may carry. */
const PROPOSAL_KEYS = ['initiation', 'title', 'prompt', 'background', 'name', 'use_worktree'];

/**
 * @typedef {Object} GuardConfig
 * @property {string[]} ask - Tools that always prompt the human
 * @property {boolean} fullStart - `start_session` beyond a proposal prompts instead of failing
 * @property {boolean} autoArchive - `set_monitor` may pass `auto_archive_on_close`
 * @property {string[]} blocked - The agent's blocked_commands, applied to the human's terminal
 */

/**
 * @typedef {{action: 'allow'}|{action: 'ask'|'deny', reason: string}} Decision
 */

const allow = /** @type {const} */ ({ action: 'allow' });
const ask = (reason) => /** @type {const} */ ({ action: 'ask', reason });
const deny = (reason) => /** @type {const} */ ({ action: 'deny', reason });

/**
 * Why a `start_session` input is more than a proposal, or null when it is one.
 * @param {Record<string, unknown>} input
 * @returns {string|null}
 */
export function notAProposal(input) {
  if (input.initiation !== 'own_initiative') return 'initiation must be "own_initiative"';
  const extra = Object.keys(input).filter((key) => !PROPOSAL_KEYS.includes(key));
  if (extra.length > 0) return `parameters not allowed in a proposal: ${extra.join(', ')}`;
  if ('use_worktree' in input && input.use_worktree !== true) return 'use_worktree must be true';
  return null;
}

/**
 * The blocked pattern a terminal command hits, or null. Wider than the Bash
 * block: the human's shell may be PowerShell or cmd, so the blocked program is
 * also matched anywhere as a word, with any path, case or `.exe`.
 * @param {string} command
 * @param {string[]} patterns
 * @returns {string|null}
 */
export function blockedInTerminal(command, patterns) {
  const hit = checkCommand(command, patterns);
  if (hit) return hit.type === 'pattern' ? hit.pattern : 'dynamic command word';
  for (const pattern of patterns) {
    const program = /^([\w-]+) \*$/.exec(pattern)?.[1];
    if (!program) continue;
    const word = new RegExp(
      `(^|[\\s;&|(){}"'\`\\\\/@])${program}(\\.(exe|cmd|bat))?(?=$|[\\s;&|(){}"'\`])`,
      'i',
    );
    // `^` is cmd's escape character: `g^it` runs git.
    if (word.test(command.replaceAll('^', ''))) return pattern;
  }
  return null;
}

/**
 * Decide one tool call. Throws on a payload it cannot read, which the caller
 * turns into a rejection.
 * @param {any} payload - The PreToolUse hook JSON
 * @param {GuardConfig} config
 * @returns {Decision}
 */
export function decide(payload, config) {
  const tool = payload?.tool_name;
  const input = payload?.tool_input;
  if (typeof tool !== 'string') throw new Error('hook input has no tool_name');
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new Error('hook input has no tool_input');
  }

  if (tool === START_SESSION) {
    const why = notAProposal(input);
    if (!why) return allow;
    return config.fullStart
      ? ask(`start_session beyond a proposal: ${why}`)
      : deny(`start_session may only propose: ${why}`);
  }
  if (tool === SET_MONITOR && !config.autoArchive && 'auto_archive_on_close' in input) {
    return deny('set_monitor must not pass auto_archive_on_close: the human decides it');
  }
  if (tool === RUN_IN_TERMINAL) {
    if (typeof input.command !== 'string') throw new Error('run_in_terminal has no command');
    const pattern = blockedInTerminal(input.command, config.blocked);
    return pattern ? deny(`command is blocked for this agent (${pattern})`) : allow;
  }
  return config.ask.includes(tool) ? ask(`${tool} needs your approval`) : allow;
}
