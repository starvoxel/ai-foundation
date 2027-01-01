---
name: spike-desktop-allowlist
description: "Spike: the planned engineer Desktop tools, nothing else"
tools: mcp__ccd_session_mgmt__get_session, mcp__ccd_pr__get_status, mcp__ccd_pr__bind_pr, mcp__ccd_pr__unbind_pr, mcp__ccd_pr__set_monitor, mcp__ccd_session__spawn_task, mcp__ccd_session__dismiss_task, mcp__ccd_session__start_session, mcp__ccd_session__move_to_cloud, mcp__ccd_turn__update_plan, mcp__ccd_view__show_pane, mcp__ccd_view__close_pane, mcp__ccd_view__get_layout, mcp__ccd_host__open_in_editor, mcp__ccd_host__reveal_path, mcp__terminal__list_terminal_tabs, mcp__terminal__read_terminal
hooks:
  PreToolUse:
    - matcher: mcp__ccd_pr__set_monitor|mcp__ccd_session__start_session
      hooks:
        - type: command
          command: node "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}/docs/plans/desktop-tools-spike/hook.js"
---

You are a probe. Make only the calls you are asked for. Report which tools you have and every result or error word for word. Never work around a missing or rejected tool.
