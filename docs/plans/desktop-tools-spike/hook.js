// ------------------------------
// hook.js
//
// Author: Starvoxel AI Agent - 2027-01-01
// Plan: docs/plans/desktop-tools.md (spike, deleted before the first PR)
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Spike PreToolUse hook: logs each matched MCP call and rejects a
 * `set_monitor` call that passes `auto_archive_on_close`.
 */

import { appendFileSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LOG = join(dirname(fileURLToPath(import.meta.url)), 'hook-log.jsonl');

try {
  const { tool_name: tool, tool_input: input } = JSON.parse(readFileSync(0, 'utf8'));
  const blocked = tool.endsWith('__set_monitor') && Object.hasOwn(input, 'auto_archive_on_close');
  appendFileSync(LOG, `${JSON.stringify({ tool, input, blocked })}\n`);
  if (blocked) {
    console.error('Spike hook: do not pass auto_archive_on_close.');
    process.exitCode = 2;
  }
} catch (err) {
  console.error(`Spike hook could not read the call: ${err.message}`);
  process.exitCode = 2;
}
