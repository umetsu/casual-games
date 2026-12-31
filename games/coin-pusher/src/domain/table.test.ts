import { required } from '../../../shared/test-support.test-helper.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  advanceTable,
  aimAngle,
  aimX,
  CYCLE,
  landedCoin,
  LIP,
  MAX_ANGLE,
  pusherFront,
  RADIUS,
  seedTable,
  STEP,
  WIDTH,
} from './table.js';
import { stackLayer, supportAt } from './stack.js';

test('pusher oscillates through a fixed stroke and returns to its starting edge', () => {
  assert.equal(pusherFront(0), 34);
  assert.equal(pusherFront(CYCLE / 2), 92);
  assert.equal(pusherFront(CYCLE), 34);
});

test('seed table has packed, unique coins held inside the rails without a passive payout', () => {
  const seed = seedTable();
  assert.ok(seed.length > 100);
  assert.ok(seed.some((coin) => stackLayer(coin) === 1));
  assert.ok(seed.some((coin) => stackLayer(coin) === 2));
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

test('aim is continuous across the table and remains within the side rails', () => {
  assert.equal(aimX(0), WIDTH / 2);
  assert.equal(aimAngle(0), -MAX_ANGLE);
  assert.equal(aimAngle(WIDTH), MAX_ANGLE);
  assert.ok(aimX(-MAX_ANGLE) > RADIUS);
  assert.ok(aimX(MAX_ANGLE) < WIDTH - RADIUS);
  for (let angle = -MAX_ANGLE; angle <= MAX_ANGLE; angle++) {
    assert.equal(aimAngle(aimX(angle)), angle);
  }
});

test('a coin on the raised plate moves backwards on retraction and eventually drops', () => {
  const time = CYCLE / 2;
  const incoming = { id: 1, x: 150, vx: 0 };
  const raised = landedCoin(incoming, pusherFront(time));
  assert.equal(raised.onPusher, true);
  assert.equal(landedCoin(incoming, pusherFront(0)).onPusher, undefined);
  let coins = [raised];
  let movedBack = false;
  let previousY = raised.y;
  for (let i = 0; i < 240; i++) {
    const result = advanceTable(coins, time + i * STEP);
    assert.equal(result.escaped.length, 0);
    assert.equal(result.coins.length, 1);
    coins = result.coins;
    if (coins[0].onPusher && coins[0].y < previousY) movedBack = true;
    if (!coins[0].onPusher) {
      assert.ok(coins[0].y >= pusherFront(time + (i + 1) * STEP) + RADIUS);
      break;
    }
    previousY = coins[0].y;
  }
  assert.equal(movedBack, true);
  assert.equal(coins[0].onPusher, undefined);
  assert.equal(raised.y, 60);
});

test('newly landed coins can stack on the raised plate but not on the other surface', () => {
  const time = CYCLE / 2;
  const front = pusherFront(time);
  const entry = { id: 1, x: 150, vx: 0 };
  const base = landedCoin(entry, front);
  const otherSurface = { ...base, onPusher: false };
  assert.equal(stackLayer(landedCoin({ ...entry, id: 2 }, front, [otherSurface])), 0);
  const middle = landedCoin({ ...entry, id: 2 }, front, [base]);
  const top = landedCoin({ ...entry, id: 3 }, front, [base, middle]);
  assert.equal(stackLayer(middle), 1);
  assert.equal(stackLayer(top), 2);
  assert.equal(stackLayer(landedCoin({ ...entry, id: 4 }, front, [base, middle, top])), 2);
});

test('a moving lower coin carries the upper coin partway before the stack collapses', () => {
  const base = Object.freeze({ id: 1, x: 100, y: 160, vx: 200, vy: 0 });
  const upper = Object.freeze({ id: 2, x: 92, y: 160, vx: 0, vy: 0, layer: 1 });
  let result = advanceTable([base, upper], 0);
  const following = required(result.coins.find((coin) => coin.id === 2));
  assert.equal(stackLayer(following), 1);
  assert.ok(following.x > upper.x);
  assert.ok(following.x - upper.x < result.coins[0].x - base.x);
  for (let i = 1; i < 180; i++) {
    result = advanceTable(result.coins, i * STEP);
    assert.equal(result.escaped.length, 0);
    if (stackLayer(required(result.coins.find((coin) => coin.id === 2))) === 0) break;
  }
  assert.equal(stackLayer(required(result.coins.find((coin) => coin.id === 2))), 0);
  assert.equal(upper.x, 92);
  assert.equal(base.x, 100);
  assert.equal(result.coins.length, 2);
});

test('an unsupported third-layer coin settles onto the remaining base coin', () => {
  const base = { id: 1, x: 150, y: 170, vx: 0, vy: 0 };
  const upper = { id: 2, x: 155, y: 170, vx: 0, vy: 0, layer: 2 };
  const result = advanceTable([base, upper], 0).coins;
  assert.equal(stackLayer(result[1]), 1);
  assert.equal(required(supportAt([result[0]], result[1], RADIUS)).id, 1);
});
