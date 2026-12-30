import test from 'node:test';
import assert from 'node:assert/strict';
import { initial, legal, move, cpuMove } from './rules.js';
test('initial 48 stones and six moves', () => {
  const s = initial();
  assert.equal(
    s.board.reduce((a, b) => a + b),
    48,
  );
  assert.deepEqual(legal(s), [0, 1, 2, 3, 4, 5]);
});
test('extra turn in store', () => {
  const s = initial(),
    t = move(s, 2);
  assert.equal(t.board[6], 1);
  assert.equal(t.turn, 0);
  assert.equal(t.last.extra, true);
  assert.equal(s.board[2], 4);
});
test('skips rival store', () => {
  const s = initial();
  s.board[5] = 8;
  const t = move(s, 5);
  assert.equal(t.board[13], 0);
  assert.equal(t.board[0], 5);
});
test('capture opposite stones', () => {
  const s = initial();
  s.board[0] = 1;
  s.board[1] = 0;
  const t = move(s, 0);
  assert.equal(t.board[6], 5);
  assert.equal(t.board[1], 0);
  assert.equal(t.board[11], 0);
  assert.equal(t.last.captured, 5);
});
test('empty side sweeps and decides result', () => {
  let s = initial();
  s.board = [0, 0, 0, 0, 0, 1, 23, 1, 1, 1, 1, 1, 1, 18];
  const t = move(s, 5);
  assert.equal(t.over, true);
  assert.equal(t.winner, -1);
  assert.equal(t.board[6], 24);
  assert.equal(t.board[13], 24);
  assert.deepEqual(legal(t), []);
});
test('rejects invalid moves', () => assert.throws(() => move(initial(), 7)));
test('simulated games always conserve 48 stones and end', () => {
  let seed = 91;
  for (let n = 0; n < 150; n++) {
    let s = initial(),
      i = 0;
    while (!s.over && i++ < 1000) {
      const a = legal(s);
      seed = (seed * 1664525 + 1013904223) >>> 0;
      s = move(s, a[seed % a.length]);
      assert.equal(
        s.board.reduce((a, b) => a + b),
        48,
      );
      assert.ok(s.board.every((x) => Number.isInteger(x) && x >= 0));
    }
    assert.ok(s.over);
    assert.equal(s.board[6] + s.board[13], 48);
  }
});
test('CPU selects legal moves and can complete a game', () => {
  let s = initial();
  for (let i = 0; i < 1000 && !s.over; i++) {
    const chosen = cpuMove(s);
    assert.ok(legal(s).includes(chosen));
    s = move(s, chosen);
  }
  assert.ok(s.over);
});
test('sowing trace corresponds to the final rule result', async () => {
  const { traceMove } = await import('./rules.js');
  const s = initial();
  const { steps, result } = traceMove(s, 2);
  assert.deepEqual(
    steps.map((x) => x.target),
    [2, 3, 4, 5, 6],
  );
  assert.deepEqual(
    steps.map((x) => x.remaining),
    [4, 3, 2, 1, 0],
  );
  for (const frame of steps)
    assert.equal(frame.board.reduce((a, b) => a + b) + frame.remaining, 48);
  assert.deepEqual(result, move(s, 2));
});
test('capture and sweep trace states match final board', async () => {
  const { traceMove } = await import('./rules.js');
  let s = initial();
  s.board[0] = 1;
  s.board[1] = 0;
  let t = traceMove(s, 0);
  assert.equal(t.steps.at(-1).kind, 'capture');
  assert.deepEqual(t.steps.at(-1).board, t.result.board);
  s = initial();
  s.board = [0, 0, 0, 0, 0, 1, 23, 1, 1, 1, 1, 1, 1, 18];
  t = traceMove(s, 5);
  assert.equal(t.steps.at(-1).kind, 'sweep');
  assert.deepEqual(t.steps.at(-1).board, t.result.board);
});
test('all CPU levels return legal choices, including deadline fallback', () => {
  const state = initial();
  for (const level of ['easy', 'normal', 'hard'])
    assert.ok(legal(state).includes(cpuMove(state, level, { rng: () => 0.8 })));
  assert.ok(legal(state).includes(cpuMove(state, 'hard', { budgetMs: 0 })));
  assert.equal(cpuMove(state, 'normal'), cpuMove(state, 3));
});
test('easy can choose a less optimal legal move and hard returns valid extra-turn moves', () => {
  const state = initial(),
    values = [0, 0.99];
  assert.equal(cpuMove(state, 'easy', { rng: () => values.shift() }), 5);
  assert.equal(cpuMove(state, 'easy', { rng: () => 0.99 }), cpuMove(state, 1));
  assert.ok(legal(move(state, 2)).includes(cpuMove(move(state, 2), 'hard')));
});
