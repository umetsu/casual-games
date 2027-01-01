import assert from 'node:assert/strict';
import test from 'node:test';
import { classify, createPlan } from './plan.js';

test('ゲーム固有の差分・共有UI・依存・検証・文書を分類する', () => {
  assert.equal(classify('games/mancala/src/domain/board.ts'), 'domain');
  assert.equal(classify('games/2048/src/application/controller.test.ts'), 'application');
  assert.equal(classify('games/shared/game-shell.css'), 'ui');
  assert.equal(classify('games/mancala/verification/README.md'), 'verification');
  assert.equal(classify('package-lock.json'), 'dependency');
  assert.equal(classify('.github/workflows/ci.yml'), 'tooling');
  assert.equal(classify('AGENTS.md'), 'docs');
  assert.equal(classify('unknown.txt'), 'other');
});

test('入力の順序や重複に依存せず、変更の種類ごとに観点を出す', () => {
  const a = 'games/mancala/src/domain/board.ts';
  const b = 'games/2048/src/main.ts';
  const plan = createPlan([b, a, a]);
  assert.deepEqual(plan, createPlan([a, b]));
  assert.deepEqual(
    plan.reviews.map((review) => review.category),
    ['domain', 'ui'],
  );
  assert.ok(plan.reviews.every((review) => review.design && review.test));
  assert.deepEqual(createPlan([]).reviews, []);
});
