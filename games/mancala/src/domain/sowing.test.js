import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard, countStones } from './board.js';
import { sow } from './sowing.js';

test('placing stones in order records hand count and leaves original board unchanged', () => {
  const board = createBoard();
  const result = sow(board, 0, 2, { record: true });
  assert.deepEqual(
    result.events.map((x) => x.target),
    [2, 3, 4, 5, 6],
  );
  assert.deepEqual(
    result.events.map((x) => x.remaining),
    [4, 3, 2, 1, 0],
  );
  for (const step of result.events) assert.equal(countStones(step.board) + step.remaining, 48);
  assert.equal(result.end, 6);
  assert.equal(board[2], 4);
  assert.equal(result.board[2], 0);
});
test('sowing skips rival store and wraps to own pits', () => {
  const board = createBoard();
  board[5] = 8;
  const result = sow(board, 0, 5, { record: true });
  assert.equal(result.board[13], 0);
  assert.equal(result.board[0], 5);
  assert.ok(result.events.every((x) => x.target !== 13));
});
test('empty, rival and store selections are invalid', () => {
  const board = createBoard();
  board[0] = 0;
  for (const pit of [0, 6, 7, 13]) assert.throws(() => sow(board, 0, pit));
});
