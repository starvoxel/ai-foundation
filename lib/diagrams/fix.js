// ------------------------------
// fix.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Lay out one diagram: render, place the text, render again and verify, breaking
 * the lines that do not fit and trying again. The renderer is passed in, so this runs without a browser in tests.
 */

import { buildCss, failingTexts, findMisplaced, findProblems } from './layout.js';
import {
  compose,
  GAP_TEXT_WIDTH,
  markerLine,
  MIN_TEXT_WIDTH,
  stripOwned,
  textKey,
  withBoxMargin,
  wordsOf,
  wrapText,
} from './source.js';

/**
 * @param {string} code - A sequence diagram
 * @param {import('./browser.js').Renderer} renderer
 * @returns {Promise<{ code: string, problems: string[], removed: string[] }>} `problems` is
 *   empty when clean; a diagram with problems gets no `aif-diagram` comment, so it is not taken
 *   as done. `removed` lists hand-written offsets that were replaced; when the result is not
 *   clean, such a diagram is returned unchanged
 */
export async function fixDiagram(code, renderer) {
  const { config, body, removed } = stripOwned(code);
  const words = [...new Set([' ', ...wordsOf(body)])];
  const sizes = await renderer.measure(words);
  const widths = new Map(words.map((word, i) => [word, sizes[i]]));
  const limits = new Map();

  let attempt = await layOut(renderer, config, wrapText(body, widths, limits));
  for (;;) {
    const failing = failingTexts(attempt.measured, attempt.problems).map(textKey);
    let wrapped = attempt.wrapped;
    // A narrower limit may not reach a short text yet, so lower it until something breaks.
    while (
      wrapped === attempt.wrapped &&
      failing.some((key) => (limits.get(key) ?? Infinity) > MIN_TEXT_WIDTH)
    ) {
      for (const key of new Set(failing)) {
        const limit = limits.get(key);
        limits.set(
          key,
          limit === undefined ? GAP_TEXT_WIDTH : Math.max(MIN_TEXT_WIDTH, limit * 0.75),
        );
      }
      wrapped = wrapText(body, widths, limits);
    }
    // Done when nothing fails, or nothing failing can be broken further.
    if (wrapped === attempt.wrapped) break;
    attempt = await layOut(renderer, config, wrapped);
  }

  const { wrapped, css, hasBoxes, misplaced, problems } = attempt;
  // Never trade someone's hand tuning for a layout that is still wrong.
  if (misplaced.length || (problems.length && removed.length)) return { code, problems, removed };
  const marker = problems.length
    ? null
    : markerLine(renderer.version, withBoxMargin(config, hasBoxes), wrapped);
  return { code: compose({ config, body: wrapped, css, hasBoxes, marker }), problems, removed };
}

/** Render one wrapping of a diagram, lay it out and check the result. */
async function layOut(renderer, config, wrapped) {
  const plain = compose({ config, body: wrapped, css: '', hasBoxes: false, marker: null });
  const first = await renderer.render(plain);
  const hasBoxes = first.boxes.length > 0;
  const measured = hasBoxes
    ? await renderer.render(compose({ config, body: wrapped, css: '', hasBoxes, marker: null }))
    : first;
  const css = buildCss(measured);
  const final = await renderer.render(
    compose({ config, body: wrapped, css, hasBoxes, marker: null }),
  );
  const misplaced = findMisplaced(measured, final);
  const problems = [...findProblems(final), ...misplaced];
  return { wrapped, css, hasBoxes, measured, misplaced, problems };
}
