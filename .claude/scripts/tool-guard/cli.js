#!/usr/bin/env node
/**
 * Claude Code PreToolUse hook: guards an agent's sensitive Desktop tool calls.
 *
 * Plan: docs/plans/desktop-tools.md, milestone 3
 *
 * Invoked from agent frontmatter as: node cli.js <base64url JSON config>
 *
 * Exit 2 rejects the call, with the reason on stderr. An "ask" decision is
 * printed as hook JSON. Unlike the Bash command block this fails closed: any
 * internal error, including a missing module, rejects.
 */

/** @returns {Promise<string>} */
async function readStdin() {
  let data = '';
  process.stdin.setEncoding('utf8');
  for await (const chunk of process.stdin) data += chunk;
  return data;
}

function reject(reason) {
  process.stderr.write(`Blocked by the ai-foundation tool guard: ${reason}\n`);
  process.exitCode = 2;
}

try {
  const { decide } = await import('./logic.js');
  const config = JSON.parse(Buffer.from(process.argv[2] ?? '', 'base64url').toString('utf8'));
  const decision = decide(JSON.parse(await readStdin()), config);
  if (decision.action === 'deny') {
    reject(decision.reason);
  } else if (decision.action === 'ask') {
    process.stdout.write(
      JSON.stringify({
        hookSpecificOutput: {
          hookEventName: 'PreToolUse',
          permissionDecision: 'ask',
          permissionDecisionReason: decision.reason,
        },
      }),
    );
  }
} catch (err) {
  reject(`could not check this call (${err instanceof Error ? err.message : err})`);
}
