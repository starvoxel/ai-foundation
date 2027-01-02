// ------------------------------
// kiro.js
//
// Author: Starvoxel AI Agent - 2026-10-02
// Plan: AIF-010
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Kiro harness adapter — transforms and installs ai-foundation components
 * into Kiro's native formats and locations.
 */

import { join } from 'node:path';
import { homedir } from 'node:os';
import { readFileSync, existsSync } from 'node:fs';
import { execSync } from 'node:child_process';
import YAML from 'yaml';

import {
  createAdapter,
  stripSkillPrefix,
  resolveTools,
  mapSingleTool,
  UNSUPPORTED,
} from './base.js';
import { parseFrontmatter, collectFiles, writeToTarget, hashContent } from '../file-utils.js';
import { TOOLS } from '../constants.js';

// --- Target paths ---

const kiroBase = join(homedir(), '.kiro');

export const TARGETS = {
  agents: join(kiroBase, 'agents'),
  steering: join(kiroBase, 'steering'),
  skills: join(kiroBase, 'skills'),
  servers: join(kiroBase, 'servers'),
  standards: join(kiroBase, 'standards'),
  mcpSettings: join(kiroBase, 'settings', 'mcp.json'),
};

// --- Install scope ---

/** True while targets point at a project (see enterScope). */
let isProjectScope = false;

/** Project-relative standards directory, written into project-scope steering. */
const PROJECT_STANDARDS_REF = '.kiro/standards';

/**
 * Target paths for a project-scope install. Kiro's workspace locations are
 * community-reported, not verified against Kiro itself (see
 * docs/research/project-scope-harness-locations.md and arc42 §11).
 * @param {string} projectRoot - Absolute project root
 * @returns {typeof TARGETS}
 */
export function projectTargets(projectRoot) {
  const base = join(projectRoot, '.kiro');
  return {
    agents: join(base, 'agents'),
    steering: join(base, 'steering'),
    skills: join(base, 'skills'),
    servers: join(base, 'servers'),
    standards: join(base, 'standards'),
    mcpSettings: join(base, 'settings', 'mcp.json'),
  };
}

/**
 * Point this adapter at a scope until the returned function is called.
 * Global scope leaves the current targets untouched.
 * @param {'global'|'project'} scope
 * @param {string} projectRoot - Absolute project root (used for project scope)
 * @returns {() => void} Restores the previous targets and scope
 */
export function enterScope(scope, projectRoot) {
  const saved = { ...TARGETS };
  const wasProjectScope = isProjectScope;
  if (scope === 'project') {
    Object.assign(TARGETS, projectTargets(projectRoot));
    isProjectScope = true;
  }
  return () => {
    Object.assign(TARGETS, saved);
    isProjectScope = wasProjectScope;
  };
}

/**
 * Standards directory as written into steering: absolute for global scope,
 * project-relative for project scope.
 * @returns {string}
 */
function standardsRef() {
  return isProjectScope ? PROJECT_STANDARDS_REF : TARGETS.standards;
}

// --- Tool name map ---

/**
 * Maps ai-foundation generic tool names to Kiro's built-in tool names.
 * Our generic names are aligned with Kiro/Copilot, so most are identity mappings.
 * The map serves as documentation of supported tools and the extension point for
 * future adapters where names diverge (e.g. Claude Code: shell → Bash).
 *
 * Every value is an array of native names (single-element for Kiro's
 * identity mappings), or `UNSUPPORTED` (shared marker, base.js): Kiro has no
 * confirmed native equivalent — verified absent, not unresearched. It is
 * dropped from the agent's tool list and reported at install rather than
 * guessed at or passed through, so it never masquerades as a working grant
 * (the mistake Claude Code's now-corrected `code` → `LSP` mapping made).
 */
