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

/** The others make it a high severity finding, so `skill/findings` picks it up early. */
export const ISSUE_LABELS = [LABEL, 'finding', 'severity:high', 'source:scan'];

/** The header `skill/findings` reads from a finding's body. */
const FINDING_HEADER = [
  'files: lib/diagrams/version.json, lib/diagrams/package.json',
  "rule: the recorded Mermaid version matches GitHub's",
  'source: scan',
  'effort: M',
];

const MENTION = /^@[A-Za-z0-9-]+(\/[A-Za-z0-9_.-]+)?$/;

/**
 * Who to ping, from a space or comma separated list of `@org/team` or `@user`.
 * @param {string | undefined} text
 * @returns {{ mentions: string[], invalid: string[] }}
 */
export function parseMentions(text) {
  const words = (text ?? '').split(/[\s,]+/).filter(Boolean);
  return {
    mentions: words.filter((w) => MENTION.test(w)),
    invalid: words.filter((w) => !MENTION.test(w)),
  };
}

/**
 * @param {string} text - Text content of the rendered diagram
 * @returns {string | undefined} Plain `x.y.z`, so it is safe to put in an issue
 */
export function parseVersion(text) {
  return /\bv(\d{1,4}\.\d{1,4}\.\d{1,4})\b/.exec(text)?.[1];
}

/**
 * One open issue while GitHub differs from the recorded version; none once it matches.
 * @param {{ expected: string, actual: string, issue?: { number: number, title: string }, runUrl?: string, mentions?: string[] }} input
 * @returns {{ action: 'none' } | { action: 'close', number: number } |
 *   { action: 'open' | 'update', number?: number, title: string, body: string, comment?: string }}
 */
export function planIssue({ expected, actual, issue, runUrl, mentions = [] }) {
  if (actual === expected) {
    return issue ? { action: 'close', number: issue.number } : { action: 'none' };
  }
  const title = `GitHub now renders Mermaid ${actual} (recorded: ${expected})`;
  if (issue?.title === title) return { action: 'none' };
  const body = [
    ...FINDING_HEADER,
    '',
    `GitHub renders Mermaid **${actual}**; \`lib/diagrams/version.json\` records **${expected}**.`,
    '',
    'Anything calibrated against the recorded version, such as generated `themeCSS` offsets, may now draw wrongly. Check it against the new version, then update `version.json` and the `mermaid` version in `lib/diagrams/package.json`.',
    ...(runUrl ? ['', `Found by ${runUrl}`] : []),
    ...(mentions.length ? ['', `cc ${mentions.join(' ')}`] : []),
  ].join('\n');
  if (!issue) return { action: 'open', title, body };
  // Editing a body notifies nobody, so a newer version pings through a comment.
  const comment = mentions.length ? `${mentions.join(' ')} ${title}` : undefined;
  return { action: 'update', number: issue.number, title, body, comment };
}
