// ------------------------------
// diagrams-font.test.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fontDir, installTrebuchet, withTrebuchet } from '../../lib/diagrams/font.js';

describe('installTrebuchet', () => {
  const bytes = Buffer.from('a font package');
  const sha256 = createHash('sha256').update(bytes).digest('hex');
  const fetch = async () => new Response(bytes);

  it('unpacks only the file it expects, and leaves no temporary copy', async () => {
    const root = mkdtempSync(join(tmpdir(), 'aif-font-test-'));
    try {
      const dir = join(root, 'fonts');
      let unpacked;
      const extract = (file, to) => {
        unpacked = { file, to, content: readFileSync(file, 'utf8') };
      };
      const canExtract = () => true;
      const never = async () => assert.fail('must not download');
      await assert.rejects(
        installTrebuchet({ fetch: never, canExtract: () => false, dir }),
        /cabextract/,
      );
      const huge = async () => new Response(Buffer.alloc(3 * 1024 * 1024));
      await assert.rejects(installTrebuchet({ fetch: huge, canExtract, extract, dir }), /larger/);
      await assert.rejects(installTrebuchet({ fetch, extract, canExtract, dir }), /checksum/);
      const gone = async () => new Response('', { status: 404 });
      await assert.rejects(installTrebuchet({ fetch: gone, extract, canExtract, dir }), /404/);
      assert.equal(unpacked, undefined);
      assert.equal(existsSync(dir), false);
      assert.equal(await installTrebuchet({ fetch, extract, canExtract, dir, sha256 }), dir);
      assert.deepEqual([unpacked.to, unpacked.content], [dir, 'a font package']);
      assert.equal(existsSync(unpacked.file), false);
      writeFileSync(join(root, 'trebuc.ttf'), 'here already');
      assert.equal(await installTrebuchet({ fetch: never, dir: root }), root);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  });

  it('honours an absolute XDG_DATA_HOME', () => {
    const data = resolve('data');
    assert.equal(fontDir({ XDG_DATA_HOME: data }), join(data, 'fonts', 'aif'));
    assert.match(fontDir({ XDG_DATA_HOME: 'relative' }), /aif$/);
  });
});

describe('withTrebuchet', () => {
  /** Hands out browsers in turn; `found` says whether each sees the font. */
  const browsers = (...found) => {
    const all = [];
    const open = async () => {
      const has = found.shift();
      if (has instanceof Error) throw has;
      const browser = { closed: false, close: async () => void (browser.closed = true) };
      all.push(browser);
      return { browser, page: null, found: has };
    };
    return { all, open };
  };
  const run = async (open, extra = {}) => {
    const lines = [];
    const install = async () => 'fonts';
    const io = { open, install, platform: 'linux', log: (l) => lines.push(l), ...extra };
    return { opened: await withTrebuchet(io), warned: lines.some((l) => l.startsWith('Warning')) };
  };

  it('relaunches after installing and closes the old browser', async () => {
    const { all, open } = browsers(false, true);
    const { opened, warned } = await run(open);
    assert.equal(opened.browser, all[1]);
    assert.deepEqual([all[0].closed, all[1].closed, warned], [true, false, false]);
  });

  it('keeps a working browser and warns when installing or relaunching fails', async () => {
    const failing = async () => {
      throw new Error('offline');
    };
    for (const [found, extra] of [
      [[false], { install: failing }],
      [[false, new Error('no launch')], {}],
      [[false], { platform: 'win32', install: failing }],
    ]) {
      const { all, open } = browsers(...found);
      const { opened, warned } = await run(open, extra);
      assert.deepEqual([opened.browser.closed, all.length, warned], [false, 1, true]);
    }
  });
});
