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

Behavior cited as observed comes from the [spike results](desktop-tools-spike/results.md): one local Windows session in `auto` mode, probing through subagents.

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

- `start_session`: propose only (`initiation: "own_initiative"`, no `proposal_id`), and never set a permission mode. The human starts it from the card
- `set_monitor`: only on a PR the session opened or the human named, pass `address_comments` equal to `auto_fix`, and never pass `auto_archive_on_close`, so the human's Desktop setting decides
- `move_to_cloud`: only when the human asks; commit and push with `ai-git` first, then pass `skip_push: true`. If `auto` mode blocks the call, report it and wait for the human's explicit permission
- `run_in_terminal` stays ungranted because the `git`/`gh` block only covers `Bash`

### Availability

- Local sessions have no `spawn_task`; proposals go through `start_session`. Cloud sessions do have it, so `task_proposal` keeps both tools
- `dismiss_task` withdraws only a proposal the human has not started
- Agents need no `ToolSearch` for these tools
- A subagent cannot call `update_plan`. Whether `engineer` as the main agent can is checked in milestone 3

## Milestones

### 1. Spike in a local Desktop session (done)

- Result: [`desktop-tools-spike/results.md`](desktop-tools-spike/results.md)
- Cleanup still due before the first PR: delete the `spike-desktop-*` agents and the spike folder (keeping `results.md` as `docs/research/desktop-tools-spike.md` and updating the links here), and restore `"agent": "engineer"` in `.claude/settings.json`

### 2. Groups and adapter

- Does: add the groups to `lib/constants.js`, `TOOL_MAP` and Kiro's unsupported list; update `05_02_harness_adapters.md` and the tiers doc
- Acceptance criteria: every tool in the brief's observed table maps from exactly one group; Kiro installs report the drop and do not fail
- Verified by: unit and validation tests, including an exact-membership test per group

### 3. Grants and guard

- Does: update the three agents and their versions, add the engineer rules, and have the Claude adapter install a `PreToolUse` guard, beside the Bash command block, on any agent granted these tools. It allows `start_session` only with `initiation: "own_initiative"`, no `proposal_id` and no `permission_mode`, and rejects `set_monitor` with `auto_archive_on_close`
- Acceptance criteria: resolved tool sets match the "Granted" table; the hook rejects `user_asked`, `offer`, `proposal_id`, `permission_mode` and `auto_archive_on_close`, and allows a proposal and a `set_monitor` call without that parameter
- Verified by: tool-set tests, hook unit tests, and, in the human's local session with `engineer` as the main agent: the hook rejects a `set_monitor` call with that parameter, one proposal shows a card, and `update_plan` is tried (if unavailable, remove its grant)

## Requirements

- Security: no grant beyond "Granted"; web groups stay researcher-only; the hook fails closed on input it cannot read
- Logging: the hook prints why it rejected a call

## Open questions

- The Claude adapter ignores `approved_tools`, so this change cannot force an approval prompt. No call prompted in `auto` mode; Desktop's tool descriptions say `bind_pr`, `unbind_pr`, `set_monitor` and `move_to_cloud` prompt in default mode and say nothing for `read_terminal`. Is that enough? (human)
