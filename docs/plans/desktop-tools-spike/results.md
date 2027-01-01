# Spike results: Claude Code Desktop tools

Runbook: [`runbook.md`](runbook.md). Run in a local Desktop session with permission mode `auto`, so "no prompt" may not hold in other modes.

## Findings

- An allowlisted agent calls the MCP tools directly, without `ToolSearch`. With `ToolSearch` listed, the same tools arrive deferred and must be loaded first.
- `mcp__ccd_turn__update_plan` is not available to a subagent, even when listed.
- `spawn_task` does not exist locally (it does in a cloud session). `start_session` with `initiation: "own_initiative"` proposes without starting.
- The wildcard `mcp__ccd_view__*` works.
- An agent-frontmatter `PreToolUse` hook rejects an MCP call.
- `set_monitor` does not require `auto_archive_on_close`; omitting it left the setting off.
- `dismiss_task` withdraws only a still-pending proposal.
- No call prompted for approval where the human was asked.
- `move_to_cloud` in `auto` mode was blocked until the human granted permission explicitly. Whether the mode was also changed is not recorded.
- After the move, the SessionStart check reports `ai-git` token and signing key unresolved (`BWS_PROJECT_ID` unset, `bws` not on PATH).

## Steps

| Step | Result | Approval prompt | Exact error |
|---|---|---|---|
| 1 Environment | Desktop 20.12914.0.0, Claude Code 2.1.358, Windows 10 Home 10.0.19045, main checkout (no worktree) | n/a | none |
| 2 Inventory | Below | n/a | none |
| 3 Allowlist: `get_session`, `list_terminal_tabs`, `get_status` | Worked | No (human was away from the session) | none |
| 3 Allowlist: `get_layout`, `show_pane` | Returned without error, but reported no window; the human saw the pane update | No (same) | "This session isn't open in any window right now, so its view was left alone. Tell the user what to look at instead." |
| 3 Allowlist: `read_terminal` | Call returned; no shell to read | No (same) | "No shell is running in the primary terminal (the Terminal panel may be closed, or its shell may have exited), so there is nothing to read. If the user ran the command somewhere else, ask them to paste the output or to run it in the app's Terminal panel." |
| 3 Allowlist: `update_plan` | Failed: tool not in the agent's list | n/a | none (never callable) |
| 4 ToolSearch | Same calls worked; `show_pane` showed the file; `update_plan` and `spawn_task` unavailable | No | `ToolSearch`: "No matching deferred tools found" |
| 5 Wildcard | `close_pane`, `get_layout`, `set_transcript_view`, `show_pane` granted; `get_layout` worked | No | none |
| 6 Hook | Rejected; logged `blocked: true` | No | "PreToolUse:mcp__ccd_pr__set_monitor hook error: [command hook]: Spike hook: do not pass auto_archive_on_close." |
| 7 `bind_pr`, `set_monitor` (PR 292) | Worked. Auto-fix and auto-archive stayed unchecked on the PR; global toggle off before and after | No | none |
| 7 `unbind_pr` | Worked | No | none |
| 8 Propose | A card only, no session | No | none |
| 8 `dismiss_task` after the card was started (twice) | Nothing withdrawn; the started session ran and replied "ignored" | Not reported | "Task task_… is no longer pending, so there is nothing to withdraw: it was started in its own session, or the user sent it to this one, which starts none. If their message asks you to do it here, no other session has it, so carry on. Nothing was changed." |
| 8 `dismiss_task` immediately after proposing | Withdrawn: "Task task_45a7e14d withdrawn — the chip is no longer shown to the user." | Not reported | none |
| Extra: `move_to_cloud` (`skip_push: true`, asked for by the human after the runbook) | Blocked in `auto` mode; nothing moved | No | First call: auto mode flagged it, and a hook added a `plan` field and quoted `summary`, asking for one resend with that input. Resend: denied by the auto mode classifier, "No rule or reason came with this block." |
| Extra: `move_to_cloud` retried after the human gave explicit permission in chat | Moved: a cloud session (`origin: desktop_app`) from `claude/vigilant-lamport-9mayb6` at `afbaac4`, conversation carried over as a summary, pushing to a new branch `claude/vigilant-lamport-9mayb6-n2pf0s`. The local session was archived (reported by the human) | No | none |
| Cloud: `spawn_task` from the moved session (main session, not a subagent) | A card; nothing ran until the human started it, which made a cloud session that replied "ignored". The human reports the card looks the same as `start_session`'s in Desktop | Not reported | none |
| Cloud: `dismiss_task` after that card was started | Nothing withdrawn | Not reported | "Task task_26f45900 is no longer pending, so there is nothing to withdraw: the user started it as a new session, or sent it to this one, which starts none. If their message asks you to do it here, no other session has it, so carry on. Nothing was changed." |

Not tested: `dismiss_task` on an accepted card whose session is still running, and `move_to_cloud` outside `auto` mode.

## Inventory (main session)

