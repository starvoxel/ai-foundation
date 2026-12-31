// ------------------------------
// font.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Trebuchet MS, the font Mermaid asks for first and so the one most readers see.
 * Windows and macOS ship it. On Linux it is downloaded from Microsoft's "core
 * fonts for the web" package, pinned by checksum and unpacked with `cabextract`;
 * nothing in the package is run.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';

export const FONT_PACKAGE = {
  url: 'https://downloads.sourceforge.net/corefonts/trebuc32.exe',
  // The checksum Ubuntu's ttf-mscorefonts-installer pins for the same file.
  sha256: '5a690d9bb8510be1b8b4fe49f1f2319651fe51bbe54775ddddd8ef0bd07fdac9',
};

/**
 * Unpack the fonts, and only the fonts, of a cabinet file into a folder.
 * @param {string} file
 * @param {string} dir
 */
function cabextract(file, dir) {
  const result = spawnSync('cabextract', ['-q', '-L', '-F', '*.[tT][tT][fF]', '-d', dir, file], {
    encoding: 'utf8',
  });
  if (result.error) {
    throw new Error('`cabextract` is needed to unpack it; install cabextract and run again');
  }
  if (result.status !== 0) throw new Error(`cabextract failed: ${result.stderr.trim()}`);
}

/**
 * @param {Record<string, string | undefined>} env
 * @returns {string} Where this user's own fonts go on Linux
 */
export function fontDir(env = process.env) {
  const data = env.XDG_DATA_HOME;
  const base = data && isAbsolute(data) ? data : join(homedir(), '.local', 'share');
  return join(base, 'fonts', 'aif');
}

/**
 * Download Trebuchet MS into the user's font folder.
 * @param {{ fetch?: typeof fetch, extract?: typeof cabextract, dir?: string,
 *   sha256?: string }} [options] - Injectable for tests
 * @returns {Promise<string>} The folder written to
 * @throws {Error} When the download fails, is not the expected file or cannot be unpacked
 */
export async function installTrebuchet(options = {}) {
  const {
    fetch = globalThis.fetch,
    extract = cabextract,
    dir = fontDir(),
    sha256 = FONT_PACKAGE.sha256,
  } = options;
  const response = await fetch(FONT_PACKAGE.url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`the download answered ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== sha256) {
    throw new Error('the downloaded file does not match its checksum');
  }
  const work = mkdtempSync(join(tmpdir(), 'aif-font-'));
  try {
    const file = join(work, 'trebuc32.exe');
    writeFileSync(file, bytes);
    mkdirSync(dir, { recursive: true });
    extract(file, dir);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
  return dir;
}
