# Milestone 1 records

One row per call, filled as the walkthrough runs. Values: Prompt = `yes`, `no` or `not run`. Main / Sub = `yes` if callable. Source = `tested` or `researched`.

Environment: Desktop 20.12914.0.0 (Claude Code 2.1.358), Windows 10 Home 10.0.19045, permission mode `auto`, Remote Control on. All `mcp__*` tools available to `m1-probe` have a row below; only `set_auto_merge` has no tool (removed by the `deny` rule).

## ccd_session_mgmt

| Call                          | What it does                                                                                                                                  | Parameters (required marked *)                 | Prompt auto | Prompt default | Main | Sub | Result or exact error                                                  | Source |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------- | ----------- | -------------- | ---- | --- | ---------------------------------------------------------------------- | ------ |
| `get_session`                 | Metadata for one session, or `self`: title, cwd, model, effort, permission mode, fast mode, output style, group, pinned, link, Remote Control | `session_id`*                                  | no          |                | yes  |     | Returned this session and a child (with `parentSessionId`, `detached`) | tested |
| `list_sessions`               | Other sessions, newest first, with state, branch, cwd, group, pinned; `linked` limits to this session's family                                | `include_archived`, `group`, `limit`, `linked` | no          |                | yes  |     | `linked: true` returned A, B, C with `name` and `startedBy`            | tested |
| `list_events`                 | Plaintext transcript of another session                                                                                                       | `session_id`*, `limit`, `before_uuid`          | no          |                | yes  |     | Returned throwaway A (16 of 16 messages), marked as untrusted data     | tested |
| `search_session_transcripts`  | Full-text search over other sessions' transcripts, one hit per session                                                                        | `query`*, `limit`, `include_archived`          | no          |                | yes  |     | Two hits (B, C); snippets marked as untrusted data                     | tested |
| `export_transcript`           |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `send_message`                |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `stop_session`                |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `archive_session`             |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `unarchive_session`           |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `detach_session`              |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `clear_session`               |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `delete_session`              |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `get_usage`                   | Plan limits and a session's context window                                                                                                    | `session_id`                                   | no          |                | yes  |     | Plan windows with percent used and reset, context breakdown            | tested |
| `set_remote_control`          |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `set_session_title`           |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `set_session_model`           |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `set_session_effort`          |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `set_session_fast_mode`       |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `set_session_output_style`    |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |
| `set_session_permission_mode` |                                                                                                                                               |                                                |             |                |      |     |                                                                        |        |

## ccd_session

| Call                  | What it does                                                                                                | Parameters (required marked *)                                                                                                                                                                                                                                                                                   | Prompt auto | Prompt default | Main | Sub | Result or exact error                                                                                                                                    | Source |
| --------------------- | ----------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------- | ---- | --- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------ |
| `start_session`       | Starts or proposes another session; `own_initiative` shows a card and nothing runs until the user starts it | `initiation` (`user_asked`, `own_initiative`, `offer`), `title`, `prompt`, `background`, `context`, `name`, `use_worktree`, `proposal_id`, `permission_mode`, `model`, `effort`, `cwd`, `target`, `host`, `environment`, `repository`, `preset`, `source_branch`, `branch_name`, `wake_when_done`; none required | no          |                | yes  |     | Four proposals returned a `task_id`; cards A, B, C started by the user. No permission dialog, only the card                                              | tested |
| `dismiss_task`        | Withdraws an unstarted proposal                                                                             | `task_id`*, `reason`                                                                                                                                                                                                                                                                                             | no          |                | yes  |     | Started and running C: "no longer pending, so there is nothing to withdraw... Nothing was changed". Pending D: "withdrawn — the chip is no longer shown" | tested |
| `hand_off_to_session` |                                                                                                             |                                                                                                                                                                                                                                                                                                                  |             |                |      |     |                                                                                                                                                          |        |
| `list_start_targets`  | Folders, SSH connections, cloud environments and presets for `start_session`                                | none                                                                                                                                                                                                                                                                                                             | no          |                | yes  |     | 3 folders, 0 SSH, 6 cloud environments, 0 presets                                                                                                        | tested |
| `move_to_cloud`       |                                                                                                             |                                                                                                                                                                                                                                                                                                                  |             |                |      |     |                                                                                                                                                          |        |
| `read_app_message`    |                                                                                                             |                                                                                                                                                                                                                                                                                                                  |             |                |      |     |                                                                                                                                                          |        |
| `read_widget_context` |                                                                                                             |                                                                                                                                                                                                                                                                                                                  |             |                |      |     |                                                                                                                                                          |        |

## ccd_pr

