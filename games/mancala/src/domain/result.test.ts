import { required } from '../../../shared/test-support.test-helper.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard } from './board.js';
import { isFinished, settleResult } from './result.js';
test('an empty side settles remaining stones and detects draw', () => {
  const board = [0, 0, 0, 0, 0, 0, 24, 1, 1, 1, 1, 1, 1, 18];
  assert.ok(isFinished(board));
  const result = settleResult(board, { record: true });
  assert.equal(result.winner, -1);
  assert.equal(result.board[6], 24);
  assert.equal(result.board[13], 24);
  assert.equal(required(result.events.at(-1)).kind, 'sweep');
  assert.deepEqual(required(result.events.at(-1)).board, result.board);
  assert.equal(board[7], 1);
});
test('no settlement until a side is empty; winner is store with more stones', () => {
  assert.equal(settleResult(createBoard()).over, false);
  const result = settleResult([0, 0, 0, 0, 0, 0, 25, 1, 1, 1, 1, 1, 1, 17]);
  assert.equal(result.winner, 0);
});
