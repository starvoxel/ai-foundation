// ------------------------------
// diagrams-layout.test.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCss,
  failingTexts,
  findMisplaced,
  placeEdges,
  findProblems,
  freeSpans,
  placeMessage,
  placeTitles,
} from '../../lib/diagrams/layout.js';

const line = (x) => ({ x0: x - 1, x1: x + 1, top: 0, bottom: 500 });
const rect = (left, right, top = 100, bottom = 116) => ({ left, right, top, bottom });
const geometry = (extra = {}) => ({
  left: 0,
  right: 500,
  lines: [line(100), line(250), line(400)],
  notes: [],
  messages: [],
  boxes: [],
  ...extra,
});
const message = (x1, x2, left, right) => ({ x1, x2, texts: [{ nth: 3, ...rect(left, right) }] });

describe('freeSpans', () => {
  it('returns the stretches between the lines at that height', () => {
    const spans = freeSpans([line(100), { ...line(200), top: 300 }], rect(0, 1), 50, 250);
    assert.deepEqual(spans, [
      { from: 50, to: 99 },
      { from: 101, to: 250 },
    ]);
  });
});

describe('placeMessage', () => {
  it('centres text that sat on a lifeline in the nearest gap of its arrow', () => {
    assert.equal(placeMessage(geometry(), message(100, 400, 200, 300)), 175);
  });

  it('puts a message to itself right of its lifeline, or left when the right is too narrow', () => {
    assert.equal(placeMessage(geometry(), message(250, 250, 220, 280)), 285);
    assert.equal(placeMessage(geometry(), message(400, 400, 340, 460)), 335);
  });

  it('returns null when the text fits nowhere', () => {
    assert.equal(placeMessage(geometry(), message(100, 250, 80, 270)), null);
  });
});

describe('box titles', () => {
  const title = { nth: 2, x: 250, head: true, ...rect(210, 290) };
  const box = {
    nth: 4,
    left: 90,
    right: 410,
    tab: rect(90, 140, 70, 105),
    label: null,
    titles: [title],
  };

  it('gives all titles of a box one start, past a line that only the lower one meets', () => {
    const short = { nth: 2, x: 250, head: true, ...rect(230, 270, 100, 116) };
    const long = { nth: 3, x: 250, head: false, ...rect(190, 310, 200, 216) };
    const placed = placeTitles(geometry(), { ...box, titles: [short, long] });
    assert.equal(placed.shared, true);
    assert.deepEqual(
      placed.titles.map((t) => t.start),
      [109, 109],
    );
    const lines = [line(100), { ...line(150), top: 190, bottom: 220 }];
    const shifted = placeTitles(geometry({ lines }), { ...box, titles: [short, long] });
    assert.deepEqual(
      shifted.titles.map((t) => t.start),
      [159, 159],
    );
  });

  it('places a title alone when it has no room, and says the box shares no start', () => {
    const placed = placeTitles(geometry(), { ...box, right: 120 });
    assert.equal(placed.shared, false);
    assert.equal(placed.titles[0].start, null);
  });

  it('writes a left anchored rule that moves the title below its tab, without > or <', () => {
    const css = buildCss(geometry({ boxes: [box], messages: [message(100, 400, 200, 300)] }));
    assert.match(css, /g:nth-of-type\(4\) text:nth-of-type\(2\).*text-anchor:start!important/);
    assert.match(css, /text\.messageText:nth-of-type\(3\)\{transform:translate\(-75px,0px\)\}/);
    assert.match(css, /translate\(-141px,11px\)/);
    assert.doesNotMatch(css, /[<>]/);
  });

  it('writes nothing for an empty diagram', () => {
    assert.equal(buildCss(geometry()), '');
  });
});

describe('findProblems', () => {
  it('reports text on a line, over a note and outside its box, and nothing when clean', () => {
    assert.deepEqual(findProblems(geometry({ messages: [message(100, 250, 120, 230)] })), []);
    const problems = findProblems(
      geometry({ messages: [message(100, 400, 200, 300)], notes: [rect(290, 320)] }),
    );
    assert.deepEqual(problems, ['message 1 is crossed by a line', 'message 1 overlaps a note']);
    const box = {
      nth: 1,
      left: 110,
      right: 150,
      tab: null,
      label: null,
      titles: [{ nth: 1, x: 0, head: true, ...rect(120, 200) }],
    };
    assert.deepEqual(findProblems(geometry({ boxes: [box] })), [
      'box 1 title is wider than its box',
    ]);
  });
});

describe('findProblems leading', () => {
  it('ignores a line box that only dips its empty leading into a note', () => {
    const title = { nth: 1, x: 0, head: false, ...rect(120, 180, 642, 660) };
    const box = { nth: 1, left: 110, right: 240, tab: null, label: null, titles: [title] };
    const note = (top) => geometry({ lines: [], boxes: [box], notes: [rect(100, 300, top, 700)] });
    assert.deepEqual(findProblems(note(656)), []);
    assert.deepEqual(findProblems(note(650)), ['box 1 title overlaps a note']);
  });
});

