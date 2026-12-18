// ------------------------------
// merge-logic.test.js
//
// Author: Starvoxel AI Agent - 2026-11-25
//
// Copyright (c) StarVoxel. All rights reserved.
// ------------------------------

/**
 * Tests for .github/scripts/merge-logic.mjs: the pure decisions behind the `/merge` bot.
 */

import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const LOGIC = pathToFileURL(
  resolve(import.meta.dirname, '../../.github/scripts/merge-logic.mjs'),
).href;
const {
  QUEUE_TIMEOUT_MS,
  REFUSALS,
  applyVersion,
  classifyBotCommit,
  bumpLevelFromLabels,
  decideAuthorization,
  decideMerge,
  describeRefusal,
  evaluateGate,
  isBotCommenter,
  isVersionOnlyPaths,
  isStillWaiting,
  isWaitingOnly,
  parseVersionPaths,
  parseQueueMarker,
  queueExpired,
  renderQueued,
  nextVersion,
  UNSUPPORTED_REPLY,
  classifyComment,
  renderApiFailure,
  renderDryRun,
  renderFailure,
  renderRefusal,
  renderSuccess,
  requiredChecksFromRules,
  toGateInput,
  firstParentIs,
  updateCommitMessage,
  verifyVersionOnly,
  versionCommitMessage,
} = await import(LOGIC);
const { SHIPPED_DIRS } = await import(
  pathToFileURL(resolve(import.meta.dirname, '../../.github/scripts/version-bump-logic.mjs')).href
);

/** A PR that passes every gate; tests override one field to break it. */
function gateInput(overrides = {}) {
  return {
    pr: {
      state: 'open',
      draft: false,
      headRepo: 'o/r',
      baseRepo: 'o/r',
      baseRef: 'main',
      authorLogin: 'a-human',
      mergeable: true,
      labels: ['bump:patch'],
    },
    defaultBranch: 'main',
    changedPaths: ['lib/thing.js'],
    requiredChecks: ['Validate', 'Test'],
    checks: [
      { name: 'Validate', status: 'completed', conclusion: 'success' },
      { name: 'Test', status: 'completed', conclusion: 'success' },
    ],
    versions: { mergeBase: '0.5.2', head: '0.5.2' },
    ...overrides,
  };
}

describe('classifyComment', () => {
  it('accepts exactly /merge, ignoring surrounding whitespace', () => {
    assert.equal(classifyComment('/merge'), 'merge');
    assert.equal(classifyComment('  /merge\n'), 'merge');
  });

  it('flags /merge followed by more text as unsupported', () => {
    assert.equal(classifyComment('/merge now'), 'unsupported');
    assert.equal(classifyComment('/merge\nplease'), 'unsupported');
    assert.equal(classifyComment('/merge @everyone'), 'unsupported');
  });

  it('leaves prose, other words and other cases alone', () => {
    assert.equal(classifyComment('please /merge'), 'none');
    assert.equal(classifyComment('/merged'), 'none');
    assert.equal(classifyComment('/mergefoo bar'), 'none');
    assert.equal(classifyComment('/MERGE'), 'none');
    assert.equal(classifyComment('**/merge dry run** for #7'), 'none');
    assert.equal(classifyComment(''), 'none');
  });

  it('treats a non-string body as not ours', () => {
    assert.equal(classifyComment(undefined), 'none');
    assert.equal(classifyComment(null), 'none');
  });
});

describe('isBotCommenter', () => {
  it('flags the Bot type and any login containing [bot]', () => {
    assert.equal(isBotCommenter('anything', 'Bot'), true);
    assert.equal(isBotCommenter('github-actions[bot]', 'User'), true);
    assert.equal(isBotCommenter('x[bot]y', 'User'), true);
  });

  it('lets an ordinary user through, including a login that merely says bot', () => {
    assert.equal(isBotCommenter('jo', 'User'), false);
    assert.equal(isBotCommenter('starvoxel-bot', 'User'), false);
    assert.equal(isBotCommenter('', ''), false);
  });
});

describe('UNSUPPORTED_REPLY', () => {
  it('names the supported command and echoes nothing from the comment', () => {
    assert.equal(UNSUPPORTED_REPLY, 'Unsupported command. Comment exactly `/merge`.');
    assert.doesNotMatch(UNSUPPORTED_REPLY, /@/);
  });
});

