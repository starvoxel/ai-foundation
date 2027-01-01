# Spike: Claude Code Desktop tools

Answers the open questions in [`../desktop-tools.md`](../desktop-tools.md). For a **local** Desktop Code session on branch `claude/vigilant-lamport-9mayb6`. Start it with: `Follow docs/plans/desktop-tools-spike/runbook.md`.

## Rules

- Do not call `move_to_cloud`. Do not pass a permission mode to any tool.
- Never copy terminal output, tokens or secrets into the results; record only whether the call worked.
- After each call, ask the human whether an approval prompt appeared.
- A failure is a result. Record it and carry on.

## Steps

1. **Environment.** Record the Desktop version, OS, and whether the session uses a worktree.
2. **Inventory.** In the main session, list every `mcp__ccd_*` and `mcp__terminal__*` tool. Print the full description and parameter schema, marking required ones, of `start_session`, `set_monitor`, `move_to_cloud`, `bind_pr`, `unbind_pr` and `show_pane`.
3. **Allowlist.** Dispatch `spike-desktop-allowlist`: list its tools, then call `get_session`, `get_layout`, `show_pane` on this file, `list_terminal_tabs`, `read_terminal`, `update_plan` with one dummy item, and `get_status`.
4. **ToolSearch.** Only if step 3 could not call a listed tool, repeat it with `spike-desktop-toolsearch`.
5. **Wildcard.** Dispatch `spike-desktop-wildcard`: list its tools and call `get_layout`.
6. **Hook.** Ask `spike-desktop-allowlist` to call `set_monitor` with url `https://github.com/starvoxel/ai-foundation/pull/999999`, `auto_fix` false, `address_comments` false and `auto_archive_on_close` false. Expected: rejected by the hook. The PR does not exist, so nothing changes if the hook fails. Check `docs/plans/desktop-tools-spike/hook-log.jsonl`.
7. **Auto-archive setting.** Ask the human for an open PR and the current state of the Desktop auto-archive toggle. Ask `spike-desktop-allowlist` to `bind_pr` it, then `set_monitor` with `auto_fix` false and `address_comments` false, without `auto_archive_on_close`. The human checks the toggle and the PR's monitor state. Then `unbind_pr`. Skip if `auto_archive_on_close` is required.
8. **Proposing work.** If step 2's schema shows how `start_session` proposes without starting, ask `spike-desktop-allowlist` to propose a task titled "Spike: ignore me". The human says whether a chip appeared or a session started. Then call `dismiss_task`. Try `spawn_task` the same way if it exists.
9. **Report.** Write `docs/plans/desktop-tools-spike/results.md`: one row per step (result, approval prompt yes or no, exact error), then the schemas from step 2. Commit it with `ai-git` as `Record Desktop tools spike results` and push.
