// ------------------------------
// diagrams-command.test.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fixText, runDiagrams } from '../../lib/commands/diagrams.js';

/** A renderer with one long arrow whose text sits on the middle lifeline. */
function fakeRenderer({ problem = false } = {}) {
  const renderer = {
    version: '12.4.1',
    closed: false,
    measure: async (words) => words.map((word) => word.length * 8),
    render: async (code) => {
      const moved = !problem && code.includes('translate(');
      const left = moved ? 125 : 200;
      return {
        left: 0,
        right: 500,
        lines: [100, 250, 400].map((x) => ({ x0: x - 1, x1: x + 1, top: 0, bottom: 500 })),
        notes: [],
        boxes: [],
        messages: [
          { x1: 100, x2: 400, texts: [{ nth: 1, left, right: left + 100, top: 9, bottom: 25 }] },
        ],
      };
    },
    close: async () => {
      renderer.closed = true;
    },
  };
  return renderer;
}

const DIAGRAM = '# T\n\n```mermaid\nsequenceDiagram\n  A->>C: hello\n```\n';

describe('fixText', () => {
  it('adds the layout, keeps CRLF, and reports clean on a second run', async () => {
    const renderer = fakeRenderer();
    const first = await fixText(DIAGRAM.replaceAll('\n', '\r\n'), async () => renderer);
    assert.deepEqual(first.results, [{ line: 3, outcome: 'fixed', failed: false }]);
    assert.match(first.text, /themeCSS.*\r\n%% aif-diagram v=12\.4\.1 hash=/);
    const second = await fixText(first.text, async () => renderer);
    assert.equal(second.text, first.text);
    assert.equal(second.results[0].outcome, 'clean');
  });

  it('marks what it could not fix as failed and leaves no done marker', async () => {
    const { text, results } = await fixText(DIAGRAM, async () => fakeRenderer({ problem: true }));
    assert.match(results[0].outcome, /^unfixable: message 1 is crossed by a line/);
    assert.equal(results[0].failed, true);
    assert.doesNotMatch(text, /%% aif-diagram v=/);
  });

  it('skips an opted-out diagram without a browser, and fails an opt-out with no reason', async () => {
    const none = async () => assert.fail('no renderer needed');
    const skipped = DIAGRAM.replace(
      'sequenceDiagram',
      '%% aif-diagram-allow: by hand\nsequenceDiagram',
    );
    assert.equal((await fixText(skipped, none)).results[0].outcome, 'skipped: by hand');
    const bare = skipped.replace(' by hand', '');
    assert.equal((await fixText(bare, none)).results[0].failed, true);
  });
});

