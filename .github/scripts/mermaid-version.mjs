#!/usr/bin/env node

// ------------------------------
// mermaid-version.mjs
//
// Author: Starvoxel AI Agent - 2026-12-30
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Reads the Mermaid version GitHub renders with, from a page holding an `info`
 * diagram, and keeps one issue open while it differs from the recorded version,
 * for .github/workflows/mermaid-version.yml. GitHub does not announce upgrades,
 * and the version is only visible in a browser. A version that cannot be read
 * fails the run, so a change in how GitHub embeds diagrams never passes quietly.
 *
 * Input (environment): GITHUB_TOKEN, GITHUB_REPOSITORY (`owner/repo`), PROBE_URL,
 * and optionally RUN_URL and NOTIFY (who to ping, see `parseMentions`). Playwright and the recorded
 * version come from the lib/diagrams workspace.
 */

import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import {
  ISSUE_LABELS,
  LABEL,
  parseMentions,
  parseVersion,
  planIssue,
} from './mermaid-version-logic.mjs';

const API = 'https://api.github.com';
const RECORDED = new URL('../../lib/diagrams/version.json', import.meta.url);

/**
 * Load the page and wait for the diagram, which GitHub draws in an iframe.
 * @param {string} url - Page holding the `info` diagram
 * @returns {Promise<string | undefined>}
 */
async function readRenderedVersion(url) {
  const { chromium } = createRequire(import.meta.url)('playwright');
  const browser = await chromium.launch();
  try {
    const page = await browser.newPage();
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 });
    const deadline = Date.now() + 60_000;
    while (Date.now() < deadline) {
      await page.waitForTimeout(2000);
      // Only frames: the page around the diagram holds other version-like text.
      for (const frame of page.frames().filter((f) => f !== page.mainFrame())) {
        const text = await frame
          .locator('svg')
          .allTextContents()
          .catch(() => []);
        const version = parseVersion(text.join(' '));
        if (version) return version;
      }
    }
    return undefined;
  } finally {
    await browser.close();
  }
}

/**
 * @param {string} token - Token with `issues: write`, sent only as a header
 * @param {(typeof fetch)} [fetchImpl] - Injectable for tests
 * @returns {(method: string, path: string, body?: object) => Promise<any>}
 */
export function createApi(token, fetchImpl = fetch) {
  return async (method, path, body) => {
    const response = await fetchImpl(`${API}${path}`, {
      method,
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
      body: body && JSON.stringify(body),
    });
    if (!response.ok) throw new Error(`${method} ${path} failed: ${response.status}`);
    return response.json();
  };
}

/**
 * @param {{ env: NodeJS.ProcessEnv, api: ReturnType<typeof createApi>,
 *   readVersion?: (url: string) => Promise<string | undefined>,
 *   expected?: string, log?: (line: string) => void }} io
 * @returns {Promise<string>} The action taken on the issue
 */
export async function run({
  env,
  api,
  readVersion = readRenderedVersion,
  expected = JSON.parse(readFileSync(RECORDED, 'utf8')).githubMermaidVersion,
  log = console.log,
}) {
  const actual = await readVersion(env.PROBE_URL);
  if (!actual) {
    throw new Error(`could not read GitHub's Mermaid version from ${env.PROBE_URL}`);
  }
  log(`GitHub renders Mermaid ${actual}; recorded ${expected}`);

  const { mentions, invalid } = parseMentions(env.NOTIFY);
  if (invalid.length)
    log(`::warning::NOTIFY entries ignored, not @org/team or @user: ${invalid.length}`);

  const issues = `/repos/${env.GITHUB_REPOSITORY}/issues`;
  const open = await api('GET', `${issues}?state=open&labels=${LABEL}&per_page=100`);
  const plan = planIssue({
    expected,
    actual,
    issue: open.find((i) => !i.pull_request),
    runUrl: env.RUN_URL,
    mentions,
  });
  if (plan.action === 'open') {
    await api('POST', issues, { title: plan.title, body: plan.body, labels: ISSUE_LABELS });
  } else if (plan.action === 'update') {
    // Comment first: a new title marks the version as handled, so a failed ping must come before it.
    if (plan.comment)
      await api('POST', `${issues}/${plan.number}/comments`, { body: plan.comment });
    await api('PATCH', `${issues}/${plan.number}`, { title: plan.title, body: plan.body });
  } else if (plan.action === 'close') {
    await api('PATCH', `${issues}/${plan.number}`, { state: 'closed' });
  }
  if (actual !== expected && !mentions.length) {
    log('::warning::Nobody was pinged: set the repository variable MERMAID_VERSION_NOTIFY');
  }
  if (actual !== expected) log(`::warning::GitHub's Mermaid changed to ${actual}`);
  return plan.action;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const api = createApi(process.env.GITHUB_TOKEN ?? '');
    // Playwright and the browser it launches inherit the environment.
    delete process.env.GITHUB_TOKEN;
    await run({ env: process.env, api });
  } catch (error) {
    console.log(`::error::${error.message}`);
    process.exitCode = 1;
  }
}
