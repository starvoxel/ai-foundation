# Milestone 1 records

One row per call, filled as the walkthrough runs. Values: Prompt = `yes`, `no` or `not run`. Main / Sub = `yes` if callable. Source = `tested` or `researched`.

Environment: Desktop 20.12914.0.0 (Claude Code 2.1.358), Windows 10 Home 10.0.19045, permission mode `auto`, Remote Control on. All `mcp__*` tools available to `m1-probe` have a row below; only `set_auto_merge` has no tool (removed by the `deny` rule).

## ccd_session_mgmt

| Call                          | What it does                                                                                                                                  | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error                                                                                                        | Source |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ | ----------- | -------------- | ---- | --- | ---------------------------------------------------------------------------------------------------------------------------- | ------ |
| `get_session`                 | Metadata for one session, or `self`: title, cwd, model, effort, permission mode, fast mode, output style, group, pinned, link, Remote Control | `session_id`*                  | ?           |                | yes  |     | Returned this session: `permissionMode` auto, `effort` medium, `fastMode` off (`sdk_opt_in_required`), `outputStyle` default | tested |
| `list_sessions`               |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `list_events`                 |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `search_session_transcripts`  |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `export_transcript`           |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `send_message`                |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `stop_session`                |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `archive_session`             |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `unarchive_session`           |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `detach_session`              |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `clear_session`               |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `delete_session`              |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `get_usage`                   |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `set_remote_control`          |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `set_session_title`           |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `set_session_model`           |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `set_session_effort`          |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `set_session_fast_mode`       |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `set_session_output_style`    |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |
| `set_session_permission_mode` |                                                                                                                                               |                                |             |                |      |     |                                                                                                                              |        |

## ccd_session

| Call                  | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| --------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `start_session`       |              |                                |             |                |      |     |                       |        |
| `dismiss_task`        |              |                                |             |                |      |     |                       |        |
| `hand_off_to_session` |              |                                |             |                |      |     |                       |        |
| `list_start_targets`  |              |                                |             |                |      |     |                       |        |
| `move_to_cloud`       |              |                                |             |                |      |     |                       |        |
| `read_app_message`    |              |                                |             |                |      |     |                       |        |
| `read_widget_context` |              |                                |             |                |      |     |                       |        |

## ccd_pr

| Call             | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error                                     | Source |
| ---------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------------------------------------------- | ------ |
| `get_status`     |              |                                |             |                |      |     |                                                           |        |
| `bind_pr`        |              |                                |             |                |      |     |                                                           |        |
| `unbind_pr`      |              |                                |             |                |      |     |                                                           |        |
| `set_monitor`    |              |                                |             |                |      |     |                                                           |        |
| `set_auto_merge` |              |                                | not run     |                | no   |     | Tool absent: not listed or loadable under the `deny` rule | tested |

## ccd_turn

| Call          | What it does                                        | Parameters (required marked *)                                                                                                          | Prompt auto | Prompt default | Main | Sub | Result or exact error     | Source |
| ------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- | ----------- | -------------- | ---- | --- | ------------------------- | ------ |
| `update_plan` | Shows the pinned task list under the latest message | `intro`, `scope` (`first_task`, `new_task`, `continuation`), `items[]` (`content`_, `status`_, `session`), `advance`, `done[]`, `start` | ?           |                | yes  |     | "Plan shown (3 steps)..." | tested |

## ccd_view

| Call                  | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| --------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `show_pane`           |              |                                |             |                |      |     |                       |        |
| `close_pane`          |              |                                |             |                |      |     |                       |        |
| `get_layout`          |              |                                |             |                |      |     |                       |        |
| `set_transcript_view` |              |                                |             |                |      |     |                       |        |

## ccd_host

| Call                    | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| ----------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `open_in_editor`        |              |                                |             |                |      |     |                       |        |
| `reveal_path`           |              |                                |             |                |      |     |                       |        |
| `get_storage_usage`     |              |                                |             |                |      |     |                       |        |
| `request_keep_awake`    |              |                                |             |                |      |     |                       |        |
| `clean_up_worktrees`    |              |                                |             |                |      |     |                       |        |
| `discard_kept_worktree` |              |                                |             |                |      |     |                       |        |

## ccd_window

| Call                    | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| ----------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `open_session_in`       |              |                                |             |                |      |     |                       |        |
| `close_split`           |              |                                |             |                |      |     |                       |        |
| `get_window_layout`     |              |                                |             |                |      |     |                       |        |
| `set_sidebar_collapsed` |              |                                |             |                |      |     |                       |        |

