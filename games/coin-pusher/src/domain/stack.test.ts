import type { Coin } from './table.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { landingLayer, placeOnStack, stackLayer, supportAt } from './stack.js';

const radius = 11;
const base: Coin = Object.freeze({ id: 1, x: 100, y: 100, vx: 0, vy: 0 });
const middle: Coin = Object.freeze({ ...base, id: 2, x: 106, layer: 1 });
const top: Coin = Object.freeze({ ...middle, id: 3, layer: 2 });

test('support is local and chooses the nearest coin', () => {
  const other = { ...base, id: 4, x: 110 };
  assert.equal(supportAt([base, other], { x: 108, y: 100 }, radius), other);
  assert.equal(supportAt([base], { x: 100 + radius * 1.45, y: 100 }, radius), base);
  assert.equal(supportAt([base], { x: 117, y: 100 }, radius), null);
});

test('landing builds at most three levels and does not mutate coins', () => {
  const incoming = Object.freeze({ ...base, id: 5 });
  assert.equal(landingLayer(incoming, [], radius), 0);
  assert.equal(landingLayer(incoming, [base], radius), 1);
  assert.equal(landingLayer(incoming, [base, middle, top], radius), 2);
  assert.equal(stackLayer(placeOnStack(incoming, [base, middle, top], radius)), 2);
  assert.equal(stackLayer(incoming), 0);
  assert.equal(landingLayer(incoming, [middle, top], radius), 0);
});
