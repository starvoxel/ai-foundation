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

const fixture = (name) =>
  readFileSync(join(import.meta.dirname, '../fixtures/diagrams', name), 'utf8');
const enabled = process.env.AIF_DIAGRAMS_TEST === '1';

describe(
  'aif diagrams fix in a real browser',
  { skip: !enabled && 'set AIF_DIAGRAMS_TEST=1 with the full install and Chromium' },
  () => {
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
