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

import { buildCss, findProblems } from './layout.js';
import { compose, markerLine, stripOwned, withBoxMargin, wordsOf, wrapText } from './source.js';

/**
 * @param {string} code - A sequence diagram
 * @param {import('./browser.js').Renderer} renderer
 * @returns {Promise<{ code: string, problems: string[] }>} `problems` is empty when clean; a
 *   diagram with problems gets no `aif-diagram` comment, so it is not taken as done
 */
export async function fixDiagram(code, renderer) {
  const { config, body } = stripOwned(code);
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
  const problems = findProblems(await renderer.render(laidOut));
  const marker = problems.length
    ? null
    : markerLine(renderer.version, withBoxMargin(config, hasBoxes), wrapped);
  return { code: compose({ config, body: wrapped, css, hasBoxes, marker }), problems };
}
