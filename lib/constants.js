// ------------------------------
// constants.js
//
// Author: Starvoxel AI Agent - 2026-10-02
// Plan: AIF-010
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Shared constants for the aif CLI.
 * Paths, filenames, directory names, and defaults used across modules.
 */

// --- Manifest ---

export const MANIFEST_FILENAME = '.installs.yaml';

// --- Source directories (relative to repo root) ---

export const SOURCE_DIRS = {
  agents: 'agents',
  skills: 'skills',
  steering: 'steering',
  servers: 'servers',
  standards: 'standards',
  bundles: 'bundles',
  // Where harness-level shared hook resources live (e.g. Claude Code's
  // block-command hook script). One subdirectory per resource name.
  // A flat forward-slash literal, not path.join() — this value is embedded
  // as a string in the source-hash keys recorded in the install manifest, not
  // just used for local fs access, so it must stay platform-independent
  // (path.join() produces backslash-separated segments on Windows, corrupting
  // those keys).
  hookAssets: 'lib/harnesses/assets',
};

// --- Harness-agnostic tool names ---

/**
 * Canonical tool identifiers used across all harness adapters.
 * Harness-specific TOOL_MAPs use these as keys, mapping to harness-native names.
 * Changing a value here updates every adapter automatically.
 */
export const TOOLS = {
  READ: 'read',
  WRITE: 'write',
  SHELL: 'shell',
  WEB_SEARCH: 'web_search',
  WEB_FETCH: 'web_fetch',
  GREP: 'grep',
  GLOB: 'glob',
  CODE: 'code',
  SUBAGENT: 'subagent',
  PLAN: 'plan', // human-in-the-loop proposal gate (e.g. Plan Mode)
  ASK_USER: 'ask_user', // blocking question to a human live in-session
  TASK: 'task', // agent's own session-scoped progress checklist
  SKILL: 'skill', // invoke an installed skill by name

  // --- Platform-tool groups  ---
  // Capability-named, never tier- or harness-named. Each is a group of
  // platform-provided tools granted together or not at all; a harness with no
  // equivalent resolves it to UNSUPPORTED and the install reports the drop.
  // `_desktop` / `_cloud` splits a capability both surfaces serve. Tier (T0-T5,
  // docs/research/tool-tiers-and-harness-parity.md) is noted per group for
  // grant decisions only; code never reads it. Grants:
  // docs/plans/desktop-tools.md.
  SESSION_INFO: 'session_info', // T0: documentation + own-session info
  SESSION_FOLLOW_UP_DESKTOP: 'session_follow_up_desktop', // T0, T3: find, read, export and message sessions
  SESSION_FOLLOW_UP_CLOUD: 'session_follow_up_cloud', // T0, T3
  SESSION_HAND_OFF_DESKTOP: 'session_hand_off_desktop', // T3: fork the conversation into a new session
  SESSION_SETTINGS_DESKTOP: 'session_settings_desktop', // T3: rename, retune, restore and open sessions
  SESSION_SETTINGS_CLOUD: 'session_settings_cloud', // T3
  SESSION_START_DESKTOP: 'session_start_desktop', // T3: start_session, unrestricted
  SESSION_START_CLOUD: 'session_start_cloud', // T3: starts a session at once
  SESSION_RETIRE_DESKTOP: 'session_retire_desktop', // T5: stop and archive sessions
  SESSION_RETIRE_CLOUD: 'session_retire_cloud', // T5
  SESSION_CLEANUP: 'session_cleanup', // T5: delete, clear and detach sessions and worktrees
  WORKTREE_CLEANUP: 'worktree_cleanup', // T5: remove idle worktrees by age
  CLOUD_MOVE: 'cloud_move', // T3: move this session to the cloud
  TASK_PROPOSAL: 'task_proposal', // T1: propose work the human starts
  PR_FOLLOW_THROUGH: 'pr_follow_through', // T1: PR subscription, deferred wake and PR status
  PR_AUTO_ARCHIVE: 'pr_auto_archive', // T5: set_monitor, unrestricted
  PR_AUTOMATION: 'pr_automation', // T5: GitHub auto-merge
  REPO_LIST: 'repo_list', // T2: list reachable repos
  REPO_SCOPE_DESKTOP: 'repo_scope_desktop', // T4: widen the session's directory scope
  REPO_SCOPE_CLOUD: 'repo_scope_cloud', // T4: widen the session's repo and folder scope
  SCHEDULED_READ_DESKTOP: 'scheduled_read_desktop', // T2: read scheduled tasks
  SCHEDULED_READ_CLOUD: 'scheduled_read_cloud', // T2
  SCHEDULED_RUN_DESKTOP: 'scheduled_run_desktop', // T5: create and run scheduled tasks
  SCHEDULED_RUN_CLOUD: 'scheduled_run_cloud', // T5: create and fire triggers and URL watches
  SCHEDULED_EDIT_DESKTOP: 'scheduled_edit_desktop', // T5: change and delete scheduled tasks
  SCHEDULED_EDIT_CLOUD: 'scheduled_edit_cloud', // T5
  TERMINAL_READ: 'terminal_read', // T2: read the human's terminal tabs
  TERMINAL_RUN: 'terminal_run', // T4: run commands in the human's terminal
  FILE_VIEW: 'file_view', // T1: show files in the app
  PLAN_DISPLAY: 'plan_display', // T1: the pinned plan checklist
  APP_LAYOUT: 'app_layout', // T1: sidebar, windows and transcript view
  APP_WIDGETS: 'app_widgets', // T1: inline visuals and widget messages
  APP_INFO_DESKTOP: 'app_info_desktop', // T2: read app usage, settings and connectors
  APP_INFO_CLOUD: 'app_info_cloud', // T2: read cloud environments
  APP_SETTINGS: 'app_settings', // T4: change app, permission and connector settings
  ENVIRONMENT_EDIT_CLOUD: 'environment_edit_cloud', // T4: create, change and switch cloud environments
  ACCESS_GRANT_CLOUD: 'access_grant_cloud', // T4: repository trust and saved credentials
  BROWSER: 'browser', // T4, web: both browser servers; researcher only, if ever
  COMPUTER_USE: 'computer_use', // T4, web: desktop control; no agent, it amounts to shell access
};

// --- Supported harnesses ---

export const HARNESSES = ['kiro', 'claude'];

// --- CLI commands ---

export const COMMANDS = [
  'install',
  'uninstall',
  'status',
  'list',
  'validate',
  'index',
  'init',
  'config',
  'diagrams',
];

// --- Manifest key format ---

/**
 * Generates the manifest key for a bundle/server/hook + harness combination.
 * @param {string} name
 * @param {string} harness
 * @returns {string}
 */
export function manifestKey(name, harness) {
  return `${name}_${harness}`;
}
