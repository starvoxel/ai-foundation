// ------------------------------
// agent-tool-sets.test.js
//
// Author: Starvoxel AI Agent - 2026-10-03
// Plan: AIF-010
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Per-agent resolved tool sets. Resolves each CURRENT `agents/*.yaml`
 * `tools`/`approved_tools` through the real Claude and Kiro adapters and
 * asserts the native set, the allowlist, and the dropped-tool report.
 *
 * How to update when an agent's grant changes (e.g. AIF-010 Task 004):
 * edit that agent's entry in AGENT_GRANTS below, and nothing else. The
 * expected native sets are derived from AGENT_GRANTS through the literal
 * CLAUDE_NATIVE / KIRO_UNSUPPORTED tables, which are independent of the
 * adapters' `TOOL_MAP`. Changing an agent yaml without updating AGENT_GRANTS
 * fails the "grants match" test; adding an agent without an entry fails too.
 * Group clusters come from tests/fixtures/tool-clusters.js.
 * Order is not a grant, so sets are compared sorted.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { parseYaml, getAgentFiles } from '../../lib/test-helpers.js';
import { parseFrontmatter } from '../../lib/file-utils.js';
import * as claude from '../../lib/harnesses/claude.js';
import * as kiro from '../../lib/harnesses/kiro.js';
import { CLAUDE_GROUP_CLUSTERS } from '../fixtures/tool-clusters.js';

const AGENTS_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'agents');

/** Reviewed snapshot of each agent's source grants (generic names, groups, @server/tool refs). */
const AGENT_GRANTS = {
  'engineering-researcher': {
    tools: [
      'read',
      'write',
      'grep',
      'glob',
      'web_search',
      'web_fetch',
      'task',
      'skill',
      'session_info',
    ],
    approved: [
      'read',
      'write',
      'grep',
      'glob',
      'web_search',
      'web_fetch',
      'task',
      'skill',
      'session_info',
    ],
  },
  reviewer: {
    tools: ['read', 'grep', 'glob', 'code', 'shell', 'skill', 'session_info'],
    approved: ['read', 'grep', 'glob', 'code', 'shell', 'skill', 'session_info'],
  },
  engineer: {
    tools: [
      'read',
      'write',
      'shell',
      'grep',
      'glob',
      'code',
      'subagent',
      'plan',
      'ask_user',
      'task',
      'skill',
      'session_info',
      'pr_follow_through',
      'session_follow_up_desktop',
      'session_settings_desktop',
      'task_proposal',
      'file_view',
      'app_layout',
      'app_widgets',
      'app_info_desktop',
      'terminal_read',
      'scheduled_read_desktop',
      'session_hand_off_desktop',
      'cloud_move',
      'session_retire_desktop',
      'scheduled_run_desktop',
      'repo_scope_desktop',
      'terminal_run',
      'scheduled_edit_desktop',
      'worktree_cleanup',
    ],
    approved: [
      'read',
      'write',
      'shell',
      'grep',
      'glob',
      'code',
      'plan',
      'ask_user',
      'task',
      'skill',
      'session_info',
      'pr_follow_through',
      'session_follow_up_desktop',
      'session_settings_desktop',
      'task_proposal',
      'file_view',
      'app_layout',
      'app_widgets',
      'app_info_desktop',
      'terminal_read',
      'scheduled_read_desktop',
    ],
  },
};

/**
 * Independent expectation of how each name resolves on Claude. A name absent
 * from this table (and not `@server/tool`) is a test-authoring error.
 * `null` means no native equivalent (dropped and reported).
 */
const CLAUDE_NATIVE = {
  read: ['Read'],
  write: ['Write', 'Edit'],
  shell: ['Bash'],
  web_search: ['WebSearch'],
  web_fetch: ['WebFetch'],
  grep: ['Grep'],
  glob: ['Glob'],
  code: null,
  subagent: ['Agent', 'ListAgents', 'SendMessage'],
  plan: ['EnterPlanMode', 'ExitPlanMode'],
  ask_user: ['AskUserQuestion'],
  task: ['TaskCreate', 'TaskUpdate', 'TaskGet', 'TaskList', 'TaskStop'],
  skill: ['Skill'],
  ...CLAUDE_GROUP_CLUSTERS,
};

/** Names Kiro has no equivalent for; everything else resolves to itself. */
const KIRO_UNSUPPORTED = new Set([
  'plan',
  'ask_user',
  'task',
  'skill',
  ...Object.keys(CLAUDE_GROUP_CLUSTERS),
]);

/** Platform-server references Kiro cannot hold: dropped, never passed through (plan Q6). */
const isKiroForeign = (n) => n.startsWith('@claude-code-remote/');

const sorted = (xs) => [...xs].toSorted();
const unique = (xs) => [...new Set(xs)];

/** Expected Claude native set and dropped names for a list of source names. */
function expectClaude(names) {
  const native = [];
  const dropped = [];
  for (const name of names) {
    assert.ok(
      Object.hasOwn(CLAUDE_NATIVE, name),
      `test table has no Claude expectation for "${name}"`,
    );
    if (CLAUDE_NATIVE[name] === null) dropped.push(name);
    else native.push(...CLAUDE_NATIVE[name]);
  }
  return { native: sorted(unique(native)), dropped: sorted(unique(dropped)) };
}

/** Expected Kiro native set and dropped names for a list of source names. */
function expectKiro(names) {
  const isDropped = (n) => KIRO_UNSUPPORTED.has(n) || isKiroForeign(n);
  const native = names.filter((n) => !isDropped(n));
  const dropped = names.filter(isDropped);
  return { native: sorted(unique(native)), dropped: sorted(unique(dropped)) };
}

const agentFiles = getAgentFiles(AGENTS_DIR);

