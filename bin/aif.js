#!/usr/bin/env node

/**
 * aif — AI Foundation CLI
 *
 * Entry point for installing, uninstalling, and managing ai-foundation
 * components across supported harnesses.
 */

import { COMMANDS, HARNESSES } from '../lib/constants.js';

// --- Argument parsing ---

/**
 * Short flag → canonical long flag, for the options typed often enough to
 * be worth a one-letter alias. Deliberately not exhaustive — commands
 * themselves are not short-aliased (install/init/index would collide on
 * "i"), only flags.
 *
 * -h is reserved for --help alone, per near-universal CLI convention.
 * bundle/harness are aliased uppercase instead of lowercase: they combine
 * on the same command (install), and harness had to be
 * uppercase to avoid colliding with -h, so bundle follows it rather than
 * mixing case within one command line.
 */
const SHORT_FLAG_ALIASES = {
  h: 'help',
  B: 'bundle',
  H: 'harness',
  I: 'integration',
};

/**
 * Parses raw argv into a structured command object.
 * @param {string[]} argv - process.argv.slice(2)
 * @returns {{ command: string|null, args: Record<string, string|boolean>, positional: string[] }}
 */
export function parseArgs(argv) {
  const result = { command: null, args: {}, positional: [] };

  if (argv.length === 0) {
    return result;
  }

  // First non-flag argument is the command
  let commandFound = false;
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];

    if (!commandFound && !arg.startsWith('-')) {
      result.command = arg;
      commandFound = true;
      continue;
    }

    if (arg.startsWith('--')) {
      const key = arg.slice(2);
      const next = argv[i + 1];
      // If next arg exists and isn't a flag, treat as the value
      if (next && !next.startsWith('-')) {
        result.args[key] = next;
        i++;
      } else {
        result.args[key] = true;
      }
    } else if (arg.startsWith('-') && arg.length > 1) {
      // Single-dash short flag (e.g. -k, -d), after the command has been
      // identified. Parsed the same way as its double-dash equivalent —
      // stored under the same key convention (single-character key), with
      // an optional value if the next arg isn't itself a flag.
      const key = arg.slice(1);
      const next = argv[i + 1];
      if (next && !next.startsWith('-')) {
        result.args[key] = next;
        i++;
      } else {
        result.args[key] = true;
      }
    } else if (!commandFound) {
      // Flag before command
      const key = arg.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith('-')) {
        result.args[key] = next;
        i++;
      } else {
        result.args[key] = true;
      }
    } else {
      // Non-flag after command
      result.positional.push(arg);
    }
  }

  // Normalize short flags onto their canonical long form so every command
  // handler only ever has to read the long key. Long form wins if both
  // are somehow given.
  for (const [short, long] of Object.entries(SHORT_FLAG_ALIASES)) {
    if (short in result.args && !(long in result.args)) {
      result.args[long] = result.args[short];
    }
  }

  return result;
}

// --- Help ---