describe('grouping titles', () => {
  const withGroup = (top) =>
    geometry({ groups: [{ nth: 2, below: 33, ...rect(100, 180, top, top + 19) }] });

  it('moves a title up off the participants, and reports one left behind them', () => {
    assert.equal(
      buildCss(withGroup(25)),
      'g:nth-of-type(2) text.text{transform:translate(0px,-13px)}',
    );
    assert.equal(buildCss(withGroup(10)), '');
    assert.deepEqual(findProblems(withGroup(25)), ['group 1 title is behind its participants']);
    assert.deepEqual(findProblems(withGroup(10)), []);
  });
});

describe('box edges', () => {
  const tall = (left, right, extra = {}) => ({
    nth: 1,
    left,
    right,
    top: 50,
    bottom: 400,
    tab: null,
    label: null,
    titles: [{ nth: 2, x: 250, head: true, ...rect(200, 300) }],
    ...extra,
  });

  it('pulls an edge in to just before the first lifeline, keeping nested ones apart', () => {
    const outer = tall(30, 460, { top: 40, bottom: 410 });
    const inner = tall(40, 450);
    assert.deepEqual(placeEdges(geometry({ boxes: [outer, inner] })), [79, 87]);
  });

  it('grows leftwards to fit the title when a note blocks the way, within limits', () => {
    const lines = [line(250), line(400)];
    const notes = [rect(200, 240, 200, 230)];
    const at = (titles) =>
      placeEdges(geometry({ lines, notes, boxes: [tall(190, 460, { titles })] }));
    assert.deepEqual(at([{ nth: 2, x: 250, head: true, ...rect(200, 300) }]), [133]);
    assert.deepEqual(at([{ nth: 2, x: 250, head: true, ...rect(100, 400) }]), [190]);
  });

  it('keeps an outer box around an inner one that grew, and reports one left outside', () => {
    const lines = [line(250), line(400)];
    const notes = [rect(200, 240, 200, 230)];
    const titles = (from, to) => [{ nth: 2, x: 250, head: true, ...rect(from, to) }];
    const outer = tall(180, 470, { top: 40, bottom: 410, titles: titles(50, 450) });
    const inner = tall(190, 460, { titles: titles(200, 300) });
    const before = geometry({ lines, notes, boxes: [outer, inner] });
    assert.deepEqual(placeEdges(before), [125, 133]);
    const crossed = geometry({ lines, notes, boxes: [outer, { ...inner, left: 133 }] });
    assert.ok(findMisplaced(before, crossed).includes('box 2 is no longer inside box 1'));
  });

  it('reports a line that did not reach the new edge', () => {
    const edges = [
      { nth: 1, x1: 30, x2: 460 },
      { nth: 4, x1: 30, x2: 30 },
    ];
    const before = geometry({ boxes: [tall(30, 460, { edges, titles: [] })] });
    const after = (end) =>
      geometry({
        boxes: [
          tall(87, 460, { titles: [], edges: edges.map((e, i) => ({ ...e, left: [end, 87][i] })) }),
        ],
      });
    assert.deepEqual(findMisplaced(before, after(87)), []);
    assert.deepEqual(findMisplaced(before, after(130)), ['box 1 edge did not move where intended']);
  });

  it('moves the left line, stretches the others and carries the tab', () => {
    const edges = [
      { nth: 1, x1: 30, x2: 460 },
      { nth: 4, x1: 30, x2: 30 },
    ];
    const box = tall(30, 460, { edges, tab: rect(30, 80, 50, 70), label: rect(40, 70, 52, 68) });
    const css = buildCss(geometry({ boxes: [box] }));
    assert.match(css, /line:nth-of-type\(1\)\{transform:scaleX\(0\.8674\)\}/);
    assert.match(css, /line:nth-of-type\(4\)[^{]*\{transform:translate\(57px,0px\)\}/);
    assert.match(css, /labelBox[^{]*\{transform:translate\(57px,0px\)\}/);
    assert.match(css, /transform-box:fill-box/);
    // It draws borders at screen width, chunky on a phone.
    assert.doesNotMatch(css, /vector-effect/);
    assert.doesNotMatch(css, /[<>]/);
  });
});

describe('findMisplaced', () => {
  it('reports a message that is not at its target', () => {
    const before = geometry({ messages: [message(100, 400, 200, 300)] });
    const after = (left) => geometry({ messages: [message(100, 400, left, left + 100)] });
    assert.deepEqual(findMisplaced(before, after(125)), []);
    assert.deepEqual(findMisplaced(before, after(165)), ['message 1 did not move where intended']);
  });
});

describe('failingTexts', () => {
  it('names texts that fit nowhere or that a problem names', () => {
    const drawn = { x1: 100, x2: 250, texts: [{ nth: 1, text: 'too long', ...rect(80, 270) }] };
    const fine = { x1: 100, x2: 400, texts: [{ nth: 2, text: 'fine', ...rect(150, 180) }] };
    const before = geometry({ messages: [drawn, fine] });
    assert.deepEqual(failingTexts(before, []), ['too long']);
    assert.deepEqual(failingTexts(before, ['message 2 overlaps a note']), ['too long', 'fine']);
  });
});
