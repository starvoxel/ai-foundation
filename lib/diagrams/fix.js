// ------------------------------
// fix.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Lay out one diagram: break long text, render, place the text, render again and
 * verify. The renderer is passed in, so this runs without a browser in tests.
 */

import { buildCss, findMisplaced, findProblems } from './layout.js';
import { compose, markerLine, stripOwned, withBoxMargin, wordsOf, wrapText } from './source.js';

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
  const wrapped = wrapText(body, new Map(words.map((word, i) => [word, sizes[i]])));

  const plain = compose({ config, body: wrapped, css: '', hasBoxes: false, marker: null });
  const first = await renderer.render(plain);
  const hasBoxes = first.boxes.length > 0;
  const measured = hasBoxes
    ? await renderer.render(compose({ config, body: wrapped, css: '', hasBoxes, marker: null }))
    : first;
  const css = buildCss(measured);
  const laidOut = compose({ config, body: wrapped, css, hasBoxes, marker: null });
  const final = await renderer.render(laidOut);
  const misplaced = findMisplaced(measured, final);
  const problems = [...findProblems(final), ...misplaced];
  // Never trade someone's hand tuning for a layout that is still wrong.
  if (misplaced.length || (problems.length && removed.length)) return { code, problems, removed };
  const marker = problems.length
    ? null
    : markerLine(renderer.version, withBoxMargin(config, hasBoxes), wrapped);
  return { code: compose({ config, body: wrapped, css, hasBoxes, marker }), problems, removed };
}