const USAGE = `
aif — AI Foundation CLI

Usage:
  aif <command> [options]

Commands:
  install     Install a bundle to a harness
  uninstall   Uninstall a bundle from a harness
  status      Show what is currently installed
  list        List available bundles, agents, skills, or servers
  validate    Check repo health (schema, refs, bundles, skill-deps)
  index       Generate an architecture index for a project
  init        Scaffold a new project directory
  config      Resolve a .aiconfig.json field, falling back to its default
  diagrams    Lay out the Mermaid sequence diagrams in markdown files (diagrams fix <files>)

Options:
  -B, --bundle <name>   Bundle to install/uninstall (comma-separated for multiple, install only)
  -I, --integration <n> Project integration to install: checks, update, hooks, session-start, all
                        (comma-separated; project scope only)
  -H, --harness <name>  Target harness (${HARNESSES.join(', ')})
  --scope <scope>       project (default: this project, to commit) or global (home directory)
  --update              Update all installed bundles that are stale
  --check               Verify without writing (index command); with install --scope project,
                        report drift in the committed install
  --skip-project        install --scope global: skip bundles this project installs at project scope
  --force               install -I: overwrite an integration file you have edited
  --pin <sha>           install -I, init: commit to pin workflows to (with --pin-version <vX.Y.Z>);
                        default: the latest release tag in this ai-foundation checkout
  -h, --help            Show this help message

Init Options:
  --name <name>         Project directory name
  --language <lang>     Primary language; seeds the standards tags (e.g. csharp, javascript)
  --standards <list>    Comma-separated standard tags (e.g. csharp,avalonia)
  --interactive         Force interactive prompts (flag values as defaults)
  --with-default-bundles  Also install the default bundles at project scope (Claude Code)
  --cloud-steps         Only print the steps to set up a Claude Code cloud environment (no scaffolding, no --name)

Examples:
  aif install --bundle engineering --harness claude
  aif install -B engineering -H claude
  aif install --bundle engineering,product --harness kiro
  aif install --update
  aif install --check
  aif install -I all
  aif install -I checks,hooks
  aif install --scope global -B engineering -H kiro
  aif uninstall --bundle engineering --harness kiro
  aif status
  aif status --scope global
  aif list bundles
  aif validate
  aif validate schema
  aif validate skill-deps
  aif index architecture
  aif index architecture --check
  aif index architecture --commit-msg .git/COMMIT_EDITMSG
  aif init --name my-app --language csharp
  aif init --interactive
  aif init --cloud-steps
  aif config paths.research
  aif config paths.research --abs
  aif diagrams fix docs/architecture/06_runtime.md
`.trim();

function printHelp() {
  console.log(USAGE);
}

// --- Command routing ---

import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';

import { runInstall } from '../lib/commands/install.js';
import { runUninstall } from '../lib/commands/uninstall.js';
import { runStatus } from '../lib/commands/status.js';
import { runList } from '../lib/commands/list.js';
import { runValidate } from '../lib/commands/validate.js';
import { runIndex } from '../lib/commands/index.js';
import { runInit } from '../lib/commands/init.js';
import { runConfig } from '../lib/commands/config.js';
import { runDiagrams } from '../lib/commands/diagrams.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, '..');

/**
 * Routes a parsed command to the appropriate handler.
 * @param {{ command: string|null, args: Record<string, string|boolean>, positional: string[] }} parsed
 * @returns {Promise<number>} exit code
 */
export async function run(parsed) {
  if (!parsed.command || parsed.args.help) {
    printHelp();
    return parsed.args.help ? 0 : 1;
  }

  if (!COMMANDS.includes(parsed.command)) {
    console.error(`Unknown command: ${parsed.command}`);
    console.error(`Available commands: ${COMMANDS.join(', ')}`);
    return 1;
  }

  switch (parsed.command) {
    case 'install':
      return runInstall(parsed, REPO_ROOT, process.cwd());
    case 'uninstall':
      return runUninstall(parsed, REPO_ROOT, process.cwd());
    case 'status':
      return runStatus(parsed, REPO_ROOT, process.cwd());
    case 'list':
      return runList(parsed, REPO_ROOT);
    case 'validate':
      return runValidate(parsed, REPO_ROOT);
    case 'index':
      return runIndex(parsed, process.cwd());
    case 'init':
      return runInit(parsed, process.cwd());
    case 'config':
      return runConfig(parsed, process.cwd());
    case 'diagrams':
      return runDiagrams(parsed, process.cwd());
    default:
      return 1;
  }
}

// --- Main (only when run directly) ---

import { realpathSync } from 'node:fs';

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(__filename) === realpathSync(resolve(process.argv[1]));
  } catch {
    return false;
  }
}

if (isMain()) {
  const parsed = parseArgs(process.argv.slice(2));
  const exitCode = await run(parsed);
  process.exitCode = exitCode;
}
