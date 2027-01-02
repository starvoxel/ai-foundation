/**
 * Permission rules installed with the guard. They cover every agent in the
 * scope, the human's plain sessions included. Kept beside the script so a rule
 * change makes an installed guard stale.
 *
 * Plan: docs/plans/desktop-tools.md, "Settings rules"
 */

export const SETTINGS_RULES = {
  ask: [
    'mcp__terminal__run_in_terminal',
    'mcp__ccd_session__move_to_cloud',
    'mcp__ccd_session_mgmt__delete_session',
    'mcp__ccd_session_mgmt__clear_session',
    'mcp__ccd_host__discard_kept_worktree',
    'mcp__ccd_session_mgmt__set_remote_control',
    'mcp__ccd_session_mgmt__set_session_permission_mode',
    'mcp__ccd_settings__set_setting',
    'mcp__claude-code-remote__create_session',
    'mcp__claude-code-remote__create_trigger',
    'mcp__claude-code-remote__delete_trigger',
  ],
  deny: ['mcp__ccd_pr__set_auto_merge'],
};