export const TOOL_MAP = {
  [TOOLS.READ]: ['read'],
  [TOOLS.WRITE]: ['write'],
  [TOOLS.SHELL]: ['shell'],
  [TOOLS.WEB_SEARCH]: ['web_search'],
  [TOOLS.WEB_FETCH]: ['web_fetch'],
  [TOOLS.GREP]: ['grep'],
  [TOOLS.GLOB]: ['glob'],
  [TOOLS.CODE]: ['code'],
  [TOOLS.SUBAGENT]: ['subagent'],
  [TOOLS.PLAN]: UNSUPPORTED,
  [TOOLS.ASK_USER]: UNSUPPORTED,
  [TOOLS.TASK]: UNSUPPORTED,
  [TOOLS.SKILL]: UNSUPPORTED,

  // Platform-tool groups: Kiro has no agent-callable equivalent of the
  // claude-code-remote or Claude Code Desktop tools (plan Q8: Kiro Crew /
  // `introspect` are not verified, so nothing is mapped). Dropped and reported
  // at install.
  [TOOLS.SESSION_INFO]: UNSUPPORTED,
  [TOOLS.SESSION_FOLLOW_UP_DESKTOP]: UNSUPPORTED,
  [TOOLS.SESSION_FOLLOW_UP_CLOUD]: UNSUPPORTED,
  [TOOLS.SESSION_HAND_OFF_DESKTOP]: UNSUPPORTED,
  [TOOLS.SESSION_SETTINGS_DESKTOP]: UNSUPPORTED,
  [TOOLS.SESSION_SETTINGS_CLOUD]: UNSUPPORTED,
  [TOOLS.SESSION_START_DESKTOP]: UNSUPPORTED,
  [TOOLS.SESSION_START_CLOUD]: UNSUPPORTED,
  [TOOLS.SESSION_RETIRE_DESKTOP]: UNSUPPORTED,
  [TOOLS.SESSION_RETIRE_CLOUD]: UNSUPPORTED,
  [TOOLS.SESSION_CLEANUP]: UNSUPPORTED,
  [TOOLS.WORKTREE_CLEANUP]: UNSUPPORTED,
  [TOOLS.CLOUD_MOVE]: UNSUPPORTED,
  [TOOLS.TASK_PROPOSAL]: UNSUPPORTED,
  [TOOLS.PR_FOLLOW_THROUGH]: UNSUPPORTED,
  [TOOLS.PR_AUTO_ARCHIVE]: UNSUPPORTED,
  [TOOLS.PR_AUTOMATION]: UNSUPPORTED,
  [TOOLS.REPO_LIST]: UNSUPPORTED,
  [TOOLS.REPO_SCOPE_DESKTOP]: UNSUPPORTED,
  [TOOLS.REPO_SCOPE_CLOUD]: UNSUPPORTED,
  [TOOLS.SCHEDULED_READ_DESKTOP]: UNSUPPORTED,
  [TOOLS.SCHEDULED_READ_CLOUD]: UNSUPPORTED,
  [TOOLS.SCHEDULED_RUN_DESKTOP]: UNSUPPORTED,
  [TOOLS.SCHEDULED_RUN_CLOUD]: UNSUPPORTED,
  [TOOLS.SCHEDULED_EDIT_DESKTOP]: UNSUPPORTED,
  [TOOLS.SCHEDULED_EDIT_CLOUD]: UNSUPPORTED,
  [TOOLS.TERMINAL_READ]: UNSUPPORTED,
  [TOOLS.TERMINAL_RUN]: UNSUPPORTED,
  [TOOLS.FILE_VIEW]: UNSUPPORTED,
  [TOOLS.PLAN_DISPLAY]: UNSUPPORTED,
  [TOOLS.APP_LAYOUT]: UNSUPPORTED,
  [TOOLS.APP_WIDGETS]: UNSUPPORTED,
  [TOOLS.APP_INFO_DESKTOP]: UNSUPPORTED,
  [TOOLS.APP_INFO_CLOUD]: UNSUPPORTED,
  [TOOLS.APP_SETTINGS]: UNSUPPORTED,
  [TOOLS.ENVIRONMENT_EDIT_CLOUD]: UNSUPPORTED,
  [TOOLS.ACCESS_GRANT_CLOUD]: UNSUPPORTED,
  [TOOLS.BROWSER]: UNSUPPORTED,
  [TOOLS.COMPUTER_USE]: UNSUPPORTED,
};

