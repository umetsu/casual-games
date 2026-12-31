import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard } from './board.js';
import { capture } from './capture.js';
test('capture moves last stone and opposite stones into own store', () => {
  const board = createBoard();
  board[1] = 1;
  const result = capture(board, 0, 1, { record: true });
  assert.equal(result.count, 5);
  assert.equal(result.board[6], 5);
  assert.equal(result.board[1], 0);
  assert.equal(result.board[11], 0);
  assert.deepEqual(result.events[0].from, [1, 11]);
  assert.equal(board[11], 4);
});
test('no capture if opponent side is empty, landing pit has other stones, or not owned', () => {
  const board = createBoard();
  board[1] = 1;
  board[11] = 0;
  for (const pit of [1, 2, 7, 6]) assert.equal(capture(board, 0, pit).count, 0);
});