| Server | Tools |
|---|---|
| `ccd_connectors` | `reconnect_session_connector`, `session_connectors_status`, `set_session_connector_enabled` |
| `ccd_directory` | `change_directory`, `request_directory` |
| `ccd_host` | `clean_up_worktrees`, `discard_kept_worktree`, `get_storage_usage`, `open_in_editor`, `request_keep_awake`, `reveal_path` |
| `ccd_pr` | `bind_pr`, `get_status`, `set_auto_merge`, `set_monitor`, `unbind_pr` |
| `ccd_session` | `dismiss_task`, `hand_off_to_session`, `list_start_targets`, `move_to_cloud`, `read_app_message`, `read_widget_context`, `start_session` |
| `ccd_session_mgmt` | `archive_session`, `clear_session`, `delete_session`, `detach_session`, `export_transcript`, `get_session`, `get_usage`, `list_events`, `list_sessions`, `search_session_transcripts`, `send_message`, `set_remote_control`, `set_session_effort`, `set_session_fast_mode`, `set_session_model`, `set_session_output_style`, `set_session_permission_mode`, `set_session_title`, `stop_session`, `unarchive_session` |
| `ccd_settings` | `get_settings`, `set_setting` |
| `ccd_sidebar` | `create_group`, `create_section`, `delete_group`, `delete_section`, `list_groups`, `list_sections`, `mark_completed`, `move_sessions`, `rename_group`, `rename_section`, `set_pinned`, `set_unread`, `set_view` |
| `ccd_turn` | `update_plan` |
| `ccd_view` | `close_pane`, `get_layout`, `set_transcript_view`, `show_pane` |
| `ccd_window` | `close_split`, `get_window_layout`, `open_session_in`, `set_sidebar_collapsed` |
| `terminal` | `list_terminal_tabs`, `open_terminal_tab`, `read_terminal`, `run_in_terminal`, `stop_terminal_tab` |

## Schemas

Descriptions are verbatim. Parameter tables keep names, types, enums and required flags; parameter descriptions are condensed.

### `start_session`

> Start a separate Claude Code session for a task while you stay with the user (when: see "Starting other sessions"). `initiation` says who wants it: "user_asked" starts it now and returns its id; "offer" is for a task the user named in their latest message (new work here, or "suggest / split off / make a task or session for X"): called with a title alone, it shows a "New session" / "Do it here" card and WAITS for their answer, so it must be the only call in that message (no update_plan, no other tool); the result then tells you to carry on here, or to send the brief with proposal_id so the session starts; "own_initiative" is for work you propose yourself that the user has not told you to do — something you noticed, or the follow-up your own answer or work turned up (when your reply calls work a follow-up or a separate PR, propose it here rather than only saying so, unless it acts on what this session just found and so stays here), never what "Starting other sessions" keeps here or gives to a subagent; the user sees a card and nothing runs until they start it, by clicking it or by telling you (then call this again with just proposal_id; for the cloud, see proposal_id).
> "user_asked" and "own_initiative" both need a `prompt` — the brief: the task, the files or area, what done looks like — and the call is refused without it; `background` does not stand in for it. Only an "offer" is a title alone.
> context: "fork" = this whole conversation + your `prompt`. "fresh" (default) = your `prompt` + `background` only, so `background` is required too, at least 80 characters.
> Checkout here ("fresh" only): use_worktree false = shares this checkout and can edit it (in a worktree session its branch and PR too: never for work that ends in a branch or PR of its own or belongs in another repository); true = its own worktree (the default when this session is in one).
> Elsewhere ("fresh", user_asked only, when the user named the place): `cwd`, `target` "ssh" + `host`, `environment` or `preset`; list_start_targets lists the valid names.

No parameter is required by the schema.

| Parameter | Type | Notes |
|---|---|---|
| `title` | string | Under 60 chars; required unless `proposal_id` |
| `initiation` | `user_asked`, `own_initiative`, `offer` | Required unless `proposal_id` |
| `prompt` | string | The brief |
| `background` | string | Required with `fresh`, 80+ chars |
| `context` | `fresh`, `fork` | Default `fresh` |
| `proposal_id` | string | Starts a proposal |
| `name` | string | Short handle |
| `permission_mode` | `default`, `acceptEdits`, `plan`, `auto`, `bypassPermissions` | This session's mode or lower |
| `model` | string | Same family or cheaper |
| `effort` | `low`, `medium`, `high`, `xhigh`, `max` | |
| `use_worktree` | boolean | |
| `source_branch`, `branch_name` | string | Worktree base and name |
| `target` | `local`, `cloud`, `ssh` | |
| `cwd`, `host`, `preset`, `environment`, `repository` | string | Start elsewhere |
| `wake_when_done` | boolean | |

### `set_monitor`