// --- Tool mapping ---

/**
 * Servers whose tools Kiro cannot hold. Kiro silently ignores an
 * `@claude-code-remote/...` entry (plan Q6), so the adapter drops it and
 * reports the drop instead of passing it through as a false grant.
 */
export const FOREIGN_SERVERS = ['claude-code-remote'];

/**
 * Resolver inputs: `@server/tool` references for servers this framework
 * installs pass through unchanged (Kiro's own notation); foreign
 * platform servers resolve as unsupported.
 */
const resolverConfig = {
  toolMap: TOOL_MAP,
  mapRef: (ref) => ref,
  foreignServers: FOREIGN_SERVERS,
};

/**
 * Map a single tool name from our format to Kiro's format. Returns `null`
 * for a tool explicitly unsupported on Kiro (see TOOL_MAP), the `@server/tool`
 * reference unchanged, or the native name. A bare unknown name throws.
 * @param {string} name
 * @returns {string|null}
 * @throws {import('./base.js').UnknownToolError}
 */
export function mapToolName(name) {
  return mapSingleTool(name, resolverConfig);
}

// --- Transform functions ---

/**
 * Transform an ai-foundation agent YAML into Kiro's JSON agent format.
 * @param {import('../component-defs.js').AgentDef} agent - Parsed agent YAML object
 * @param {string[]} [dropped] - Receives the tool names dropped as unsupported
 * @returns {object} Kiro agent JSON
 * @throws {import('./base.js').UnknownToolError}
 */
export function transformAgent(agent, dropped = []) {
  const toolsResult = resolveTools(agent.tools || [], resolverConfig);
  const approvedResult = resolveTools(agent.approved_tools || [], resolverConfig);
  const tools = toolsResult.tools;
  const allowedTools = approvedResult.tools;
  for (const name of [...toolsResult.dropped, ...approvedResult.dropped]) {
    if (!dropped.includes(name)) dropped.push(name);
  }

  const resources = ['file://.kiro/steering/**/*.md'];

  if (Array.isArray(agent.skills)) {
    for (const ref of agent.skills) {
      const name = stripSkillPrefix(ref);
      if (name) {
        resources.push(`skill://.kiro/skills/${name}/SKILL.md`);
      }
    }
  }

  const result = {
    name: agent.name,
    description: agent.description,
    prompt: agent.prompt,
    tools,
    allowedTools,
    resources,
  };

  // Emit permission deny rules for blocked shell commands. Unlike Claude
  // Code, Kiro embeds this directly into the agent's own JSON — no shared
  // external script is needed, so Kiro configures no detectSharedResource.
  if (Array.isArray(agent.blocked_commands) && agent.blocked_commands.length > 0) {
    result.permissions = {
      rules: [{ capability: 'shell', match: agent.blocked_commands, effect: 'deny' }],
    };
  }

  return result;
}

/**
 * Transform steering file content for Kiro.
 * Rewrites frontmatter: file_patterns → inclusion + fileMatchPattern.
 * Strips framework-specific fields. Passes body through unchanged.
 *
 * @param {string} content - Raw markdown file content with YAML frontmatter
 * @returns {string} Transformed content with Kiro-compatible frontmatter
 */
