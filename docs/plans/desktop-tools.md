# Plan: Claude Code Desktop tools

| Field       | Value      |
| ----------- | ---------- |
| Status      | Draft      |
| Approved by | Pending    |
| Created     | 2027-01-01 |

## Goal

Add every Desktop built-in tool observed in [`docs/research/desktop-mcp-tools.md`](../research/desktop-mcp-tools.md) to the tool vocabulary, and grant only the agreed few.

## Scope

- In: generic tool groups, Claude mappings (Kiro: unsupported), agent grants, a guard on `start_session`, tests and docs
- Out: Claude Docs and `claude-artifacts` (not Desktop tools), Kiro equivalents, web-access rule changes

## Approach

Groups are named for a capability and reuse an existing group where it matches. Tiers are from [`tool-tiers-and-harness-parity.md`](../research/tool-tiers-and-harness-parity.md), extended here to Desktop.

### Granted

| Group               | Tier   | Desktop tools added                                                                            | Held by                        |
| ------------------- | ------ | ---------------------------------------------------------------------------------------------- | ------------------------------ |
| `session_info`      | T0     | `ccd_session_mgmt` `get_session`                                                               | engineer, reviewer, researcher |
| `pr_follow_through` | T0, T1 | `ccd_pr` `get_status`, `bind_pr`, `unbind_pr`, `set_monitor`                                   | engineer                       |
| `task_proposal`     | T1     | `spawn_task`, `dismiss_task`                                                                   | engineer                       |
| `plan_display`      | T1     | `ccd_turn` `update_plan`                                                                       | engineer                       |
| `file_view`         | T1     | `ccd_view` `show_pane`, `close_pane`, `get_layout`; `ccd_host` `open_in_editor`, `reveal_path` | engineer                       |
| `terminal_read`     | T2     | `terminal` `list_terminal_tabs`, `read_terminal`                                               | engineer                       |
| `session_start`     | T3     | `start_session`                                                                                | engineer                       |
| `cloud_move`        | T3     | `move_to_cloud`                                                                                | engineer                       |

### Defined, granted to no agent

| Group             | Tier    | Desktop tools                                                                                                                        |
| ----------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| `app_layout`      | T1      | `ccd_sidebar` (all), `ccd_window` `close_split`, `get_window_layout`, `set_sidebar_collapsed`, `ccd_view` `set_transcript_view`      |
| `app_widgets`     | T1      | `visualize` (all), `ccd_session` `read_app_message`, `read_widget_context`                                                           |
| `app_info`        | T2      | `get_usage`, `get_storage_usage`, `session_connectors_status`, `get_settings`, `list_start_targets`, `mcp-registry` (all)            |
| `session_control` | T3      | remaining `ccd_session_mgmt` read, message, stop and title/model/effort/style tools; `hand_off_to_session`, `open_session_in`        |
| `repo_scope`      | T4      | `ccd_directory` (all)                                                                                                                |
| `app_settings`    | T4      | `set_setting`, `set_session_permission_mode`, `set_session_connector_enabled`, `reconnect_session_connector`                         |
| `terminal_run`    | T4      | `open_terminal_tab`, `run_in_terminal`, `stop_terminal_tab`                                                                          |
| `browser`         | T4, web | `Claude_Browser`, `claude-in-chrome` (all)                                                                                           |
| `computer_use`    | T4, web | `computer-use` (all)                                                                                                                 |
| `routines`        | T5      | `scheduled-tasks` (all)                                                                                                              |
| `pr_automation`   | T5      | `set_auto_merge`                                                                                                                     |
| `session_cleanup` | T5      | delete, archive, unarchive, clear, detach; `clean_up_worktrees`, `discard_kept_worktree`, `request_keep_awake`, `set_remote_control` |

The web-access test in `tests/validation/agent-tool-sets.test.js` extends to `browser` and `computer_use`, so only the researcher could ever hold them.

### Rules for `engineer` (in its prompt)

- `start_session`: propose only, and never set a permission mode
- `set_monitor`: only on a PR the session opened or the human named, and never pass `auto_archive_on_close`, so the human's Desktop setting decides
- `move_to_cloud`: only when the human asks; commit and push with `ai-git` first, then skip its own push
- `run_in_terminal` stays ungranted because the `git`/`gh` block only covers `Bash`

## Milestones

### 1. Spike in a local Desktop session (needs the human, before approval)

- Does: the human runs [`desktop-tools-spike/runbook.md`](desktop-tools-spike/runbook.md); the plan is then revised from its results
- Acceptance criteria: results record whether an allowlisted agent can call the tools (with or without `ToolSearch`), whether a wildcard works, whether a hook can reject an MCP call, which calls prompt for approval, and the `start_session` and `set_monitor` schemas
- Verified by: the committed `results.md`
- Cleanup: the `spike-desktop-*` agents and the spike folder are deleted, and `"agent": "engineer"` is restored in `.claude/settings.json`, before the first PR

### 2. Groups and adapter

- Does: add the groups to `lib/constants.js`, `TOOL_MAP` and Kiro's unsupported list; update `05_02_harness_adapters.md` and the tiers doc
- Acceptance criteria: every tool in the brief's observed table maps from exactly one group; Kiro installs report the drop and do not fail
- Verified by: unit and validation tests, including an exact-membership test per group

### 3. Grants and guard

- Does: update the three agents and their versions, add the engineer rules, and add a `PreToolUse` hook that rejects a `start_session` call that starts work or sets a permission mode, and a `set_monitor` call that passes `auto_archive_on_close`
- Acceptance criteria: resolved tool sets match the "Granted" table; the hook rejects all three cases, and allows a proposal and a `set_monitor` call without that parameter
- Verified by: tool-set tests, hook unit tests, and, in the human's local session, one proposal and one `set_monitor` call that leaves the Desktop auto-archive setting unchanged

## Requirements

- Security: no grant beyond "Granted"; web groups stay researcher-only; the hook fails closed on input it cannot read
- Logging: the hook prints why it rejected a call

## Open questions

- The Claude adapter ignores `approved_tools`, so this change cannot force an approval prompt for `read_terminal` or `move_to_cloud`. Is Desktop's own prompting enough, as milestone 1 finds it? (human)
- If `start_session` parameters cannot separate proposing from starting, should `engineer` still hold it? (human, after milestone 1)
