// ------------------------------
// in-page.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

// @ts-nocheck: these functions run inside the browser page, where the DOM and `mermaid` exist.
/* global document, getComputedStyle, mermaid */

/** Functions handed to `page.evaluate`. Each must be self-contained. */

/** @returns {Promise<string>} The Mermaid version loaded in the page */
export async function mermaidVersion() {
  mermaid.initialize({ startOnLoad: false });
  const { svg } = await mermaid.render('v', 'info');
  return /v(\d+\.\d+\.\d+)/.exec(svg)?.[1] ?? '';
}

/**
 * @param {string} name
 * @returns {boolean} Whether the page can draw with this font or one of the same widths
 */
export function hasFont(name) {
  const context = document.createElement('canvas').getContext('2d');
  // Missing, the text takes the fallback's width, which differs between the two fallbacks.
  return ['serif', 'monospace'].some((fallback) => {
    context.font = `72px ${fallback}`;
    const plain = context.measureText('mmmwwwiiil').width;
    context.font = `72px "${name}", ${fallback}`;
    return context.measureText('mmmwwwiiil').width !== plain;
  });
}

/**
 * @param {string[]} words
 * @returns {number[]} Width of each word in the diagram's text font
 */
export function measureWords(words) {
  const context = document.createElement('canvas').getContext('2d');
  context.font = '16px "trebuchet ms", verdana, arial, sans-serif';
  return words.map((word) => context.measureText(word).width);
}

/**
 * Render a diagram and read its geometry (see `Geometry` in layout.js).
 * @param {string} code
 */
export async function renderAndMeasure(code) {
  // Set up as github.com renders, seen in its drawings: the classic theme, lifeline gaps
  // worked out from Arial's widths, and text drawn in Mermaid's Trebuchet list.
  // Arial is named twice so that text still in it can be told from an author's own choice.
  const spacing = 'arial, arial';
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'strict',
    theme: 'default',
    fontFamily: spacing,
  });
  const host = document.getElementById('host');
  host.innerHTML = '';
  host.innerHTML = (await mermaid.render(`d${Math.random().toString(36).slice(2)}`, code)).svg;
  const svg = host.querySelector('svg');
  // Fonts set by the diagram's init line, front matter or themeCSS stay as they are.
  for (const element of svg.querySelectorAll('text, tspan')) {
    // Mermaid writes the spacing font inline, where it would beat the diagram's themeCSS.
    if (element.style.fontFamily === spacing) element.style.fontFamily = '';
    if (getComputedStyle(element).fontFamily === spacing) {
      element.style.fontFamily = '"trebuchet ms", verdana, arial, sans-serif';
    }
  }
  const view = svg.viewBox.baseVal;
  // At one SVG unit per CSS pixel, client rectangles only need shifting.
  svg.style.maxWidth = 'none';
  svg.setAttribute('width', view.width);
  svg.setAttribute('height', view.height);
  const origin = svg.getBoundingClientRect();
  const rect = (element) => {
    if (!element) return null;
    const r = element.getBoundingClientRect();
    const dx = view.x - origin.left;
    const dy = view.y - origin.top;
    return { left: r.left + dx, right: r.right + dx, top: r.top + dy, bottom: r.bottom + dy };
  };
  // Measured as drawn, so a moved box edge counts where it now is.
  const vertical = (line, pad) => {
    const r = rect(line);
    return { x0: r.left - pad, x1: r.right + pad, top: r.top, bottom: r.bottom };
  };

  const lines = [
    ...[...svg.querySelectorAll('line.actor-line')].map((l) => vertical(l, 1)),
    ...[...svg.querySelectorAll('line.loopLine')]
      .filter((l) => l.x1.baseVal.value === l.x2.baseVal.value)
      .map((l) => ({ ...vertical(l, 1), edge: true })),
    ...[...svg.querySelectorAll('rect[class^="activation"]')].map((element) => {
      const r = rect(element);
      return { x0: r.left, x1: r.right, top: r.top, bottom: r.bottom };
    }),
  ];

  const messages = [];
  let pending = [];
  let texts = 0;
  for (const child of svg.children) {
    if (child.tagName === 'text') texts += 1;
    if (child.classList.contains('messageText'))
      pending.push({ nth: texts, text: child.textContent, ...rect(child) });
    if (child.classList.contains('messageLine0') || child.classList.contains('messageLine1')) {
      const self = child.tagName === 'path';
      const x1 = self ? child.getPointAtLength(0).x : child.x1.baseVal.value;
      messages.push({ x1, x2: self ? x1 : child.x2.baseVal.value, texts: pending });
      pending = [];
    }
  }

  // `box` groupings: a title above the participant boxes it surrounds.
  const tops = [...svg.querySelectorAll('rect.actor-top')].map((r) => rect(r));
  const groups = [];
  [...svg.children]
    .filter((c) => c.tagName === 'g')
    .forEach((group, index) => {
      const frame = group.querySelector(':scope > rect.rect');
      const title = group.querySelector(':scope > text.text');
      if (!frame || !title?.textContent.trim()) return;
      const around = rect(frame);
      const inside = tops.filter((t) => t.left < around.right && t.right > around.left);
      if (!inside.length) return;
      groups.push({ nth: index + 1, below: Math.min(...inside.map((t) => t.top)), ...rect(title) });
    });

  const boxes = [];
  [...svg.children]
    .filter((c) => c.tagName === 'g')
    .forEach((group, index) => {
      const edges = [...group.querySelectorAll(':scope > .loopLine')];
      if (!edges.length) return;
      const own = [...group.children].filter((c) => c.tagName === 'text');
      const drawn = edges.map((l) => rect(l));
      boxes.push({
        nth: index + 1,
        left: Math.min(...drawn.map((r) => r.left)),
        right: Math.max(...drawn.map((r) => r.right)),
        top: Math.min(...drawn.map((r) => r.top)),
        bottom: Math.max(...drawn.map((r) => r.bottom)),
        edges: [...group.children]
          .filter((c) => c.tagName === 'line')
          .map((l, i) => ({
            nth: i + 1,
            x1: l.x1.baseVal.value,
            x2: l.x2.baseVal.value,
            left: rect(l).left,
          })),
        tab: rect(group.querySelector(':scope > .labelBox')),
        label: rect(group.querySelector(':scope > .labelText')),
        titles: own
          .map((t, i) => ({ element: t, nth: i + 1 }))
          .filter(({ element }) => element.matches('.loopText, .sectionTitle'))
          .filter(({ element }) => element.textContent.trim())
          .map(({ element, nth }) => ({
            nth,
            x: Number(element.getAttribute('x')),
            head: element.classList.contains('loopText'),
            text: element.textContent,
            ...rect(element),
          })),
      });
    });

  return {
    left: view.x,
    right: view.x + view.width,
    lines,
    notes: [...svg.querySelectorAll('rect.note')].map(rect),
    messages,
    boxes,
    groups,
  };
}
