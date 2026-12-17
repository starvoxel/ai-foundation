# GitHub Stacked PRs: merge semantics and options for the `/merge` bot (as of 2026-12-17)

Path from the dispatcher's brief; no shell, `aif` not run. Evidence is search-result summaries of GitHub's own pages: every `docs.github.com`, `github.github.com` and `github.blog` fetch failed (host not resolvable; those hosts must be allowed in the session network settings for a primary-source read). A second pass on 2026-12-17 failed the same way (`getaddrinfo ENOTFOUND` for `docs.github.com`, `github.blog` and `github.github.com`), so the allow-list change is not in effect for the researcher's session and no claim below was upgraded; retry from a session started after the change. Nothing below was read on the page itself, so exact wording, field names and payloads are UNVERIFIED unless stated. No fetched content tried to instruct me.

## Question

Does GitHub expect a stack to be merged all at once, what is the real semantics of the stacked-PR merge path our bot uses (`merge-async`, `bypass_rules`), and what are our options (`.github/scripts/merge.mjs` `mergeStacked`, `docs/plans/merge-bot.md`)?

## 1. Answer to Q1: no, a stack is not merged all at once, but merging PR N also merges everything below it

- Stacks merge bottom-up. You may merge any contiguous group starting at the lowest unmerged PR; a mid-stack PR cannot merge alone because the PRs below it merge with it ([Merging stacked pull requests](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/merging-stacked-pull-requests), via search summary).
- The whole stack need not merge together. The `gh stack` overview says PRs merge bottom-up, each directly or through the merge queue, and the next unmerged PR is then rebased onto the updated base ([gh-stack overview](https://github.github.com/gh-stack/introduction/overview/); [merging doc](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/merging-stacked-pull-requests); both via summary).
- A group merge is atomic: all of the group merges, or is queued, or none of it ([async merge GA changelog](https://github.blog/changelog/2026-09-30-github-async-merge-api-generally-available), via summary).
- Merge methods: merge commit, squash and rebase are all supported; squash gives one commit per PR, rebase keeps history linear ([Stacked pull requests reference](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests), via summary). A separate summary says the stack needs linear history for some checks to pass (same page; meaning UNVERIFIED).
- Gating: the PR being merged and every PR below it must satisfy the stack-base branch protections (approved, checks passing) ([reference](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests), via summary).
- Auto-merge is not supported for stacked PRs ([Graphite/Mergify search results citing GitHub docs](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests); UNVERIFIED on the page).
- Merge queue: all PRs of the stack are enqueued in order; if one is removed or ejected, all PRs above it are removed too ([Managing a merge queue / stacked docs](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/configuring-pull-request-merges/managing-a-merge-queue), via summary). A community post says a stack enters the queue as one merge group with one commit per PR under merge-commit; unconfirmed ([discussion 209892](https://github.com/orgs/community/discussions/209892)).
- Our code comment "GitHub merges every PR below it in the stack first" in `mergeStacked` is consistent with this, but it matters only when the PR is not the bottom one.

## 2. Q2: merging a single PR and the official API

- Merging only the bottom PR is the normal case; the remainder are rebased to target the base branch (see Q1 sources). Whether retargeting is immediate or after rebase, and the exact UI/CLI path (`gh stack merge`), are in [CLI commands](https://docs.github.com/en/pull-requests/reference/stacked-prs-cli-commands) (not read).
- Official API: stacks can be merged only through the asynchronous merge API; the legacy synchronous merge endpoints and GraphQL mutations do not work for stacks ([roll-out guide](https://docs.github.com/en/pull-requests/tutorials/roll-out-stacked-prs); [APIs and webhooks](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests-apis-and-webhooks); via summary). So `merge-async` is documented and GA, contrary to the bot's "undocumented" assumption ([changelog](https://github.blog/changelog/2026-09-30-github-async-merge-api-generally-available)). Flow: PUT to submit, then GET with the returned request id to poll; it can take minutes.
- Request/response shape, `merge_action` values and the `bypass_rules` field: NOT confirmed. The bot's shape (`sha`, `merge_method`, `merge_action: direct_merge`, `bypass_rules`, poll states `merged`/`failed`/`enqueued`, `details.uuid`) comes from user reports per the code comment; check the [REST pulls reference](https://docs.github.com/en/rest/pulls/pulls) before relying on it.
- Bypass: the reference says only the bottom PR can be merged using bypass rules, and a whole stack cannot be ([reference](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests)). The `gh stack` CLI page instead seems to say requirements cannot be bypassed for stacks ([CLI commands](https://docs.github.com/en/pull-requests/reference/stacked-prs-cli-commands)). Both via summary; the conflict is unresolved. Implication (inference): our bot's `bypass_rules: true` works only when the PR is the bottom of its stack, which holds if we always merge bottom-up.

## 3. Q3: checks and reviews

- Requirements are evaluated against the stack base's protections, for the target PR and every PR beneath it ([reference](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests), via summary). In a merge queue, deploying a PR can satisfy the deployment requirement for PRs below it ([same reference](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests), via summary).
- Whether `pull_request` CI runs on upper PRs whose base is not `main`: NOT confirmed. Workflows with `branches: [main]` filters on `pull_request` do not trigger for a base other than `main` (standard Actions behavior, inference); check our workflow triggers. Queue checks run on a temporary merge-group ref and need the `merge_group` trigger ([DEV article](https://dev.to/kalemi/github-merge-queue-mergegroup-required-checks-and-batching-e4n), community, unconfirmed).

## 4. Q4: bot access and events

- REST has list, read, create, extend and dissolve endpoints for stacks ([REST: stacks](https://docs.github.com/en/rest/pulls/stacks)); creating takes an ordered list of PR numbers bottom to top, each PR's base ref equal to the previous PR's head ref. GraphQL is read-only ([APIs and webhooks](https://docs.github.com/en/pull-requests/reference/stacked-pull-requests-apis-and-webhooks)). Stack membership also appears on PR resources. List pages default 30, max 100.
- GitHub App installation tokens are supported; reading needs Pull requests read, modifying needs write (same pages, via summary).
- Webhooks: `pull_request` payloads include a `stack` object while the PR is in a stack, and a dedicated action fires when a PR joins a stack. Exact action names and fields: NOT confirmed.

## 5. Q5: status and other tools

- Status: docs pages call it public preview and subject to change; the standalone `gh-stack` site said private preview; the async merge API is announced GA ([changelog](https://github.blog/changelog/2026-09-30-github-async-merge-api-generally-available)). Relationship unclear. Plan availability and limitations (same repo only, no cross-fork stacks per [gh-stack FAQ](https://github.github.com/gh-stack/faq/)) otherwise unconfirmed; the Enterprise Server 3.21 docs have a stacked-PR how-to ([GHES 3.21](https://docs.github.com/en/enterprise-server@3.21/pull-requests/how-tos/stacked-pull-requests)).
- Graphite: stack-aware merge queue, validates a whole stack; not compatible with GitHub's merge queue ([Graphite](https://graphite.com/blog/the-first-stack-aware-merge-queue); vendor).
- Mergify: since 2026-08-12 queues a member of a GitHub-native stack, evaluates its own queue rules and CI, and lands the stack in order via GitHub's async Merge API ([Mergify changelog](https://docs.mergify.com/changelog/2026-08-12-merge-github-stacked-pull-requests-with-the-merge-queue.md); vendor). Graphite-style branch chains are not treated as one unit ([Mergify vs Graphite](https://docs.mergify.com/stacks/compare/graphite)).
- Aviator: no stack documentation found.
- Our stacked PRs are made by chaining branches, not necessarily GitHub "stacks"; the 403 shows at least some are in one.

## 6. Q6: options for us

| Option                                               | Mechanics                                                                        | Fit with per-PR bump and `[skip ci]` commits                                                                                                                                                                                                                                          |
| ---------------------------------------------------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A. Merge bottom-up, one PR per `/merge`              | Allowed; each merge rebases the next PR onto `main`. Bypass valid (bottom only). | Natural: each PR gets its label and version commit pushed to its own branch before merge. After merge, the next PR's head changes (rebase), so required checks must re-run on it and the bot's checkless head issue recurs; the bot already merges `main` in and sets `bypass_rules`. |
| B. `/merge` on a top PR merges the group             | Atomic group merge; bypass not available beyond the bottom (per reference).      | Poor: version commits and labels of lower PRs are not processed; one bump or several is undefined. Inference.                                                                                                                                                                         |
| C. Unstack (REST dissolve), retarget, merge normally | Uses the sync merge path, which the 403 forbids only for stacked PRs.            | Fits the per-PR model but loses the stack link; extra API calls. Inference.                                                                                                                                                                                                           |
| D. Merge queue / Mergify                             | Native queue handles stacks atomically.                                          | Needs `merge_group` checks; bot bump commits sit outside a queue's flow (inference); would replace the bot.                                                                                                                                                                           |

Inference: keep A and make the bot refuse a non-bottom PR with a clear message (read the stack through the REST API), rather than silently merging the PRs below it without their version commits.

## Open items

- Read the primary pages (merge how-to, reference, REST `pulls/stacks`, async merge section of REST pulls, APIs and webhooks, troubleshooting): needs `docs.github.com` and `github.blog` allowed.
- Exact `merge-async` request/response, `merge_action` and `bypass_rules` semantics; the bypass contradiction between the reference and CLI pages.
- Whether `[skip ci]` version commits on a stacked PR leave required checks unsatisfied (the reason `bypass_rules` was needed).
- Whether upper PRs get CI with a non-`main` base; retarget timing after a bottom merge; plan availability; webhook action names.
- Aviator's stack handling.
