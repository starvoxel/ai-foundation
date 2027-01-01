// ------------------------------
// diagrams-source.test.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  allowReason,
  compose,
  findBlocks,
  isSequence,
  markerLine,
  readInit,
  removeOffsets,
  splitStatements,
  stripOwned,
  textKey,
  wordsOf,
  wrapText,
} from '../../lib/diagrams/source.js';

const widths = (words) => new Map([[' ', 5], ...words.map((w) => [w, w.length * 10])]);

/** A limit for every text of a diagram. */
const limitAll = (body, max) => {
  const limits = new Map();
  for (const line of body.split('\n')) {
    for (const part of splitStatements(line)) {
      const text = /(?::|^\s*(?:loop|alt)\s)\s*(?:wrap:)?(.*)$/.exec(part)?.[1];
      if (text) limits.set(textKey(text), max);
    }
  }
  return limits;
};

describe('findBlocks and isSequence', () => {
  it('finds indented and tilde fences and drops the indentation', () => {
    const lines = [
      '- x',
      '  ```mermaid',
      '  sequenceDiagram',
      '  ```',
      '~~~mermaid',
      'graph TD',
      '~~~',
    ];
    const blocks = findBlocks(lines);
    assert.deepEqual(
      blocks.map((b) => [b.start, b.indent, b.code]),
      [
        [2, '  ', 'sequenceDiagram'],
        [5, '', 'graph TD'],
      ],
    );
  });

  it('ignores an unclosed fence and empty input', () => {
    assert.deepEqual(findBlocks(['```mermaid', 'sequenceDiagram']), []);
    assert.deepEqual(findBlocks([]), []);
  });

  it('recognises a sequence diagram past front matter, init and comments', () => {
    const code = '---\ntitle: x\n---\n%%{init: {}}%%\n%% note\nsequenceDiagram\n  A->>B: x';
    assert.equal(isSequence(code), true);
    assert.equal(isSequence('graph TD\n  A-->B'), false);
    assert.equal(isSequence(''), false);
  });
});

describe('allowReason', () => {
  it('returns the reason, an empty string without one, and null without the comment', () => {
    assert.equal(allowReason('%% aif-diagram-allow: hand tuned'), 'hand tuned');
    assert.equal(allowReason('%% aif-diagram-allow:'), '');
    assert.equal(allowReason('sequenceDiagram'), null);
  });
});

describe('init directive', () => {
  it('reads single quoted JSON and rejects what it cannot read', () => {
    assert.deepEqual(readInit("%%{init: {'theme':'dark'}}%%\nx").config, { theme: 'dark' });
    assert.throws(() => readInit('%%{init: {theme: dark}}%%\nx'), /not valid JSON/);
  });

  it('keeps the author settings through compose and strip', () => {
    const config = {
      theme: 'dark',
      themeCSS: '.note{fill:red}',
      sequence: { mirrorActors: false },
    };
    const code = compose({
      config,
      body: 'sequenceDiagram\n  A->>B: x',
      css: 'text{transform:translate(1px,0px)}',
      hasBoxes: true,
      marker: markerLine('12.4.1', config, 'x'),
    });
    assert.match(code, /^%%\{init: .*\}%%\n%% aif-diagram v=12\.4\.1 hash=[0-9a-f]{12}\n/);
    // The box margin stays: it cannot be told apart from the author's own.
    assert.deepEqual(stripOwned(code), {
      config: { ...config, sequence: { mirrorActors: false, boxTextMargin: 20 } },
      body: 'sequenceDiagram\n  A->>B: x',
      removed: [],
    });
  });

  it('adds no init line when there is nothing to set', () => {
    const body = 'sequenceDiagram\n  A->>B: x';
    assert.equal(compose({ config: {}, body, css: '', hasBoxes: false, marker: null }), body);
  });
});

describe('wrapping', () => {
  it('collects words from messages and box titles only', () => {
    const body =
      'participant A as Long Name\nalt one two\n  A->>B: three<br/>four\nNote over A: five';
    assert.deepEqual(wordsOf(body), ['one', 'two', 'three', 'four']);
  });

  it('breaks long messages and titles, keeping author breaks and the wrap prefix', () => {
    const body = '  loop aaaaaa bbbbbb cccccc\n  A-->>+B: wrap:dddddd eeeeee<br/>ffffff';
    const wrapped = wrapText(body, widths(wordsOf(body)), limitAll(body, 130));
    assert.equal(
      wrapped,
      '  loop aaaaaa bbbbbb<br/>cccccc\n  A-->>+B: wrap:dddddd eeeeee<br/>ffffff',
    );
  });

  it('leaves a single word wider than the limit, and is stable when run again', () => {
    const body = 'A->>B: aaaaaaaaaaaaaaaaaaaa bb';
    const once = wrapText(body, widths(wordsOf(body)), limitAll(body, 100));
    assert.equal(once, 'A->>B: aaaaaaaaaaaaaaaaaaaa<br/>bb');
    assert.equal(wrapText(once, widths(wordsOf(once)), limitAll(once, 100)), once);
  });
});

describe('the Mermaid version', () => {
  it('installed by lib/diagrams is the one recorded for GitHub', () => {
    const read = (name) =>
      JSON.parse(readFileSync(new URL(`../../lib/diagrams/${name}`, import.meta.url), 'utf8'));
    assert.equal(
      read('package.json').dependencies.mermaid,
      read('version.json').githubMermaidVersion,
    );
  });
});

