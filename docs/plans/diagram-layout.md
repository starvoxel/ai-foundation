# Plan: Sequence diagram layout tool

| Field       | Value      |
| ----------- | ---------- |
| Status      | Draft      |
| Approved by | Pending    |
| Created     | 2026-12-31 |

## Goal

Make Mermaid sequence diagrams read well on GitHub, in AIF and in any project that uses it: box titles left aligned under their tab, and no text drawn across a line. A tool generates the `themeCSS` offsets, so nobody maintains them by hand.

## Scope

- In: sequence diagrams in markdown files; box titles and tab labels; message text; automatic `<br/>` in messages and titles that do not fit; a check for stale or unfixed diagrams; authoring guidance; a CI integration that reports and can later block.
- Out: other diagram types (one line of guidance for self-linked entity-relationship records); moving note text; reordering participants; CI committing fixes; renderers other than GitHub.

## Approach

**Proven by the prototype** (commit `7917c25`, checked on GitHub): generated `themeCSS` left-aligns titles and centres tab labels when rendered with GitHub's Mermaid version. Mermaid silently drops an init value containing `<` or `>`. **Not yet proven:** the same for message text.

**Command.** `aif diagrams fix <files>` and `aif diagrams check <files>`, with pure layout logic in `lib/diagrams/` and a thin browser layer. A skill script cannot hold it, because skill scripts have no dependencies (§5.06).

**Dependencies.** `mermaid` (exactly GitHub's version) and `playwright` are dependencies of an npm workspace, `lib/diagrams/`, so a normal `npm install` includes them with no setup step. A light install, `npm ci --workspaces=false`, leaves them out: AIF's CI actions and this repository's CI jobs use it, except those that draw diagrams. Playwright ships no browser, so the first run that draws one downloads headless Chromium itself (about 280 MB); light installs never do. Full adds about 227 MB to `node_modules`. The recorded version moves from `.github/mermaid-watch/version.json` to `lib/diagrams/`; the watch reads it there and drops its own `package.json`. Dependabot ignores `mermaid`.

**Layout,** per diagram:

1. Break any message or title too wide for the space between two neighbouring lifelines, leaving a margin for wider viewer fonts. This edits the diagram source. Author breaks are kept.
2. Render, then move each message sideways into the free space between lifelines and activation bars, within its arrow's span and nearest its original position, and centre it there. A self-message moves to one side of its lifeline.
3. Place box titles and tab labels as in the prototype.
4. Render again and verify that no text crosses a line or other text. Anything that cannot be fixed is reported, never silently left.

Step 1 also addresses the prototype's largest risk: if no text widens the lifeline spacing, the layout stops depending on the viewer's font.

**Ownership of the init line.** The tool merges its keys into any existing init line and keeps the author's other settings. It records the Mermaid version and a hash of the diagram in a `%% aif-diagram` comment, so staleness is detected without a browser.

**Opt-out.** `%% aif-diagram-allow: <reason>` inside a diagram skips it in `check` and `fix`; a missing reason is a failure.

## Milestones

Each is one PR, opened after the previous one merges.

### 1. Layout and `fix`

- Does: the command, the workspace and automatic browser download, all four layout steps, and switching the other CI actions and jobs to the light install.
- Acceptance criteria: a fixture page covering the prototype's samples plus self-messages, skipped lifelines, long messages and activation bars passes step 4; running `fix` twice changes nothing; a light install contains neither package, and every command other than drawing works with it, with `fix` saying how to get the full one; **you confirm the page on GitHub** (desktop light and dark, and a phone) before the PR is opened.
- Verified by: unit tests on the pure logic with recorded geometry; an integration test that renders, in a CI job with a browser.

### 2. `check`

- Does: reports missing, stale or version-mismatched layout, and long note lines, with no browser. With a browser already downloaded, it also reports remaining overlaps; it never downloads one.
- Acceptance criteria: editing a fixed diagram or changing the recorded version makes `check` fail; it runs without a browser and says what it did not verify.
- Verified by: unit and command tests.

### 3. Authoring guidance

- Does: a `mermaid-diagrams` skill in the engineering bundle (when to run the tool; note line breaks; check GitHub's file view, not the PR diff), and a pointer from `steering/engineering/architecture-docs.md`.
- Acceptance criteria: `aif validate` passes; the engineer agent has the skill; the arc42 diagrams in this repository pass `check`.
- Verified by: `aif validate`, `check` on `docs/`, AI-component review.

### 4. CI integration

- Does: an `actions/diagrams` action and `aif install -I diagrams`, delivered like the merge bot. It annotates problems on PRs; the repository variable `DIAGRAMS_ENFORCE=true` makes them fail the job.
- Acceptance criteria: a consumer adds nothing but the installed workflow; report mode never fails on a diagram problem; enforce mode does; a tool error always fails.
- Verified by: action and integration-template tests; one live run in this repository.

## Requirements

- Security: diagram text from a PR is untrusted. Render with Mermaid's `strict` security level and all page network requests blocked. CI has `contents: read` only and never writes to the repository. `fix` writes only the files named and refuses symlinks.
- Logging: one line per diagram with its file, line number and outcome (fixed, clean, skipped with reason, unfixable). A renderer or version problem is an error, never a silent pass.

## Decisions

- CI committing fixes: not in this plan; possible later.
- Version bump label for milestones 1, 2 and 4: `bump:minor`.
- Arc42: a new §5 section for the layout tool, plus updates to §5.05, §5.07 and §5.08, land with the milestone that changes each.