describe('decideAuthorization', () => {
  const human = { commenterType: 'User', commenterLogin: 'jo', permission: 'write' };

  it('allows a human with write, maintain or admin', () => {
    for (const permission of ['write', 'maintain', 'admin']) {
      assert.deepEqual(decideAuthorization({ ...human, permission }), { ok: true });
    }
  });

  it('refuses a bot commenter', () => {
    assert.deepEqual(decideAuthorization({ ...human, commenterType: 'Bot' }), {
      ok: false,
      reason: 'bot-commenter',
    });
  });

  it('refuses read, triage and unknown permissions', () => {
    for (const permission of ['read', 'triage', 'none', '', undefined]) {
      assert.deepEqual(decideAuthorization({ ...human, permission }), {
        ok: false,
        reason: 'no-write-permission',
      });
    }
  });
});

describe('bumpLevelFromLabels', () => {
  it('reads the level from the one bump label, ignoring other labels', () => {
    assert.deepEqual(bumpLevelFromLabels(['docs', 'bump:minor']), { level: 'minor' });
  });

  it('reports a missing label', () => {
    assert.deepEqual(bumpLevelFromLabels(['docs']), { error: 'label-missing' });
    assert.deepEqual(bumpLevelFromLabels([]), { error: 'label-missing' });
  });

  it('reports more than one bump label', () => {
    assert.deepEqual(bumpLevelFromLabels(['bump:patch', 'bump:minor']), {
      error: 'label-multiple',
    });
  });

  it('reports a level that is not patch, minor or major', () => {
    assert.deepEqual(bumpLevelFromLabels(['bump:breaking']), { error: 'label-unknown' });
  });
});

describe('nextVersion', () => {
  it('bumps patch and minor', () => {
    assert.equal(nextVersion('0.5.2', 'patch'), '0.5.3');
    assert.equal(nextVersion('0.5.2', 'minor'), '0.6.0');
  });

  it('treats major as minor below 1.0', () => {
    assert.equal(nextVersion('0.5.2', 'major'), '0.6.0');
    assert.equal(nextVersion('0.0.9', 'major'), '0.1.0');
  });

  it('bumps the real major from 1.0', () => {
    assert.equal(nextVersion('1.4.7', 'major'), '2.0.0');
    assert.equal(nextVersion('1.4.7', 'minor'), '1.5.0');
  });

  it('throws on a version that is not plain x.y.z', () => {
    for (const bad of ['', '1.2', '1.2.3-beta', 'v1.2.3', '1.2.3\n; rm']) {
      assert.throws(() => nextVersion(bad, 'patch'), /not plain x\.y\.z/);
    }
  });

  it('throws on an unknown level', () => {
    assert.throws(() => nextVersion('0.5.2', 'breaking'), /Unknown bump level/);
  });
});

