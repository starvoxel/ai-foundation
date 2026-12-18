// ------------------------------
// version-bump-logic.mjs
//
// Author: Starvoxel AI Agent - 2026-11-24
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Pure logic for .github/scripts/check-version-bumps.mjs: version ordering and
 * the rule that `package.json`'s version must move with every change to
 * shipped content, so the release workflow tags one release per merged change.
 */

/**
 * Paths whose content ships to consumers; a change to one is a release. An entry is a directory or an
 * exact file. Under `.github/` only what consumers pin by SHA ships: the actions, the reusable
 * `update-bundles.yml` and the scripts the actions run. Everything else (docs, tests, this repository's
 * own workflows and scripts, tooling config) is not.
 */
export const SHIPPED_DIRS = [
  'agents',
  'skills',
  'steering',
  'standards',
  'servers',
  'bundles',
  'projects',
  'bin',
  'lib',
  '.github/actions',
  '.github/workflows/update-bundles.yml',
  '.github/scripts/merge*.mjs',
  '.github/scripts/version-bump-logic.mjs',
  '.github/scripts/cleanup-branches.mjs',
  '.github/scripts/harness-changes.mjs',
  '.github/scripts/open-pr.mjs',
  '.github/scripts/open-pr-logic.mjs',
];

/** Dependency manifests never count as shipped content, so Dependabot PRs stay exempt. */
const DEPENDENCY_FILES = new Set(['package.json', 'package-lock.json']);

/**
 * Whether `newV` is strictly newer than `oldV`, comparing dot/dash/plus-separated parts numerically.
 * @param {string|number} oldV
 * @param {string|number} newV
 * @returns {boolean} true when `oldV` is older than `newV`
 */
export function isOlder(oldV, newV) {
  const parse = (/** @type {string|number} */ v) =>
    String(v)
      .split(/[.+-]/)
      .map((n) => (Number.isNaN(Number(n)) ? 0 : Number(n)));
  const a = parse(oldV);
  const b = parse(newV);
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const x = a[i] ?? 0;
    const y = b[i] ?? 0;
    if (y > x) return true;
    if (y < x) return false;
  }
  return false; // equal
}

/**
 * Whether a changed path is shipped content. Pure.
 * @param {string} path - Repo-relative path using `/`
 * @param {string[]} dirs - Directories whose content ships
 * @returns {boolean}
 */
/**
 * Whether `path` is the entry, or under it when the entry is a directory. `*` in an entry matches any
 * characters except `/` (so `.github/scripts/merge*.mjs` matches `merge.mjs` and `merge-logic.mjs`). Pure.
 * @param {string} path - Repo-relative path using `/`
 * @param {string} entry - A directory, an exact file, or a pattern with `*`
 * @returns {boolean}
 */
function matchesEntry(path, entry) {
  if (!entry.includes('*')) return path === entry || path.startsWith(`${entry}/`);
  const pattern = entry
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('[^/]*');
  return new RegExp(`^${pattern}(?:/.*)?$`).test(path);
}

function isShipped(path, dirs) {
  const base = path.slice(path.lastIndexOf('/') + 1);
  if (DEPENDENCY_FILES.has(base)) return false;
  return dirs.some((entry) => matchesEntry(path, entry));
}

/**
 * Paths among `changedPaths` that are shipped content. Pure.
 * @param {string[]} changedPaths - Repo-relative paths from `git diff --name-status`
 * @param {string[]} [dirs] - Directories whose content ships; ai-foundation's by default
 * @returns {string[]}
 */
export function shippedChanges(changedPaths, dirs = SHIPPED_DIRS) {
  return changedPaths.filter((path) => isShipped(path, dirs));
}

/**
 * Whether the changed paths require a `package.json` version bump. Pure.
 * @param {string[]} changedPaths
 * @param {string[]} [dirs] - Directories whose content ships; ai-foundation's by default, empty for none
 * @returns {boolean}
 */
export function needsPackageBump(changedPaths, dirs = SHIPPED_DIRS) {
  return shippedChanges(changedPaths, dirs).length > 0;
}

/**
 * Read the `version` of a `package.json` text; undefined when absent or unparsable. Pure.
 * @param {string} json
 * @returns {string|undefined}
 */
export function readVersion(json) {
  try {
    const version = JSON.parse(json)?.version;
    return typeof version === 'string' ? version : undefined;
  } catch {
    return undefined;
  }
}

/**
 * The error for a shipped change whose `package.json` version did not move
 * forward, or null when the rule is met or does not apply. Pure.
 * @param {{ changedPaths: string[], baseJson: string|null, headJson: string|null }} input -
 *   `baseJson`/`headJson` are the `package.json` texts at the base and head refs, null when absent
 * @returns {string|null}
 */
export function packageBumpError({ changedPaths, baseJson, headJson }) {
  const shipped = shippedChanges(changedPaths);
  if (shipped.length === 0 || baseJson === null) return null;
  const baseVersion = readVersion(baseJson);
  if (baseVersion === undefined) return null; // nothing to compare against
  const shown = `${shipped.slice(0, 3).join(', ')}${shipped.length > 3 ? ', …' : ''}`;
  const headVersion = headJson === null ? undefined : readVersion(headJson);
  if (headVersion === undefined) {
    return `package.json: version field is missing or unreadable, but shipped content changed (${shown})`;
  }
  if (headVersion === baseVersion) {
    return `package.json: shipped content changed (${shown}) but version stayed at '${baseVersion}'`;
  }
  if (isOlder(headVersion, baseVersion)) {
    return `package.json: version went backwards ('${baseVersion}' -> '${headVersion}')`;
  }
  return null;
}

/**
 * The error for a PR that edits `package.json`'s version when the `/merge` bot owns it, or null when
 * the version is untouched or unreadable. Pure.
 * @param {{ baseJson: string|null, headJson: string|null }} input - `package.json` texts at the base and head refs
 * @returns {string|null}
 */
export function packageVersionEditError({ baseJson, headJson }) {
  if (baseJson === null || headJson === null) return null;
  const baseVersion = readVersion(baseJson);
  const headVersion = readVersion(headJson);
  if (baseVersion === undefined || headVersion === undefined || baseVersion === headVersion) {
    return null;
  }
  return `package.json: version changed ('${baseVersion}' -> '${headVersion}'), but the /merge bot sets it; revert that edit`;
}

/**
 * Pick the branch a PR was most recently forked from: the candidate whose merge-base with HEAD is
 * the most recent. On a tie, `preferredRef` (the default branch) wins over an unrelated open
 * branch that merely contains the same tip, such as another PR that merged `main`; otherwise the
 * first candidate wins. Pure.
 * @param {Array<{ ref: string, date: number }>} candidates - Other branches with their merge-base commit time
 * @param {string} preferredRef - The ref to favour on a tie, e.g. `refs/remotes/origin/main`
 * @returns {string|null} The chosen ref, or null with no candidates
 */
export function pickParentRef(candidates, preferredRef) {
  let best = null;
  for (const candidate of candidates) {
    if (
      !best ||
      candidate.date > best.date ||
      (candidate.date === best.date && candidate.ref === preferredRef && best.ref !== preferredRef)
    ) {
      best = candidate;
    }
  }
  return best ? best.ref : null;
}