describe('input that must survive', () => {
  const wrap = (body) => wrapText(body, widths(wordsOf(body)), limitAll(body, 100));

  it('leaves a mermaid fence quoted inside another fence alone', () => {
    const lines = ['````markdown', '```mermaid', 'sequenceDiagram', '```', '````'];
    assert.deepEqual(findBlocks(lines), []);
  });

  it('wraps each semicolon separated statement on its own, keeping entity codes', () => {
    assert.deepEqual(splitStatements('a#59;b;c # d'), ['a#59;b', ';', 'c ', '# d', '']);
    assert.equal(
      wrap('  A->>B: aaaaaa bbbbbb; B->>A: ok # cccccc dddddd'),
      '  A->>B: aaaaaa<br/>bbbbbb; B->>A: ok # cccccc dddddd',
    );
  });

  it('does not break descriptions, titles, comments or math', () => {
    for (const body of [
      'accDescr {\n  A->>B: aaaaaa bbbbbb cccccc\n}',
      'title A->>B: aaaaaa bbbbbb cccccc',
      '%% A->>B: aaaaaa bbbbbb cccccc',
      'A->>B: $$aaaaaa + bbbbbb + cccccc$$',
    ]) {
      assert.equal(wrap(body), body);
    }
  });

  it('merges two init lines and keeps an author box margin', () => {
    const code =
      '%%{init: {"theme":"dark"}}%%\n%%{init: {"sequence":{"boxTextMargin":20}}}%%\nsequenceDiagram';
    assert.deepEqual(stripOwned(code), {
      config: { theme: 'dark', sequence: { boxTextMargin: 20 } },
      body: 'sequenceDiagram',
      removed: [],
    });
  });

  it('merges nested settings from several init lines at every depth', () => {
    const code =
      '%%{init: {"themeVariables":{"a":1,"c":{"d":1}}}}%%\n%%{init: {"themeVariables":{"b":2,"c":{"e":2}}}}%%\nsequenceDiagram';
    assert.deepEqual(readInit(code).config, {
      themeVariables: { a: 1, b: 2, c: { d: 1, e: 2 } },
    });
  });

  it('moves front matter themeCSS to the init settings, without its offsets', () => {
    const code =
      '---\ntitle: T\nconfig:\n  themeCSS: ".messageText{transform:translate(4px,0px)} .note{fill:red}"\n  sequence:\n    boxTextMargin: 30\n---\nsequenceDiagram';
    const { config, body, removed } = stripOwned(code);
    assert.deepEqual(config, { themeCSS: '.note{fill:red}', sequence: { boxTextMargin: 30 } });
    assert.match(body, /^---\ntitle: T\nconfig:\n {2}sequence:/);
    assert.doesNotMatch(body, /themeCSS/);
    assert.deepEqual(removed, ['.messageText']);
  });

  it('drops front matter that held only themeCSS', () => {
    const code = '---\nconfig:\n  themeCSS: ".note{fill:red}"\n---\nsequenceDiagram';
    assert.deepEqual(stripOwned(code), {
      config: { themeCSS: '.note{fill:red}' },
      body: 'sequenceDiagram',
      removed: [],
    });
  });
});

describe('removeOffsets', () => {
  it('removes positioning of placed texts and keeps their other styling', () => {
    const { css, removed } = removeOffsets(
      '.loopText, .loopText tspan{text-anchor:start!important;fill:blue} g:nth-of-type(3) text:nth-of-type(2){transform:translate(1px,2px)}',
    );
    assert.equal(css, '.loopText,.loopText tspan{fill:blue}');
    assert.deepEqual(removed, [
      '.loopText',
      '.loopText tspan',
      'g:nth-of-type(3) text:nth-of-type(2)',
    ]);
  });

  it('leaves actors, notes, other elements and non positioning rules as written', () => {
    for (const css of [
      'text.actor{transform:translate(1px,0px)}',
      '.noteText{text-anchor:start}',
      'rect.note{transform:scale(1)}',
      '.messageText{fill:red}',
    ]) {
      assert.deepEqual(removeOffsets(css), { css, removed: [] });
    }
  });
});

describe('author styling around hand offsets', () => {
  const front = '---\nconfig:\n  themeCSS: ".note{fill:red}"\n---\n';

  it('keeps front matter CSS when the init line holds only the tool block', () => {
    const init = '%%{init: {"themeCSS":".aif-layout{}text{x:1}.aif-layout-end{}"}}%%\n';
    const { config } = stripOwned(`${front}${init}sequenceDiagram`);
    assert.equal(config.themeCSS, '.note{fill:red}');
  });

  it('refuses author CSS in both places, and CSS Mermaid would drop', () => {
    const init = '%%{init: {"themeCSS":".x{fill:blue}"}}%%\n';
    assert.throws(() => stripOwned(`${front}${init}sequenceDiagram`), /both/);
    const child = '---\nconfig:\n  themeCSS: "g > .x{fill:blue}"\n---\nsequenceDiagram';
    assert.throws(() => stripOwned(child), /drop it/);
  });

  it('sees through :not and leaves sequence numbers alone', () => {
    const excluded = 'text:not(.actor){transform:translate(4px,0px)}';
    assert.deepEqual(removeOffsets(excluded).removed, ['text:not(.actor)']);
    assert.deepEqual(removeOffsets('text.sequenceNumber{transform:scale(2)}').removed, []);
  });
});

describe('line breaks by default', () => {
  it('leaves a line alone unless it is very wide', () => {
    const short = 'A->>B: aaaaaaaaaa bbbbbbbbbb';
    assert.equal(wrapText(short, widths(wordsOf(short))), short);
    const long = `A->>B: ${'aaaaaaaaaa '.repeat(4).trim()}`;
    assert.match(wrapText(long, widths(wordsOf(long))), /<br\/>/);
  });

  it('matches drawn text to written text', () => {
    assert.equal(textKey('[one two]'), textKey('one<br/>two'));
    assert.equal(textKey('a#59; #quot;b#quot;'), textKey('a; "b"'));
  });
});
