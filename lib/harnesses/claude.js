// ------------------------------
// claude.js
//
// Author: Starvoxel AI Agent - 2026-10-02
// Plan: AIF-010
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Claude Code harness adapter — transforms and installs ai-foundation components
 * into Claude Code's native formats and locations.
 *
 * Global scope (`--scope global`): targets live under the user's home directory,
 * matching Claude Code's native "personal" (user-scope) locations — agents and
 * skills at ~/.claude/{agents,skills}, and user-scope MCP servers registered in
 * ~/.claude.json (NOT ~/.claude/mcp.json, which Claude Code silently ignores).
 *
 * Project scope (`enterScope('project', root)`): the same layout under
 * <root>/.claude/, MCP servers in <root>/.mcp.json, and nothing that embeds a
 * machine-specific path, so the output can be committed.
 */

import { join, dirname } from 'node:path';
import { homedir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { existsSync, readFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import YAML from 'yaml';

import {
  createAdapter,
  stripSkillPrefix,
  resolvePreloadSkills,
  resolveTools,
  mapSingleTool,
  MCP_TOOL_REF,
  UNSUPPORTED,
} from './base.js';
import { parseFrontmatter, collectFiles, writeToTarget, hashContent } from '../file-utils.js';
import { TOOLS } from '../constants.js';
import { SETTINGS_RULES } from './assets/tool-guard/rules.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// --- Target paths ---

const claudeBase = join(homedir(), '.claude');

export const TARGETS = {
  agents: join(claudeBase, 'agents'),
  rules: join(claudeBase, 'rules'),
  skills: join(claudeBase, 'skills'),
  servers: join(claudeBase, 'servers'),
  standards: join(claudeBase, 'standards'),
  scripts: join(claudeBase, 'scripts'),
  settings: join(claudeBase, 'settings.json'),
  mcpSettings: join(homedir(), '.claude.json'),
};

// --- Install scope ---

/** True while targets point at a project (see enterScope). */
let isProjectScope = false;

/** Project-relative standards directory, written into project-scope rules. */
const PROJECT_STANDARDS_REF = '.claude/standards';

/**
 * Target paths for a project-scope install.
 * @param {string} projectRoot - Absolute project root
 * @returns {typeof TARGETS}
 */
export function projectTargets(projectRoot) {
  const base = join(projectRoot, '.claude');
  return {
    agents: join(base, 'agents'),
    rules: join(base, 'rules'),
    skills: join(base, 'skills'),
    servers: join(base, 'servers'),
    standards: join(base, 'standards'),
    scripts: join(base, 'scripts'),
    settings: join(base, 'settings.json'),
    mcpSettings: join(projectRoot, '.mcp.json'),
  };
}

/**
 * Point this adapter at a scope until the returned function is called.
 * Global scope leaves the current targets untouched.
 * @param {'global'|'project'} scope
 * @param {string} projectRoot - Absolute project root (used for project scope)
 * @returns {() => void} Restores the previous targets and scope
 */
export function enterScope(scope, projectRoot) {
  const saved = { ...TARGETS };
  const wasProjectScope = isProjectScope;
  if (scope === 'project') {
    Object.assign(TARGETS, projectTargets(projectRoot));
    isProjectScope = true;
  }
  return () => {
    Object.assign(TARGETS, saved);
    isProjectScope = wasProjectScope;
  };
}

/**
 * Standards directory as written into rules: absolute for global scope,
 * project-relative for project scope.
 * @returns {string}
 */
function standardsRef() {
  return isProjectScope ? PROJECT_STANDARDS_REF : TARGETS.standards;
}

// --- Tool name map ---

/**
 * Native names of a platform server's tools (the same `mcp__<server>__<tool>`
 * form `mapMcpToolRef` produces).
 * @param {string} server - Server name, e.g. `ccd_session`
 * @param {...string} tools - Bare tool names
 * @returns {string[]}
 */
const mcp = (server, ...tools) => tools.map((t) => `mcp__${server}__${t}`);

/** {@link mcp} for the claude-code-remote (cloud) server. */
const ccr = (...tools) => mcp('claude-code-remote', ...tools);

/**
 * Maps ai-foundation generic tool names to Claude Code's built-in tool
 * names. Each value is an array — some generic tools expand to a cluster of
 * native tools that are always granted together (e.g. `write` needs both
 * `Write`, for create/overwrite, and `Edit`, for in-place modification,
 * since we don't define a separate generic `edit` tool).
 *
 * `UNSUPPORTED` (shared marker, base.js) means Claude Code has no native
 * equivalent yet. This is a deliberate, verified "nothing to add", reported
 * as dropped at install — never guess a plausible-sounding
 * native name here. An invented name is silently dropped by Claude Code at
 * install time (no error), so it would look supported but grant nothing;
 * `code` was mapped to a non-existent `LSP` tool for exactly this reason
 * before being corrected. Every name below must be checked against
 * `KNOWN_NATIVE_TOOLS` in tests/unit/claude-adapter.test.js.
 */
export const TOOL_MAP = {
  [TOOLS.READ]: ['Read'],
  [TOOLS.WRITE]: ['Write', 'Edit'],
  [TOOLS.SHELL]: ['Bash'],
  [TOOLS.WEB_SEARCH]: ['WebSearch'],
  [TOOLS.WEB_FETCH]: ['WebFetch'],
  [TOOLS.GREP]: ['Grep'],
  [TOOLS.GLOB]: ['Glob'],
  // No native code-navigation/LSP tool exists in Claude Code. Falls back to
  // whatever `read`/`grep`/`glob` the agent already has. A real fix would be
  // a code-nav MCP server, not a tool-name guess.
  [TOOLS.CODE]: UNSUPPORTED,
  // Spawn, enumerate, and follow up with dispatched subagents — used together
  // to dispatch a subagent, then check on or message it later.
  [TOOLS.SUBAGENT]: ['Agent', 'ListAgents', 'SendMessage'],
  [TOOLS.PLAN]: ['EnterPlanMode', 'ExitPlanMode'],
  [TOOLS.ASK_USER]: ['AskUserQuestion'],
  // `TaskOutput` is deliberately absent: Claude Code removed it (its own docs
  // mark it deprecated in favor of `Read` on the task's output file, and the
  // CLI silently ignores it), so listing it would grant nothing.
  [TOOLS.TASK]: ['TaskCreate', 'TaskUpdate', 'TaskGet', 'TaskList', 'TaskStop'],
  [TOOLS.SKILL]: ['Skill'],

  // Platform-tool groups: clusters of claude-code-remote (cloud) and Claude
  // Code Desktop tools, granted all together or not at all. Tier per group: see
  // constants.js. Names come from live sessions
  // (docs/research/desktop-mcp-tools.md).
  [TOOLS.SESSION_INFO]: [
    ...ccr('read_documentation', 'get_session'),
    ...mcp('ccd_session_mgmt', 'get_session'),
  ],
  [TOOLS.SESSION_FOLLOW_UP_DESKTOP]: mcp(
    'ccd_session_mgmt',
    'list_sessions',
    'list_events',
    'search_session_transcripts',
    'export_transcript',
    'send_message',
  ),
  [TOOLS.SESSION_FOLLOW_UP_CLOUD]: ccr(
    'list_sessions',
    'list_events',
    'get_event',
    'send_message',
    'resolve_project_session',
  ),
  [TOOLS.SESSION_HAND_OFF_DESKTOP]: mcp('ccd_session', 'hand_off_to_session'),
  [TOOLS.SESSION_SETTINGS_DESKTOP]: [
    ...mcp(
      'ccd_session_mgmt',
      'set_session_title',
      'set_session_model',
      'set_session_effort',
      'set_session_fast_mode',
      'set_session_output_style',
      'unarchive_session',
    ),
    ...mcp('ccd_window', 'open_session_in'),
  ],
  [TOOLS.SESSION_SETTINGS_CLOUD]: ccr('set_session_title', 'set_session_tags', 'unarchive_session'),
  [TOOLS.SESSION_START_DESKTOP]: mcp('ccd_session', 'start_session'),
  [TOOLS.SESSION_START_CLOUD]: ccr('create_session'),
  [TOOLS.SESSION_RETIRE_DESKTOP]: mcp('ccd_session_mgmt', 'stop_session', 'archive_session'),
  [TOOLS.SESSION_RETIRE_CLOUD]: ccr('interrupt_session', 'archive_session'),
  [TOOLS.SESSION_CLEANUP]: [
    ...mcp('ccd_session_mgmt', 'delete_session', 'clear_session', 'detach_session'),
    ...mcp('ccd_host', 'discard_kept_worktree'),
  ],
  [TOOLS.WORKTREE_CLEANUP]: mcp('ccd_host', 'clean_up_worktrees'),
  [TOOLS.CLOUD_MOVE]: mcp('ccd_session', 'move_to_cloud'),
  [TOOLS.TASK_PROPOSAL]: mcp('ccd_session', 'spawn_task', 'dismiss_task', 'start_session'),
  // `ReadNotifications` is a core (non-MCP) tool: PR events after
  // `subscription.created` arrive only as queued notifications it reads
  // (verification-guide.md A3b; plan Q10). Shared members are deduped by the
  // resolver. It is deliberately not in the other wake-delivering groups:
  // `send_later` and `send_message` wakes reached an agent without it (A3a,
  // A3c), and `CronCreate`/`ScheduleWakeup`/`watch_url` are not assumed to
  // use the queue. Add it to a group only once its need is verified.
  [TOOLS.PR_FOLLOW_THROUGH]: [
    ...ccr('subscribe_pr_activity', 'unsubscribe_pr_activity', 'send_later'),
    ...mcp('ccd_pr', 'get_status', 'bind_pr', 'unbind_pr', 'set_monitor'),
    'ReadNotifications',
  ],
  [TOOLS.PR_AUTO_ARCHIVE]: mcp('ccd_pr', 'set_monitor'),
  [TOOLS.PR_AUTOMATION]: mcp('ccd_pr', 'set_auto_merge'),
  [TOOLS.REPO_LIST]: ccr('list_repos'),
  [TOOLS.REPO_SCOPE_DESKTOP]: mcp('ccd_directory', 'request_directory', 'change_directory'),
  [TOOLS.REPO_SCOPE_CLOUD]: ccr(
    'add_repo',
    'register_repo_root',
    'offer_new_repository',
    'list_computer_folders',
    'request_computer_folder',
  ),
  [TOOLS.SCHEDULED_READ_DESKTOP]: mcp('scheduled-tasks', 'list_scheduled_tasks', 'list_task_runs'),
  [TOOLS.SCHEDULED_READ_CLOUD]: ccr('get_trigger', 'list_triggers'),
  [TOOLS.SCHEDULED_RUN_DESKTOP]: mcp(
    'scheduled-tasks',
    'create_scheduled_task',
    'run_scheduled_task',
  ),
  [TOOLS.SCHEDULED_RUN_CLOUD]: ccr('create_trigger', 'fire_trigger', 'watch_url'),
  [TOOLS.SCHEDULED_EDIT_DESKTOP]: mcp(
    'scheduled-tasks',
    'update_scheduled_task',
    'delete_scheduled_task',
  ),
  [TOOLS.SCHEDULED_EDIT_CLOUD]: ccr('update_trigger', 'delete_trigger', 'unwatch_url'),
  [TOOLS.TERMINAL_READ]: mcp('terminal', 'list_terminal_tabs', 'read_terminal'),
  [TOOLS.TERMINAL_RUN]: mcp(
    'terminal',
    'open_terminal_tab',
    'run_in_terminal',
    'stop_terminal_tab',
  ),
  [TOOLS.FILE_VIEW]: [
    ...mcp('ccd_view', 'show_pane', 'close_pane', 'get_layout'),
    ...mcp('ccd_host', 'open_in_editor', 'reveal_path'),
  ],
  [TOOLS.PLAN_DISPLAY]: mcp('ccd_turn', 'update_plan'),
  [TOOLS.APP_LAYOUT]: [
    ...mcp(
      'ccd_sidebar',
      'list_sections',
      'create_section',
      'rename_section',
      'delete_section',
      'list_groups',
      'create_group',
      'rename_group',
      'delete_group',
      'move_sessions',
      'set_pinned',
      'set_unread',
      'set_view',
      'mark_completed',
    ),
    ...mcp('ccd_window', 'close_split', 'get_window_layout', 'set_sidebar_collapsed'),
    ...mcp('ccd_view', 'set_transcript_view'),
  ],
  [TOOLS.APP_WIDGETS]: [
    ...mcp('visualize', 'read_me', 'show_widget'),
    ...mcp('ccd_session', 'read_app_message', 'read_widget_context'),
  ],
  [TOOLS.APP_INFO_DESKTOP]: [
    ...mcp('ccd_session_mgmt', 'get_usage'),
    ...mcp('ccd_host', 'get_storage_usage', 'request_keep_awake'),
    ...mcp('ccd_connectors', 'session_connectors_status'),
    ...mcp('ccd_settings', 'get_settings'),
    ...mcp('ccd_session', 'list_start_targets'),
    ...mcp('mcp-registry', 'search_mcp_registry', 'suggest_connectors', 'list_connectors'),
  ],
  [TOOLS.APP_INFO_CLOUD]: ccr('get_environment', 'list_environments'),
  [TOOLS.APP_SETTINGS]: [
    ...mcp('ccd_settings', 'set_setting'),
    ...mcp('ccd_session_mgmt', 'set_session_permission_mode', 'set_remote_control'),
    ...mcp('ccd_connectors', 'reconnect_session_connector', 'set_session_connector_enabled'),
  ],
  [TOOLS.ENVIRONMENT_EDIT_CLOUD]: ccr(
    'create_environment',
    'update_environment',
    'switch_environment',
  ),
  [TOOLS.ACCESS_GRANT_CLOUD]: ccr('confirm_repository_trust', 'request_credential'),
  [TOOLS.BROWSER]: [
    ...mcp(
      'Claude_Browser',
      'preview_start',
      'preview_stop',
      'preview_list',
      'preview_logs',
      'navigate',
      'computer',
      'find',
      'read_page',
      'get_page_text',
      'form_input',
      'file_upload',
      'javascript_tool',
      'read_console_messages',
      'read_network_requests',
      'resize_window',
      'browser_batch',
      'request_access',
      'tabs_context',
      'tabs_create',
      'tabs_select',
      'tabs_close',
    ),
    ...mcp(
      'claude-in-chrome',
      'navigate',
      'computer',
      'browser_batch',
      'find',
      'read_page',
      'get_page_text',
      'form_input',
      'file_upload',
      'upload_image',
      'javascript_tool',
      'gif_creator',
      'read_console_messages',
      'read_network_requests',
      'resize_window',
      'tabs_context_mcp',
      'tabs_create_mcp',
      'tabs_close_mcp',
      'list_connected_browsers',
      'select_browser',
      'switch_browser',
    ),
  ],
  [TOOLS.COMPUTER_USE]: mcp(
    'computer-use',
    'request_access',
    'list_granted_applications',
    'open_application',
    'computer_batch',
    'screenshot',
    'zoom',
    'cursor_position',
    'mouse_move',
    'left_click',
    'right_click',
    'middle_click',
    'double_click',
    'triple_click',
    'left_click_drag',
    'left_mouse_down',
    'left_mouse_up',
    'scroll',
    'type',
    'key',
    'hold_key',
    'wait',
    'switch_display',
    'read_clipboard',
    'write_clipboard',
    'request_full_control',
    'release_full_control',
    'app_ax_find',
    'app_batch',
    'app_click',
    'app_key',
    'app_list_windows',
    'app_menu',
    'app_release',
    'app_screenshot',
    'app_scroll',
    'app_type',
    'app_zoom',
  ),
};

// --- Tool mapping ---

/** Resolver inputs shared by every mapping helper below. */
const resolverConfig = { toolMap: TOOL_MAP, mapRef: mapMcpToolRef };

/**
 * Map a single tool name from our format to Claude Code's format. Returns
 * the first native name in the tool's cluster, the native `mcp__server__tool`
 * name for an `@server/tool` reference, or `null` for a tool with no native
 * equivalent (never the generic name). A bare unknown name throws. A
 * convenience for single-name lookups (tests, logging) — `mapAgentTools` is
 * the authoritative expansion used at install time.
 * @param {string} name
 * @returns {string|null}
 * @throws {import('./base.js').UnknownToolError}
 */
export function mapToolName(name) {
  return mapSingleTool(name, resolverConfig);
}

/**
 * Map an agent's tool list to Claude Code's built-in tool names, expanding
 * each generic tool to its full native cluster, deduplicated. A tool with no
 * native equivalent contributes nothing. An `@server/tool` reference is
 * rewritten to `mcp__server__tool`. Any other name throws.
 *
 * @param {string[]} tools
 * @param {string[]} [dropped] - Receives the names dropped as unsupported
 * @returns {string[]}
 * @throws {import('./base.js').UnknownToolError}
 */
export function mapAgentTools(tools, dropped = []) {
  const result = resolveTools(tools, resolverConfig);
  dropped.push(...result.dropped);
  return result.tools;
}

/**
 * Rewrite a generic `@server/tool` MCP reference to Claude Code's native
 * `mcp__<server>__<tool>` name. Claude Code replaces every character outside
 * `[A-Za-z0-9_-]` in the server and tool parts with `_` when it builds these
 * names. A value that is not a well-formed `@server/tool` reference is
 * returned unchanged.
 *
 * @param {string} name - A tool name from an agent's `tools` list
 * @returns {string} The native MCP tool name, or `name` unchanged
 */
export function mapMcpToolRef(name) {
  const match = MCP_TOOL_REF.exec(name);
  if (!match) return name;
  const clean = (part) => part.replace(/[^A-Za-z0-9_-]/g, '_');
  return `mcp__${clean(match[1])}__${clean(match[2])}`;
}

// --- blocked_commands → PreToolUse hook ---

/**
 * Name of the shared hook resource, used as the manifest key and as the
 * lib/harnesses/assets/{name}/ source directory name.
 */
export const BLOCK_COMMAND_RESOURCE = 'block-command';

/** A hook's CLI entry point as referenced from a committed project-scope agent. */
const projectHookScript = (resource) =>
  `\${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}/.claude/scripts/${resource}/cli.js`;

/** {@link projectHookScript} for the block-command hook. */
export const PROJECT_HOOK_SCRIPT = projectHookScript(BLOCK_COMMAND_RESOURCE);

/**
 * Quote a single command-line argument for safe inclusion in the hook
 * `command` string (handles spaces and embedded double quotes).
 * @param {string} value
 * @returns {string}
 */
export function quoteArg(value) {
  return `"${String(value).replace(/[\\"]/g, '\\$&')}"`;
}

/**
 * Build the shell command string for a PreToolUse hook running a shared
 * script with the given arguments.
 *
 * Uses `process.execPath` (the absolute path to the Node binary running
 * `aif install` itself) rather than the bare `node` command. Claude Code
 * may execute hook commands through a shell whose PATH doesn't resolve
 * `node` (e.g. a minimal /usr/bin/bash on Windows) — the absolute path
 * removes that dependency entirely, on any OS.
 *
 * Project scope instead uses bare `node` and `$CLAUDE_PROJECT_DIR` (expanded
 * by the hook's shell inside the double quotes), since a committed file must
 * not carry the installing machine's paths. Claude Code's docs do not say the
 * variable is set for agent-frontmatter hooks (two issues report it empty), so
 * the git top-level is the fallback. Trade-offs: a shell without `node` on PATH
 * cannot run the hook, and neither can one outside a git work tree with the
 * variable unset; either way the hook exits non-2, which Claude Code treats as
 * "allow", so the command runs unblocked.
 *
 * @param {string} resource - Shared resource directory holding cli.js
 * @param {string[]} scriptArgs
 * @returns {string}
 */
function buildHookCommand(resource, scriptArgs) {
  if (isProjectScope) {
    return ['node', ...[projectHookScript(resource), ...scriptArgs].map(quoteArg)].join(' ');
  }
  const args = [join(TARGETS.scripts, resource, 'cli.js'), ...scriptArgs].map(quoteArg);
  return `${quoteArg(process.execPath)} ${args.join(' ')}`;
}

// --- Desktop tools → PreToolUse guard and settings rules ---

/** Shared resource: the guard script and the settings rules that go with it. */
export const TOOL_GUARD_RESOURCE = 'tool-guard';

/** Groups whose every call prompts the human. */
const PROMPTED_GROUPS = [
  TOOLS.SESSION_HAND_OFF_DESKTOP,
  TOOLS.SESSION_RETIRE_DESKTOP,
  TOOLS.SCHEDULED_RUN_DESKTOP,
  TOOLS.SCHEDULED_EDIT_DESKTOP,
  TOOLS.REPO_SCOPE_DESKTOP,
  TOOLS.TERMINAL_RUN,
  TOOLS.WORKTREE_CLEANUP,
  TOOLS.CLOUD_MOVE,
];

const RUN_IN_TERMINAL = 'mcp__terminal__run_in_terminal';

/**
 * What the guard must do for an agent, or null when it holds nothing guarded.
 * `run_in_terminal` is checked against blocked commands; its prompt comes from
 * the settings `ask` rule.
 * @param {import('../component-defs.js').AgentDef} agent
 * @returns {{matcher: string, config: import('./assets/tool-guard/logic.js').GuardConfig}|null}
 */
export function guardFor(agent) {
  const groups = agent.tools || [];
  const held = new Set(mapAgentTools(groups));
  const prompted = [
    ...PROMPTED_GROUPS.flatMap((g) => /** @type {string[]} */ (TOOL_MAP[g])),
    'mcp__terminal__read_terminal',
  ].filter((tool) => tool !== RUN_IN_TERMINAL);
  const askTools = [...new Set(prompted)].filter((tool) => held.has(tool));
  const checked = [
    'mcp__ccd_session__start_session',
    'mcp__ccd_pr__set_monitor',
    RUN_IN_TERMINAL,
  ].filter((tool) => held.has(tool));
  if (askTools.length + checked.length === 0) return null;
  return {
    matcher: `^(${[...checked, ...askTools].join('|')})$`,
    config: {
      ask: askTools,
      fullStart: groups.includes(TOOLS.SESSION_START_DESKTOP),
      autoArchive: groups.includes(TOOLS.PR_AUTO_ARCHIVE),
      blocked: agent.blocked_commands || [],
    },
  };
}

export { SETTINGS_RULES };

/** Records which rules aif added, so uninstall leaves the user's own alone. */
const ADDED_RULES_FILE = 'settings-rules.json';

/**
 * Merge the rules into a settings object. Pure. `added` are the rules this
 * install owns: newly added ones plus those an earlier install added.
 * @param {Record<string, any>} settings
 * @param {Record<string, string[]>} rules
 * @param {Record<string, string[]>} previous - Rules an earlier install added
 * @returns {{settings: Record<string, any>, added: Record<string, string[]>}}
 */
export function mergeRules(settings, rules, previous) {
  const permissions = { ...settings.permissions };
  const added = {};
  for (const [kind, wanted] of Object.entries(rules)) {
    const owned = previous[kind] || [];
    const kept = (permissions[kind] || []).filter((r) => !owned.includes(r) || wanted.includes(r));
    const missing = wanted.filter((r) => !kept.includes(r));
    permissions[kind] = [...kept, ...missing];
    added[kind] = wanted.filter((r) => missing.includes(r) || owned.includes(r));
  }
  return { settings: { ...settings, permissions }, added };
}

/**
 * Remove the rules aif added, dropping lists that end up empty. Pure.
 * @param {Record<string, any>} settings
 * @param {Record<string, string[]>} added
 * @returns {Record<string, any>}
 */
export function removeRules(settings, added) {
  const permissions = { ...settings.permissions };
  for (const [kind, owned] of Object.entries(added)) {
    const kept = (permissions[kind] || []).filter((r) => !owned.includes(r));
    if (kept.length > 0) permissions[kind] = kept;
    else delete permissions[kind];
  }
  const result = { ...settings, permissions };
  if (Object.keys(permissions).length === 0) delete result.permissions;
  return result;
}

/**
 * Parse the scope's settings file; {} when absent. Never guesses: a file this
 * cannot safely merge into is reported and left untouched.
 * @returns {Record<string, any>}
 */
function readSettings() {
  if (!existsSync(TARGETS.settings)) return {};
  const refuse = (why) => {
    throw new Error(`${TARGETS.settings} ${why}; fix it first, nothing was changed`);
  };
  let parsed;
  try {
    // Windows editors may save a byte-order mark.
    parsed = JSON.parse(readFileSync(TARGETS.settings, 'utf8').replace(/^\uFEFF/, ''));
  } catch (err) {
    refuse(`is not valid JSON (${err.message})`);
  }
  const isObject = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
  if (!isObject(parsed)) refuse('is not a JSON object');
  const { permissions = {} } = parsed;
  if (!isObject(permissions)) refuse('has a "permissions" that is not an object');
  for (const kind of Object.keys(SETTINGS_RULES)) {
    if (!Array.isArray(permissions[kind] ?? []))
      refuse(`has a "permissions.${kind}" that is not a list`);
  }
  return parsed;
}

/**
 * Throw, before anything is written or deleted, if the guard is involved and
 * the settings file cannot be merged into.
 * @param {string[]} agentFiles - Agent YAML file names under `agents/`
 * @param {string} repoRoot
 * @param {string[]} [installedHooks] - Resources the bundle currently holds
 */
export function checkSettings(agentFiles, repoRoot, installedHooks = []) {
  const guarded = agentFiles.some((file) => {
    const path = join(repoRoot, 'agents', file);
    if (!existsSync(path)) return false;
    // An unreadable agent is reported by the agent install itself.
    try {
      return guardFor(YAML.parse(readFileSync(path, 'utf8'))) !== null;
    } catch {
      return false;
    }
  });
  if (guarded || installedHooks.includes(TOOL_GUARD_RESOURCE)) readSettings();
}

/**
 * Settings rules the guard needs that the scope's settings file lacks.
 * @returns {string[]}
 */
export function missingRules() {
  const permissions = readSettings().permissions ?? {};
  return Object.entries(SETTINGS_RULES).flatMap(([kind, rules]) =>
    rules.filter((r) => !(permissions[kind] ?? []).includes(r)).map((r) => `${kind}: ${r}`),
  );
}

const readAddedRules = () => {
  const file = join(TARGETS.scripts, TOOL_GUARD_RESOURCE, ADDED_RULES_FILE);
  return existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
};

/**
 * Take back the settings rules a shared resource added. Called before its
 * directory is removed.
 * @param {string} resource
 */
export function removeResourceSettings(resource) {
  if (resource !== TOOL_GUARD_RESOURCE || !existsSync(TARGETS.settings)) return;
  const next = removeRules(readSettings(), readAddedRules());
  writeToTarget(TARGETS.settings, `${JSON.stringify(next, null, 2)}\n`);
}

/**
 * Copy a shared hook script into the scope's scripts directory.
 * @param {string} resource
 * @param {import('./base.js').Log} log
 * @returns {Array<{path: string, hash: string}>} Manifest entries
 */
function installHookScript(resource, log) {
  const installed = [];
  const targetDir = join(TARGETS.scripts, resource);
  const sourceDir = join(__dirname, 'assets', resource);
  // Without its own package.json the script takes the module type of whatever
  // project it lands in; as CommonJS it would die with exit 1, which allows.
  const contents = [
    ['package.json', '{ "type": "module" }\n'],
    ...collectFiles(sourceDir).map((file) => [file, readFileSync(join(sourceDir, file), 'utf8')]),
  ];
  for (const [file, content] of contents) {
    writeToTarget(join(targetDir, file), content);
    installed.push({ path: join(targetDir, file), hash: hashContent(content) });
  }
  log(`  ✓ hook script: ${resource}`);
  return installed;
}

/**
 * Install the guard script and its settings rules.
 * @param {string} _repoRoot - Unused
 * @param {import('./base.js').Log} [log]
 * @returns {Array<{path: string, hash: string}>} Manifest entries
 */
export function installToolGuardResource(_repoRoot, log = console.log) {
  const installed = installHookScript(TOOL_GUARD_RESOURCE, log);
  const { settings, added } = mergeRules(readSettings(), SETTINGS_RULES, readAddedRules());
  // Not a manifest file: what was added depends on what the user already had.
  writeToTarget(
    join(TARGETS.scripts, TOOL_GUARD_RESOURCE, ADDED_RULES_FILE),
    `${JSON.stringify(added, null, 2)}\n`,
  );
  writeToTarget(TARGETS.settings, `${JSON.stringify(settings, null, 2)}\n`);
  log(`  ✓ permission rules: ${TARGETS.settings}`);
  return installed;
}

/**
 * The shared resources an agent needs. The guard reuses the block-command
 * parser, so it needs that script too.
 * @param {import('../component-defs.js').AgentDef} agent - Parsed agent YAML object
 * @returns {string[]}
 */
export function detectSharedResource(agent) {
  const guarded = guardFor(agent) !== null;
  const blocks = Array.isArray(agent.blocked_commands) && agent.blocked_commands.length > 0;
  return [
    ...(blocks || guarded ? [BLOCK_COMMAND_RESOURCE] : []),
    ...(guarded ? [TOOL_GUARD_RESOURCE] : []),
  ];
}

/**
 * Install the shared block-command hook script.
 * @param {string} _repoRoot - Unused (source lives alongside this adapter)
 * @param {import('./base.js').Log} [log] - Where progress lines go (default `console.log`)
 * @returns {Array<{path: string, hash: string}>} Manifest entries
 */
export function installBlockCommandResource(_repoRoot, log = console.log) {
  return installHookScript(BLOCK_COMMAND_RESOURCE, log);
}

// --- Transform functions ---

/**
 * Transform an ai-foundation agent YAML into Claude Code's markdown agent format.
 * @param {import('../component-defs.js').AgentDef} agent - Parsed agent YAML object
 * @param {string[]} [dropped] - Receives the tool names dropped as unsupported
 * @returns {string} Markdown with YAML frontmatter
 * @throws {import('./base.js').UnknownToolError}
 */
export function transformAgent(agent, dropped = []) {
  const tools = mapAgentTools(agent.tools || [], dropped);
  // approved_tools has no Claude frontmatter field; resolve it anyway so an
  // unknown name fails loudly and a dropped one is reported.
  const approvedDropped = [];
  mapAgentTools(agent.approved_tools || [], approvedDropped);
  for (const name of approvedDropped) if (!dropped.includes(name)) dropped.push(name);

  const frontmatter = {
    name: agent.name,
    description: agent.description,
    tools: tools.join(', '),
  };

  // Preload the subset of `skills` named in `preload_skills` (or all of
  // them, for the `["*"]` sentinel) into this subagent's context at
  // startup. Everything else in `skills` stays reachable only via the
  // `Skill` tool on demand — see resolvePreloadSkills for why the default
  // (preload_skills absent) is "preload nothing," not "preload all."
  const preloadSkills = resolvePreloadSkills(agent).map(stripSkillPrefix);
  if (preloadSkills.length > 0) {
    frontmatter.skills = preloadSkills;
  }

  // Enforce blocked shell commands and guarded Desktop calls with PreToolUse
  // hooks: subagent frontmatter has no `permissions` field.
  const preToolUse = [];
  const hook = (matcher, resource, scriptArgs) => ({
    matcher,
    hooks: [{ type: 'command', command: buildHookCommand(resource, scriptArgs) }],
  });
  if (Array.isArray(agent.blocked_commands) && agent.blocked_commands.length > 0) {
    preToolUse.push(hook('Bash', BLOCK_COMMAND_RESOURCE, agent.blocked_commands));
  }
  const guard = guardFor(agent);
  if (guard) {
    const config = Buffer.from(JSON.stringify(guard.config)).toString('base64url');
    preToolUse.push(hook(guard.matcher, TOOL_GUARD_RESOURCE, [config]));
  }
  if (preToolUse.length > 0) {
    frontmatter.hooks = { PreToolUse: preToolUse };
  }

  const yamlStr = YAML.stringify(frontmatter).trim();
  const prompt = agent.prompt || '';
  return `---\n${yamlStr}\n---\n\n${prompt.trim()}\n`;
}

/**
 * Transform steering file content for Claude Code.
 * Rewrites frontmatter: file_patterns → paths.
 * Strips framework-specific fields. Passes body through unchanged.
 *
 * @param {string} content - Raw markdown file content with YAML frontmatter
 * @returns {string} Transformed content with Claude Code-compatible frontmatter
 */
export function transformSteering(content) {
  const { frontmatter, body } = parseFrontmatter(content);

  if (!frontmatter) {
    return content.replace(/\{\{standards_path\}\}/g, standardsRef());
  }

  const filePatterns = frontmatter.file_patterns;
  if (Array.isArray(filePatterns) && filePatterns.length > 0) {
    const claudeFrontmatter = { paths: filePatterns };
    const yamlStr = YAML.stringify(claudeFrontmatter).trim();
    const resolvedBody = body.replace(/\{\{standards_path\}\}/g, standardsRef());
    return `---\n${yamlStr}\n---\n${resolvedBody}`;
  }

  // No file_patterns or empty = always loaded = no frontmatter needed
  return body.replace(/\{\{standards_path\}\}/g, standardsRef());
}

// --- Skill sources ---

/**
 * Get skill sources for Claude Code (full directory tree — SKILL.md plus
 * any reference/, assets/, scripts/ subdirectories). Claude Code natively
 * supports the directory-based skill format: ~/.claude/skills/{name}/SKILL.md
 * with optional bundled subdirectories alongside it.
 * @param {string} skillName
 * @param {string} repoRoot
 * @returns {Array<{src: string, targetPath: string}>}
 */
function getSkillSources(skillName, repoRoot) {
  const skillDir = join(repoRoot, 'skills', skillName);
  return collectFiles(skillDir).map((relPath) => ({
    src: join(skillDir, relPath),
    targetPath: join(TARGETS.skills, skillName, relPath),
  }));
}

// --- MCP server installation ---

/** Launcher copied into each project-scope stdio server's directory. */
const MCP_LAUNCHER_FILE = 'aif-launch.mjs';
const MCP_LAUNCHER_SRC = join(__dirname, 'mcp-launch', MCP_LAUNCHER_FILE);

/**
 * `.mcp.json` entry for a project-scope stdio server. Claude Code does not
 * expand `${CLAUDE_PROJECT_DIR}` in `.mcp.json` args, but sets it in the
 * server's environment, so `node -e` resolves the launcher path at start
 * (falling back to the working directory). Nothing machine-specific is written.
 * @param {string} name - Server name
 * @returns {{command: string, args: string[]}}
 */
export function projectStdioEntry(name) {
  const segments = ['.claude', 'servers', name, MCP_LAUNCHER_FILE].map((s) => JSON.stringify(s));
  const path = `require('node:path').join(process.env.CLAUDE_PROJECT_DIR || process.cwd(), ${segments.join(', ')})`;
  return {
    command: 'node',
    args: ['-e', `import(require('node:url').pathToFileURL(${path}).href).then((m) => m.launch())`],
  };
}

/**
 * Install an MCP server with stdio transport for Claude Code. Copies runtime
 * files to TARGETS.servers/{name}/. Global scope runs npm install there and
 * registers the absolute entry point in ~/.claude.json; project scope adds the
 * launcher and a .gitignore instead and registers projectStdioEntry() in
 * <project>/.mcp.json, leaving dependencies to the server's first start.
 *
 * @param {string} name - Server folder name
 * @param {import('../component-defs.js').ServerDef} serverDef - Parsed server YAML definition
 * @param {string} repoRoot - Absolute path to the repository root
 * @param {import('./base.js').Log} [log] - Where progress lines go (default `console.log`)
 * @returns {Array<{path: string, hash: string}>} Manifest entries
 */
function installMcpStdio(name, serverDef, repoRoot, log = console.log) {
  const installed = [];
  const serverSrcDir = join(repoRoot, 'servers', name);
  const serverTargetDir = join(TARGETS.servers, name);

  // Collect runtime files (exclude tests/ and .test.js files)
  const allFiles = collectFiles(serverSrcDir);
  const runtimeFiles = allFiles.filter(
    (f) => !f.startsWith('tests/') && !f.startsWith('node_modules/') && !f.endsWith('.test.js'),
  );

  // Copy runtime files to target
  for (const relPath of runtimeFiles) {
    const src = join(serverSrcDir, relPath);
    const targetPath = join(serverTargetDir, relPath);
    const content = readFileSync(src);
    writeToTarget(targetPath, content);
    installed.push({ path: targetPath, hash: hashContent(content) });
  }

  if (isProjectScope) {
    // Committed without node_modules: the launcher installs dependencies on the
    // server's first start (see mcp-launch/aif-launch.mjs for why not SessionStart).
    for (const [file, content] of [
      [MCP_LAUNCHER_FILE, readFileSync(MCP_LAUNCHER_SRC, 'utf8')],
      ['.gitignore', 'node_modules/\n.aif-install.lock\n'],
    ]) {
      const targetPath = join(serverTargetDir, file);
      writeToTarget(targetPath, content);
      installed.push({ path: targetPath, hash: hashContent(content) });
    }
    mergeMcpSettings(name, projectStdioEntry(name));
    log(`  ✓ server: ${name} (mcp/stdio, dependencies install on first start)`);
    return installed;
  }

  // Run npm install in the target directory if package.json exists
  const targetPkgJson = join(serverTargetDir, 'package.json');
  if (existsSync(targetPkgJson)) {
    try {
      execSync('npm install --omit=dev', { cwd: serverTargetDir, stdio: 'pipe' });
    } catch (err) {
      console.error(`  ✗ npm install failed for server "${name}": ${err.message}`);
      return installed;
    }
  }

  // Register in ~/.claude.json
  const entryPoint = join(serverTargetDir, 'index.js');
  const mcpEntry = {
    command: 'node',
    args: [entryPoint],
  };
  mergeMcpSettings(name, mcpEntry);

  log(`  ✓ server: ${name} (mcp/stdio)`);
  return installed;
}

/**
 * Install an MCP server with HTTP transport for Claude Code.
 * No files to copy — just registers the server URL (user scope) in ~/.claude.json.
 *
 * @param {string} name - Server folder name
 * @param {import('../component-defs.js').ServerDef} serverDef - Parsed server YAML definition
 * @param {string} _repoRoot - Unused
 * @param {import('./base.js').Log} [log] - Where progress lines go (default `console.log`)
 * @returns {Array<{path: string, hash: string}>|false} Manifest entries, or false when it failed before writing anything
 */
function installMcpHttp(name, serverDef, _repoRoot, log = console.log) {
  const installed = [];

  if (!serverDef.url) {
    console.error(`  ✗ server "${name}" has transport: http but no url field`);
    return false;
  }

  const mcpEntry = {
    type: 'http',
    url: serverDef.url,
  };

  if (serverDef.headers) {
    // Passed through unresolved, matching kiro.js's installMcpHttp:
    // Claude Code itself expands "${VAR_NAME}" placeholders from its own
    // process environment at connect time (confirmed live — see
    // docs/plans/secrets-resolution-plan.md's Key Findings), so no
    // secret value needs to be present during `aif install`, and none is
    // ever written into ~/.claude.json.
    mcpEntry.headers = serverDef.headers;
  }

  mergeMcpSettings(name, mcpEntry);

  log(`  ✓ server: ${name} (mcp/http)`);
  return installed;
}

/**
 * Read, merge, and write an entry into the MCP settings file.
 * Creates the file if it doesn't exist. Preserves any other top-level keys
 * already present in the file (e.g. Claude Code's own config state).
 *
 * @param {string} serverName - Key for the mcpServers object
 * @param {object} entry - The server config entry to merge
 */
function mergeMcpSettings(serverName, entry) {
  let settings = { mcpServers: {} };

  if (existsSync(TARGETS.mcpSettings)) {
    try {
      const content = readFileSync(TARGETS.mcpSettings, 'utf8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') {
        settings = parsed;
        if (!settings.mcpServers) settings.mcpServers = {};
      }
    } catch {
      // Corrupted file — overwrite
    }
  }

  settings.mcpServers[serverName] = entry;
  const output = JSON.stringify(settings, null, 2);
  writeToTarget(TARGETS.mcpSettings, output);
}

/**
 * Remove a server entry from the MCP settings file.
 *
 * @param {string} serverName - Key to remove from mcpServers
 */
export function removeMcpSetting(serverName) {
  if (!existsSync(TARGETS.mcpSettings)) return;

  try {
    const content = readFileSync(TARGETS.mcpSettings, 'utf8');
    const settings = JSON.parse(content);
    if (settings && settings.mcpServers) {
      delete settings.mcpServers[serverName];
      const output = JSON.stringify(settings, null, 2);
      writeToTarget(TARGETS.mcpSettings, output);
    }
  } catch {
    // If we can't parse it, leave it alone
  }
}

/**
 * MCP protocol installer — dispatches by transport type.
 *
 * @param {string} name - Server folder name
 * @param {import('../component-defs.js').ServerDef} serverDef - Parsed server YAML
 * @param {string} repoRoot - Repo root path
 * @param {import('./base.js').Log} [log] - Where progress lines go (default `console.log`)
 * @returns {Array<{path: string, hash: string}>|null|false} Manifest entries, null when skipped, false when it failed
 */
function installMcpServer(name, serverDef, repoRoot, log = console.log) {
  const transport = serverDef.transport || 'stdio';
  switch (transport) {
    case 'stdio':
      return installMcpStdio(name, serverDef, repoRoot, log);
    case 'http':
      return installMcpHttp(name, serverDef, repoRoot, log);
    default:
      console.error(`  ✗ server "${name}" has unsupported MCP transport: ${transport}`);
      return false;
  }
}

// --- Create adapter instance ---

const adapter = createAdapter({
  harness: 'claude',
  targets: TARGETS,
  toolMap: TOOL_MAP,
  transformAgent,
  transformSteering,
  agentExt: '.md',
  steeringDir: 'rules',
  getSkillSources,
  serverInstallers: {
    mcp: installMcpServer,
  },
  detectSharedResource,
  sharedResourceInstallers: {
    [BLOCK_COMMAND_RESOURCE]: installBlockCommandResource,
    [TOOL_GUARD_RESOURCE]: installToolGuardResource,
  },
});

// --- Re-export adapter install methods and shared utilities ---

export const installAgents = adapter.installAgents;
export const installSteering = adapter.installSteering;
export const installSkills = adapter.installSkills;
export const installServers = adapter.installServers;
export const installSharedResources = adapter.installSharedResources;
export const installStandards = adapter.installStandards;
export { parseFrontmatter } from '../file-utils.js';
