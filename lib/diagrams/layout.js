// ------------------------------
// layout.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Pure layout rules: from the geometry of a rendered sequence diagram, where each
 * text should go, the CSS that puts it there, and what is still wrong.
 *
 * All coordinates are in the SVG's own units.
 */

const TITLE_PAD = 8;
const MESSAGE_PAD = 4;
const BELOW_TAB = 6;
// A box edge this far before its first lifeline lets titles sit under the tab, past the line.
const EDGE_GAP = 12;
// How much further apart a box's edge and the one around it stay.
const NEST_GAP = 8;
// The most a box grows leftwards to make room for its title before the lifeline.
const MAX_GROWTH = 200;

/**
 * @typedef {{ left: number, right: number, top: number, bottom: number }} Rect
 * @typedef {{ x0: number, x1: number, top: number, bottom: number, edge?: boolean }} Obstacle -
 *   `edge` marks a box's own side, as against a lifeline or activation bar
 * @typedef {Rect & { nth: number, text?: string }} TextLine - A message text line; `nth` counts the SVG's own texts
 * @typedef {{ x1: number, x2: number, texts: TextLine[] }} Message
 * @typedef {Rect & { nth: number, x: number, head: boolean, text?: string }} TitleLine - `nth` counts the box's texts
 * @typedef {{ nth: number, left: number, right: number, tab: Rect | null, label: Rect | null,
 *   titles: TitleLine[], top?: number, bottom?: number,
 *   edges?: { nth: number, x1: number, x2: number, left?: number }[] }} Box - `nth` is the box group's place
 *   among the SVG's groups; `edges` are its `line` elements: `x1`, `x2` as Mermaid drew them,
 *   `left` where they are now
 * @typedef {Rect & { nth: number, below: number }} Group - A `box` grouping's title; `below` is the
 *   top of the participant boxes under it, `nth` the group's place among the SVG's groups
 * @typedef {{ left: number, right: number, lines: Obstacle[], notes: Rect[], messages: Message[],
 *   boxes: Box[], groups?: Group[] }} Geometry
 */

const overlapsY = (a, b) => a.top < b.bottom && b.top < a.bottom;
const width = (r) => r.right - r.left;

/**
 * The stretches between `from` and `to` that no line crosses at the height of `rect`.
 * @param {Obstacle[]} lines
 * @param {Rect} rect
 * @param {number} from
 * @param {number} to
 * @returns {{ from: number, to: number }[]}
 */
export function freeSpans(lines, rect, from, to) {
  const spans = [];
  let start = from;
  for (const line of lines.filter((l) => overlapsY(l, rect)).sort((a, b) => a.x0 - b.x0)) {
    if (line.x0 > start && start < to) spans.push({ from: start, to: Math.min(line.x0, to) });
    start = Math.max(start, line.x1);
  }
  if (start < to) spans.push({ from: start, to });
  return spans;
}

/** The rectangle around all lines of one text. */
function hull(rects) {
  return {
    left: Math.min(...rects.map((r) => r.left)),
    right: Math.max(...rects.map((r) => r.right)),
    top: Math.min(...rects.map((r) => r.top)),
    bottom: Math.max(...rects.map((r) => r.bottom)),
  };
}

/**
 * The centre a message's text should have: the free stretch within its arrow nearest
 * where Mermaid put it. A message to itself goes to the right of its lifeline, else the left.
 * @param {Geometry} geometry
 * @param {Message} message
 * @returns {number | null} null when it fits nowhere
 */
export function placeMessage(geometry, message) {
  const text = hull(message.texts);
  const need = width(text) + 2 * MESSAGE_PAD;
  const from = Math.min(message.x1, message.x2);
  const to = Math.max(message.x1, message.x2);
  const centre = (span) => (span.from + span.to) / 2;
  if (to - from < 2) {
    const spans = freeSpans(geometry.lines, text, geometry.left, geometry.right);
    const right = spans.find((s) => s.to > from + 8 && s.from >= from - 8);
    const left = spans.filter((s) => s.to <= from + 8).at(-1);
    const side = [right, left].find((s) => s && s.to - s.from >= need);
    if (!side) return null;
    return side === right
      ? side.from + MESSAGE_PAD + width(text) / 2
      : side.to - MESSAGE_PAD - width(text) / 2;
  }
  const original = (text.left + text.right) / 2;
  const fits = freeSpans(geometry.lines, text, from, to).filter((s) => s.to - s.from >= need);
  fits.sort((a, b) => Math.abs(centre(a) - original) - Math.abs(centre(b) - original));
  return fits.length ? centre(fits[0]) : null;
}

