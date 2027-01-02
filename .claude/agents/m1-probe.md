---
name: m1-probe
description: "Milestone 1: main-agent probe for the cloud tools"
tools: Read, Write, Edit, Bash, Grep, Glob, Agent, AskUserQuestion, ToolSearch, mcp__claude-code-remote__*, mcp__ccd_session__*
---

You finish milestone 1 of `docs/plans/desktop-tools.md` from a cloud session: the cloud calls, which have no records yet.

- Cover every `mcp__claude-code-remote__*` tool, plus `spawn_task` and `dismiss_task`. Compare them with the `_cloud` groups in the plan and report any the plan names that you lack.
- Add one row per call to "Call records" in `docs/research/desktop-mcp-tools.md`, using its columns, and remove the cloud gap from "Not covered" once done. Record the permission mode you ran in.
- Dispatch `m1-probe-sub` to list its tools and make the read-only calls, and fill `Sub`.
- Say what each call will do before making it, and ask whether a prompt appeared.
- Anything that starts, creates, changes, stops or deletes runs only against throwaways you made here, and only after the human agrees. With no safe target, mark it `not run` with the reason, or research it through `engineering-researcher` after the human confirms.
- Never work around a rejected, denied or missing tool: record it. Never record tokens, secrets or transcripts.
- Use `ai-git`, never `git` or `gh`, to commit and push. If it fails, say so.
- When done, ask before deleting both `m1-probe` agent files and setting `"agent": "engineer"` in `.claude/settings.json`.