| Call             | What it does                                   | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error                                     | Source |
| ---------------- | ---------------------------------------------- | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------------------------------------------- | ------ |
| `get_status`     | The session's bound PR and CI monitor switches | `session_id`, `url`            | no          |                | yes  |     | `bound: false`; `monitor.auto_archive_on_close: false`    | tested |
| `bind_pr`        |                                                |                                |             |                |      |     |                                                           |        |
| `unbind_pr`      |                                                |                                |             |                |      |     |                                                           |        |
| `set_monitor`    |                                                |                                |             |                |      |     |                                                           |        |
| `set_auto_merge` |                                                |                                | not run     |                | no   |     | Tool absent: not listed or loadable under the `deny` rule | tested |

## ccd_turn

| Call          | What it does                                        | Parameters (required marked *)                                                                                                          | Prompt auto | Prompt default | Main | Sub | Result or exact error     | Source |
| ------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------- | ---- | --- | ------------------------- | ------ |
| `update_plan` | Shows the pinned task list under the latest message | `intro`, `scope` (`first_task`, `new_task`, `continuation`), `items[]` (`content`_, `status`_, `session`), `advance`, `done[]`, `start` | no          |                | yes  |     | "Plan shown (N steps)..." | tested |

## ccd_view

| Call                  | What it does                         | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error              | Source |
| --------------------- | ------------------------------------ | ------------------------------ | ----------- | -------------- | ---- | --- | ---------------------------------- | ------ |
| `show_pane`           |                                      |                                |             |                |      |     |                                    |        |
| `close_pane`          |                                      |                                |             |                |      |     |                                    |        |
| `get_layout`          | Open panes and tabs for this session | none                           | no          |                | yes  |     | One primary view, no panes or tabs | tested |
| `set_transcript_view` |                                      |                                |             |                |      |     |                                    |        |

## ccd_host

| Call                    | What it does                                  | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error                                                                                       | Source |
| ----------------------- | --------------------------------------------- | ------------------------------ | ----------- | -------------- | ---- | --- | ----------------------------------------------------------------------------------------------------------- | ------ |
| `open_in_editor`        |                                               |                                |             |                |      |     |                                                                                                             |        |
| `reveal_path`           |                                               |                                |             |                |      |     |                                                                                                             |        |
| `get_storage_usage`     | Disk used by Code sessions, worktrees, caches | `refresh`                      | no          |                | yes  |     | Summary; 5 worktrees held by sessions. Notes `clean_up_worktrees` frees by inactivity age (30, 60, 90 days) | tested |
| `request_keep_awake`    |                                               |                                |             |                |      |     |                                                                                                             |        |
| `clean_up_worktrees`    |                                               |                                |             |                |      |     |                                                                                                             |        |
| `discard_kept_worktree` |                                               |                                |             |                |      |     |                                                                                                             |        |

## ccd_window

| Call                    | What it does                                              | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error                              | Source |
| ----------------------- | --------------------------------------------------------- | ------------------------------ | ----------- | -------------- | ---- | --- | -------------------------------------------------- | ------ |
| `open_session_in`       |                                                           |                                |             |                |      |     |                                                    |        |
| `close_split`           |                                                           |                                |             |                |      |     |                                                    |        |
| `get_window_layout`     | Main window tab, split panes, pop-outs, sidebar collapsed | none                           | no          |                | yes  |     | One pane (this session), no pop-outs, sidebar open | tested |
| `set_sidebar_collapsed` |                                                           |                                |             |                |      |     |                                                    |        |

## ccd_sidebar

| Call             | What it does                                                 | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error                     | Source |
| ---------------- | ------------------------------------------------------------ | ------------------------------ | ----------- | -------------- | ---- | --- | ----------------------------------------- | ------ |
| `list_sections`  | Sidebar sections, built-in and user-made, with view settings | none                           | no          |                | yes  |     | `pinned`, `routines` (hidden), `sessions` | tested |
| `create_section` |                                                              |                                |             |                |      |     |                                           |        |
| `rename_section` |                                                              |                                |             |                |      |     |                                           |        |
| `delete_section` |                                                              |                                |             |                |      |     |                                           |        |
| `list_groups`    | User-made sidebar sections                                   | none                           | no          |                | yes  |     | "The user has made no sidebar sections."  | tested |
| `create_group`   |                                                              |                                |             |                |      |     |                                           |        |
| `rename_group`   |                                                              |                                |             |                |      |     |                                           |        |
| `delete_group`   |                                                              |                                |             |                |      |     |                                           |        |
| `move_sessions`  |                                                              |                                |             |                |      |     |                                           |        |
| `set_pinned`     |                                                              |                                |             |                |      |     |                                           |        |
| `set_unread`     |                                                              |                                |             |                |      |     |                                           |        |
| `set_view`       |                                                              |                                |             |                |      |     |                                           |        |
| `mark_completed` |                                                              |                                |             |                |      |     |                                           |        |

## ccd_directory

| Call                | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| ------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `request_directory` |              |                                |             |                |      |     |                       |        |
| `change_directory`  |              |                                |             |                |      |     |                       |        |

## ccd_connectors

