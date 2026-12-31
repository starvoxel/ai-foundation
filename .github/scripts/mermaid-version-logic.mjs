// ------------------------------
// mermaid-version-logic.mjs
//
// Author: Starvoxel AI Agent - 2026-12-30
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Pure rules for `mermaid-version.mjs`: read the version out of the text of a
 * rendered `info` diagram, and decide what to do with the tracking issue.
 */

export const LABEL = 'mermaid-version';

/**
 * @param {string} text - Text content of the rendered diagram
 * @returns {string | undefined} Plain `x.y.z`, so it is safe to put in an issue
 */
export function parseVersion(text) {
  return /\bv(\d{1,4}\.\d{1,4}\.\d{1,4})\b/.exec(text)?.[1];
}

/**
 * One open issue while GitHub differs from the recorded version; none once it matches.
 * @param {{ expected: string, actual: string, issue?: { number: number, title: string }, runUrl?: string }} input
 * @returns {{ action: 'none' } | { action: 'close', number: number } |
 *   { action: 'open' | 'update', number?: number, title: string, body: string }}
 */
export function planIssue({ expected, actual, issue, runUrl }) {
  if (actual === expected) {
    return issue ? { action: 'close', number: issue.number } : { action: 'none' };
  }
  const title = `GitHub now renders Mermaid ${actual} (recorded: ${expected})`;
  if (issue?.title === title) return { action: 'none' };
  const body = [
    `GitHub renders Mermaid **${actual}**; \`.github/mermaid-watch/version.json\` records **${expected}**.`,
    '',
    'Anything calibrated against the recorded version, such as generated `themeCSS` offsets, may now draw wrongly. Check it against the new version, then update `version.json`.',
    ...(runUrl ? ['', `Found by ${runUrl}`] : []),
  ].join('\n');
  return issue
    ? { action: 'update', number: issue.number, title, body }
    : { action: 'open', title, body };
}