describe('web access', () => {
  it('only engineering-researcher holds web tools, in tools or approved_tools', () => {
    const holders = agentFiles
      .filter((file) => {
        const agent = parseYaml(join(AGENTS_DIR, file));
        return [...(agent.tools ?? []), ...(agent.approved_tools ?? [])].some((t) =>
          ['web_search', 'web_fetch'].includes(t),
        );
      })
      .map((file) => file.replace(/\.yaml$/, ''));
    assert.deepEqual(holders, ['engineering-researcher']);
  });
});

describe('browser and computer control', () => {
  const holdersOf = (group, servers) =>
    agentFiles
      .filter((file) => {
        const agent = parseYaml(join(AGENTS_DIR, file));
        return [...(agent.tools ?? []), ...(agent.approved_tools ?? [])].some(
          (t) => t === group || servers.some((server) => t.startsWith(`@${server}/`)),
        );
      })
      .map((file) => file.replace(/\.yaml$/, ''));

  it('no agent but engineering-researcher holds browser tools', () => {
    const holders = holdersOf('browser', ['Claude_Browser', 'claude-in-chrome']);
    assert.deepEqual(
      holders.filter((name) => name !== 'engineering-researcher'),
      [],
    );
  });

  it('no agent holds computer-use tools', () => {
    assert.deepEqual(holdersOf('computer_use', ['computer-use']), []);
  });
});

describe('observed Desktop tools', () => {
  it('every tool in the research table is in a platform-tool group', () => {
    const doc = readFileSync(join(AGENTS_DIR, '..', 'docs', 'research', 'desktop-mcp-tools.md'), {
      encoding: 'utf8',
    });
    const table = doc.split('## Observed tools')[1].split('Also present')[0];
    const mapped = new Set(Object.values(CLAUDE_GROUP_CLUSTERS).flat());
    const missing = [];
    let servers = 0;
    for (const line of table.split('\n')) {
      const row = /^\| `([\w-]+)`\s*\|(.*)\|$/.exec(line.trim());
      if (!row) continue;
      servers += 1;
      const [, server, cell] = row;
      // computer-use lists its app_ tools as a prefix followed by bare suffixes.
      const [plain, appSuffixes = ''] = cell.split('and `app_` +');
      const names = (text) => [...text.matchAll(/`(\w+)`/g)].map((m) => m[1]);
      const tools = [...names(plain), ...names(appSuffixes).map((n) => `app_${n}`)];
      for (const tool of tools) {
        if (!mapped.has(`mcp__${server}__${tool}`)) missing.push(`${server}/${tool}`);
      }
    }
    assert.equal(servers, 18);
    assert.deepEqual(missing, []);

    // Cloud tools are recorded per call rather than in the observed table.
    const cloud = doc.split('### claude-code-remote (cloud session)')[1].split('\n### ')[0];
    const cloudTools = [...cloud.matchAll(/^\| `(\w+)`/gm)].map((m) => m[1]);
    assert.equal(cloudTools.length, 37);
    assert.deepEqual(
      cloudTools.filter((tool) => !mapped.has(`mcp__claude-code-remote__${tool}`)),
      [],
    );
  });
});

describe('per-agent resolved tool sets', () => {
  it('has a reviewed grant snapshot for every agent, and none for a missing one', () => {
    const names = agentFiles.map((f) => f.replace(/\.yaml$/, ''));
    assert.deepEqual(
      sorted(Object.keys(AGENT_GRANTS)),
      sorted(names),
      'AGENT_GRANTS must list exactly the agents in agents/',
    );
  });

  for (const file of agentFiles) {
    const name = file.replace(/\.yaml$/, '');
    const grants = AGENT_GRANTS[name];

    describe(name, () => {
      if (!grants) {
        it('has a grant snapshot', () => assert.fail(`add "${name}" to AGENT_GRANTS`));
        return;
      }
      const agent = parseYaml(join(AGENTS_DIR, file));

      it('grants match the reviewed snapshot (update AGENT_GRANTS if this change is intended)', () => {
        assert.deepEqual(sorted(agent.tools ?? []), sorted(grants.tools), 'tools changed');
        assert.deepEqual(
          sorted(agent.approved_tools ?? []),
          sorted(grants.approved),
          'approved_tools changed',
        );
      });

      it('claude: resolved tool set and dropped report', () => {
        const dropped = [];
        const md = claude.transformAgent(agent, dropped);
        const { frontmatter } = parseFrontmatter(md);
        const resolved = frontmatter.tools ? frontmatter.tools.split(', ') : [];
        const expected = expectClaude(grants.tools);
        assert.deepEqual(sorted(resolved), expected.native);
        assert.deepEqual(
          sorted(dropped),
          sorted(unique([...expected.dropped, ...expectClaude(grants.approved).dropped])),
        );
      });

      it('claude: approved_tools resolve to a subset of the granted native set', () => {
        const granted = new Set(claude.mapAgentTools(agent.tools ?? []));
        const approved = claude.mapAgentTools(agent.approved_tools ?? []);
        assert.deepEqual(sorted(approved), expectClaude(grants.approved).native);
        for (const t of approved) assert.ok(granted.has(t), `${t} approved but not granted`);
      });

      it('kiro: resolved tools, allowedTools and dropped report', () => {
        const dropped = [];
        const out = kiro.transformAgent(agent, dropped);
        assert.deepEqual(sorted(out.tools), expectKiro(grants.tools).native);
        assert.deepEqual(sorted(out.allowedTools), expectKiro(grants.approved).native);
        assert.deepEqual(
          sorted(dropped),
          sorted(
            unique([...expectKiro(grants.tools).dropped, ...expectKiro(grants.approved).dropped]),
          ),
        );
      });
    });
  }
});
