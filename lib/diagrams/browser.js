// ------------------------------
// browser.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * The browser layer of `aif diagrams`: headless Chromium with Mermaid loaded and
 * no network. `mermaid` and `playwright` belong to the `lib/diagrams` workspace,
 * which a light install leaves out, so they are loaded only when a diagram is drawn.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';

import { withTrebuchet } from './font.js';
import { hasFont, measureWords, mermaidVersion, renderAndMeasure } from './in-page.js';

const require = createRequire(import.meta.url);

/** @returns {string | null} The installed package's folder, or null */
function packageDir(name) {
  const found = require.resolve
    .paths(name)
    ?.map((base) => join(base, name))
    .find((dir) => existsSync(join(dir, 'package.json')));
  return found ?? null;
}

/** @returns {string | null} Why diagrams cannot be drawn here, or null when they can be tried */
export function unavailable() {
  const missing = ['mermaid', 'playwright'].filter((name) => !packageDir(name));
  return missing.length
    ? `${missing.join(' and ')} not installed; run \`npm ci\` in the ai-foundation folder for the full install`
    : null;
}

/**
 * Launch Chromium, downloading it on first use. `AIF_CHROMIUM_PATH` names one to use instead.
 * @param {(line: string) => void} log
 */
async function launch(log) {
  // A computed path, so type checking works on a light install, which has no Playwright.
  const { chromium } = require(join(packageDir('playwright'), 'index.js'));
  const options = { executablePath: process.env.AIF_CHROMIUM_PATH || undefined };
  // Diagram text is untrusted, so use Chromium's sandbox wherever the host allows one.
  const start = async () => {
    try {
      return await chromium.launch({ ...options, chromiumSandbox: true });
    } catch (err) {
      if (!/sandbox/i.test(err.message)) throw err;
      log('Warning: Chromium cannot sandbox on this machine; drawing without it');
      return chromium.launch(options);
    }
  };
  try {
    return await start();
  } catch (err) {
    if (options.executablePath || !/Executable doesn't exist/.test(err.message)) throw err;
  }
  log('Downloading headless Chromium (first use only)');
  const cli = join(packageDir('playwright'), 'cli.js');
  const result = spawnSync(process.execPath, [cli, 'install', 'chromium', '--only-shell'], {
    stdio: 'inherit',
  });
  if (result.status !== 0) throw new Error('downloading Chromium failed');
  return start();
}

/**
 * A browser with one page, and whether that page draws with Trebuchet. Nothing is
 * left running when this fails.
 * @param {(line: string) => void} log
 */
async function openPage(log) {
  const browser = await launch(log);
  try {
    const page = await browser.newPage();
    return { browser, page, found: await page.evaluate(hasFont, 'Trebuchet MS') };
  } catch (err) {
    await browser.close();
    throw err;
  }
}

/**
 * @typedef {object} Renderer
 * @property {string} version - Mermaid version in use
 * @property {(words: string[]) => Promise<number[]>} measure
 * @property {(code: string) => Promise<import('./layout.js').Geometry>} render
 * @property {() => Promise<void>} close
 */

/**
 * @param {(line: string) => void} [log]
 * @returns {Promise<Renderer>}
 * @throws {Error} When the packages or the browser are missing, or Mermaid is not GitHub's version
 */
export async function openRenderer(log = console.log) {
  const reason = unavailable();
  if (reason) throw new Error(reason);
  const expected = JSON.parse(
    readFileSync(join(import.meta.dirname, 'version.json'), 'utf8'),
  ).githubMermaidVersion;
  const { browser, page } = await withTrebuchet({ open: () => openPage(log), log });
  try {
    // Diagram text is untrusted: nothing it contains may reach the network.
    await page.route('**/*', (route) => route.abort());
    await page.setContent('<!doctype html><body style="margin:0"><div id="host"></div>');
    const script = join(dirname(packageDir('mermaid')), 'mermaid', 'dist', 'mermaid.min.js');
    await page.addScriptTag({ path: script });
    if (!(await page.evaluate(hasFont, 'Arial'))) {
      log('Warning: no Arial or Liberation Sans; lifeline spacing may differ from GitHub');
    }
    const version = await page.evaluate(mermaidVersion);
    if (version !== expected) {
      throw new Error(`Mermaid ${version} is installed, but GitHub renders ${expected}`);
    }
    return {
      version,
      measure: (words) => page.evaluate(measureWords, words),
      render: (code) => page.evaluate(renderAndMeasure, code),
      close: () => browser.close(),
    };
  } catch (err) {
    await browser.close();
    throw err;
  }
}
