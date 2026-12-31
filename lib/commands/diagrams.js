// ------------------------------
// diagrams.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * diagrams command: lay out the Mermaid sequence diagrams in markdown files so
 * they read well on GitHub.
 *
 * Usage:
 *   aif diagrams fix <file.md> [<file.md> …]
 *
 * Writes only the files named. Exits 1 when any diagram or file could not be fixed.
 */

import { lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { openRenderer } from '../diagrams/browser.js';
import { fixDiagram } from '../diagrams/fix.js';
import { allowReason, findBlocks, isSequence } from '../diagrams/source.js';

/** Decode strictly: writing back a lossy decode would destroy the file's other bytes. */
function decodeUtf8(bytes) {
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
  } catch (err) {
    throw new Error('is not valid UTF-8; refused', { cause: err });
  }
}

/**
 * Fix every sequence diagram in one markdown text.
 * @param {string} text
 * @param {() => Promise<import('../diagrams/browser.js').Renderer>} renderer - Opened on first need
 * @returns {Promise<{ text: string, results: { line: number, outcome: string, failed: boolean }[] }>}
 */
export async function fixText(text, renderer) {
  const bom = text.startsWith('\uFEFF') ? '\uFEFF' : '';
  // Lines and their endings are kept apart, so a file with mixed endings keeps them.
  const parts = text.slice(bom.length).split(/(\r?\n)/);
  const lines = parts.filter((_, i) => i % 2 === 0);
  const eols = parts.filter((_, i) => i % 2 === 1);
  const results = [];
  // Last first, so earlier line numbers stay right while blocks change length.
  for (const block of findBlocks(lines).reverse()) {
    if (!isSequence(block.code)) continue;
    const report = (outcome, failed = false) =>
      results.unshift({ line: block.start, outcome, failed });
    const reason = allowReason(block.code);
    if (reason !== null) {
      report(reason ? `skipped: ${reason}` : 'aif-diagram-allow needs a reason', !reason);
      continue;
    }
    try {
      const fixed = await fixDiagram(block.code, await renderer());
      if (fixed.code !== block.code) {
        const out = fixed.code.split('\n').map((line) => (line ? block.indent + line : line));
        const count = block.end - block.start;
        lines.splice(block.start, count, ...out);
        eols.splice(block.start, count, ...out.map(() => eols[block.start - 1]));
      }
      const hand = fixed.removed.join(', ');
      if (fixed.problems.length) {
        const kept = hand ? ' (left unchanged, with its hand-written offsets)' : '';
        report(`unfixable: ${fixed.problems.join('; ')}${kept}`, true);
      } else if (fixed.code === block.code) report('clean');
      else report(hand ? `fixed; replaced hand-written offsets: ${hand}` : 'fixed');
    } catch (err) {
      report(`error: ${err.message.split('\n')[0]}`, true);
    }
  }
  return { text: bom + lines.map((line, i) => line + (eols[i] ?? '')).join(''), results };
}

/**
 * @param {{ positional: string[] }} parsed
 * @param {string} cwd
 * @param {{ open?: typeof openRenderer, log?: (line: string) => void,
 *   error?: (line: string) => void }} [io] - Injectable for tests
 * @returns {Promise<number>} exit code
 */
export async function runDiagrams(parsed, cwd, io = {}) {
  const { open = openRenderer, log = console.log, error = console.error } = io;
  const [action, ...files] = parsed.positional;
  if (action !== 'fix' || files.length === 0) {
    error('Usage: aif diagrams fix <file.md> [<file.md> …]');
    return 1;
  }
  let opened;
  const renderer = () => (opened ??= open(log));
  let failed = false;
  try {
    for (const file of files) {
      try {
        const path = resolve(cwd, file);
        if (lstatSync(path).isSymbolicLink()) throw new Error('is a symlink; refused');
        const before = decodeUtf8(readFileSync(path));
        const { text, results } = await fixText(before, renderer);
        if (text !== before) writeFileSync(path, text);
        if (results.length === 0) log(`${file}: no sequence diagrams`);
        for (const result of results) {
          (result.failed ? error : log)(`${file}:${result.line} ${result.outcome}`);
          failed ||= result.failed;
        }
      } catch (err) {
        error(`${file}: ${err.message}`);
        failed = true;
      }
    }
  } finally {
    await (await opened?.catch(() => null))?.close();
  }
  return failed ? 1 : 0;
}