describe('evaluateGate', () => {
  it('passes a clean PR and returns its level', () => {
    assert.deepEqual(evaluateGate(gateInput()), { ok: true, reasons: [], level: 'patch' });
  });

  it('accepts skipped and neutral required checks', () => {
    const checks = [
      { name: 'Validate', status: 'completed', conclusion: 'skipped' },
      { name: 'Test', status: 'completed', conclusion: 'neutral' },
    ];
    assert.equal(evaluateGate(gateInput({ checks })).ok, true);
  });

  it('refuses a PR that is not open, is a draft, or is from a fork', () => {
    const base = gateInput();
    const gate = evaluateGate(
      gateInput({ pr: { ...base.pr, state: 'closed', draft: true, headRepo: 'x/r' } }),
    );
    assert.deepEqual(gate.reasons, ['not-open', 'draft', 'fork']);
  });

  it('refuses a stacked PR that does not target the default branch', () => {
    const base = gateInput();
    const gate = evaluateGate(gateInput({ pr: { ...base.pr, baseRef: 'feature-x' } }));
    assert.deepEqual(gate.reasons, ['base-not-main']);
  });

  it('names the PR below a stacked PR so it can be merged first', () => {
    const base = gateInput();
    const gate = evaluateGate({
      ...gateInput({ pr: { ...base.pr, baseRef: 'feature-x' } }),
      baseBranchPr: 12,
    });
    assert.deepEqual(gate.reasons, ['stacked-above:12']);
    assert.deepEqual(describeRefusal(gate.reasons), [
      'This PR is stacked on #12. Merge #12 first, then comment `/merge` here.',
    ]);
  });

  it('refuses a Dependabot PR', () => {
    const base = gateInput();
    const gate = evaluateGate(gateInput({ pr: { ...base.pr, authorLogin: 'dependabot[bot]' } }));
    assert.deepEqual(gate.reasons, ['dependabot']);
  });

  it('refuses unless GitHub reports the PR mergeable', () => {
    const base = gateInput();
    for (const mergeable of [false, null]) {
      const gate = evaluateGate(gateInput({ pr: { ...base.pr, mergeable } }));
      assert.deepEqual(gate.reasons, ['not-mergeable']);
    }
  });

  it('refuses a hand-edited version', () => {
    const gate = evaluateGate(gateInput({ versions: { mergeBase: '0.5.2', head: '0.5.3' } }));
    assert.deepEqual(gate.reasons, ['version-hand-edited']);
  });

  it('requires a bump label when shipped content changes', () => {
    const base = gateInput();
    const gate = evaluateGate(gateInput({ pr: { ...base.pr, labels: [] } }));
    assert.deepEqual(gate.reasons, ['label-missing']);
  });

  it('allows no label when nothing shipped changes, with no level', () => {
    const base = gateInput();
    const gate = evaluateGate(
      gateInput({ pr: { ...base.pr, labels: [] }, changedPaths: ['docs/x.md'] }),
    );
    assert.deepEqual(gate, { ok: true, reasons: [], level: null });
  });

  it('ignores a label when nothing shipped changes', () => {
    const gate = evaluateGate(gateInput({ changedPaths: ['docs/x.md'] }));
    assert.deepEqual(gate, { ok: true, reasons: [], level: null });
  });

  it('refuses several or unknown bump labels even when nothing shipped changes', () => {
    const base = gateInput();
    const several = evaluateGate(
      gateInput({
        pr: { ...base.pr, labels: ['bump:patch', 'bump:minor'] },
        changedPaths: ['docs/x.md'],
      }),
    );
    assert.deepEqual(several.reasons, ['label-multiple']);
    const unknown = evaluateGate(gateInput({ pr: { ...base.pr, labels: ['bump:breaking'] } }));
    assert.deepEqual(unknown.reasons, ['label-unknown']);
  });

  it('refuses a required check that is missing, pending or failed', () => {
    const missing = evaluateGate(
      gateInput({ checks: [{ name: 'Validate', status: 'completed', conclusion: 'success' }] }),
    );
    assert.deepEqual(missing.reasons, ['check-missing']);
    const pending = evaluateGate(
      gateInput({
        checks: [
          { name: 'Validate', status: 'in_progress', conclusion: null },
          { name: 'Test', status: 'completed', conclusion: 'success' },
        ],
      }),
    );
    assert.deepEqual(pending.reasons, ['check-pending']);
    const failed = evaluateGate(
      gateInput({
        checks: [
          { name: 'Validate', status: 'completed', conclusion: 'failure' },
          { name: 'Test', status: 'completed', conclusion: 'cancelled' },
        ],
      }),
    );
    assert.deepEqual(failed.reasons, ['check-failed']);
  });

  it('refuses when any run of a required check name fails', () => {
    const checks = [
      { name: 'Validate', status: 'completed', conclusion: 'success' },
      { name: 'Validate', status: 'completed', conclusion: 'failure' },
      { name: 'Test', status: 'completed', conclusion: 'success' },
    ];
    assert.deepEqual(evaluateGate(gateInput({ checks })).reasons, ['check-failed']);
  });

  it('ignores checks that are not required', () => {
    const checks = [
      ...gateInput().checks,
      { name: 'Optional', status: 'completed', conclusion: 'failure' },
    ];
    assert.equal(evaluateGate(gateInput({ checks })).ok, true);
  });

  it('collects every reason instead of stopping at the first', () => {
    const base = gateInput();
    const gate = evaluateGate(
      gateInput({ pr: { ...base.pr, draft: true, labels: [] }, checks: [] }),
    );
    assert.deepEqual(gate.reasons, ['draft', 'label-missing', 'check-missing']);
  });
});