| Call                            | What it does                               | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error                                                                                                         | Source |
| ------------------------------- | ------------------------------------------ | ------------------------------ | ----------- | -------------- | ---- | --- | ----------------------------------------------------------------------------------------------------------------------------- | ------ |
| `session_connectors_status`     | This session's MCP servers and their state | none                           | no          |                | yes  |     | 5 servers `connected` (gmail, claude-artifacts, Claude Docs, Gmail, scheduled-tasks); built-in `ccd_*` servers are not listed | tested |
| `reconnect_session_connector`   |                                            |                                |             |                |      |     |                                                                                                                               |        |
| `set_session_connector_enabled` |                                            |                                |             |                |      |     |                                                                                                                               |        |

## ccd_settings

| Call           | What it does                                                   | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error                              | Source |
| -------------- | -------------------------------------------------------------- | ------------------------------ | ----------- | -------------- | ---- | --- | -------------------------------------------------- | ------ |
| `get_settings` | Code tab preferences with allowed values, plus read-only facts | none                           | no          |                | yes  |     | 13 settable keys; `auto_archive_on_pr_close` false | tested |
| `set_setting`  |                                                                |                                |             |                |      |     |                                                    |        |

## scheduled-tasks

| Call                    | What it does                              | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error      | Source |
| ----------------------- | ----------------------------------------- | ------------------------------ | ----------- | -------------- | ---- | --- | -------------------------- | ------ |
| `list_scheduled_tasks`  | Scheduled tasks this app runs (not cloud) | none                           | no          |                | yes  |     | "No scheduled tasks found" | tested |
| `list_task_runs`        |                                           |                                |             |                |      |     |                            |        |
| `create_scheduled_task` |                                           |                                |             |                |      |     |                            |        |
| `update_scheduled_task` |                                           |                                |             |                |      |     |                            |        |
| `run_scheduled_task`    |                                           |                                |             |                |      |     |                            |        |
| `delete_scheduled_task` |                                           |                                |             |                |      |     |                            |        |

## terminal

| Call                 | What it does                 | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| -------------------- | ---------------------------- | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `list_terminal_tabs` | This session's Terminal tabs | none                           | no          |                | yes  |     | `[]`, no tabs open    | tested |
| `open_terminal_tab`  |                              |                                |             |                |      |     |                       |        |
| `run_in_terminal`    |                              |                                |             |                |      |     |                       |        |
| `read_terminal`      |                              |                                |             |                |      |     |                       |        |
| `stop_terminal_tab`  |                              |                                |             |                |      |     |                       |        |

## visualize

| Call          | What it does                   | Parameters (required marked *)                                                                                                         | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| ------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `read_me`     | Design guide for `show_widget` | `modules` (`diagram`, `mockup`, `interactive`, `data_viz`, `art`, `chart`, `elicitation`), `platform` (`mobile`, `desktop`, `unknown`) | no          |                | yes  |     | Returned the guide    | tested |
| `show_widget` |                                |                                                                                                                                        |             |                |      |     |                       |        |

## mcp-registry

| Call                  | What it does                                      | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error                                                                 | Source |
| --------------------- | ------------------------------------------------- | ------------------------------ | ----------- | -------------- | ---- | --- | ------------------------------------------------------------------------------------- | ------ |
| `search_mcp_registry` | Search the connector registry                     | `keywords`* (array)            | no          |                | yes  |     | 10 results with `connected` false                                                     | tested |
| `suggest_connectors`  |                                                   |                                |             |                |      |     |                                                                                       |        |
| `list_connectors`     | Shows installed connectors as an interactive card | `keywords` (array)             | no          |                | yes  |     | 3 connectors; renders a card. User saw only a connector chooser, no permission prompt | tested |

## Use cases

| Use case                                                                      | Result                                                                   |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
| Agent-frontmatter hook fires for the main agent                               | Yes: `hook-log.jsonl` logged `update_plan` and `get_session`             |
| Hook `ask` prompts in `auto` mode; deny stops the call                        |                                                                          |
| Settings `ask` prompts in `auto` mode; deny stops the call                    |                                                                          |
| Settings `deny` blocks the call                                               |                                                                          |
| Hook rejects a non-proposal `start_session` and allows a proposal             |                                                                          |
| Hook rejects `set_monitor` with `auto_archive_on_close` and allows it without |                                                                          |
| Hook rejects a `git` command in `run_in_terminal` and allows another          |                                                                          |
| `update_plan` callable by a main agent, and what it shows                     | Callable by the main agent `m1-probe`; on-screen observation in phase 4  |
| `dismiss_task` on a started session still running                             | Nothing changes; the session keeps running (`isRunning` true afterwards) |
| `hand_off_to_session`: more than passing a message?                           |                                                                          |
| Widget example (`show_widget`, then the two `read_*` calls)                   |                                                                          |
| Restricted form possible for `update_scheduled_task`                          |                                                                          |
| Restricted form possible for `set_session_permission_mode`                    |                                                                          |
