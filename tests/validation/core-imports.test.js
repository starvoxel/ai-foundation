// ------------------------------
// core-imports.test.js
//
// Author: Starvoxel AI Agent - 2026-12-31
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * CI actions run `aif` from a light install (`npm ci --omit=dev
 * --workspaces=false`). Workspace packages share the root `node_modules`, so an
 * import of one from core code would work in a full install and fail there.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { builtinModules } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const CORE_DIRS = ['bin', 'lib', 'skills', '.github/scripts'];
const IMPORT =
  /(?:^\s*(?:import|export)\b[^'"]*?\bfrom\s*|^\s*import\s*|\bimport\()['"]([^'"]+)['"]/gm;

/** Names of the packages a source text imports, without built-ins and relative paths. */
function importedPackages(source) {
  return [...source.matchAll(IMPORT)]
    .map((m) => m[1])
    .filter((s) => !s.startsWith('.') && !s.startsWith('node:') && !builtinModules.includes(s))
    .map((s) =>
      s
        .split('/')
        .slice(0, s.startsWith('@') ? 2 : 1)
        .join('/'),
    );
}

const { dependencies } = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

describe('core code under a light install', () => {
  it('finds package names in each import form', () => {
    const source = [
      "import YAML from 'yaml';",
      "import {\n  a,\n} from '@scope/pkg/sub.js';",
      "await import('later');",
      "import fs from 'node:fs';",
      "import x from './x.js';",
    ].join('\n');
    assert.deepEqual(importedPackages(source), ['yaml', '@scope/pkg', 'later']);
  });

  it('imports only the root dependencies', () => {
    const offending = CORE_DIRS.flatMap((dir) =>
      readdirSync(join(ROOT, dir), { recursive: true })
        .map((f) => join(dir, String(f)))
        .filter((f) => /\.(js|mjs)$/.test(f) && !f.endsWith('.test.js'))
        .flatMap((f) =>
          importedPackages(readFileSync(join(ROOT, f), 'utf8'))
            .filter((name) => !(name in dependencies))
            .map((name) => `${f}: ${name}`),
        ),
    );
    assert.deepEqual(offending, []);
  });
});
