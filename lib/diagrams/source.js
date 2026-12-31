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
import { parseDocument } from 'yaml';

/** Lines wider than this are broken up front: GitHub shrinks a very wide diagram to fit. */
export const MAX_TEXT_WIDTH = 320;
/** The first limit for a line that does not fit where it is: about one lifeline gap. */
export const GAP_TEXT_WIDTH = 170;
/** Never break narrower than this: a ladder of single words reads worse than a report. */
export const MIN_TEXT_WIDTH = 100;
export const BOX_TEXT_MARGIN = 20;
export const CSS_START = '.aif-layout{}';
export const CSS_END = '.aif-layout-end{}';

// Any code fence, so that a `mermaid` fence quoted inside another one is left alone.
const FENCE = /^([ \t]*)(`{3,}(?=[^`]*$)|~{3,})[ \t]*(.*?)[ \t]*$/;
const MARKER = /^\s*%%\s*aif-diagram\s+v=/;
const ALLOW = /^\s*%%\s*aif-diagram-allow\s*:\s*(.*)$/;
const INIT = /^[ \t]*%%\{\s*init(?:ialize)?\s*:\s*([\s\S]*?)\}%%[ \t]*\r?\n?/gm;
// Statements that may hold an arrow and a colon without being a message.
const NOT_MESSAGE =
  /^\s*(?:%%|title\b|accTitle\b|accDescr\b|participant\b|actor\b|create\b|box\b|links?\b)/;
const ARROW = '(?:<<-->>|<<->>|-->>|->>|--x|-x|--\\)|-\\)|-->|->)';
const MESSAGE = new RegExp(`^(\\s*[^:%\\n]*?${ARROW}[^:\\n]*:[ \\t]*)(.*)$`);
const TITLE = /^(\s*(?:alt|else|opt|loop|par|and|critical|option|break)[ \t]+)(.*)$/;
const BREAK = /<br\s*\/?>/i;
// The named entity codes likely in a label; Mermaid draws the character.
const ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  colon: ':',
  semi: ';',
  num: '#',
};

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
    const [, indent, fence, info] = open;
    const close = new RegExp(`^[ \\t]*${fence[0]}{${fence.length},}[ \\t]*$`);
    const end = lines.findIndex((line, j) => j > i && close.test(line));
    if (end === -1) break;
    if (info !== 'mermaid') {
      i = end;
      continue;
    }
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
 * Read the author's init directives, merged as Mermaid merges them.
 * @param {string} code
 * @returns {{ config: Record<string, any>, rest: string }}
 * @throws {Error} When a directive is present but is not readable as JSON
 */
export function readInit(code) {
  let config = {};
  for (const [, text] of code.matchAll(INIT)) {
    config = deepMerge(config, parseJson(text.trim()));
  }
  return { config, rest: code.replace(INIT, '') };
}

/** Plain objects merge key by key at every depth; anything else is replaced. */
function deepMerge(base, next) {
  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  if (!isObject(base) || !isObject(next)) return next;
  const merged = { ...base };
  for (const [key, value] of Object.entries(next)) {
    merged[key] = Object.hasOwn(base, key) ? deepMerge(base[key], value) : value;
  }
  return merged;
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    try {
      return JSON.parse(text.replaceAll("'", '"'));
    } catch (err) {
      throw new Error('the init line is not valid JSON', { cause: err });
    }
  }
}

// Selectors that reach the texts and tab the tool places, and the properties that move them.
const PLACED =
  /\.(?:messageText|loopText|sectionTitle|labelText|labelBox)\b|(?:^|[\s>+~])t(?:ext|span)\b/;
const NOT_PLACED = /\.(?:actor|note|noteText|sequenceNumber)\b/;
// What a selector excludes says nothing about what it reaches.
const EXCLUSION = /:not\([^()]*\)/g;
const MOVES = /^\s*(?:transform(?:-origin)?|translate|text-anchor)\s*:/i;

