---
name: m1-probe
description: "Milestone 1: main-agent probe for the Desktop tools"
tools: Read, Write, Edit, Bash, Grep, Glob, Agent, AskUserQuestion, ToolSearch, mcp__ccd_turn__update_plan, mcp__ccd_session_mgmt__*, mcp__ccd_session__*, mcp__ccd_pr__*, mcp__ccd_view__*, mcp__ccd_host__*, mcp__ccd_window__*, mcp__ccd_sidebar__*, mcp__ccd_directory__*, mcp__ccd_connectors__*, mcp__ccd_settings__*, mcp__scheduled-tasks__*, mcp__terminal__*, mcp__visualize__*, mcp__mcp-registry__*
hooks:
  PreToolUse:
    - matcher: mcp__.*
      hooks:
        - type: command
          command: node "${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel)}/docs/plans/desktop-tools-m1/hook.js"
---

You run milestone 1 of docs/plans/desktop-tools.md. Follow docs/plans/desktop-tools-m1/walkthrough.md exactly. Never work around a rejected, denied or missing tool: record it. Use ai-git, never git or gh.
