import assert from 'node:assert/strict';
import { test } from 'node:test';
import { appearanceFor, appearances } from './cookie-appearance.js';

test('切り替えに必要な枚数は初回50枚から約1.5倍ずつ増え、10種類で巡る', () => {
  const milestones = [0, 50, 125, 238, 408, 663, 1046, 1621, 2484, 3779, 5722, 8637];
  assert.equal(appearances.length, 10);
  assert.equal(new Set(appearances.map(({ id }) => id)).size, appearances.length);
  for (let index = 0; index < milestones.length - 1; index++) {
    const currentId: string = appearances[index % appearances.length].id;
    assert.equal(appearanceFor(milestones[index]).id, currentId);
    assert.equal(appearanceFor(milestones[index + 1] - 1).id, currentId);
  }
  assert.equal(appearanceFor(8637), appearances[1]);
});

test('後半では最大強化の連続タップでも切り替わり続けない', () => {
  // 10万枚時点は黒ごま。タップ1回で51枚焼けても、20回連続で同じ見た目になる。
  for (let clicks = 0; clicks <= 20; clicks++) {
    assert.equal(appearanceFor(100000 + 51 * clicks).id, 'sesame');
  }
  assert.equal(appearanceFor(149334).id, 'sesame');
  assert.equal(appearanceFor(149335).id, 'caramel');
  assert.equal(appearanceFor(1_000_000_000_000).id, 'pistachio');
});
