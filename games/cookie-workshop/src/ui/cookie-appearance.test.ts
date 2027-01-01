import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appearanceFor, appearances, APPEARANCE_INTERVAL } from './cookie-appearance.js';

test('累計50枚ごとに新しい見た目になり、10種類で一周する', () => {
  assert.equal(appearances.length, 10);
  assert.equal(new Set(appearances.map(({ id }) => id)).size, appearances.length);
  for (const [index, appearance] of appearances.entries()) {
    const start = index * APPEARANCE_INTERVAL;
    assert.equal(appearanceFor(start), appearance);
    assert.equal(appearanceFor(start + APPEARANCE_INTERVAL - 1), appearance);
    assert.equal(appearanceFor(start + 500), appearance);
  }
  assert.equal(appearanceFor(1_000_000_000_000), appearances[0]);
});

test('大量に焼いた場合も到達した区間の見た目を即座に選ぶ', () => {
  assert.equal(appearanceFor(349).id, 'pistachio');
  assert.equal(appearanceFor(350).id, 'sesame');
  assert.equal(appearanceFor(1450).id, 'rainbow');
});
