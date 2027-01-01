import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

test('実際のLint設定は正しい依存を許可し、禁止依存と乱数・時計の直接利用を検出する', () => {
  const root = process.cwd();
  const fixture = mkdtempSync(join(tmpdir(), 'gate-architecture-'));
  const domain = 'games/example/src/domain/board.ts';
  const application = 'games/example/src/application/controller.ts';
  const ui = 'games/example/src/ui/view.ts';
  const lint = (path: string) =>
    spawnSync(
      process.execPath,
      [join(root, 'node_modules/oxlint/bin/oxlint'), '--deny-warnings', path],
      { cwd: fixture, encoding: 'utf8' },
    );
  try {
    copyFileSync(join(root, '.oxlintrc.json'), join(fixture, '.oxlintrc.json'));
    for (const dir of ['domain', 'application', 'ui']) {
      mkdirSync(join(fixture, 'games/example/src', dir), { recursive: true });
    }
    writeFileSync(join(fixture, domain), 'export const board = 1;\n');
    writeFileSync(
      join(fixture, application),
      "import { board } from '../domain/board.js';\nexport const controller = board;\n",
    );
    writeFileSync(join(fixture, ui), 'export const view = 1;\n');
    for (const file of [domain, application]) {
      const valid = lint(file);
      assert.equal(valid.status, 0, valid.stdout + valid.stderr);
    }
    writeFileSync(
      join(fixture, domain),
      "import { controller } from '../application/controller.js';\nexport const board = [controller, Math.random(), Date.now()];\n",
    );
    const invalid = lint(domain);
    assert.notEqual(invalid.status, 0);
    for (const rule of [
      'no-restricted-imports',
      'no-restricted-globals',
      'no-restricted-properties',
    ]) {
      assert.ok((invalid.stdout + invalid.stderr).includes(rule), invalid.stdout + invalid.stderr);
    }
    writeFileSync(
      join(fixture, application),
      "import { view } from '../ui/view.js';\nexport const controller = view;\n",
    );
    const invalidApplication = lint(application);
    assert.notEqual(invalidApplication.status, 0);
    assert.ok(
      (invalidApplication.stdout + invalidApplication.stderr).includes('no-restricted-imports'),
    );
  } finally {
    rmSync(fixture, { recursive: true, force: true });
  }
});
