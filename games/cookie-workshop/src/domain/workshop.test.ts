import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  advance,
  bake,
  buy,
  canBuy,
  equipment,
  LIMIT,
  MAX_LEVEL,
  newWorkshop,
  price,
  production,
  tapPower,
} from './workshop.js';

test('タップで焼く・購入で消費する。元の状態は変更しない', () => {
  const initial = newWorkshop();
  const assistant = equipment[0];
  assert.equal(buy(initial, assistant), initial);
  let state = initial;
  for (let i = 0; i < 15; i++) state = bake(state);
  assert.equal(state.cookies, 15);
  assert.equal(initial.cookies, 0);
  assert.ok(canBuy(state, assistant));
  const upgraded = buy(state, assistant);
  assert.equal(upgraded.cookies, 0);
  assert.equal(upgraded.baked, 15);
  assert.equal(production(upgraded), 1);
  assert.equal(price(upgraded, assistant), 25);
  assert.equal(state.levels.assistant, 0);
});

test('自動生産は分割した時間と一括時間で一致する', () => {
  const state = buy({ ...newWorkshop(), cookies: 15, baked: 15 }, equipment[0]);
  assert.deepEqual(advance(advance(state, 500), 750), advance(state, 1250));
  assert.equal(advance(state, 1250).cookies, 1);
  assert.equal(advance(state, -100), state);
  assert.equal(advance(state, NaN), state);
  assert.equal(advance(state, 9 * 3600000).cookies, 28800);
});

test('レシピは自動生産量ではなくタップ量を増やす', () => {
  const state = buy({ ...newWorkshop(), cookies: 40, baked: 40 }, equipment[3]);
  assert.equal(tapPower(state), 2);
  assert.equal(production(state), 0);
  assert.equal(bake(state).cookies, 2);
});

test('上限でも数値は安全な整数になり、負数にならない', () => {
  const state = {
    ...newWorkshop(),
    cookies: LIMIT,
    baked: LIMIT,
    levels: { ...newWorkshop().levels, assistant: MAX_LEVEL },
  };
  assert.equal(buy(state, equipment[0]), state);
  assert.equal(advance(state, 1000).cookies, LIMIT);
  assert.equal(bake(state).baked, LIMIT);
});
