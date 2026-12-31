---
section: '03'
title: 'System Scope and Context'
lifecycle: published
tags: [context, c4]
key_files:
  - bin/aif.js
  - servers/gmail/auth.js
---

> Who and what ai-foundation talks to, at the C4 System Context (L1) level.

## Context diagram

```mermaid
graph TD
  Dev["Human Developer\n(Person)"]
  CLI["ai-foundation CLI (aif)\nInstalls, validates, indexes"]
  Harness["AI Harness\nClaude Code, Kiro, or any tool\nthat loads installed files"]
  Project["Target Project Repo\nowns .aiconfig.json, knowledge/, plans/"]
  GitHub["GitHub\nsource, PRs, CI checks"]

  Dev -->|runs install/validate/index| CLI
  Dev -->|reviews and merges PRs| GitHub
  CLI -->|writes harness-native components into| Project
  Harness -->|loads installed components from,\nat agent runtime| Project
  CLI -.->|reads/writes via git\nsource, not a runtime dependency| GitHub
```

(A `C4Context`-notation version of this diagram renders broken on GitHub — its Mermaid
C4 support is inconsistent — so this uses a plain flowchart instead, same as §5.)

## Business context

Domain-level communication partners and what they exchange, independent of protocol:

| Partner                           | Domain-level exchange                                                                                                                                                                                 |
| --------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Human developer / project adopter | Chooses a bundle and approves plans for large work; receives an installed rule set (agents, skills, steering, standards) tailored to that choice.                                                     |
| AI harness                        | Receives the installed, harness-native component set and runs agents against it — a domain-level "consumer of the compiled output," not yet a specific protocol.                                      |
| Target project repo               | Supplies its own `.aiconfig.json` (bundle choice, paths, standards tags); receives the components `aif install` writes.                                                                               |
| GitHub                            | A development-time partner for this repo's own source/PRs — not a runtime partner of the CLI. The one runtime use is `skill/findings`, which reads and writes issues through `ai-git gh-api` (§5.06). |

## Technical context

The actual channels and protocols behind the exchanges above:

| Channel                | Detail                                                                                                                                                                                                 |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Local filesystem       | `aif install`/`uninstall`/`validate`/`index`/`config`/`init` read and write the local filesystem only — no network (§2 Constraints). `diagrams` also works on local files, and is the exception below. |
| Playwright download    | The first `aif diagrams` run that needs a browser downloads headless Chromium from Playwright's servers (§5.09).                                                                                       |
| git / HTTPS            | Source control and PRs, via whatever git client (or `ai-git`) a human or agent invokes directly — not a dependency the CLI opens itself.                                                               |
| MCP over stdio         | Locally-implemented servers (`servers/gmail`) speak MCP over stdio, spawned by the harness's own MCP host at agent runtime.                                                                            |
| Per-server credentials | Gmail uses OAuth2 (`servers/gmail/auth.js`).                                                                                                                                                           |

## Out of scope here

Internal decomposition (agents/skills/steering/lib) is §5 Building Blocks, not
context — this section only covers ai-foundation's boundary with the outside world.
