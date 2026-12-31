import { required } from '../../../shared/test-support.test-helper.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBoard } from './board.js';
import { applyMove } from './move.js';
test('one move composes sowing then capture with final board snapshot', () => {
  const board = createBoard();
  board[0] = 1;
  board[1] = 0;
  const result = applyMove(board, { player: 0, pit: 0 }, { record: true });
  assert.equal(result.captured, 5);
  assert.equal(required(result.events.at(-1)).kind, 'capture');
  assert.deepEqual(required(result.events.at(-1)).board, result.board);
  assert.equal(result.landedInOwnStore, false);
});
test('landing in own store is exposed to Match as a move outcome', () => {
  const result = applyMove(createBoard(), { player: 0, pit: 2 });
  assert.equal(result.landedInOwnStore, true);
  assert.deepEqual(result.events, []);
});