describe('decideMerge', () => {
  it('returns the version to assign against main, not the PR base', () => {
    const decision = decideMerge({ ...gateInput(), mainVersion: '0.5.4', behind: false });
    assert.deepEqual(decision, {
      action: 'merge',
      bump: { level: 'patch', from: '0.5.4', to: '0.5.5' },
      updateBranch: false,
      versioned: true,
    });
  });

  it('asks for a branch update when the PR is behind main', () => {
    const decision = decideMerge({ ...gateInput(), mainVersion: '0.5.2', behind: true });
    assert.equal(decision.action, 'merge');
    assert.equal(decision.updateBranch, true);
  });

  it('merges with no bump when nothing shipped changes', () => {
    const decision = decideMerge({
      ...gateInput({ changedPaths: ['docs/x.md'] }),
      mainVersion: '0.5.2',
      behind: false,
    });
    assert.deepEqual(decision, {
      action: 'merge',
      bump: null,
      updateBranch: false,
      versioned: true,
    });
  });

  it('refuses with the gate reasons', () => {
    const base = gateInput();
    const decision = decideMerge({
      ...gateInput({ pr: { ...base.pr, draft: true } }),
      mainVersion: '0.5.2',
      behind: false,
    });
    assert.deepEqual(decision, { action: 'refuse', reasons: ['draft'] });
  });

  it('throws when main has an unusable version and a bump is needed', () => {
    assert.throws(
      () => decideMerge({ ...gateInput(), mainVersion: 'oops', behind: false }),
      /not plain x\.y\.z/,
    );
  });
});

describe('describeRefusal', () => {
  it('gives one line per reason and passes unknown codes through', () => {
    assert.deepEqual(describeRefusal(['draft', 'mystery']), [
      'The PR is a draft. Mark it ready for review and try again.',
      'mystery',
    ]);
  });

  it('does not repeat a line that several reasons share', () => {
    assert.deepEqual(describeRefusal(['draft', 'draft']), [REFUSALS.draft]);
  });

  it('returns no lines for no reasons', () => {
    assert.deepEqual(describeRefusal([]), []);
  });

  it('keeps every reason a single short line that says what to do', () => {
    for (const [code, line] of Object.entries(REFUSALS)) {
      assert.ok(line.length > 0 && line.length < 120, `${code} is empty or too long`);
      assert.ok(!line.includes('\n'), `${code} spans lines`);
    }
  });
});

describe('isVersionOnlyPaths', () => {
  it('accepts the two version files, in any subset', () => {
    assert.equal(isVersionOnlyPaths(['package.json']), true);
    assert.equal(isVersionOnlyPaths(['package-lock.json', 'package.json']), true);
  });

  it('refuses any other file, a nested manifest, or an empty commit', () => {
    assert.equal(isVersionOnlyPaths(['package.json', 'lib/x.js']), false);
    assert.equal(isVersionOnlyPaths(['servers/gmail/package.json']), false);
    assert.equal(isVersionOnlyPaths([]), false);
  });
});

describe('applyVersion and verifyVersionOnly', () => {
  const pkg = `${JSON.stringify({ name: 'x', version: '0.5.2', type: 'module' }, null, 2)}\n`;
  const lock = `${JSON.stringify(
    {
      name: 'x',
      version: '0.5.2',
      lockfileVersion: 3,
      packages: { '': { name: 'x', version: '0.5.2' }, 'node_modules/y': { version: '1.0.0' } },
    },
    null,
    2,
  )}\n`;

  it('sets the version in package.json and leaves the rest alone', () => {
    const after = applyVersion(pkg, '0.6.0');
    assert.equal(JSON.parse(after).version, '0.6.0');
    assert.deepEqual(verifyVersionOnly(pkg, after, '0.6.0'), { ok: true });
  });

  it('sets both version fields in the lock file and keeps dependency versions', () => {
    const after = JSON.parse(applyVersion(lock, '0.6.0'));
    assert.equal(after.version, '0.6.0');
    assert.equal(after.packages[''].version, '0.6.0');
    assert.equal(after.packages['node_modules/y'].version, '1.0.0');
    assert.deepEqual(verifyVersionOnly(lock, JSON.stringify(after), '0.6.0'), { ok: true });
  });

  it('reproduces the original bytes when the version is unchanged', () => {
    assert.equal(applyVersion(pkg, '0.5.2'), pkg);
    assert.equal(applyVersion(lock, '0.5.2'), lock);
  });

  it('throws on a version that is not plain x.y.z', () => {
    assert.throws(() => applyVersion(pkg, '1.0'), /not plain x\.y\.z/);
  });

  it('throws on JSON that is not an object', () => {
    assert.throws(() => applyVersion('[]', '0.6.0'), /not a JSON object/);
    assert.throws(() => applyVersion('null', '0.6.0'), /not a JSON object/);
    assert.throws(() => applyVersion('not json', '0.6.0'), SyntaxError);
  });

  it('refuses a change beyond the version fields', () => {
    const tampered = JSON.stringify({ ...JSON.parse(pkg), version: '0.6.0', scripts: { x: 'y' } });
    const result = verifyVersionOnly(pkg, tampered, '0.6.0');
    assert.equal(result.ok, false);
    assert.match(result.reason, /beyond its version fields/);
  });

  it('refuses a dependency change in the lock file', () => {
    const lockObj = JSON.parse(applyVersion(lock, '0.6.0'));
    lockObj.packages['node_modules/y'].version = '9.9.9';
    const result = verifyVersionOnly(lock, JSON.stringify(lockObj), '0.6.0');
    assert.equal(result.ok, false);
  });

  it('refuses a wrong version in either field', () => {
    const wrong = verifyVersionOnly(pkg, applyVersion(pkg, '0.7.0'), '0.6.0');
    assert.equal(wrong.ok, false);
    assert.match(wrong.reason, /expected '0\.6\.0'/);
    const lockObj = JSON.parse(applyVersion(lock, '0.6.0'));
    lockObj.packages[''].version = '0.5.2';
    const stale = verifyVersionOnly(lock, JSON.stringify(lockObj), '0.6.0');
    assert.equal(stale.ok, false);
  });

  it('reports unreadable manifests instead of throwing', () => {
    const result = verifyVersionOnly(pkg, 'not json', '0.6.0');
    assert.equal(result.ok, false);
    assert.match(result.reason, /unreadable/);
    assert.equal(verifyVersionOnly('[]', pkg, '0.5.2').ok, false);
  });
});

