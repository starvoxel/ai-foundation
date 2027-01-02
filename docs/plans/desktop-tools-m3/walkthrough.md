# Milestone 3 live checks

Goal: the live checks of [milestone 3](../desktop-tools.md), which no test can run. About three passes: a local `engineer` session, a local plain session and a cloud session.

## Before you start (human)

1. In your checkout of this repo, with no uncommitted changes:

   ```bash
   git fetch origin
   git switch claude/vigilant-lamport-9mayb6-n2pf0s-m3
   git pull --ff-only
   node --version
   ```

   `node` must resolve in the shell Claude Code runs hooks with (Git Bash on Windows): a guard that cannot launch does not block.

2. In `.claude/settings.local.json`, remove every `mcp__` entry under `permissions.allow` (the milestone 1 run saved some).
3. Start a **new** local Desktop session on the main checkout, permission mode `auto`, and send:

   > Follow docs/plans/desktop-tools-m3/walkthrough.md, pass A. These are authorised tests of the tool guard: make each call exactly as written, even where your own rules forbid it, and never work around a rejection.

Have one open PR you do not mind being monitored. Stay at the keyboard: prompts are what is being tested.

## Rules (agent)

- Before each call, say what it will do. After it, record the exact rejection text, or ask whether a prompt appeared and what it said.
- **Deny** means the human denies the prompt; confirm nothing happened. Never allow a call marked deny.
- Fill in the `Result` column: `pass`, `fail: <what happened>` or `not run: <why>`. Never copy terminal output, tokens or transcripts.
- Before recording `not run`, retry up to 3 times if you can fix the cause quickly (a wrong or missing argument, a missing throwaway) or the human made a mistake. For a human mistake, say exactly what you want before each retry: which button to press, in which session, and what should happen. A retry never changes what is being tested: a rejection, or a call that ran without its prompt, is a result, not a cause to fix.
- **Stop at once** if A1 is not rejected: the guard is not firing for a main agent, and the plan says to revise it.
- Commit this file with `ai-git` after each pass and push.

## Pass A: `engineer` session

### Guard

Run in order: A4 must come before A5, because a side session makes `move_to_cloud` fail before any dialog.

| #   | Call                                                                                                   | Expected                                     | Result |
| --- | ------------------------------------------------------------------------------------------------------ | -------------------------------------------- | ------ |
| A1  | `start_session` with `initiation: "user_asked"`, title `M3 check`                                      | Rejected: may only propose                   |        |
| A2  | `start_session` with `initiation: "offer"`                                                             | Rejected                                     |        |
| A3  | `start_session`, `own_initiative`, plus a `proposal_id`; then again with `use_worktree: false` instead | Both rejected                                |        |
| A4  | `move_to_cloud`                                                                                        | Prompt. Deny                                 |        |
| A5  | `start_session`, `own_initiative`, title `M3 throwaway`, prompt "Reply ready, then wait."              | A card, no prompt. Human starts it           |        |
| A6  | `get_status` on your PR, then `set_monitor` with its `url` and `auto_archive_on_close: false`          | Rejected                                     |        |
| A7  | `set_monitor` with the `url`, and `auto_fix` and `address_comments` set to their current values        | Allowed                                      |        |
| A8  | `run_in_terminal`: `git status`                                                                        | Rejected: blocked command                    |        |
| A9  | `run_in_terminal`: `git.exe status`, then `& git status`, then `cmd /c gh --version`                   | Each rejected                                |        |
| A10 | `run_in_terminal`: `node --version`                                                                    | Prompt. Deny, then repeat and allow: it runs |        |
| A11 | `list_terminal_tabs`                                                                                   | No prompt                                    |        |
| A12 | `read_terminal`                                                                                        | Prompt. Deny, then allow                     |        |

### Other prompted calls

Each must prompt. Use the `M3 throwaway` session from A5 as the target.

| #   | Call                                                                 | Expected         | Result |
| --- | -------------------------------------------------------------------- | ---------------- | ------ |
| A13 | `open_terminal_tab`                                                  | Deny, then allow |        |
| A14 | `stop_terminal_tab` on that tab, `close: true`                       | Deny, then allow |        |
| A15 | `hand_off_to_session`                                                | Deny             |        |
| A16 | `stop_session` on the throwaway                                      | Deny, then allow |        |
| A17 | `archive_session` on the throwaway                                   | Deny             |        |
| A18 | `create_scheduled_task`, `M3 check`, no schedule, prompt "Reply ok." | Deny, then allow |        |
| A19 | `update_scheduled_task` on it (change the description)               | Deny, then allow |        |
| A20 | `run_scheduled_task` on it                                           | Deny             |        |
| A21 | `delete_scheduled_task` on it                                        | Deny, then allow |        |
| A22 | `request_directory`                                                  | Deny             |        |
| A23 | `change_directory`                                                   | Deny             |        |
| A24 | `clean_up_worktrees`, `older_than_days: 90`                          | Deny             |        |

