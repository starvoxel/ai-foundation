// ------------------------------
// diagrams.test.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Draws the fixture page with the real Mermaid and browser. Needs the full install
 * and Chromium, so it runs only when AIF_DIAGRAMS_TEST=1 (CI's Diagrams job).
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fixText } from '../../lib/commands/diagrams.js';
import { findBlocks } from '../../lib/diagrams/source.js';

const fixture = (name) =>
  readFileSync(join(import.meta.dirname, '../fixtures/diagrams', name), 'utf8');
const enabled = process.env.AIF_DIAGRAMS_TEST === '1';

describe(
  'aif diagrams fix in a real browser',
  { skip: !enabled && 'set AIF_DIAGRAMS_TEST=1 with the full install and Chromium' },
  () => {
    // Values measured from github.com's own drawing of these two diagrams.
    it('spaces lifelines as github.com does', async () => {
      const { openRenderer } = await import('../../lib/diagrams/browser.js');
      const lines = fixture('page.md').split(/\r?\n/);
      const renderer = await openRenderer();
      try {
        for (const [name, gaps] of [
          ['long-messages', [378, 315]],
          ['close-guard', [234, 200]],
        ]) {
          const at = lines.indexOf(`## ${name}`);
          const code = findBlocks(lines).find((block) => block.start > at).code;
          const drawn = await renderer.render(code);
          const lifelines = drawn.lines.filter((l) => !l.edge);
          const xs = lifelines.map((l) => (l.x0 + l.x1) / 2).sort((a, b) => a - b);
          const found = xs.slice(1).map((x, i) => Math.round(x - xs[i]));
          assert.deepEqual(found, gaps, name);
        }
      } finally {
        await renderer.close();
      }
    });

    it('draws in Trebuchet unless the diagram sets a font of its own', async () => {
      const { openRenderer } = await import('../../lib/diagrams/browser.js');
      const renderer = await openRenderer();
      try {
        const width = async (head) => {
          const code = `${head}sequenceDiagram\n  A->>B: send every transaction in batches`;
          const [text] = (await renderer.render(code)).messages[0].texts;
          return Math.round(text.right - text.left);
        };
        const plain = await width('');
        assert.equal(await width('%% fontFamily\n'), plain);
        const css = '%%{init: {"themeCSS":".messageText{font-family:monospace}"}}%%\n';
        assert.notEqual(await width(css), plain);
        assert.notEqual(await width('%%{init: {"fontFamily":"monospace"}}%%\n'), plain);
      } finally {
        await renderer.close();
      }
    });

    it('lays out the fixtures, reports only the box too narrow for its title, and is stable', async () => {
      const { openRenderer } = await import('../../lib/diagrams/browser.js');
      const renderer = await openRenderer();
      try {
        const first = await fixText(fixture('source.md'), async () => renderer);
        const failed = first.results.filter((r) => r.failed);
        assert.equal(failed.length, 1, JSON.stringify(failed));
        assert.match(failed[0].outcome, /^unfixable: box 1 title/);
        assert.match(first.text, /text\.text\{transform:translate/);
        const second = await fixText(first.text, async () => renderer);
        assert.equal(second.text, first.text);
      } finally {
        await renderer.close();
      }
    });
  },
);