describe('renderSuccess', () => {
  it('says the version change and that main was merged to the branch', () => {
    assert.equal(
      renderSuccess({ bump: { from: '0.5.4', to: '0.6.0' }, updatedBranch: true }),
      '**Merge successful**\nVersion bumped from v0.5.4 -> v0.6.0\n`main` merged to branch',
    );
  });

  it('leaves out the branch line when main was not merged in', () => {
    assert.equal(
      renderSuccess({ bump: { from: '0.5.4', to: '0.5.5' }, updatedBranch: false }),
      '**Merge successful**\nVersion bumped from v0.5.4 -> v0.5.5',
    );
  });

  it('says there was no version change', () => {
    assert.equal(
      renderSuccess({ bump: null, updatedBranch: false }),
      '**Merge successful**\nNo version change',
    );
  });

  it('names no person, commit or check', () => {
    const text = renderSuccess({ bump: { from: '0.5.4', to: '0.5.5' }, updatedBranch: true });
    assert.doesNotMatch(text, /@|[0-9a-f]{7,}|checks:/);
  });
});

describe('renderFailure and renderRefusal', () => {
  it('puts the lines under the heading', () => {
    assert.equal(renderFailure(['a', 'b']), '**Merge failed**\na\nb');
  });

  it('turns refusal reasons into their lines', () => {
    assert.equal(
      renderRefusal(['draft', 'label-missing']),
      '**Merge failed**\nThe PR is a draft. Mark it ready for review and try again.\nAdd a `bump:patch`, `bump:minor` or `bump:major` label and try again.',
    );
  });

  it('says which kind of check problem it is', () => {
    assert.match(
      renderRefusal(['check-pending']),
      /Not all checks have finished\. Try again once all are done\./,
    );
    assert.match(
      renderRefusal(['check-failed']),
      /A required check failed\. Fix it and try again\./,
    );
    assert.match(renderRefusal(['check-missing']), /have not run on this commit\. Push a commit/);
  });
});

describe('renderApiFailure', () => {
  const hint = 'Try again. If the branch was just updated, push a commit so the checks run on it.';

  it("shows GitHub's status and its own message", () => {
    assert.equal(
      renderApiFailure({
        message: 'GitHub PUT /x failed: 405 Method Not Allowed',
        status: 405,
        detail: 'Pull Request is not mergeable',
      }),
      `**Merge failed**\nError 405: Pull Request is not mergeable\n${hint}`,
    );
  });

  it("falls back to the call's own message when GitHub gave none", () => {
    assert.match(
      renderApiFailure({ message: 'GitHub GET /x failed: 500 Server Error', status: 500 }),
      /^\*\*Merge failed\*\*\nError 500: GitHub GET \/x failed: 500 Server Error\n/,
    );
  });

  it('shows only the message for an error that did not come from the API', () => {
    assert.equal(
      renderApiFailure({ message: 'The branch moved while merging' }),
      `**Merge failed**\nError: The branch moved while merging\n${hint}`,
    );
  });
});