export function transformSteering(content) {
  const { frontmatter, body } = parseFrontmatter(content);

  if (!frontmatter) {
    return content.replace(/\{\{standards_path\}\}/g, standardsRef());
  }

  const kiroFrontmatter = {};

  const filePatterns = frontmatter.file_patterns;
  if (Array.isArray(filePatterns) && filePatterns.length > 0) {
    kiroFrontmatter.inclusion = 'fileMatch';
    kiroFrontmatter.fileMatchPattern = filePatterns.join(', ');
  } else {
    kiroFrontmatter.inclusion = 'always';
  }

  const yamlStr = YAML.stringify(kiroFrontmatter).trim();
  const resolvedBody = body.replace(/\{\{standards_path\}\}/g, standardsRef());
  return `---\n${yamlStr}\n---\n${resolvedBody}`;
}

// --- Skill sources ---

/**
 * Get skill sources in the format expected by createAdapter.
 * @param {string} skillName
 * @param {string} repoRoot
 * @returns {Array<{src: string, targetPath: string}>}
 */
function getSkillSources(skillName, repoRoot) {
  const skillDir = join(repoRoot, 'skills', skillName);
  return collectFiles(skillDir).map((relPath) => ({
    src: join(skillDir, relPath),
    targetPath: join(TARGETS.skills, skillName, relPath),
  }));
}

// --- Create adapter instance ---

/**
 * Install an MCP server with stdio transport.
 * Copies runtime files to ~/.kiro/servers/{name}/, runs npm install,
 * and registers the server in ~/.kiro/settings/mcp.json.
 *
 * @param {string} name - Server folder name
 * @param {import('../component-defs.js').ServerDef} serverDef - Parsed server YAML definition
 * @param {string} repoRoot - Absolute path to the repository root
 * @param {import('./base.js').Log} [log] - Where progress lines go (default `console.log`)
 * @returns {Array<{path: string, hash: string}>|null} Manifest entries, or null when skipped at project scope
 */
function installMcpStdio(name, serverDef, repoRoot, log = console.log) {
  if (isProjectScope) {
    // Its npm dependencies and absolute entry point cannot be committed.
    console.error(
      `  ! server: ${name} skipped (stdio servers are not installed at project scope; install its bundle globally)`,
    );
    return null;
  }
  const installed = [];
  const serverSrcDir = join(repoRoot, 'servers', name);
  const serverTargetDir = join(TARGETS.servers, name);

  // Collect runtime files (exclude tests/ and .test.js files)
  const allFiles = collectFiles(serverSrcDir);
  const runtimeFiles = allFiles.filter((f) => !f.startsWith('tests/') && !f.endsWith('.test.js'));

  // Copy runtime files to target
  for (const relPath of runtimeFiles) {
    const src = join(serverSrcDir, relPath);
    const targetPath = join(serverTargetDir, relPath);
    const content = readFileSync(src);
    writeToTarget(targetPath, content);
    installed.push({ path: targetPath, hash: hashContent(content) });
  }

  // Run npm install in the target directory if package.json exists
  const targetPkgJson = join(serverTargetDir, 'package.json');
  if (existsSync(targetPkgJson)) {
    try {
      execSync('npm install --omit=dev', { cwd: serverTargetDir, stdio: 'pipe' });
    } catch (err) {
      console.error(`  ✗ npm install failed for server "${name}": ${err.message}`);
      return installed;
    }
  }

  // Register in mcp.json
  const entryPoint = join(serverTargetDir, 'index.js');
  const mcpEntry = {
    command: 'node',
    args: [entryPoint],
  };
  mergeMcpSettings(name, mcpEntry);

  log(`  ✓ server: ${name} (mcp/stdio)`);
  return installed;
}

/**
 * Install an MCP server with HTTP transport.
 * No files to copy — just registers the server URL in ~/.kiro/settings/mcp.json.
 *
 * @param {string} name - Server folder name
 * @param {import('../component-defs.js').ServerDef} serverDef - Parsed server YAML definition
 * @param {string} _repoRoot - Absolute path to the repository root (unused)
 * @param {import('./base.js').Log} [log] - Where progress lines go (default `console.log`)
 * @returns {Array<{path: string, hash: string}>|false} Manifest entries, or false when it failed before writing anything
 */