/** The lines of one title (a `<br/>` gives several) as groups. */
function titleBlocks(titles) {
  const blocks = [];
  for (const title of titles) {
    const last = blocks.at(-1)?.at(-1);
    const near = last && title.top - last.top < 1.6 * (title.bottom - title.top);
    if (near && last.head === title.head) blocks.at(-1).push(title);
    else blocks.push([title]);
  }
  return blocks;
}

/** Whether a title's lines fit starting at `x`, clear of every line at their height. */
function fitsAt(geometry, box, lines, x) {
  const text = hull(lines);
  return freeSpans(geometry.lines, text, box.left, box.right).some(
    (s) => s.from + TITLE_PAD <= x && x + width(text) <= s.to,
  );
}

/**
 * Where each of a box's titles starts. They share one start, the first where all fit;
 * when there is none, each takes its own first fit and `shared` is false.
 * @param {Geometry} geometry
 * @param {Box} box
 * @returns {{ shared: boolean, titles: { lines: TitleLine[], start: number | null }[] }}
 */
export function placeTitles(geometry, box) {
  const blocks = titleBlocks(box.titles);
  const starts = blocks.map((lines) =>
    freeSpans(geometry.lines, hull(lines), box.left, box.right).map((s) => s.from + TITLE_PAD),
  );
  const common = starts
    .flat()
    .sort((a, b) => a - b)
    .find((x) => blocks.every((lines) => fitsAt(geometry, box, lines, x)));
  return {
    shared: common !== undefined,
    titles: blocks.map((lines, i) => ({
      lines,
      start: common ?? starts[i].find((x) => fitsAt(geometry, box, lines, x)) ?? null,
    })),
  };
}

/** Whether `inner` sits inside `outer`. */
const contains = (outer, inner) =>
  outer !== inner &&
  outer.left <= inner.left &&
  outer.right >= inner.right &&
  outer.top <= inner.top &&
  outer.bottom >= inner.bottom;

/**
 * Where each box's left edge should be: just before its first lifeline where nothing
 * is in the way; else far enough out, within limits, for the title to fit before it.
 * @param {Geometry} geometry
 * @returns {number[]} One left edge per box
 */
export function placeEdges(geometry) {
  const lefts = geometry.boxes.map((box) => box.left);
  const lifelines = geometry.lines.filter((l) => !l.edge);
  const texts = geometry.messages.flatMap((m) => {
    const target = m.texts.length ? placeMessage(geometry, m) : null;
    if (target === null) return [];
    const text = hull(m.texts);
    return [{ ...text, left: target - width(text) / 2 }];
  });
  // Innermost first, so a box can leave room for those inside it.
  const order = geometry.boxes
    .map((box, i) => ({ box, i }))
    .sort((a, b) => a.box.right - a.box.left - (b.box.right - b.box.left));
  for (const { box, i } of order) {
    if (box.top === undefined) continue;
    const inside = (x) => x > box.left && x < box.right;
    const own = lifelines.filter((l) => overlapsY(l, box) && inside((l.x0 + l.x1) / 2));
    if (!own.length) continue;
    const first = Math.min(...own.map((l) => l.x0));
    const content = [...texts, ...geometry.notes]
      .filter((r) => overlapsY(r, box) && inside((r.left + r.right) / 2))
      .map((r) => r.left - MESSAGE_PAD);
    const nested = geometry.boxes.flatMap((other, j) =>
      contains(box, other) ? [lefts[j] - NEST_GAP] : [],
    );
    const close = Math.min(first - EDGE_GAP, ...content, ...nested);
    if (first - close <= EDGE_GAP + NEST_GAP * geometry.boxes.length) {
      lefts[i] = close;
      continue;
    }
    const need = Math.max(0, ...titleBlocks(box.titles).map((t) => width(hull(t)))) + 2 * TITLE_PAD;
    const before = lifelines.filter((l) => overlapsY(l, box) && l.x1 < box.left).map((l) => l.x1);
    const floor = Math.max(geometry.left + 2, box.left - MAX_GROWTH, ...before.map((x) => x + 8));
    const wanted = Math.min(first - need, box.left, ...nested);
    lefts[i] = wanted >= floor ? wanted : box.left;
  }
  // A box that could not grow for its own title still has to enclose those inside it.
  for (const { box, i } of order) {
    geometry.boxes.forEach((other, j) => {
      if (contains(box, other)) lefts[i] = Math.min(lefts[i], lefts[j] - NEST_GAP);
    });
  }
  return lefts;
}