describe('evaluateGate with no required checks', () => {
  it('refuses rather than passing vacuously', () => {
    const gate = evaluateGate(gateInput({ requiredChecks: [], checks: [] }));
    assert.deepEqual(gate.reasons, ['checks-unknown']);
  });
});

describe('requiredChecksFromRules', () => {
  it('collects the required status check names, without repeats', () => {
    const rules = [
      { type: 'deletion' },
      {
        type: 'required_status_checks',
        parameters: { required_status_checks: [{ context: 'Validate' }, { context: 'Test' }] },
      },
      {
        type: 'required_status_checks',
        parameters: { required_status_checks: [{ context: 'Test' }] },
      },
    ];
    assert.deepEqual(requiredChecksFromRules(rules), ['Validate', 'Test']);
  });

  it('returns nothing for rules without status checks or an unexpected shape', () => {
    assert.deepEqual(requiredChecksFromRules([{ type: 'deletion' }]), []);
    assert.deepEqual(requiredChecksFromRules([{ type: 'required_status_checks' }]), []);
    assert.deepEqual(requiredChecksFromRules(null), []);
    assert.deepEqual(requiredChecksFromRules({}), []);
    assert.deepEqual(
      requiredChecksFromRules([
        {
          type: 'required_status_checks',
          parameters: { required_status_checks: [{ context: 5 }, null] },
        },
      ]),
      [],
    );
  });
});

describe('toGateInput', () => {
  const pull = {
    state: 'open',
    draft: false,
    mergeable: true,
    head: { sha: 'abc', repo: { full_name: 'o/r' } },
    base: { ref: 'main', repo: { full_name: 'o/r' } },
    user: { login: 'jo' },
    labels: [{ name: 'bump:minor' }],
  };
  const data = {
    pull,
    files: [{ filename: 'lib/x.js' }],
    checkRuns: [{ name: 'Validate', status: 'completed', conclusion: 'success', id: 1 }],
    requiredChecks: ['Validate'],
    mergeBaseJson: '{"version":"0.5.2"}',
    headJson: '{"version":"0.5.2"}',
    defaultBranch: 'main',
  };

  it('maps the API payloads onto the gate input', () => {
    assert.deepEqual(toGateInput(data), {
      pr: {
        state: 'open',
        draft: false,
        headRepo: 'o/r',
        baseRepo: 'o/r',
        baseRef: 'main',
        authorLogin: 'jo',
        mergeable: true,
        labels: ['bump:minor'],
      },
      defaultBranch: 'main',
      baseBranchPr: null,
      changedPaths: ['lib/x.js'],
      requiredChecks: ['Validate'],
      checks: [{ name: 'Validate', status: 'completed', conclusion: 'success' }],
      versions: { mergeBase: '0.5.2', head: '0.5.2' },
    });
  });

  it('keeps an unknown mergeable state as null and tolerates a missing fork repo', () => {
    const input = toGateInput({
      ...data,
      pull: { ...pull, mergeable: null, head: { sha: 'abc', repo: null } },
    });
    assert.equal(input.pr.mergeable, null);
    assert.equal(input.pr.headRepo, '');
  });

  it('reads no version from a missing or unreadable package.json', () => {
    const input = toGateInput({ ...data, mergeBaseJson: null, headJson: 'not json' });
    assert.deepEqual(input.versions, { mergeBase: undefined, head: undefined });
  });
});

describe('renderDryRun', () => {
  it('says what would happen, in the conditional', () => {
    assert.equal(
      renderDryRun({
        action: 'merge',
        bump: { level: 'patch', from: '0.5.4', to: '0.5.5' },
        updateBranch: true,
      }),
      '**Dry run: would merge**\nVersion would be bumped from v0.5.4 -> v0.5.5\n`main` would be merged to branch, then the merge waits for checks on the new commit',
    );
  });

  it('says so when no version changes and the branch is current', () => {
    assert.equal(
      renderDryRun({ action: 'merge', bump: null, updateBranch: false }),
      '**Dry run: would merge**\nNo version change',
    );
  });

  it('lists the refusal lines', () => {
    assert.equal(
      renderDryRun({ action: 'refuse', reasons: ['draft'] }),
      '**Dry run: would fail**\nThe PR is a draft. Mark it ready for review and try again.',
    );
  });
});

