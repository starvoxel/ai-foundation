---
section: '05.05'
title: 'Command layer'
lifecycle: published
tags: [building-blocks, commands]
key_files:
  - lib/commands/install.js
  - lib/commands/install-core.js
  - lib/commands/install-check.js
  - lib/commands/uninstall.js
  - lib/commands/status.js
  - lib/commands/list.js
  - lib/commands/validate.js
  - lib/commands/index.js
  - lib/commands/init.js
  - lib/cloud-setup-steps.js
  - scripts/cloud-setup-bootstrap.sh
  - lib/commands/config.js
  - lib/commands/diagrams.js
---

> One file per `aif <verb>` subcommand — what each one actually resolves, reads,
> or writes, and which Core libraries/Harness adapters it calls straight into.

## Overview Diagram

```mermaid
graph TD
  Install["install.js"]
  Core["install-core.js"]
  Check["install-check.js"]
  Uninstall["uninstall.js"]
  Status["status.js"]
  List["list.js"]
  Validate["validate.js"]
  Index["index.js"]
  Init["init.js"]
  Config["config.js"]
  Diagrams["diagrams.js"]

  Resolver["resolver.js (§5.01)"]
  SkillMentions["skill-mentions.js (§5.03)"]
  Manifest["manifest.js (§5.03)"]
  HashLib["source-hashes/io.js + pure.js (§5.03)"]
  Architecture["architecture.js (§5.04)"]
  AiConfig["aiconfig.js (§5.03)"]
  ProjInit["project-init.js (§5.03)"]
  Claude["claude.js (§5.02)"]
  Kiro["kiro.js (§5.02)"]

  Install --> Core & Manifest & HashLib
  Core --> Resolver & Claude & Kiro & Manifest & HashLib
  Uninstall --> Manifest & Claude & Kiro
  Core --> Uninstall
  Install --> Check
  Check --> Core
  Init --> Install
  Status --> Manifest & HashLib
  List --> Resolver
  Validate --> Resolver & SkillMentions
  Index --> Architecture & AiConfig
  Init --> ProjInit
  Config --> AiConfig
  Diagrams --> Layout["lib/diagrams (§5.09)"]
```

## Motivation

Ten files sharing one uniform shape (parse this command's own args, call straight
into whichever Core library/Harness adapter does the real work, return) — genuinely
one cohesive whitebox, not six unrelated responsibilities the way §5.03 is. The
split from `05_building_blocks.md` isn't because any single command is complex
enough to need its own diagram (none is); it's the same `key_files`-list-length
reasoning §5.03 already gives for its own existence: ten files' individual
freshness needs somewhere to be tracked without bloating the Level-1 doc's own
list past what keeps a rename or deletion there a meaningful signal.

## Contained Building Blocks