const px = (value) => `${Math.round(value)}px`;

/**
 * The themeCSS rules for one diagram. No `<` or `>`: Mermaid drops a value holding one.
 * @param {Geometry} geometry - Measured before any of these rules applied
 * @returns {string}
 */
export function buildCss(geometry) {
  /** @type {Map<string, string[]>} */
  const moves = new Map();
  const move = (selector, dx, dy = 0) => {
    if (!Math.round(dx) && !Math.round(dy)) return;
    const rule = `{transform:translate(${px(dx)},${px(dy)})}`;
    moves.set(rule, [...(moves.get(rule) ?? []), selector]);
  };
  for (const message of geometry.messages) {
    if (!message.texts.length) continue;
    const target = placeMessage(geometry, message);
    if (target === null) continue;
    for (const t of message.texts) {
      move(`text.messageText:nth-of-type(${t.nth})`, target - (t.left + t.right) / 2);
    }
  }
  for (const group of geometry.groups ?? []) {
    // Room for tab labels pushes this title down onto the participant boxes.
    move(`g:nth-of-type(${group.nth}) text.text`, 0, Math.min(0, group.below - 2 - group.bottom));
  }
  const starts = [];
  const lefts = placeEdges(geometry);
  const stretches = [];
  geometry.boxes.forEach((box, b) => {
    const shift = lefts[b] - box.left;
    const inBox = `g:nth-of-type(${box.nth})`;
    if (box.tab && box.label) {
      const offset = (box.tab.top + box.tab.bottom - box.label.top - box.label.bottom) / 2;
      move(`${inBox} .labelText`, shift, offset);
      move(`${inBox} .labelBox`, shift);
    }
    if (Math.round(shift)) {
      for (const edge of box.edges ?? []) {
        const selector = `${inBox} line:nth-of-type(${edge.nth})`;
        const length = edge.x2 - edge.x1;
        if (!length && Math.abs(edge.x1 - box.left) < 1) move(selector, shift);
        // A horizontal line keeps its right end and reaches to the new edge.
        else if (length && Math.abs(edge.x1 - box.left) < 1) {
          stretches.push(
            `${selector}{transform:scaleX(${((length - shift) / length).toFixed(4)})}`,
          );
        }
      }
    }
    const moved = { ...box, left: lefts[b] };
    for (const { lines, start } of placeTitles(geometry, moved).titles) {
      if (start === null) continue;
      const below = lines[0].head && box.tab ? box.tab.bottom + BELOW_TAB - lines[0].top : 0;
      for (const t of lines) {
        const selector = `g:nth-of-type(${box.nth}) text:nth-of-type(${t.nth})`;
        starts.push(selector, `${selector} tspan`);
        move(selector, start - t.x, Math.max(0, below));
      }
    }
  });
  if (stretches.length) {
    stretches.unshift(
      '.loopLine{transform-box:fill-box;transform-origin:100% 50%;vector-effect:non-scaling-stroke}',
    );
  }
  const anchor = starts.length ? `${starts.join(',')}{text-anchor:start!important}` : '';
  const placed = [...moves].map(([rule, selectors]) => `${selectors.join(',')}${rule}`);
  return anchor + placed.join('') + stretches.join('');
}

/**
 * What is wrong with a rendered diagram.
 * @param {Geometry} geometry - Measured with the layout applied
 * @returns {string[]} One line per problem; empty when the diagram is clean
 */