describe('commit messages', () => {
  it('lets the update commit run CI but skips it for the version commit', () => {
    assert.equal(updateCommitMessage('feat/x', 'main'), 'Merge main into feat/x');
    assert.equal(versionCommitMessage('0.6.0'), 'Set the version to 0.6.0 [skip ci]');
  });
});

describe('firstParentIs', () => {
  it('is true only when the first parent matches', () => {
    assert.equal(firstParentIs([{ sha: 'a' }, { sha: 'b' }], 'a'), true);
    assert.equal(firstParentIs([{ sha: 'b' }, { sha: 'a' }], 'a'), false);
  });

  it('is false for no parents or a malformed value', () => {
    assert.equal(firstParentIs([], 'a'), false);
    assert.equal(firstParentIs(undefined, 'a'), false);
    assert.equal(firstParentIs(null, 'a'), false);
    assert.equal(firstParentIs([null], 'a'), false);
  });
});

describe('waiting for checks', () => {
  const sha = 'a'.repeat(40);

  it('waits only when a check is running and nothing else is wrong', () => {
    assert.equal(isWaitingOnly(['check-pending']), true);
    assert.equal(isWaitingOnly(['check-pending', 'check-missing']), true);
    assert.equal(isWaitingOnly(['check-missing']), false);
    assert.equal(isWaitingOnly(['check-pending', 'check-failed']), false);
    assert.equal(isWaitingOnly(['check-pending', 'draft']), false);
    assert.equal(isWaitingOnly([]), false);
  });

  it('keeps waiting for checks that are running or have not started, and nothing else', () => {
    assert.equal(isStillWaiting(['check-pending']), true);
    assert.equal(isStillWaiting(['check-missing']), true);
    assert.equal(isStillWaiting(['check-pending', 'check-missing']), true);
    assert.equal(isStillWaiting(['check-missing', 'check-failed']), false);
    assert.equal(isStillWaiting(['check-missing', 'draft']), false);
    assert.equal(isStillWaiting([]), false);
  });

  it('words the comment for a branch update differently, with the same marker', () => {
    const body = renderQueued({ login: 'jo', sha, at: 1_700_000_000_000, updated: true });
    assert.match(body, /^\*\*Branch updated\*\*\n/);
    assert.deepEqual(parseQueueMarker(body), { login: 'jo', sha, at: 1_700_000_000_000 });
  });

  it('round-trips the request marker through a comment', () => {
    const body = renderQueued({ login: 'jo-smith', sha, at: 1_700_000_000_000 });
    assert.match(body, /^\*\*Waiting for checks\*\*\n/);
    assert.deepEqual(parseQueueMarker(body), { login: 'jo-smith', sha, at: 1_700_000_000_000 });
  });

  it('rejects a malformed or missing marker', () => {
    for (const body of [
      '',
      'no marker here',
      `<!-- merge-queued login=jo sha=abc at=1700000000000 -->`,
      `<!-- merge-queued login=j o sha=${sha} at=1700000000000 -->`,
      `<!-- merge-queued login=jo sha=${sha} at=soon -->`,
    ]) {
      assert.equal(parseQueueMarker(body), null);
    }
    assert.equal(parseQueueMarker(undefined), null);
  });

  it('expires strictly after four hours', () => {
    const at = 1_000_000;
    assert.equal(QUEUE_TIMEOUT_MS, 4 * 60 * 60 * 1000);
    assert.equal(queueExpired(at, at + QUEUE_TIMEOUT_MS), false);
    assert.equal(queueExpired(at, at + QUEUE_TIMEOUT_MS + 1), true);
  });

  it('has a line for each reason a wait is dropped', () => {
    for (const code of ['queue-expired', 'queue-head-moved', 'queue-lost']) {
      assert.ok(describeRefusal([code])[0].includes('`/merge`'), code);
    }
  });
});

