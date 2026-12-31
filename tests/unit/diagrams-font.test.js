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
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fontDir, installTrebuchet } from '../../lib/diagrams/font.js';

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
      await assert.rejects(installTrebuchet({ fetch, extract, dir }), /checksum/);
      const gone = async () => new Response('', { status: 404 });
      await assert.rejects(installTrebuchet({ fetch: gone, extract, dir }), /404/);
      assert.equal(unpacked, undefined);
      assert.equal(existsSync(dir), false);
      assert.equal(await installTrebuchet({ fetch, extract, dir, sha256 }), dir);
      assert.deepEqual([unpacked.to, unpacked.content], [dir, 'a font package']);
      assert.equal(existsSync(unpacked.file), false);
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