export function findProblems(geometry) {
  /** @type {{ rect: Rect, group: string, name: string, box?: Box }[]} */
  const texts = [
    ...geometry.messages.flatMap((m, i) =>
      m.texts.map((t) => ({ rect: t, group: `m${i}`, name: `message ${i + 1}` })),
    ),
    ...geometry.boxes.flatMap((box, b) =>
      box.titles.map((t) => ({ rect: t, group: `b${b}`, name: `box ${b + 1} title`, box })),
    ),
  ];
  // Line boxes include leading, so shrink before testing for a touch.
  const shrink = (r) => ({
    left: r.left + 1,
    right: r.right - 1,
    top: r.top + 3,
    bottom: r.bottom - 5,
  });
  const hits = (a, b) => a.left < b.right && b.left < a.right && overlapsY(a, b);
  const problems = new Set();
  texts.forEach(({ rect, group, name, box }, i) => {
    const r = shrink(rect);
    if (
      geometry.lines.some((l) => hits(r, { left: l.x0, right: l.x1, top: l.top, bottom: l.bottom }))
    ) {
      problems.add(`${name} is crossed by a line`);
    }
    if (geometry.notes.some((n) => hits(r, n))) problems.add(`${name} overlaps a note`);
    if (texts.slice(i + 1).some((o) => o.group !== group && hits(r, shrink(o.rect)))) {
      problems.add(`${name} overlaps other text`);
    }
    if (box && (r.right > box.right || r.left < box.left))
      problems.add(`${name} is wider than its box`);
    if (box?.tab && hits(r, box.tab)) problems.add(`${name} overlaps the box's tab`);
  });
  (geometry.groups ?? []).forEach((group, i) => {
    if (group.bottom > group.below) problems.add(`group ${i + 1} title is behind its participants`);
  });
  return [...problems];
}

/**
 * Texts that did not end up where the layout puts them, as when other CSS in the
 * diagram moves them too.
 * @param {Geometry} before - What `buildCss` was given
 * @param {Geometry} after - Measured with the layout applied
 * @returns {string[]}
 */
export function findMisplaced(before, after) {
  const off = (a, b) => Math.abs(a - b) > 2;
  const problems = new Set();
  before.messages.forEach((message, i) => {
    const target = message.texts.length ? placeMessage(before, message) : null;
    if (target === null) return;
    if (after.messages[i].texts.some((t) => off((t.left + t.right) / 2, target))) {
      problems.add(`message ${i + 1} did not move where intended`);
    }
  });
  const lefts = placeEdges(before);
  before.boxes.forEach((box, b) => {
    // The side and every line that reaches to it, not only whichever is furthest out.
    const drawn = after.boxes[b];
    const ends = (drawn.edges ?? []).filter((e, i) => Math.abs(box.edges[i].x1 - box.left) < 1);
    if ([drawn.left, ...ends.map((e) => e.left ?? drawn.left)].some((x) => off(x, lefts[b]))) {
      problems.add(`box ${b + 1} edge did not move where intended`);
    }
    before.boxes.forEach((outer, o) => {
      if (contains(outer, box) && drawn.left <= after.boxes[o].left) {
        problems.add(`box ${b + 1} is no longer inside box ${o + 1}`);
      }
    });
    for (const { lines, start } of placeTitles(before, { ...box, left: lefts[b] }).titles) {
      if (start === null) continue;
      const moved = after.boxes[b].titles.filter((t) => lines.some((l) => l.nth === t.nth));
      if (moved.some((t) => off(t.left, start))) {
        problems.add(`box ${b + 1} title did not move where intended`);
      }
    }
  });
  return [...problems];
}

/**
 * The drawn texts that a narrower line could help: those that fit nowhere, those a
 * problem names, and the titles of a box that cannot share one start.
 * @param {Geometry} before - What `buildCss` was given
 * @param {string[]} problems
 * @returns {string[]}
 */
export function failingTexts(before, problems) {
  const named = (name) => problems.some((p) => p.startsWith(`${name} `));
  const messages = before.messages
    .filter((m) => m.texts.length)
    .filter(
      (m) => named(`message ${before.messages.indexOf(m) + 1}`) || placeMessage(before, m) === null,
    )
    .map((m) => m.texts.map((t) => t.text).join(''));
  const lefts = placeEdges(before);
  const titles = before.boxes.flatMap((box, b) => {
    const placed = placeTitles(before, { ...box, left: lefts[b] });
    if (placed.shared && !named(`box ${b + 1} title`)) return [];
    return placed.titles.map(({ lines }) => lines.map((t) => t.text).join(''));
  });
  return [...messages, ...titles];
}