/**
 * Take hand-written positioning out of CSS, keeping everything else.
 * @param {string} css
 * @returns {{ css: string, removed: string[] }} `removed` names the selectors that moved something
 */
export function removeOffsets(css) {
  const removed = [];
  const kept = css
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/([^{}]+)\{([^{}]*)\}/g, (rule, list, body) => {
      const declarations = body.split(';').filter((d) => d.trim());
      const still = declarations.filter((d) => !MOVES.test(d));
      const selectors = list.split(',').map((s) => s.trim());
      const placed = selectors.filter((s) => {
        const reaches = s.replace(EXCLUSION, '');
        return PLACED.test(reaches) && !NOT_PLACED.test(reaches);
      });
      if (!placed.length || still.length === declarations.length) return rule;
      removed.push(...placed);
      const others = selectors.filter((s) => !placed.includes(s));
      const write = (names, decls) =>
        names.length && decls.length ? `${names.join(',')}{${decls.join(';')}}` : '';
      return write(others, declarations) + write(placed, still);
    });
  return { css: removed.length ? kept.trim() : css, removed };
}

/**
 * Lift `themeCSS` out of front matter: the generated init line would override it there.
 * @param {string} code
 * @returns {{ code: string, themeCSS?: string, boxTextMargin?: number }}
 */
function readFrontMatter(code) {
  const match = /^\s*---\n([\s\S]*?)\n---[ \t]*\n/.exec(code);
  if (!match) return { code };
  const document = parseDocument(match[1]);
  if (document.errors.length) return { code };
  const settings = document.toJS()?.config;
  const boxTextMargin = settings?.sequence?.boxTextMargin;
  if (typeof settings?.themeCSS !== 'string') return { code, boxTextMargin };
  document.deleteIn(['config', 'themeCSS']);
  if (!Object.keys(document.toJS().config).length) document.delete('config');
  const left = Object.keys(document.toJS() ?? {}).length;
  const head = left ? `---\n${document.toString().trimEnd()}\n---\n` : '';
  return { code: head + code.slice(match[0].length), themeCSS: settings.themeCSS, boxTextMargin };
}

/** `themeCSS` without the block a previous run added. */
function withoutBlock(css) {
  if (typeof css !== 'string') return '';
  const start = css.indexOf(CSS_START);
  const end = css.indexOf(CSS_END);
  return start !== -1 && end > start ? css.slice(0, start) + css.slice(end + CSS_END.length) : css;
}

/**
 * Remove the CSS and comment a previous run added, and any hand-written offsets.
 * Every other setting stays. `boxTextMargin` stays too: it cannot be told apart
 * from the author's own.
 * @param {string} code
 * @returns {{ config: Record<string, any>, body: string, removed: string[] }}
 */
export function stripOwned(code) {
  const front = readFrontMatter(code);
  const { config, rest } = readInit(front.code);
  if (front.boxTextMargin !== undefined && config.sequence?.boxTextMargin === undefined) {
    config.sequence = { ...config.sequence, boxTextMargin: front.boxTextMargin };
  }
  // The tool's own block goes first, so an init line holding only that is not mistaken
  // for the author's styling.
  const own = withoutBlock(config.themeCSS);
  if (own && front.themeCSS && own !== front.themeCSS) {
    throw new Error('themeCSS is set in both front matter and the init line; keep one');
  }
  let themeCSS = own || front.themeCSS;
  let removed = [];
  if (themeCSS) {
    ({ css: themeCSS, removed } = removeOffsets(themeCSS));
    if (/[<>]/.test(themeCSS)) {
      throw new Error('themeCSS holds < or >, which makes Mermaid drop it from an init line');
    }
  }
  if (themeCSS) config.themeCSS = themeCSS;
  else delete config.themeCSS;
  const body = rest
    .split('\n')
    .filter((line) => !MARKER.test(line))
    .join('\n');
  return { config, body, removed };
}

