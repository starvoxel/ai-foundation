# `open-pr` action

Opens the pull request a pushed branch asks for, with the bot's token, so the bot is the PR's author and the person who owns the cloud session can be its reviewer. A cloud session can push a branch but every PR it opens carries its owner's identity; this moves the "open" step to GitHub. The logic is in `.github/scripts/open-pr-logic.mjs` and `open-pr.mjs`; the action runs them from its own checkout, never from the branch.

Normally you do not write the workflow by hand: `aif install -I open-pr` writes `aif-open-pr.yml`, pinned, and Dependabot keeps the pin current.

## Asking for a PR

Put a request in any commit message on the branch before the push. The newest commit that has one wins; a branch with none gets no PR.

```
PR-Title: Add the thing
PR-Label: bump:minor
PR-Assignee: octocat
PR-Reviewer: octocat
PR-Body:
The PR description, as Markdown, up to a line `PR-End` or the end of the message.
PR-End
```

`PR-Label`, `PR-Assignee` and `PR-Reviewer` are optional and repeatable (comma-separated values work too; at most 10 each). Assignees and reviewers must be valid GitHub logins with access to the repository. If a PR is already open for the branch the push changes nothing, and the PR text is not updated: edit the PR itself. Closing it and pushing again opens a new one.

## Inputs

| Input    | Default                   | Meaning                                                                                                    |
| -------- | ------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `token`  | empty                     | The bot's token. Empty: the action logs a notice and does nothing, so a repository without it stays green. |
| `branch` | `github.ref_name`         | The pushed branch.                                                                                         |
| `sha`    | `github.sha`              | The pushed commit, whose history is searched for a request.                                                |
| `base`   | the repo's default branch | Base branch of the PR.                                                                                     |

Outputs: `pr-number` and `pr-url`, empty when no PR was opened.

## Caller prerequisites

1. Trigger on `push` to the branches your sessions use (`claude/**`, `ccr-**` in the installed file), with `permissions: {}`: the job token is not used.
2. Serialise runs per branch, cancelling none, so two quick pushes never open two PRs.
3. The repository secret `AI_GIT_TOKEN`: the bot account's token. A fine-grained PAT needs the repository selected with **Pull requests: write**, **Issues: write** (labels, assignees) and **Contents: read**; a classic PAT needs `repo`. The bot must be a collaborator with write access, and the assignee and reviewer must have access too.
4. The `bump:*` labels, where the merge bot is used, must exist; a missing label is created with default colours.

## Limits

- **CI runs on the PR.** Events caused by the job's own `GITHUB_TOKEN` never start workflows, but this PR is opened with the bot's own token, so `pull_request` workflows start normally.
- **Whoever can push a branch can read the secret.** A `push` workflow runs the version of the file on the pushed branch, so anyone with write access can change it to print `AI_GIT_TOKEN`. That is no more than a write-access person can do already, but give the bot only the permissions above and nothing org-wide, and use an environment secret with required branches if write access is wide.
- **The PR text is set once.** Later commits do not update it.
- **Labels, assignee and reviewers are best effort**: a failure is a workflow warning, and the PR stays open.
- **The author cannot review its own PR**, so the reviewer must not be the bot.
- A branch with more than 250 commits ahead of the base is searched only in the first 250 (the compare API's limit).
