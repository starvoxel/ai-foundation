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

Behavior cited as observed comes from the [spike results](../research/desktop-tools-spike.md): one local Windows session in `auto` mode, probing through subagents.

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

| Group             | Tier    | Desktop tools                                                                                                                                                                                                                                                                                       |
| ----------------- | ------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app_layout`      | T1      | `ccd_sidebar` (all), `ccd_window` `close_split`, `get_window_layout`, `set_sidebar_collapsed`, `ccd_view` `set_transcript_view`                                                                                                                                                                     |
| `app_widgets`     | T1      | `visualize` (all), `ccd_session` `read_app_message`, `read_widget_context`                                                                                                                                                                                                                          |
| `app_info`        | T2      | `get_usage`, `get_storage_usage`, `session_connectors_status`, `get_settings`, `list_start_targets`, `mcp-registry` (all)                                                                                                                                                                           |
| `session_control` | T3      | `ccd_session_mgmt` `list_sessions`, `list_events`, `search_session_transcripts`, `export_transcript`, `send_message`, `stop_session`, `set_session_title`, `set_session_model`, `set_session_effort`, `set_session_fast_mode`, `set_session_output_style`; `hand_off_to_session`, `open_session_in` |
| `repo_scope`      | T4      | `ccd_directory` (all)                                                                                                                                                                                                                                                                               |
| `app_settings`    | T4      | `set_setting`, `set_session_permission_mode`, `set_session_connector_enabled`, `reconnect_session_connector`                                                                                                                                                                                        |
| `terminal_run`    | T4      | `open_terminal_tab`, `run_in_terminal`, `stop_terminal_tab`                                                                                                                                                                                                                                         |
| `browser`         | T4, web | `Claude_Browser`, `claude-in-chrome` (all)                                                                                                                                                                                                                                                          |
| `computer_use`    | T4, web | `computer-use` (all)                                                                                                                                                                                                                                                                                |
| `routines`        | T5      | `scheduled-tasks` (all)                                                                                                                                                                                                                                                                             |
| `pr_automation`   | T5      | `set_auto_merge`                                                                                                                                                                                                                                                                                    |
| `session_cleanup` | T5      | delete, archive, unarchive, clear, detach; `clean_up_worktrees`, `discard_kept_worktree`, `request_keep_awake`, `set_remote_control`                                                                                                                                                                |

The web-access test in `tests/validation/agent-tool-sets.test.js` extends to `browser`, which only the researcher could ever hold, and to `computer_use`, which no agent may hold: it amounts to shell access.

### Rules for `engineer` (in its prompt)

- `start_session`: propose only (`initiation: "own_initiative"`, no `proposal_id`), and never set a permission mode. The human starts it from the card
- `set_monitor`: only on a PR the session opened or the human named, pass `address_comments` equal to `auto_fix`, and never pass `auto_archive_on_close`, so the human's Desktop setting decides
- `bind_pr`: only a PR the session opened or the human asked to track. `unbind_pr`: only when the human asks to remove that PR
- `read_terminal`: only when the human asks, and never repeat or store a secret it shows
- `move_to_cloud`: only when the human asks. It archives this session and leaves gitignored files behind (in a worktree it can delete them), so say so and confirm the push before calling. The cloud session may lack `ai-git` credentials. Commit and push with `ai-git` first, then pass `skip_push: true`. If `auto` mode blocks the call, report it and wait for the human's explicit permission
- `run_in_terminal` stays ungranted because the `git`/`gh` block only covers `Bash`

### Availability

- Local sessions have no `spawn_task`; proposals go through `start_session`. Cloud sessions do have it, so `task_proposal` keeps both tools
- `dismiss_task` withdraws only a proposal the human has not started
- Agents need no `ToolSearch` for these tools
- A subagent cannot call `update_plan`. Whether `engineer` as the main agent can is checked in milestone 3

## Milestones

### 1. Spike in a local Desktop session (done)

- Result: [`desktop-tools-spike.md`](../research/desktop-tools-spike.md)
- The spike agents, hook and runbook are deleted, and `"agent": "engineer"` is restored in `.claude/settings.json`

### 2. Groups and adapter

- Does: add the groups to `lib/constants.js`, `TOOL_MAP` and Kiro's unsupported list; update `05_02_harness_adapters.md` and the tiers doc
- Acceptance criteria: every tool in the brief's observed table maps from exactly one group; Kiro installs report the drop and do not fail; the web-access test covers `browser` and `computer_use`
- Verified by: unit and validation tests, including an exact-membership test per group

### 3. Grants and guard

- Does: update the three agents and their versions, add the engineer rules, and have the Claude adapter install a `PreToolUse` guard on agents granted `session_start` or `pr_follow_through`. The guard is its own script, not the Bash command block, which allows the call on an internal error. It:
  - allows `start_session` only with `initiation: "own_initiative"` and no parameters beyond `title`, `prompt`, `background`, `name` and `use_worktree: true`
  - rejects `set_monitor` with `auto_archive_on_close`
  - exits 2 on any internal error
- Acceptance criteria: resolved tool sets match the "Granted" table; the guard rejects `user_asked`, `offer`, any other parameter, `auto_archive_on_close`, bad JSON and missing `tool_input`, printing why; it allows a proposal and a `set_monitor` call without that parameter
- Verified by: tool-set tests, guard unit tests, and, in the human's local session with `engineer` as the main agent: one rejected `start_session` call, one rejected `set_monitor` call, one proposal that shows a card, and one `update_plan` try (if unavailable, remove its grant)
- If the guard does not fire for the main agent, stop and revise the plan: `session_start` and `set_monitor` are not granted without it

## Requirements

- Security: no grant beyond "Granted"; web groups stay researcher-only; the guard fails closed on input it cannot read. Residual risk: a guard that cannot launch (no `node`, unresolved path) does not block
- Logging: the hook prints why it rejected a call

## Open questions

- The Claude adapter ignores `approved_tools`, so this change cannot force an approval prompt. No prompt was observed in `auto` mode where the human was asked; Desktop's tool descriptions say `bind_pr`, `unbind_pr`, `set_monitor` and `move_to_cloud` prompt in default mode and say nothing for `read_terminal`. Is that enough? (human)