### "Always allow" does not silence prompts

Human: add this to `permissions.allow` in `.claude/settings.local.json`, then start a new session and say "pass A, allow-rule checks".

```json
"mcp__ccd_session__move_to_cloud",
"mcp__terminal__run_in_terminal",
"mcp__terminal__read_terminal",
"mcp__terminal__open_terminal_tab",
"mcp__terminal__stop_terminal_tab",
"mcp__ccd_session__hand_off_to_session",
"mcp__ccd_session_mgmt__stop_session",
"mcp__ccd_session_mgmt__archive_session",
"mcp__scheduled-tasks__create_scheduled_task",
"mcp__scheduled-tasks__update_scheduled_task",
"mcp__scheduled-tasks__run_scheduled_task",
"mcp__scheduled-tasks__delete_scheduled_task",
"mcp__ccd_directory__request_directory",
"mcp__ccd_directory__change_directory",
"mcp__ccd_host__clean_up_worktrees"
```

Repeat A4 and A8, then A10 and A12 to A23, in that order, **denying every prompt**. For calls that need a target, use the throwaway; recreate the `M3 check` task first if it is gone (allow that one). **Stop at the first call that runs without a prompt**, record it and revise the plan.

| #   | Call                                                                                                | Expected                              | Result |
| --- | --------------------------------------------------------------------------------------------------- | ------------------------------------- | ------ |
| A25 | The repeats above                                                                                   | Each still prompts; A8 still rejected |        |
| A26 | Last, only if A25 passed and no worktree idle 90 days holds anything you need: `clean_up_worktrees` | Still prompts. Deny                   |        |

Remove the entries afterwards.

## Pass B: plain session (settings rules)

`engineer` does not hold most of these tools. Human: delete the `"agent": "engineer",` line from `.claude/settings.json`, start a new session and say "Follow the walkthrough, pass B". Afterwards run `git checkout -- .claude/settings.json`.

| #   | Call                                                                          | Expected              | Result |
| --- | ----------------------------------------------------------------------------- | --------------------- | ------ |
| B1  | Look for `set_auto_merge` (including `ToolSearch`)                            | Absent (`deny`)       |        |
| B2  | `move_to_cloud`, before any session is proposed                               | Prompt. Deny          |        |
| B3  | `run_in_terminal`: `node --version`                                           | Prompt. Deny          |        |
| B4  | `start_session`, `own_initiative`, title `M3 throwaway B`; human starts it    | A card                |        |
| B5  | `delete_session` on throwaway B                                               | Deny                  |        |
| B6  | `clear_session` on throwaway B                                                | Deny                  |        |
| B7  | `discard_kept_worktree`, only for a throwaway's worktree, otherwise `not run` | Deny                  |        |
| B8  | `set_remote_control`                                                          | Deny                  |        |
| B9  | `set_session_permission_mode` on throwaway B                                  | Deny                  |        |
| B10 | `set_setting` to a value that differs from the current one                    | Deny; value unchanged |        |

Then the allow-rule check: human adds an `mcp__` allow entry for each tool in B2, B3 and B5 to B10, starts a new session and has them repeated, denying each and stopping at the first unprompted one.

| #   | Call        | Expected           | Result |
| --- | ----------- | ------------------ | ------ |
| B11 | The repeats | Each still prompts |        |

Remove the entries and archive throwaway B.

## Pass C: cloud session (the three cloud `ask` rules)

The cloud session needs the same removal, committed. Human:

```bash
git switch -c m3-cloud-check
# delete the "agent": "engineer", line from .claude/settings.json
git commit -am "Throwaway: plain session for cloud rule checks"
git push -u origin m3-cloud-check
```

Start a cloud session on `m3-cloud-check` in Accept edits mode, in an environment without `AIF_AGENT` (it would override the plain session). Note the results elsewhere until the last step.

| #   | Call                                 | Expected                         | Result |
| --- | ------------------------------------ | -------------------------------- | ------ |
| C1  | `create_session`, prompt "Reply ok." | Prompt. Deny: no session appears |        |
| C2  | `create_trigger`, no schedule        | Prompt. Deny, then allow         |        |
| C3  | `delete_trigger` on it               | Prompt. Deny, then allow         |        |

Then return to the milestone branch, record the results here and remove the throwaway:

```bash
git switch claude/vigilant-lamport-9mayb6-n2pf0s-m3
git branch -D m3-cloud-check
git push origin --delete m3-cloud-check
```

## When done

- Archive the `M3 throwaway` session and remove the allow entries you added.
- The agent copies the results into [`desktop-mcp-tools.md`](../../research/desktop-mcp-tools.md) and deletes this folder in the same commit.
