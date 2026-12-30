import assert from 'node:assert/strict';
import { test } from 'node:test';
import { swipeDirection } from './swipe.js';

test('swipe ignores short touches and chooses the dominant axis', () => {
  assert.equal(swipeDirection(0, 0), null);
  assert.equal(swipeDirection(12, -15), null);
  assert.equal(swipeDirection(-24, 1), 'left');
  assert.equal(swipeDirection(70, -30), 'right');
  assert.equal(swipeDirection(-10, -80), 'up');
  assert.equal(swipeDirection(11, 50), 'down');
  assert.equal(swipeDirection(30, 30), 'right');
});
