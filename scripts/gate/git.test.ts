import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { changedFiles, resolveBase, workspaceFiles } from './git.js';

test('差分は未追跡・ステージ済み・未ステージ・削除を含み、不正なベースは失敗する', () => {
  const root = mkdtempSync(join(tmpdir(), 'gate-git-'));
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  try {
    git('init', '-q');
    git('config', 'user.name', '検証');
    git('config', 'user.email', 'test@example.invalid');
    for (const path of ['a.ts', 'b.ts', 'c.ts']) writeFileSync(join(root, path), '元');
    git('add', '.');
    git('commit', '-qm', '初期状態');
    const base = resolveBase(root, 'HEAD');
    writeFileSync(join(root, 'a.ts'), '変更');
    git('add', 'a.ts');
    writeFileSync(join(root, 'b.ts'), '変更');
    rmSync(join(root, 'c.ts'));
    writeFileSync(join(root, 'd.ts'), '追加');
    assert.deepEqual(changedFiles(root, base), ['a.ts', 'b.ts', 'c.ts', 'd.ts']);
    assert.deepEqual(workspaceFiles(root), ['a.ts', 'b.ts', 'd.ts']);
    assert.throws(() => resolveBase(root, '存在しないコミット'));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
