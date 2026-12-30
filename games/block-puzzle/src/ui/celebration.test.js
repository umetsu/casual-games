import assert from 'node:assert/strict';
import { test } from 'node:test';
import { celebrationText, clearTier, effectCue } from './celebration.js';

test('the four clear tiers have distinct sound effects', () => {
  assert.deepEqual([1, 2, 3, 4, 5].map(clearTier), [1, 2, 3, 4, 4]);
  const names = [1, 2, 3, 4].map((lines) => effectCue({ kind: 'clear', lines, combo: 1 }).file);
  assert.deepEqual(names, ['clear-1', 'clear-2', 'clear-3', 'clear-4']);
  assert.equal(celebrationText(2, 3), '2 ライン同時消し！ 3 連鎖');
  assert.equal(effectCue({ kind: 'place' }).file, 'place');
  assert.equal(effectCue({ kind: 'clear', lines: 4, combo: 8 }).rate, 1.28);
});