> Set this session's CI monitor switches for its bound, open PR. auto_fix: the app wakes this session with a `<ci-monitor-event>` on CI failures, merge conflicts and review comments; it can be turned on only for a PR that the user's GitHub account (the one gh is signed in with) opened and whose base repository that account can push to. address_comments must equal auto_fix on this machine. auto_archive_on_close: archive this session once all its PRs have merged or closed. Archiving leaves an ordinary checkout as it is, but cleans up worktrees (this session's only if it runs in one, and any that its extra folders or side sessions have): files there that Git ignores (results, a local database, .env) can be deleted for good, and untracked files can go after a merge. Pass only the switches to change, and the PR's url with auto_fix. The user is asked to approve each call (in auto mode the app may approve without asking, and in bypass permissions mode it does not ask), so only call it when the user asked for that switch.

| Parameter | Type | Required |
|---|---|---|
| `url` | string | No (required with `auto_fix`) |
| `auto_fix` | boolean | No |
| `address_comments` | boolean | No |
| `auto_archive_on_close` | boolean | No |

### `move_to_cloud`

> Continue THIS session as a Claude Code cloud session with the conversation carried over, then end it here: the title bar's "Continue in cloud". Only when the user asks to move this session to the cloud ("keep going in the cloud, I'm closing my laptop"); new work in the cloud is start_session with target "cloud". The app pushes this branch, creates a cloud session on it, posts a summary of this conversation plus your `summary`, and archives this session when your turn ends; in default mode the user approves a card saying exactly that, and in auto mode the classifier judges the same plan against what they asked for. Commit first: uncommitted changes are refused, except under skip_push when local commits are left out too; then both stay behind, and the card says so. Files that Git ignores (results, a local database, .env) don't move, and in a worktree the archive can delete them for good. Returns the cloud session's link, or why nothing moved (fix it, call again). Then one line with the link and end your turn.

| Parameter | Type | Required |
|---|---|---|
| `summary` | string, at most 4000 chars | Yes |
| `environment_id` | string | No |
| `plan` | string, reserved for the app | No |
| `skip_push` | boolean, default false | No |

### `bind_pr`

> Bind this session to a PR the app did not pick up (fork remote, GitHub Enterprise host, PR opened elsewhere, a GitLab merge request or Gerrit change) by its URL. The repository must be this checkout's origin or one the user's sessions already have a PR bound from. Restores a dismissed open PR. The user is asked to approve (in auto mode the app may approve without asking, judging from the conversation, except to restore a PR the user dismissed; in bypass permissions mode it does not ask), so bind only a PR you just opened or one the user asked you to track.

| Parameter | Type | Required |
|---|---|---|
| `url` | string | Yes |
| `_consent` | string, set by the app | No |

### `unbind_pr`

> Dismiss the bound PR at url from this session (Dismiss on its row in the app): the row goes and Auto-fix stops for it; bind_pr restores it. The user is asked to approve (in auto mode the app may approve without asking, and in bypass permissions mode it does not ask), so only call it when the user asked to remove that PR.

| Parameter | Type | Required |
|---|---|---|
| `url` | string | Yes |

### `show_pane`

> Show one of this session's side panes in the user's view of the Claude desktop app, beside the conversation.
>
> Panes, which the user knows by the names in brackets: "diff" (Changes; optional `path` scrolls to that file, `diff_scope` picks all branch changes, uncommitted changes only, or one commit), "file" (Files; `path` opens that file at `line` and must be inside the session's working directory or a folder the user granted; without `path`, the file tree of a session on this computer; a folder is no `path`), "terminal" (optional `tab_id` switches to that open tab), "tasks" (Background tasks), "plan", "preview" (the Browser pane, once this session has a page open in it; it shows the selected page, which the Browser tools pick), "artifact" (Artifacts: what this session published). A page in a hidden Browser pane runs as a background page: animation may not run at all, and on some systems timers slow down once you haven't touched the page for a while. Showing the pane with that page's tab in front helps only while the Claude window is itself in view (not minimized or covered by another app), so don't rely on timing or performance numbers from the page unless the user is watching it.
>
> "side_chat" and "runs" (the runs of a scheduled task) only bring forward a tab that get_layout lists; with several of a kind, add its `tab_id`. Showing a side chat counts as the user seeing it; on SSH or WSL it is left to the user.
>
> Prefer showing over describing: after finishing a set of edits, show the diff; when pointing the user at code, open the file at the line. It only changes what is on screen for this session — if the session isn't open in any window it does nothing and says so (tell the user what to look at instead), and it never takes focus from another session. A pane or file may open as a tab behind the one the user is working in; the result says so. A pane in a floating panel window stays there and that window is never raised; its tab may come to the front there, and the result says if it is behind another: tell the user to look there. A session that is open in several windows has a side panel in each, and the app picks the one to use.
>
> Panes are usually tabs of one side panel, which shows one at a time. Only the user can arrange them. The + after the tabs opens another. Right-click → Move to new window gives most tabs a floating window, whose Move to main window (or session window), under Window options if it has that menu, brings them back. To see two at once, they drag a tab to a side, or right-click it and pick a side under Move to; that is separate from split view. Expand makes the panel cover the conversation. Where available, a tab's floating window holds any mix of that session's panes as tabs, never side by side: its own + adds one and, except on Linux with Wayland, tabs can be dragged between the session's windows.

| Parameter | Type | Required |
|---|---|---|
| `pane` | `diff`, `file`, `terminal`, `tasks`, `plan`, `artifact`, `preview`, `side_chat`, `runs` | Yes |
| `path`, `diff_scope`, `tab_id` | string | No |
| `line` | number | No |
| `keep` | boolean | No |
