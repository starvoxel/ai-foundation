---
name: 'git-workflow'
version: '1.6.1'
description: 'Git workflow for every repo — atomic incremental commits, ai-git usage, branch + PR landing, the required-CI gate, and when a plan needs a committed approval.'
requires_skills:
  - 'pr-authoring'
  - 'pr-stewardship'
  - 'feature-planning'
file_patterns: []
---

## Scope

All agents, in every repository.

---

## Rules

### Rule: Commit Small, Verified Increments

- One logical change per commit, imperative mood, under 70 characters (merge commits exempt)
- Commit each increment once verified; never batch a whole task into one commit

**Rationale:** Small commits make review, bisection, and recovery cheap.

**Exceptions:** None. Split a step that is too big to commit atomically.

---

### Rule: Use `ai-git` for All Git and GitHub Operations

- Never use `git` or `gh` directly; `ai-git` injects the AI identity from `.aiconfig.json` and authenticates push and PR operations
- On a git identity error use `ai-git`. Never supply, infer, or ask for a git name or email, or set one via `git config`, `git -c user.*`, or `GIT_AUTHOR_*`/`GIT_COMMITTER_*`
- Never log or echo the token value; refer to it by env var name
- If `ai-git` reports a missing prerequisite, stop and report it
- In a Claude Code cloud session use `ai-git gh-api` (REST); `gh pr …` and `gh repo view` are unavailable — see `skill/pr-stewardship`

**Rationale:** Commits must carry the AI identity, never the human's, and the token must never leak.

**Exceptions:** None.

---

### Rule: Land Work Through a Branch and PR

- Work on a branch, never on `main`; open a PR when ready. The human merges; no agent merges to `main`
- Never force-push, and never amend or rebase a pushed commit — add a new one

**Rationale:** The PR is the human's review point, and rewriting pushed commits invalidates CI results and review context.

**Exceptions:** The merge bot (`docs/plans/merge-bot.md`) merges a PR when a human comments `/merge` and its gate passes; that comment is the human's merge decision. No agent may post it; the bot cannot tell an agent from the human whose account it acts as, so this rule is the only guard. Branch names are free-form but should describe the work.

---

### Rule: One Stacked PR per Plan Milestone, Reviewed Before It Opens

- Open one PR per plan milestone, stacked on the PR it depends on: open it against that branch (against `main` when it depends on none), and retarget it to `main` when the base merges
- The independent review runs before the PR is opened, not after

**Rationale:** Milestone-sized PRs stay reviewable in one pass, and a review that finds problems before the PR exists keeps red review rounds out of the human's queue.

**Exceptions:** Work with no plan is one PR. The review itself is never skipped (oversight level `none` included).

---

### Rule: Label a PR With Its Version Bump

- When a repository gates merges on a version label (the `/merge` bot's `bump:patch`, `bump:minor` or `bump:major`), add exactly one to every PR that changes shipped content, when you open it. A PR that changes none needs no label
- Pick the level from the repository's own version policy. If the policy does not settle it, or the change looks like it needs more than a patch, ask the human rather than guess
- Never edit the release version (such as `package.json`'s) by hand; the bot sets it on merge. A changed component's own `version` field (such as a skill, standard, or bundle) is not the release version: bump it in the PR where the repository's checks require it
- A bot reply that the label is missing is fixed by adding it, never by bumping the release version yourself

**Rationale:** A PR without its label fails the merge gate, and a wrong level or a hand-edited release version produces an accidental release bump.

**Exceptions:** None. Adding the label is not the merge decision: the human still comments `/merge`.

---

### Rule: Required CI Checks Gate Main — Never Bypass Them

- `main` only accepts commits whose required checks passed. No admin override, ruleset bypass, or disabling, weakening, renaming, or skipping a required check
- If a check fails for a valid reason (pre-existing breakage, infrastructure fault, a wrong check), do not work around it; escalate to the human with the check, the reason, and what you need

**Rationale:** A bypassed gate makes every later green meaningless.

**Exceptions:** The merge bot is the only ruleset bypass actor. It merges only after verifying every required check is green on the head it started from, and its own commits (a merge of `main` into the branch, and the version fields) change no code. Nobody else bypasses.

---

### Rule: An Agent That Opens a PR Drives It to Green

- Write the PR per `skill/pr-authoring`, then follow `skill/pr-stewardship` until the PR is green and mergeable, or one specific blocker has been reported. Never leave a red or conflicted PR unattended

**Rationale:** A red or conflicted PR is a stalled task.

**Exceptions:** The human says to stop.

---

### Rule: Raise Warnings to the Human in the Session

- Any warning from CI, tooling, or a check that you see while working, blocking or not, is stated to the human in the session conversation: what it is, and whether you acted on it or why you did not. One line each is enough
- Say it in the turn you see it. A note in a PR description or commit message may repeat it, never replaces it
- A warning already raised this session is not repeated until it changes

**Rationale:** A non-blocking warning is the early signal, and a PR description is too easily missed. Install drift went unnoticed twice because it only printed an annotation.

**Exceptions:** None.

---

### Rule: Large Work Gets a Committed, Approved Plan First

- Work too large to review in one pass needs a plan committed as `Draft`, then committed as `Approved` after the human explicitly confirms, before implementation begins — follow `skill/feature-planning`
- When all of a plan's work has merged, open a PR that sets the plan's `Status: Done` with a short outcome note. Never leave a finished plan at `Approved`
- Small work needs no plan commit; a summary at the end is enough

**Rationale:** The approval commit makes "approved" checkable in `git log` where a wrong turn is expensive; the Done PR keeps the plan's status true.

**Exceptions:** Oversight level `none` (`skill/oversight`<!-- skill-ref: ignore -->): the human has chosen to skip the plan and every checkpoint; the independent review still runs.

---

## Enforcement

Non-atomic or batched commits are LOW. Raw `git`/`gh` or a supplied identity is HIGH; an echoed token is CRITICAL. A direct push to `main`, an agent merge outside the merge bot's `/merge` path, a history rewrite, bypassed CI, or an abandoned red PR is HIGH. A PR opened before the independent review, or one milestone's work split or merged across PRs against the stacking rule, is MEDIUM. A PR that changes shipped content with no bump label, or a hand-edited release version, is MEDIUM. Raising warnings in the session is not checkable at PR review, since reviewers cannot see the session; it relies on the human in the session noticing an omission. Large work without a committed `Approved` plan stops until the approval commit exists, unless oversight is `none`.
