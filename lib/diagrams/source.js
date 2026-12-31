// ------------------------------
// source.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Pure handling of markdown and Mermaid source text: find sequence diagrams,
 * read and write the lines `aif diagrams` owns, and break long text.
 */

import { createHash } from 'node:crypto';

/** Widest line of message or box title text, in px: one lifeline gap, less room for wider fonts. */
export const MAX_TEXT_WIDTH = 170;
export const BOX_TEXT_MARGIN = 20;
export const CSS_START = '.aif-layout{}';
export const CSS_END = '.aif-layout-end{}';

const FENCE = /^([ \t]*)(`{3,}|~{3,})[ \t]*mermaid[ \t]*$/;
const MARKER = /^\s*%%\s*aif-diagram\s+v=/;
const ALLOW = /^\s*%%\s*aif-diagram-allow\s*:\s*(.*)$/;
const INIT = /^[ \t]*%%\{\s*init(?:ialize)?\s*:\s*([\s\S]*?)\}%%[ \t]*\r?\n?/m;
const ARROW = '(?:<<-->>|<<->>|-->>|->>|--x|-x|--\\)|-\\)|-->|->)';
const MESSAGE = new RegExp(`^(\\s*[^:%\\n]*?${ARROW}[^:\\n]*:[ \\t]*)(.*)$`);
const TITLE = /^(\s*(?:alt|else|opt|loop|par|and|critical|option|break)[ \t]+)(.*)$/;
const BREAK = /<br\s*\/?>/i;

/**
 * @typedef {object} Block
 * @property {number} start - Index of the first line inside the fence
 * @property {number} end - Index of the closing fence line
 * @property {string} indent - Indentation of the fence
 * @property {string} code - The diagram, without that indentation, joined by `\n`
 */

/**
 * The `mermaid` fences of a markdown file. An unclosed fence is ignored.
 * @param {string[]} lines - The file split on `\n`, carriage returns removed
 * @returns {Block[]}
 */
export function findBlocks(lines) {
  const blocks = [];
  for (let i = 0; i < lines.length; i++) {
    const open = FENCE.exec(lines[i]);
    if (!open) continue;
    const [, indent, fence] = open;
    const close = new RegExp(`^[ \\t]*${fence[0]}{${fence.length},}[ \\t]*$`);
    const end = lines.findIndex((line, j) => j > i && close.test(line));
    if (end === -1) break;
    const code = lines
      .slice(i + 1, end)
      .map((line) => (line.startsWith(indent) ? line.slice(indent.length) : line))
      .join('\n');
    blocks.push({ start: i + 1, end, indent, code });
    i = end;
  }
  return blocks;
}

/**
 * @param {string} code
 * @returns {boolean} Whether the diagram, past front matter and comments, is a sequence diagram
 */
export function isSequence(code) {
  const body = code
    .replace(/^\s*---\n[\s\S]*?\n---\n/, '')
    .replace(/%%\{[\s\S]*?\}%%/g, '')
    .split('\n')
    .find((line) => line.trim() && !line.trim().startsWith('%%'));
  return body?.trim() === 'sequenceDiagram';
}

/**
 * @param {string} code
 * @returns {string | null} The opt-out reason (may be empty), or null when there is no opt-out
 */
export function allowReason(code) {
  for (const line of code.split('\n')) {
    const match = ALLOW.exec(line);
    if (match) return match[1].trim();
  }
  return null;
}

/**
 * Read the author's init directive.
 * @param {string} code
 * @returns {{ config: Record<string, any>, rest: string }}
 * @throws {Error} When a directive is present but is not readable as JSON
 */
export function readInit(code) {
  const match = INIT.exec(code);
  if (!match) return { config: {}, rest: code };
  const text = match[1].trim();
  let config;
  try {
    config = JSON.parse(text);
  } catch {
    try {
      config = JSON.parse(text.replaceAll("'", '"'));
    } catch (err) {
      throw new Error('the init line is not valid JSON', { cause: err });
    }
  }
  return { config, rest: code.slice(0, match.index) + code.slice(match.index + match[0].length) };
}

/**
 * Remove everything a previous run added, keeping the author's other settings.
 * @param {string} code
 * @returns {{ config: Record<string, any>, body: string }}
 */
export function stripOwned(code) {
  const { config, rest } = readInit(code);
  if (typeof config.themeCSS === 'string') {
    const start = config.themeCSS.indexOf(CSS_START);
    const end = config.themeCSS.indexOf(CSS_END);
    if (start !== -1 && end > start) {
      config.themeCSS =
        config.themeCSS.slice(0, start) + config.themeCSS.slice(end + CSS_END.length);
    }
    if (!config.themeCSS) delete config.themeCSS;
  }
  if (config.sequence?.boxTextMargin === BOX_TEXT_MARGIN) {
    delete config.sequence.boxTextMargin;
    if (Object.keys(config.sequence).length === 0) delete config.sequence;
  }
  const body = rest
    .split('\n')
    .filter((line) => !MARKER.test(line))
    .join('\n');
  return { config, body };
}

/**
 * Put the tool's lines back above `sequenceDiagram`.
 * @param {{ config: Record<string, any>, body: string, css: string, hasBoxes: boolean,
 *   marker: string | null }} parts
 * @returns {string}
 */
export function compose({ config, body, css, hasBoxes, marker }) {
  const merged = { ...config };
  if (hasBoxes) {
    const margin = merged.sequence?.boxTextMargin ?? 0;
    merged.sequence = { ...merged.sequence, boxTextMargin: Math.max(margin, BOX_TEXT_MARGIN) };
  }
  if (css) merged.themeCSS = `${merged.themeCSS ?? ''}${CSS_START}${css}${CSS_END}`;
  const added = [
    ...(Object.keys(merged).length ? [`%%{init: ${JSON.stringify(merged)}}%%`] : []),
    ...(marker ? [marker] : []),
  ];
  const lines = body.split('\n');
  const at = lines.findIndex((line) => line.trim() === 'sequenceDiagram');
  lines.splice(Math.max(at, 0), 0, ...added);
  return lines.join('\n');
}

/**
 * @param {string} version - Mermaid version the layout was made with
 * @param {Record<string, any>} config
 * @param {string} body
 * @returns {string} The comment recording what the layout was generated from
 */
export function markerLine(version, config, body) {
  const hash = createHash('sha256')
    .update(`${JSON.stringify(config)}\n${body}`)
    .digest('hex')
    .slice(0, 12);
  return `%% aif-diagram v=${version} hash=${hash}`;
}

/** The text after a message's colon or a box keyword, without a `wrap:` prefix. */
function textOf(line) {
  const match = MESSAGE.exec(line) ?? TITLE.exec(line);
  if (!match) return null;
  const prefix = /^(?:no)?wrap:\s*/.exec(match[2])?.[0] ?? '';
  return { head: match[1] + prefix, text: match[2].slice(prefix.length) };
}

/**
 * @param {string} body
 * @returns {string[]} Every word of message and box title text, to be measured
 */
export function wordsOf(body) {
  return body
    .split('\n')
    .flatMap((line) => textOf(line)?.text.split(BREAK) ?? [])
    .flatMap((segment) => segment.split(/\s+/))
    .filter(Boolean);
}

/**
 * Break message and box title lines wider than `max`. Author breaks are kept.
 * @param {string} body
 * @param {Map<string, number>} widths - Width in px of each word, and of `' '`
 * @param {number} [max]
 * @returns {string}
 */
export function wrapText(body, widths, max = MAX_TEXT_WIDTH) {
  const space = widths.get(' ') ?? 0;
  const wrap = (segment) => {
    const words = segment.split(/\s+/).filter(Boolean);
    const total = words.reduce((sum, w) => sum + widths.get(w), space * (words.length - 1));
    if (total <= max) return segment;
    const lines = [];
    let used = 0;
    for (const word of words) {
      const width = widths.get(word);
      if (lines.length && used + space + width <= max) {
        lines[lines.length - 1] += ` ${word}`;
        used += space + width;
      } else {
        lines.push(word);
        used = width;
      }
    }
    return lines.join('<br/>');
  };
  return body
    .split('\n')
    .map((line) => {
      const found = textOf(line);
      return found ? found.head + found.text.split(BREAK).map(wrap).join('<br/>') : line;
    })
    .join('\n');
}
