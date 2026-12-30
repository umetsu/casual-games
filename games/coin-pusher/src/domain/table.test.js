import assert from 'node:assert/strict';
import { test } from 'node:test';
import { advanceTable, CYCLE, LIP, pusherFront, RADIUS, seedTable, STEP, WIDTH } from './table.js';

test('pusher oscillates through a fixed stroke and returns to its starting edge', () => {
  assert.equal(pusherFront(0), 34);
  assert.equal(pusherFront(CYCLE / 2), 92);
  assert.equal(pusherFront(CYCLE), 34);
});

test('seed table has packed, unique coins held inside the rails without a passive payout', () => {
  const seed = seedTable();
  assert.ok(seed.length > 100);
  assert.equal(new Set(seed.map((coin) => coin.id)).size, seed.length);
  for (const coin of seed) {
    assert.ok(coin.x >= RADIUS && coin.x <= WIDTH - RADIUS);
    assert.ok(coin.y > pusherFront(CYCLE / 2) + RADIUS && coin.y < LIP);
  }
  let coins = seed;
  for (let i = 0; i < 360; i++) {
    const next = advanceTable(coins, i * STEP);
    assert.equal(next.escaped.length, 0);
    coins = next.coins;
  }
  assert.deepEqual(coins, seed);
});

test('colliding coins separate while keeping the immutable input positions unchanged', () => {
  const first = Object.freeze({ id: 1, x: 150, y: 120, vx: 0, vy: 30 });
  const second = Object.freeze({ id: 2, x: 150, y: 132, vx: 0, vy: 0 });
  const source = Object.freeze([first, second]);
  const { coins } = advanceTable(source, 0);
  assert.equal(source[0].y, 120);
  assert.equal(source[1].y, 132);
  assert.ok(coins[1].y - coins[0].y >= 2 * RADIUS - 0.01);
  assert.ok(coins[1].vy > 0);
});

test('coincident coins remain finite, the pusher is solid, and side rails keep coins on table', () => {
  const source = [
    { id: 1, x: 5, y: 35, vx: -30, vy: 0 },
    { id: 2, x: 5, y: 35, vx: -30, vy: 0 },
  ];
  const { coins } = advanceTable(source, CYCLE / 2 - STEP);
  for (const coin of coins) {
    assert.ok(Number.isFinite(coin.x) && Number.isFinite(coin.y));
    assert.ok(coin.x >= RADIUS && coin.x <= WIDTH - RADIUS);
    assert.ok(coin.y >= pusherFront(CYCLE / 2) + RADIUS);
  }
});

test('only coins physically crossing the front edge leave the table', () => {
  const coin = { id: 1, x: 100, y: LIP - 0.3, vx: 0, vy: 50 };
  const stationary = { id: 2, x: 200, y: LIP - 1, vx: 0, vy: 0 };
  const result = advanceTable([coin, stationary], 0);
  assert.deepEqual(
    result.escaped.map((item) => item.id),
    [1],
  );
  assert.deepEqual(
    result.coins.map((item) => item.id),
    [2],
  );
});
