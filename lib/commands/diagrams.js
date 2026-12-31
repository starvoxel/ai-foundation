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

/**
 * Fix every sequence diagram in one markdown text.
 * @param {string} text
 * @param {() => Promise<import('../diagrams/browser.js').Renderer>} renderer - Opened on first need
 * @returns {Promise<{ text: string, results: { line: number, outcome: string, failed: boolean }[] }>}
 */
export async function fixText(text, renderer) {
  const eol = text.includes('\r\n') ? '\r\n' : '\n';
  const lines = text.split(/\r?\n/);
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
      const out = fixed.code.split('\n').map((line) => (line ? block.indent + line : line));
      lines.splice(block.start, block.end - block.start, ...out);
      if (fixed.problems.length) report(`unfixable: ${fixed.problems.join('; ')}`, true);
      else report(fixed.code === block.code ? 'clean' : 'fixed');
    } catch (err) {
      report(`error: ${err.message.split('\n')[0]}`, true);
    }
  }
  return { text: lines.join(eol), results };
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
        const before = readFileSync(path, 'utf8');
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
