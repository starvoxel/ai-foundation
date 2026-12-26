# `open-pr` action

Opens the pull request a pushed branch asks for, with the bot's token, so the bot is the PR's author and the person who owns the cloud session can be its reviewer. A cloud session can push a branch but every PR it opens carries its owner's identity; this moves the "open" step to GitHub. The logic is in `.github/scripts/open-pr-logic.mjs` and `open-pr.mjs`; the action runs them from its own checkout, never from the branch.

Normally you do not write the workflow by hand: `aif install -I open-pr` writes `aif-open-pr.yml`, pinned, and Dependabot keeps the pin current.

## Asking for a PR

Put a request in any commit message on the branch before the push. The newest commit with a request that names the pushed branch wins; a branch with none gets no PR.

```
PR-Title: Add the thing
PR-Branch: claude/add-the-thing
PR-Base: claude/the-parent
PR-Label: bump:minor
PR-Assignee: octocat
PR-Reviewer: octocat
PR-Body:
The PR description, as Markdown, up to a line `PR-End` or the end of the message.
PR-End
```

`PR-Title` comes first and the other lines go between it and `PR-Body`.

- `PR-Branch` is required and must be exactly the pushed branch. A branch made from another unmerged branch inherits its parent's request commit; naming the branch keeps that request from opening a duplicate PR. A request for another branch is ignored with a log line; one with no `PR-Branch` (the old format) is ignored with a workflow warning.
- `PR-Base` is optional: the branch to open against, for a PR stacked on another. Without it the `base` input applies. If it is invalid or no longer exists (the parent merged and was deleted), the PR opens against the `base` input with a warning.

`PR-Label`, `PR-Assignee` and `PR-Reviewer` are optional and repeatable (comma-separated values work too; at most 10 each). Assignees and reviewers must be valid GitHub logins with access to the repository. If a PR is already open for the branch the push changes nothing, and the PR text is not updated: edit the PR itself. Closing it and pushing again opens a new one.

## Inputs

| Input              | Default                   | Meaning                                                                                           |
| ------------------ | ------------------------- | ------------------------------------------------------------------------------------------------- |
| `bws-access-token` | empty                     | Bitwarden Secrets Manager machine-account access token, able to read only the bot's token secret. |
| `token-secret-id`  | empty                     | ID of the Bitwarden secret holding the bot's token (an ID, not the token).                        |
| `cloud-region`     | `us`                      | Bitwarden cloud region, `us` or `eu`.                                                             |
| `token`            | empty                     | The bot's token itself, for a caller that already has it. Used when Bitwarden is not configured.  |
| `branch`           | `github.ref_name`         | The pushed branch.                                                                                |
| `sha`              | `github.sha`              | The pushed commit, whose history is searched for a request.                                       |
| `base`             | the repo's default branch | Base branch of the PR when the request has no `PR-Base`.                                          |

With no token at all the action logs a notice and does nothing, so a repository without one stays green.

Outputs: `pr-number` and `pr-url`, empty when no PR was opened.

## Caller prerequisites

1. Trigger on `push` to the branches your sessions use (`claude/**`, `ccr-**` in the installed file), with `permissions: {}`: the job token is not used.
2. Serialise runs per branch, cancelling none, so two quick pushes never open two PRs.
3. The bot's token in Bitwarden Secrets Manager (the `ai-git` token), fetched with `bitwarden/sm-action` as `aif-update` does: the repository secret `BWS_ACCESS_TOKEN`, the variable `AIF_BOT_TOKEN_SECRET_ID` (the deprecated `BOT_TOKEN_SECRET_ID` and `AIF_UPDATE_TOKEN_SECRET_ID` still work as fallbacks in the installed caller) and, off the US cloud, `BWS_CLOUD_REGION`. The token: a fine-grained PAT needs the repository selected with **Pull requests: write**, **Issues: write** (labels, assignees) and **Contents: read**; a classic PAT needs `repo`. The bot must be a collaborator with write access, and the assignee and reviewer must have access too.
4. The `bump:*` labels, where the merge bot is used, must exist; a missing label is created with default colours.

## Limits

- **CI runs on the PR.** Events caused by the job's own `GITHUB_TOKEN` never start workflows, but this PR is opened with the bot's own token, so `pull_request` workflows start normally.
- **Whoever can push a branch can read the secrets.** A `push` workflow runs the version of the file on the pushed branch, so anyone with write access can change it to print the Bitwarden access token or the bot's token. That is no more than a write-access person can do already, but give the bot only the permissions above and nothing org-wide, and make the Bitwarden machine account read only that one secret, and use an environment secret if write access is wide.
- **The PR text is set once.** Later commits do not update it.
- **Labels, assignee and reviewers are best effort**: a failure is a workflow warning, and the PR stays open.
- **The author cannot review its own PR**, so the reviewer must not be the bot.
- A branch with more than 250 commits ahead of the base is searched only in the first 250 (the compare API's limit).
