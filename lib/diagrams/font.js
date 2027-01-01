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
import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { isAbsolute, join } from 'node:path';

export const FONT_PACKAGE = {
  url: 'https://downloads.sourceforge.net/corefonts/trebuc32.exe',
  // The checksum Ubuntu's ttf-mscorefonts-installer pins for the same file.
  sha256: '5a690d9bb8510be1b8b4fe49f1f2319651fe51bbe54775ddddd8ef0bd07fdac9',
};
// The package is about 360 KB; anything far larger is not it.
const MAX_BYTES = 2 * 1024 * 1024;

const NEEDS_CABEXTRACT = '`cabextract` is needed to unpack it; install cabextract and run again';

/** @returns {boolean} */
function hasCabextract() {
  return !spawnSync('cabextract', ['--version']).error;
}

/** The body of a response, given up on as soon as it is too large. */
async function readLimited(response) {
  const chunks = [];
  let size = 0;
  for await (const chunk of response.body) {
    size += chunk.length;
    if (size > MAX_BYTES) throw new Error('the download is larger than the font package');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

/**
 * Unpack the fonts, and only the fonts, of a cabinet file into a folder.
 * @param {string} file
 * @param {string} dir
 */
function cabextract(file, dir) {
  const result = spawnSync('cabextract', ['-q', '-L', '-F', '*.[tT][tT][fF]', '-d', dir, file], {
    encoding: 'utf8',
  });
  if (result.error) throw new Error(NEEDS_CABEXTRACT);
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
 * Download Trebuchet MS into the user's font folder, unless it is already there.
 * @param {{ fetch?: typeof fetch, extract?: typeof cabextract, canExtract?: () => boolean,
 *   dir?: string, sha256?: string }} [options] - Injectable for tests
 * @returns {Promise<string>} The folder holding it
 * @throws {Error} When the download fails, is not the expected file or cannot be unpacked
 */
export async function installTrebuchet(options = {}) {
  const {
    fetch = globalThis.fetch,
    extract = cabextract,
    canExtract = hasCabextract,
    dir = fontDir(),
    sha256 = FONT_PACKAGE.sha256,
  } = options;
  if (existsSync(join(dir, 'trebuc.ttf'))) return dir;
  if (!canExtract()) throw new Error(NEEDS_CABEXTRACT);
  const response = await fetch(FONT_PACKAGE.url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`the download answered ${response.status}`);
  const bytes = await readLimited(response);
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

/**
 * @typedef {{ browser: { close: () => Promise<void> }, page: any, found: boolean }} Opened
 */

/**
 * A browser that draws with Trebuchet, fetching the font on Linux when it is
 * missing. Without it the fallback fonts are used, with a warning.
 * @template {Opened} T
 * @param {{ open: () => Promise<T>, log: (line: string) => void,
 *   install?: () => Promise<string>, platform?: string }} io
 * @returns {Promise<T>}
 */
export async function withTrebuchet({
  open,
  log,
  install = installTrebuchet,
  platform = process.platform,
}) {
  let opened = await open();
  if (opened.found) return opened;
  let reason = 'Windows and macOS normally include it';
  // Only Linux lacks it as a matter of course.
  if (platform === 'linux') {
    try {
      log("Trebuchet MS is missing; getting Microsoft's core web font (its licence applies)");
      log(`Trebuchet MS is in ${await install()}`);
      // A running browser does not see new fonts. The old one stays until the new one is up.
      const next = await open();
      await opened.browser.close();
      opened = next;
      reason = 'the browser does not see the installed font';
    } catch (err) {
      reason = `it could not be installed: ${err.message}`;
    }
  }
  if (!opened.found) {
    log(
      `Warning: drawing without Trebuchet MS (${reason}). Positions may be off for readers who have it.`,
    );
  }
  return opened;
}
