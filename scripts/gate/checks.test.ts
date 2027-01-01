import assert from 'node:assert/strict';
import test from 'node:test';
import { checkManifest, missingColocatedTests } from './checks.js';

test('テストが対象の隣にない場合、別ゲームや別ディレクトリの同名テストでは通らない', () => {
  const board = 'games/mancala/src/domain/board.ts';
  const controller = 'games/mancala/src/application/controller.ts';
  assert.deepEqual(
    missingColocatedTests([
      board,
      controller,
      'games/mancala/src/domain/board.test.ts',
      'games/2048/src/application/controller.test.ts',
      'games/mancala/src/ui/view.ts',
      'games/mancala/src/application/bench.benchmark.ts',
    ]),
    [controller],
  );
  assert.deepEqual(missingColocatedTests([board, board.replace('.ts', '.test.ts')]), []);
});

test('固定版と実行環境が一致する場合のみ通る', () => {
  const manifest = {
    devDependencies: { tla: '0.0.37' },
    engines: { node: '26.15.1', npm: '12.2.3' },
    packageManager: 'npm@12.2.3',
  };
  assert.deepEqual(checkManifest(manifest, '26.15.1', '12.2.3', '26.15.1\n'), []);
  assert.ok(
    checkManifest(
      { ...manifest, devDependencies: { tla: '^0.0.37' } },
      '26.15.1',
      '12.2.3',
      '26.15.1',
    ).some((failure) => failure.includes('完全固定')),
  );
  assert.ok(checkManifest(manifest, '24.0.0', '12.2.3', '26.15.1').length > 0);
  assert.ok(checkManifest(manifest, '26.15.1', '12.2.3', '26.0.0').length > 0);
});
