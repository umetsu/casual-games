import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';

function git(root: string, args: readonly string[]): string {
  return execFileSync('git', [...args], {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 16 * 1024 * 1024,
  });
}

function paths(output: string): string[] {
  return output.split('\0').filter(Boolean);
}

export function workspaceFiles(root: string): string[] {
  return [
    ...new Set(paths(git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard']))),
  ]
    .filter((path) => existsSync(join(root, path)))
    .sort();
}

export function resolveBase(root: string, base: string | undefined): string {
  if (base === undefined) {
    return git(root, ['merge-base', 'HEAD', 'origin/develop']).trim();
  }
  // Git のオプションとして解釈させず、実在するコミットに解決する。
  return git(root, ['rev-parse', '--verify', '--end-of-options', base + '^{commit}']).trim();
}

/** ステージ済み・未ステージ・未追跡・削除のすべてを含める。リネームは旧名と新名に分ける。 */
export function changedFiles(root: string, base: string): string[] {
  return [
    ...new Set([
      ...paths(git(root, ['diff', '--no-renames', '--name-only', '-z', base, '--'])),
      ...paths(git(root, ['ls-files', '-z', '--others', '--exclude-standard'])),
    ]),
  ].sort();
}
