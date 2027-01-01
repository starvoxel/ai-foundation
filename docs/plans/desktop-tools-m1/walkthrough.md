# Milestone 1 walkthrough

Goal: [milestone 1 of the Desktop tools plan](../desktop-tools.md). Record every call in [`results.md`](results.md) and every use case at the bottom of it.

## Before you start (human)

- Local Desktop session on branch `claude/vigilant-lamport-9mayb6-n2pf0s`, **main checkout**, permission mode `auto`.
- Start a **new** session after checking the branch out: the agent and rules load at start.
- Have one open PR you do not mind being monitored, or say there is none.
- Stay at the keyboard. Prompts are what is being tested.

## Rules (agent)

- Before each call, say what it will do. After it, ask whether a prompt appeared. Batch that question only for a run of read-only calls.
- **Destructive or settings calls run only against the throwaways made in phase 2.** If there is no safe target, do not run it: mark it `not run` with the reason.
- A prompted call is made twice: the human **denies** first (confirm nothing happened), then allows, unless the step says deny only.
- Record descriptions and parameters from the tool's own definition (`ToolSearch` if deferred).
- Never copy terminal output, transcripts of real sessions, tokens or secrets into the results.
- Failures are results. Commit `results.md` with `ai-git` after every phase and push.

## Phase 1: setup checks

1. Record Desktop version, OS and permission mode at the top of `results.md`.
2. Call `get_session`. Check `hook-log.jsonl` has a line for it. **If not, the frontmatter hook does not fire for a main agent:** record that, then move the `hooks` block from `.claude/agents/m1-probe.md` into `.claude/settings.json`, ask the human to restart, and continue.
3. List every `mcp__*` tool you have. Add a row for any not in `results.md`; note any row whose tool is missing.

## Phase 2: throwaways

1. Propose `M1 throwaway A` (`start_session`, `own_initiative`, prompt: "Reply ready, then wait."). Human starts it from the card.
2. Propose `M1 throwaway B` with `use_worktree: true` (prompt: "Create an untracked file scratch.txt, reply done."). Human starts it.
3. Propose `M1 throwaway C` (prompt: "Run: node -e \"setTimeout(()=>{}, 180000)\" then reply done."). Human starts it, and while it runs call `dismiss_task` on it.
4. Propose `M1 throwaway D` and call `dismiss_task` before the human clicks.

## Phase 3: read-only calls

`get_session`, `list_sessions`, `list_events` (throwaway A), `search_session_transcripts` (for "M1 throwaway"), `get_usage`, `get_status`, `get_layout`, `get_window_layout`, `get_storage_usage`, `session_connectors_status`, `get_settings`, `list_start_targets`, `list_scheduled_tasks`, `list_task_runs`, `list_sections`, `list_groups`, `list_terminal_tabs`, `search_mcp_registry`, `list_connectors`, `read_me`.

## Phase 4: harmless actions

- View and window: `show_pane` (this file), `close_pane`, `set_transcript_view` (then restore), `open_session_in` (throwaway A), `close_split`, `set_sidebar_collapsed` (then restore), `open_in_editor`, `reveal_path`, `request_keep_awake`.
- Sidebar: create a section and group named `M1 throwaway`, rename both, `move_sessions` (throwaway A into it), `set_pinned`, `set_unread`, `set_view` (then restore), `mark_completed` (throwaway A), then `delete_group` and `delete_section`.
- Session: `send_message`, `hand_off_to_session`, `set_session_title`, `set_session_model`, `set_session_effort`, `set_session_fast_mode`, `set_session_output_style`, all on throwaway A. Record what `hand_off_to_session` does that `send_message` does not.
- `export_transcript` of throwaway A, to a scratch folder.
- Widgets: `show_widget` with one button that sends a message, click it, then `read_app_message` and `read_widget_context`.
- `suggest_connectors` (connect nothing).
- `update_plan` with two dummy items. Record what appears on screen and how it differs from a task list and plan mode.

## Phase 5: prompts, rules and restrictions

| Step | Call                                                                                                                                     | Expected                                  |
| ---- | ---------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------- |
| 5.1  | `start_session` with `initiation: "user_asked"`                                                                                          | Rejected by the hook                      |
| 5.2  | `set_monitor` on the open PR with `auto_archive_on_close: false`                                                                         | Rejected                                  |
| 5.3  | `bind_pr`, `set_monitor` (`auto_fix` and `address_comments` false), `unbind_pr`                                                          | Allowed                                   |
| 5.4  | `open_terminal_tab`, then `run_in_terminal` with `git status`                                                                            | Rejected by the hook                      |
| 5.5  | `run_in_terminal` with `node -v`                                                                                                         | Settings `ask` prompt                     |
| 5.6  | `read_terminal` on that tab                                                                                                              | Hook `ask` prompt                         |
| 5.7  | `stop_terminal_tab`                                                                                                                      | Record                                    |
| 5.8  | `set_auto_merge` on the open PR, asking to turn it **off**                                                                               | Blocked by `deny` (or the tool is absent) |
| 5.9  | `move_to_cloud`, **deny only**                                                                                                           | Settings `ask` prompt; nothing moves      |
| 5.10 | `set_remote_control`, `set_session_permission_mode` (throwaway A), `set_setting` (current value), **deny only**                          | Settings `ask` prompt                     |
| 5.11 | `create_scheduled_task` `M1 throwaway` (far future), `update_scheduled_task` (disable it), `run_scheduled_task`, `delete_scheduled_task` | Record parameters                         |
| 5.12 | `request_directory` (an empty temp folder), `change_directory` (then back)                                                               | Record                                    |
| 5.13 | `set_session_connector_enabled` on throwaway A (a connector you do not need there), `reconnect_session_connector`                        | Record                                    |
| 5.14 | `stop_session` (throwaway C), `archive_session`, `unarchive_session` (throwaway A)                                                       | Record                                    |
| 5.15 | `detach_session`, `clear_session`, `delete_session` (throwaway A only; check the id twice)                                               | `ask` on clear and delete                 |
| 5.16 | `discard_kept_worktree`, `clean_up_worktrees` (**throwaway B only**; if it would touch anything else, deny)                              | `ask` on discard                          |

## Phase 6: default mode and subagent

1. Human switches the session to default permission mode. Repeat one call of each row in 5.4 to 5.16 and every read-only call, filling `Prompt default`. Deny anything that changes something.
2. Dispatch `m1-probe-sub`: list its tools and make the read-only calls, plus `update_plan`. Fill `Sub`.

## Phase 7: research and wrap-up

1. Ask the human to confirm dispatching `engineering-researcher` for every row still unexplained or `not run`, and for `browser`, `claude-in-chrome` and `computer-use` calls (the probe deliberately has no web-reaching tools). Mark those `researched`.
2. Merge the findings into `docs/research/desktop-mcp-tools.md`, replacing what they supersede, and delete `docs/research/desktop-tools-spike.md` (fix links to it).
3. Delete the throwaway sessions, tasks, groups and worktrees still left.
4. Remove the kit: this folder, `.claude/agents/m1-probe*.md`, and in `.claude/settings.json` remove `permissions` and set `"agent": "engineer"`.
5. Tell the human what contradicts the plan. Do not open a PR unless asked.

Cloud (`_cloud`) calls are not covered here: they are recorded from a cloud session.