/**
 * @param {Record<string, any>} config
 * @param {boolean} hasBoxes
 * @returns {Record<string, any>} The settings, with room for tab labels when there are boxes
 */
export function withBoxMargin(config, hasBoxes) {
  if (!hasBoxes) return config;
  const margin = Math.max(config.sequence?.boxTextMargin ?? 0, BOX_TEXT_MARGIN);
  return { ...config, sequence: { ...config.sequence, boxTextMargin: margin } };
}

/**
 * Put the tool's lines back above `sequenceDiagram`.
 * @param {{ config: Record<string, any>, body: string, css: string, hasBoxes: boolean,
 *   marker: string | null }} parts
 * @returns {string}
 */
export function compose({ config, body, css, hasBoxes, marker }) {
  const merged = { ...withBoxMargin(config, hasBoxes) };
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

/**
 * Split a line as Mermaid reads it: statements separated by `;`, then an optional
 * `#` comment. The `;` and `#` of an entity code such as `#59;` are text.
 * @param {string} line
 * @returns {string[]} Statements and, between them, their separators
 */
export function splitStatements(line) {
  const parts = [''];
  const tokens = line.split(/(#\w+;|;|#)/);
  for (let i = 0; i < tokens.length; i++) {
    if (tokens[i] === '#') {
      parts.push(tokens.slice(i).join(''), '');
      break;
    }
    if (tokens[i] === ';') parts.push(';', '');
    else parts[parts.length - 1] += tokens[i];
  }
  return parts;
}

/** The text after a message's colon or a box keyword, without a `wrap:` prefix. */
function textOf(statement) {
  if (NOT_MESSAGE.test(statement)) return null;
  const match = MESSAGE.exec(statement) ?? TITLE.exec(statement);
  // Math is left whole: a break inside `$$…$$` would spoil it.
  if (!match || match[2].includes('$$')) return null;
  const prefix = /^(?:no)?wrap:\s*/.exec(match[2])?.[0] ?? '';
  return { head: match[1] + prefix, text: match[2].slice(prefix.length) };
}

/** Apply `change` to every message and title statement, leaving the rest as written. */
function mapText(body, change) {
  let inDescription = false;
  return body
    .split('\n')
    .map((line) => {
      if (inDescription || /^\s*accDescr\s*\{/.test(line)) {
        inDescription = !line.includes('}');
        return line;
      }
      if (line.trim().startsWith('%%')) return line;
      return splitStatements(line)
        .map((part, i) => {
          const found = i % 2 ? null : textOf(part);
          return found ? found.head + change(found.text) : part;
        })
        .join('');
    })
    .join('\n');
}

/**
 * @param {string} body
 * @returns {string[]} Every word of message and box title text, to be measured
 */
export function wordsOf(body) {
  const words = [];
  mapText(body, (text) => {
    words.push(
      ...text
        .split(BREAK)
        .flatMap((s) => s.split(/\s+/))
        .filter(Boolean),
    );
    return text;
  });
  return words;
}

/**
 * @param {string} text - As written or as drawn
 * @returns {string} What the two have in common: no breaks, spaces or title brackets
 */
export function textKey(text) {
  return text
    .replace(/<br\s*\/?>/gi, '')
    .replace(/#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/#(\w+);/g, (code, name) => ENTITIES[name] ?? code)
    .replace(/[\s[\]]/g, '');
}

/**
 * Break message and box title lines that are too wide. Author breaks are kept.
 * @param {string} body
 * @param {Map<string, number>} widths - Width in px of each word, and of `' '`
 * @param {Map<string, number>} [limits] - Narrower limits, by `textKey`
 * @returns {string}
 */
export function wrapText(body, widths, limits = new Map()) {
  const space = widths.get(' ') ?? 0;
  const wrap = (segment, max) => {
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
  return mapText(body, (text) => {
    const max = limits.get(textKey(text)) ?? MAX_TEXT_WIDTH;
    return text
      .split(BREAK)
      .map((segment) => wrap(segment, max))
      .join('<br/>');
  });
}
