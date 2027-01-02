import assert from 'node:assert/strict';
import test from 'node:test';
import { createVerificationPlan, perspectivesFor, modelCoverage } from './verification-plan.js';

test('ドメイン、UI、両方の結合点を実行場所ではなく守る性質で分ける', () => {
  assert.deepEqual(perspectivesFor('games/mancala/src/domain/board.ts'), ['integrity']);
  assert.deepEqual(perspectivesFor('games/2048/src/ui/game-view.ts'), ['interaction']);
  assert.deepEqual(perspectivesFor('games/shared/game-settings.ts'), ['interaction']);
  assert.deepEqual(perspectivesFor('index.html'), ['interaction']);
  assert.deepEqual(perspectivesFor('games/cookie-workshop/src/application/save-store.ts'), [
    'integrity',
    'interaction',
  ]);
  assert.deepEqual(perspectivesFor('games/2048/src/main.ts'), ['integrity', 'interaction']);
  assert.deepEqual(perspectivesFor('games/2048/src/main.browser.test.mts'), [
    'integrity',
    'interaction',
  ]);
  assert.deepEqual(perspectivesFor('scripts/gate/run.ts'), []);
});

test('新規のモデルは分類別のゲーム内ディレクトリ、既存・未分類モデルは両観点の候補にする', () => {
  assert.deepEqual(perspectivesFor('games/mancala/verification/domain/Board.tla'), ['integrity']);
  assert.deepEqual(perspectivesFor('games/mancala/verification/interaction/Animation.tla'), [
    'interaction',
  ]);
  assert.deepEqual(perspectivesFor('games/mancala/verification/Mancala.tla'), [
    'integrity',
    'interaction',
  ]);
});

test('順序・重複によらず、二つの観点と具体的ケースを独立に出す', () => {
  const domain = 'games/mancala/src/domain/board.ts';
  const ui = 'games/mancala/src/ui/board-view.ts';
  const app = 'games/mancala/src/application/controller.ts';
  const plan = createVerificationPlan([ui, app, domain, app]);
  assert.deepEqual(plan, createVerificationPlan([app, domain, ui]));
  const [integrity, interaction] = plan;
  assert.deepEqual(integrity.files, [app, domain]);
  assert.deepEqual(interaction.files, [app, ui]);
  assert.ok(integrity.selected && interaction.selected);
  assert.ok(integrity.cases.some((c) => c.id === 'integrity.concurrency'));
  assert.ok(
    interaction.cases.some((c) => c.id === 'interaction.progress' && c.property === '活性'),
  );
  assert.equal(
    new Set(plan.flatMap((p) => p.cases.map((c) => c.id))).size,
    plan.flatMap((p) => p.cases).length,
  );
  assert.ok(plan.every((p) => p.cases.every((c) => c.condition && c.scenarios.length && c.method)));
});

test('片側だけの差分でも反対側を検証済み・不要と誤認させず候補未抽出と区別する', () => {
  const onlyDomain = createVerificationPlan(['games/mancala/src/domain/board.ts']);
  assert.deepEqual(
    onlyDomain.map((p) => p.selected),
    [true, false],
  );
  const onlyUI = createVerificationPlan(['games/2048/src/ui/game-view.ts']);
  assert.deepEqual(
    onlyUI.map((p) => p.selected),
    [false, true],
  );
  assert.deepEqual(
    createVerificationPlan([]).map((p) => p.selected),
    [false, false],
  );
});

test('形式検査の登録と実行結果を観点別に集計し、単体・ブラウザ成功を証明扱いしない', () => {
  const checks = modelCoverage([
    { name: '業務モデル', scope: 'integrity', formal: true, status: '成功' },
    { name: 'ブラウザ', scope: 'both', formal: false, status: '成功' },
  ]);
  assert.deepEqual(checks[0].checks, [{ name: '業務モデル', status: '成功' }]);
  assert.deepEqual(checks[1].checks, []);
  const future = modelCoverage([
    { name: '画面モデル', scope: 'interaction', formal: true, status: '未実行' },
    { name: '結合モデル', scope: 'both', formal: true, status: '失敗' },
  ]);
  assert.deepEqual(future[0].checks, [{ name: '結合モデル', status: '失敗' }]);
  assert.deepEqual(future[1].checks, [
    { name: '画面モデル', status: '未実行' },
    { name: '結合モデル', status: '失敗' },
  ]);
});
