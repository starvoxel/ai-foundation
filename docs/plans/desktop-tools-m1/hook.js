// ------------------------------
// hook.js
//
// Author: Starvoxel AI Agent - 2027-01-01
// Plan: docs/plans/desktop-tools.md (milestone 1, throwaway)
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Milestone 1 PreToolUse hook. Logs every MCP call, rejects the unrestricted
 * form of `start_session`, `set_monitor` and `run_in_terminal`, and forces a
 * prompt for `read_terminal`.
 */

import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOG = join(dirname(fileURLToPath(import.meta.url)), 'hook-log.jsonl');
const PROPOSE_PARAMS = ['initiation', 'title', 'prompt', 'background', 'name', 'use_worktree'];
const BLOCKED_COMMAND = /\b(git|gh)\b/;

/**
 * Decide what to do with one call.
 *
 * @param {string} tool - Full MCP tool name
 * @param {object} input - The call's parameters
 * @returns {{action: 'allow'|'ask'|'reject', reason?: string}}
 */
function decide(tool, input) {
  const name = tool.split('__').pop();
  if (name === 'read_terminal') return { action: 'ask', reason: 'M1 hook ask' };
  if (name === 'start_session') {
    const isProposal =
      input.initiation === 'own_initiative' &&
      input.use_worktree !== false &&
      Object.keys(input).every((key) => PROPOSE_PARAMS.includes(key));
    if (!isProposal) return { action: 'reject', reason: 'M1 hook: propose only.' };
  }
  if (name === 'set_monitor' && Object.hasOwn(input, 'auto_archive_on_close')) {
    return { action: 'reject', reason: 'M1 hook: no auto_archive_on_close.' };
  }
  if (name === 'run_in_terminal' && BLOCKED_COMMAND.test(JSON.stringify(input))) {
    return { action: 'reject', reason: 'M1 hook: no git or gh in a terminal.' };
  }
  return { action: 'allow' };
}

try {
  const { tool_name: tool, tool_input: input } = JSON.parse(readFileSync(0, 'utf8'));
  const { action, reason } = decide(tool, input);
  appendFileSync(LOG, `${JSON.stringify({ tool, input, action })}\n`);
  if (action === 'reject') {
    console.error(reason);
    process.exitCode = 2;
  } else if (action === 'ask') {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'ask',
          permissionDecisionReason: reason,
        },
      }),
    );
  }
} catch (err) {
  console.error(`M1 hook could not read the call: ${err.message}`);
  process.exitCode = 2;
}
