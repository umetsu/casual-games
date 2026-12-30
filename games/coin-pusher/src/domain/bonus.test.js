import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BONUS_MEDALS, BONUS_RADIUS, BONUS_X, bonusMedals, isBonusPocket } from './bonus.js';

test('the pocket includes its two edges and excludes the rest of the lip', () => {
  assert.equal(isBonusPocket(BONUS_X), true);
  assert.equal(isBonusPocket(BONUS_X + BONUS_RADIUS), true);
  assert.equal(isBonusPocket(BONUS_X - BONUS_RADIUS), true);
  assert.equal(isBonusPocket(BONUS_X + BONUS_RADIUS + 0.01), false);
});

test('only the lower tenth of the random interval earns twenty medals', () => {
  assert.equal(bonusMedals([0, 0.099, 0.1, 0.99]), 2 * BONUS_MEDALS);
  assert.equal(bonusMedals([]), 0);
});