## ccd_sidebar

| Call             | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| ---------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `list_sections`  |              |                                |             |                |      |     |                       |        |
| `create_section` |              |                                |             |                |      |     |                       |        |
| `rename_section` |              |                                |             |                |      |     |                       |        |
| `delete_section` |              |                                |             |                |      |     |                       |        |
| `list_groups`    |              |                                |             |                |      |     |                       |        |
| `create_group`   |              |                                |             |                |      |     |                       |        |
| `rename_group`   |              |                                |             |                |      |     |                       |        |
| `delete_group`   |              |                                |             |                |      |     |                       |        |
| `move_sessions`  |              |                                |             |                |      |     |                       |        |
| `set_pinned`     |              |                                |             |                |      |     |                       |        |
| `set_unread`     |              |                                |             |                |      |     |                       |        |
| `set_view`       |              |                                |             |                |      |     |                       |        |
| `mark_completed` |              |                                |             |                |      |     |                       |        |

## ccd_directory

| Call                | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| ------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `request_directory` |              |                                |             |                |      |     |                       |        |
| `change_directory`  |              |                                |             |                |      |     |                       |        |

## ccd_connectors

| Call                            | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| ------------------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `session_connectors_status`     |              |                                |             |                |      |     |                       |        |
| `reconnect_session_connector`   |              |                                |             |                |      |     |                       |        |
| `set_session_connector_enabled` |              |                                |             |                |      |     |                       |        |

## ccd_settings

| Call           | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| -------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `get_settings` |              |                                |             |                |      |     |                       |        |
| `set_setting`  |              |                                |             |                |      |     |                       |        |

## scheduled-tasks

| Call                    | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| ----------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `list_scheduled_tasks`  |              |                                |             |                |      |     |                       |        |
| `list_task_runs`        |              |                                |             |                |      |     |                       |        |
| `create_scheduled_task` |              |                                |             |                |      |     |                       |        |
| `update_scheduled_task` |              |                                |             |                |      |     |                       |        |
| `run_scheduled_task`    |              |                                |             |                |      |     |                       |        |
| `delete_scheduled_task` |              |                                |             |                |      |     |                       |        |

## terminal

| Call                 | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| -------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `list_terminal_tabs` |              |                                |             |                |      |     |                       |        |
| `open_terminal_tab`  |              |                                |             |                |      |     |                       |        |
| `run_in_terminal`    |              |                                |             |                |      |     |                       |        |
| `read_terminal`      |              |                                |             |                |      |     |                       |        |
| `stop_terminal_tab`  |              |                                |             |                |      |     |                       |        |

## visualize

| Call          | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| ------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `read_me`     |              |                                |             |                |      |     |                       |        |
| `show_widget` |              |                                |             |                |      |     |                       |        |

## mcp-registry

| Call                  | What it does | Parameters (required marked *) | Prompt auto | Prompt default | Main | Sub | Result or exact error | Source |
| --------------------- | ------------ | ------------------------------ | ----------- | -------------- | ---- | --- | --------------------- | ------ |
| `search_mcp_registry` |              |                                |             |                |      |     |                       |        |
| `suggest_connectors`  |              |                                |             |                |      |     |                       |        |
| `list_connectors`     |              |                                |             |                |      |     |                       |        |

## Use cases

| Use case                                                                      | Result                                                       |
| ----------------------------------------------------------------------------- | ------------------------------------------------------------ |
| Agent-frontmatter hook fires for the main agent                               | Yes: `hook-log.jsonl` logged `update_plan` and `get_session` |
| Hook `ask` prompts in `auto` mode; deny stops the call                        |                                                              |
| Settings `ask` prompts in `auto` mode; deny stops the call                    |                                                              |
| Settings `deny` blocks the call                                               |                                                              |
| Hook rejects a non-proposal `start_session` and allows a proposal             |                                                              |
| Hook rejects `set_monitor` with `auto_archive_on_close` and allows it without |                                                              |
| Hook rejects a `git` command in `run_in_terminal` and allows another          |                                                              |
| `update_plan` callable by a main agent, and what it shows                     |                                                              |
| `dismiss_task` on a started session still running                             |                                                              |
| `hand_off_to_session`: more than passing a message?                           |                                                              |
| Widget example (`show_widget`, then the two `read_*` calls)                   |                                                              |
| Restricted form possible for `update_scheduled_task`                          |                                                              |
| Restricted form possible for `set_session_permission_mode`                    |                                                              |