describe('fixText with hand-written offsets', () => {
  const hand = DIAGRAM.replace(
    'sequenceDiagram',
    '%%{init: {"themeCSS":".messageText{transform:translate(9px,0px)}"}}%%\nsequenceDiagram',
  );

  it('replaces them and says so', async () => {
    const { text, results } = await fixText(hand, async () => fakeRenderer());
    assert.equal(results[0].outcome, 'fixed; replaced hand-written offsets: .messageText');
    assert.doesNotMatch(text, /translate\(9px/);
  });

  it('leaves the diagram as it was when the new layout is not clean', async () => {
    const { text, results } = await fixText(hand, async () => fakeRenderer({ problem: true }));
    assert.equal(text, hand);
    assert.match(results[0].outcome, /left unchanged, with its hand-written offsets/);
  });
});

describe('fixText line breaking', () => {
  it('narrows a short failing line until it breaks', async () => {
    const renderer = fakeRenderer();
    // The message fails while unbroken, though it is narrower than the first limit.
    renderer.measure = async (words) => words.map((word) => (word === ' ' ? 5 : 70));
    renderer.render = async (code) => {
      const text = /A->>C: (.*)/.exec(code)[1];
      const wide = !text.includes('<br/>');
      const moved = code.includes('translate(');
      const left = wide ? 60 : moved ? 125 : 200;
      return {
        left: 0,
        right: 500,
        lines: [100, 250, 400].map((x) => ({ x0: x - 1, x1: x + 1, top: 0, bottom: 500 })),
        notes: [],
        boxes: [],
        messages: [
          {
            x1: 100,
            x2: 400,
            texts: [{ nth: 1, text, left, right: left + (wide ? 380 : 100), top: 9, bottom: 25 }],
          },
        ],
      };
    };
    const source = DIAGRAM.replace('hello', 'hello there');
    const { text, results } = await fixText(source, async () => renderer);
    assert.equal(results[0].outcome, 'fixed');
    assert.match(text, /A->>C: hello<br\/>there/);
  });
});

describe('fixText line endings', () => {
  it('keeps each line ending and a byte order mark', async () => {
    const text = `\uFEFFone\ntwo\r\n${DIAGRAM.replaceAll('\n', '\r\n')}end\n`;
    const fixed = await fixText(text, async () => fakeRenderer());
    assert.ok(fixed.text.startsWith('\uFEFFone\ntwo\r\n'));
    assert.ok(fixed.text.endsWith('```\r\nend\n'));
    const plain = 'one\ntwo\r\n';
    assert.equal((await fixText(plain, async () => fakeRenderer())).text, plain);
  });
});

describe('runDiagrams', () => {
  const run = async (positional, cwd, open) => {
    const lines = [];
    const push = (line) => lines.push(line);
    const code = await runDiagrams({ positional }, cwd, { open, log: push, error: push });
    return { code, lines };
  };

  it('writes the file, reports each diagram and closes the renderer', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'aif-diagrams-'));
    try {
      writeFileSync(join(dir, 'a.md'), DIAGRAM);
      const renderer = fakeRenderer();
      const { code, lines } = await run(['fix', 'a.md'], dir, async () => renderer);
      assert.equal(code, 0);
      assert.deepEqual(lines, ['a.md:3 fixed']);
      assert.match(readFileSync(join(dir, 'a.md'), 'utf8'), /themeCSS/);
      assert.equal(renderer.closed, true);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('fails on a missing file, on a renderer that cannot open, and on bad usage', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'aif-diagrams-'));
    try {
      writeFileSync(join(dir, 'a.md'), DIAGRAM);
      const open = async () => {
        throw new Error('no browser');
      };
      const { code, lines } = await run(['fix', 'gone.md', 'a.md'], dir, open);
      assert.equal(code, 1);
      assert.match(lines[0], /^gone\.md: /);
      assert.equal(lines[1], 'a.md:3 error: no browser');
      assert.equal((await run(['fix'], dir, open)).code, 1);
      assert.equal((await run([], dir, open)).code, 1);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('refuses a file that is not UTF-8 and leaves its bytes alone', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'aif-diagrams-'));
    try {
      const bytes = Buffer.concat([Buffer.from('caf'), Buffer.from([0xe9]), Buffer.from(DIAGRAM)]);
      writeFileSync(join(dir, 'a.md'), bytes);
      const { code, lines } = await run(['fix', 'a.md'], dir, async () => fakeRenderer());
      assert.equal(code, 1);
      assert.match(lines[0], /not valid UTF-8/);
      assert.deepEqual(readFileSync(join(dir, 'a.md')), bytes);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it(
    'refuses a symlink',
    { skip: process.platform === 'win32' && 'symlinks need rights on Windows' },
    async () => {
      const dir = mkdtempSync(join(tmpdir(), 'aif-diagrams-'));
      try {
        writeFileSync(join(dir, 'a.md'), DIAGRAM);
        symlinkSync(join(dir, 'a.md'), join(dir, 'b.md'));
        const { code, lines } = await run(['fix', 'b.md'], dir, async () => fakeRenderer());
        assert.equal(code, 1);
        assert.match(lines[0], /symlink; refused/);
        assert.equal(readFileSync(join(dir, 'a.md'), 'utf8'), DIAGRAM);
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );
});