describe('classifyBotCommit', () => {
  const update = {
    message: 'Merge main into feat/x [skip ci]',
    authorLogin: 'app[bot]',
    parents: ['a', 'b'],
    files: ['lib/y.js'],
  };
  const version = {
    message: 'Set the version to 0.5.5 [skip ci]',
    authorLogin: 'app[bot]',
    parents: ['a'],
    files: ['package.json', 'package-lock.json'],
  };

  it('recognises the bot update and version commits', () => {
    assert.equal(classifyBotCommit(update, 'feat/x', 'main'), 'update');
    assert.equal(classifyBotCommit(version, 'feat/x', 'main'), 'version');
  });

  it('does not treat the current update commit as checkless, since CI runs on it', () => {
    assert.equal(
      classifyBotCommit({ ...update, message: 'Merge main into feat/x' }, 'feat/x', 'main'),
      null,
    );
  });

  it('rejects a non-bot author, another message, the wrong shape or an extra file', () => {
    for (const [commit, branch] of [
      [{ ...update, authorLogin: 'jo' }, 'feat/x'],
      [{ ...version, authorLogin: 'jo' }, 'feat/x'],
      [update, 'other'],
      [{ ...update, message: 'Merge main into feat/x' }, 'feat/x'],
      [{ ...update, parents: ['a'] }, 'feat/x'],
      [{ ...version, message: 'Set the version to 1.2 [skip ci]' }, 'feat/x'],
      [{ ...version, parents: ['a', 'b'] }, 'feat/x'],
      [{ ...version, files: ['package.json', 'lib/x.js'] }, 'feat/x'],
      [{ ...version, files: [] }, 'feat/x'],
    ]) {
      assert.equal(classifyBotCommit(commit, branch, 'main'), null);
    }
  });
});

describe('parseVersionPaths', () => {
  it('splits, trims, strips slashes and drops empties and repeats', () => {
    assert.deepEqual(parseVersionPaths(' lib/ , ./src,, lib,apps/web '), [
      'lib',
      'src',
      'apps/web',
    ]);
    assert.deepEqual(parseVersionPaths(''), []);
    assert.deepEqual(parseVersionPaths(' , '), []);
  });

  it('rejects absolute, parent, and glob entries other than `*`', () => {
    for (const bad of ['/lib', 'lib/../x', '..', 'a?b', 'a[b]', 'a{b,c}', 'a\\b']) {
      assert.throws(() => parseVersionPaths(bad), /relative directory/, bad);
    }
  });

  it('accepts `*` patterns, and every path this repository ships', () => {
    assert.deepEqual(parseVersionPaths('.github/scripts/merge*.mjs'), [
      '.github/scripts/merge*.mjs',
    ]);
    assert.deepEqual(parseVersionPaths(SHIPPED_DIRS.join(',')), SHIPPED_DIRS);
  });
});

describe('evaluateGate without versioned releases', () => {
  const base = {
    pr: {
      state: 'open',
      draft: false,
      headRepo: 'o/r',
      baseRepo: 'o/r',
      baseRef: 'main',
      authorLogin: 'jo',
      mergeable: true,
      labels: [],
    },
    defaultBranch: 'main',
    changedPaths: ['lib/x.js'],
    requiredChecks: ['Validate'],
    checks: [{ name: 'Validate', status: 'completed', conclusion: 'success' }],
    versions: { mergeBase: '1.0.0', head: '2.0.0' },
  };

  it('needs no label, ignores a changed version, and assigns none', () => {
    assert.deepEqual(evaluateGate({ ...base, versionPaths: [] }), {
      ok: true,
      reasons: [],
      level: null,
    });
  });

  it('keeps every other gate rule', () => {
    const gate = evaluateGate({ ...base, versionPaths: [], pr: { ...base.pr, draft: true } });
    assert.deepEqual(gate.reasons, ['draft']);
  });

  it("defaults to ai-foundation's directories when none are given", () => {
    const gate = evaluateGate(base);
    assert.deepEqual(gate.reasons, ['version-hand-edited', 'label-missing']);
  });
});

describe('a project without versioned releases', () => {
  it('reports it in the decision and drops the version line from the comments', () => {
    const decision = decideMerge({
      ...gateInput(),
      versionPaths: [],
      mainVersion: '',
      behind: true,
    });
    assert.equal(decision.versioned, false);
    assert.equal(decision.bump, null);
    assert.equal(
      renderDryRun(decision),
      '**Dry run: would merge**\n`main` would be merged to branch, then the merge waits for checks on the new commit',
    );
    assert.equal(
      renderSuccess({ bump: null, updatedBranch: true, versioned: false }),
      '**Merge successful**\n`main` merged to branch',
    );
    assert.equal(
      renderSuccess({ bump: null, updatedBranch: false, versioned: false }),
      '**Merge successful**',
    );
  });
});