| Block                     | Responsibility                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | Interface                                                                                             |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `install.js`              | Resolves the mode and scope, then installs each bundle through `install-core.js`. `-I/--integration` installs project integrations instead of or alongside bundles (§5.08). `--scope project\|global` (project by default) picks the target (§5.02 "Install scope"); project scope always reinstalls rather than trusting source hashes, since its output is committed. `--skip-project` drops bundles the project's own manifest already lists, so a global install does not duplicate them.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `runInstall(parsed, repoRoot, projectRoot)`                                                           |
| `install-core.js`         | Shared by `install.js` and `install-check.js`, so they do not import each other: the harness adapters, the per-scope install context, and installing one bundle. Resolves a bundle via `resolver.js`, writes its components through the target harness adapter (an unknown agent tool name fails the install, exit 1), records the result in the manifest (a server that failed to install stays in the bundle's server list, so the next install retries it). Progress lines go through the context's `log`, which `installContext(..., { quiet: true })` turns into a no-op (as `install-check.js` does); nothing reassigns `console.log`. On reinstall it removes what the bundle's previous install wrote and the new one does not (retired agents, skills, rules; servers and hooks nothing else uses), so upgrades leave no leftovers.                                                                                                                                                                                                         | `installBundle()`, `installContext()`, `withScope()`                                                  |
| `install-integrations.js` | `aif install -I <name>`, and the integration half of `--update` and `--check` (§5.08): reads the templates, resolves the release pin, writes each file under the rules in `planFile()`, records it in `.aif/.installs.yaml`, and prints one line per file and the snippets for files the project owns.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `installIntegrations()`, `updateIntegrations()`, `checkIntegrations()`                                |
| `install-check.js`        | `aif install --scope project --check`: reinstalls each harness's recorded bundles into a temporary project and compares files byte for byte with the committed ones, reporting changed, missing and retired paths. MCP settings files are compared by aif's own server entries only, since a project may add its own. Catches adapter changes that source hashes miss. Always exits 0; under GitHub Actions it also emits a warning annotation, which CI runs as a non-failing step.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | `runCheck(repoRoot, projectRoot)`, `diffInstall()`                                                    |
| `uninstall.js`            | Removes previously-installed files, at the given `--scope`, using the manifest's recorded file list, except files another bundle's entry also lists (e.g. standards); per-harness settings cleanup (e.g. MCP entries).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `runUninstall(parsed, repoRoot, projectRoot)`                                                         |
| `status.js`               | Reports what's installed vs. current source state (staleness), for each harness's project manifest or, with `--scope global`, the global manifest.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `runStatus(parsed, repoRoot, projectRoot)`                                                            |
| `list.js`                 | Lists available bundles/agents/skills/servers in this repo. No `standards` target.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | `runList(parsed, repoRoot)`                                                                           |
| `validate.js`             | Schema (including agent `tools`/`approved_tools` names: a `TOOLS` name or `@server/tool` reference), cross-reference, and bundle-resolution integrity checks (`aif validate`), including that a bundle's steering files exist. `schema` also rejects a malformed `requires_skills` field. A fourth target, `skill-deps` (part of the default run), checks `requires_skills` entries exist and that `skill/<name>` mentions in skill and steering files are declared, using `resolver.js`'s closure and `skill-mentions.js` (§5.03); other mentions are warnings that do not fail the run.                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `runValidate(parsed, repoRoot)`                                                                       |
| `index.js`                | Generates the architecture index (`aif index architecture`) on demand, deterministically; `--check` validates the source docs without reading any stored index; `--commit-msg <file>` is the `commit-msg` hook's advisory warning about staged `key_files` with no doc edit or waiver (always exits 0).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `runIndex(parsed, repoRoot)`, `resolveArchitecturePath()`                                             |
| `init.js`                 | Scaffolds a new project from `projects/_template/`, then installs the integrations (§5.08), interactively or via flags. The template (copied wholesale, dotfile directories included) includes the git hooks and session-start script that keep the gitignored architecture index fresh, `.claude/settings.json`, and a neutral `.gitignore`; the branch-cleanup workflow arrives as the `cleanup` integration, not as a copied script; executable bits are preserved on copy. `--with-default-bundles` then installs every `default: true` bundle for Claude Code at project scope. On success it prints the steps to set up a Claude Code cloud environment (the Setup script from `scripts/cloud-setup-bootstrap.sh`, the environment variable names, the project-scope install to commit, the optional `AIF_AGENT` override), framed by the pure `formatCloudSetupSteps()`; a failed init or install prints none. `--cloud-steps` prints only these steps (exit 1 if the bootstrap file is unreadable), needs no `--name` and scaffolds nothing. | `runInit(parsed, repoRoot)`, `promptForConfig()`, `printCloudSetupSteps()`, `formatCloudSetupSteps()` |
| `config.js`               | Resolves a single `.aiconfig.json` field to its configured value or documented default (`aif config <key>`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `diagrams.js`             | `aif diagrams fix <files>`: lays out the sequence diagrams in the named markdown files (§5.09) and reports each.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `runDiagrams(parsed, cwd)`, `fixText()`                                                               |

## Consumers

`bin/aif.js` is the sole caller of every command in this table — it parses argv
and dispatches to exactly one `run*()` handler per invocation (§5 Entry points).
`install.js` and `status.js` both compute source hashes through
`source-hashes/io.js` (§5.03) for freshness checking; no command owns that logic.