function installMcpHttp(name, serverDef, _repoRoot, log = console.log) {
  const installed = [];

  if (!serverDef.url) {
    console.error(`  ✗ server "${name}" has transport: http but no url field`);
    return false;
  }

  const mcpEntry = {
    type: 'http',
    url: serverDef.url,
  };

  if (serverDef.headers) {
    mcpEntry.headers = serverDef.headers;
  }

  mergeMcpSettings(name, mcpEntry);

  // No manifest entry for the shared settings file: a hash of the whole file reads as stale as
  // soon as the project adds its own server, and `aif install --check` compares aif's entries.
  log(`  ✓ server: ${name} (mcp/http)`);
  return installed;
}

/**
 * Read, merge, and write an entry into the MCP settings file.
 * Creates the file if it doesn't exist.
 *
 * @param {string} serverName - Key for the mcpServers object
 * @param {object} entry - The server config entry to merge
 */
function mergeMcpSettings(serverName, entry) {
  let settings = { mcpServers: {} };

  if (existsSync(TARGETS.mcpSettings)) {
    try {
      const content = readFileSync(TARGETS.mcpSettings, 'utf8');
      const parsed = JSON.parse(content);
      if (parsed && typeof parsed === 'object') {
        settings = parsed;
        if (!settings.mcpServers) settings.mcpServers = {};
      }
    } catch {
      // Corrupted file — overwrite
    }
  }

  settings.mcpServers[serverName] = entry;
  const output = JSON.stringify(settings, null, 2);
  writeToTarget(TARGETS.mcpSettings, output);
}

/**
 * Remove a server entry from the MCP settings file.
 *
 * @param {string} serverName - Key to remove from mcpServers
 */
export function removeMcpSetting(serverName) {
  if (!existsSync(TARGETS.mcpSettings)) return;

  try {
    const content = readFileSync(TARGETS.mcpSettings, 'utf8');
    const settings = JSON.parse(content);
    if (settings && settings.mcpServers) {
      delete settings.mcpServers[serverName];
      const output = JSON.stringify(settings, null, 2);
      writeToTarget(TARGETS.mcpSettings, output);
    }
  } catch {
    // If we can't parse it, leave it alone
  }
}

/**
 * MCP protocol installer — dispatches by transport type.
 *
 * @param {string} name - Server folder name
 * @param {import('../component-defs.js').ServerDef} serverDef - Parsed server YAML
 * @param {string} repoRoot - Repo root path
 * @param {import('./base.js').Log} [log] - Where progress lines go (default `console.log`)
 * @returns {Array<{path: string, hash: string}>|null|false} Manifest entries, null when skipped, false when it failed
 */
function installMcpServer(name, serverDef, repoRoot, log = console.log) {
  const transport = serverDef.transport || 'stdio';
  switch (transport) {
    case 'stdio':
      return installMcpStdio(name, serverDef, repoRoot, log);
    case 'http':
      return installMcpHttp(name, serverDef, repoRoot, log);
    default:
      console.error(`  ✗ server "${name}" has unsupported MCP transport: ${transport}`);
      return false;
  }
}

const adapter = createAdapter({
  harness: 'kiro',
  targets: TARGETS,
  toolMap: TOOL_MAP,
  transformAgent,
  transformSteering,
  agentExt: '.json',
  steeringDir: 'steering',
  getSkillSources,
  serverInstallers: {
    mcp: installMcpServer,
  },
  // No detectSharedResource / sharedResourceInstallers — Kiro has no
  // harness-level shared resources today (blocked_commands is embedded
  // directly into each agent's own JSON above).
});

// --- Re-export adapter install methods and shared utilities ---

export const installAgents = adapter.installAgents;
export const installSteering = adapter.installSteering;
export const installSkills = adapter.installSkills;
export const installServers = adapter.installServers;
export const installSharedResources = adapter.installSharedResources;
export const installStandards = adapter.installStandards;
export { parseFrontmatter } from '../file-utils.js';
