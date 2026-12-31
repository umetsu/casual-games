import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PLAYERS,
  createBoard,
  countStones,
  countPitStones,
  pitIds,
  scoreOf,
  isOwnPit,
  ownerOf,
  oppositePit,
  isStore,
  availablePits,
} from './board.js';
test('initial board has 48 stones and two empty stores', () => {
  const board = createBoard();
  assert.equal(countStones(board), 48);
  assert.deepEqual(pitIds(0), [0, 1, 2, 3, 4, 5]);
  assert.deepEqual(pitIds(1), [7, 8, 9, 10, 11, 12]);
  for (const p of PLAYERS) {
    assert.equal(countPitStones(board, p), 24);
    assert.equal(scoreOf(board, p), 0);
    assert.equal(availablePits(board, p).length, 6);
  }
});
test('positions express ownership, opposing pits and stores', () => {
  assert.equal(ownerOf(12), 1);
  assert.equal(isOwnPit(0, 6), false);
  assert.equal(isStore(13), true);
  assert.equal(isStore(7), false);
  assert.equal(oppositePit(1), 11);
  assert.equal(oppositePit(11), 1);
});
test('stone counts must be nonnegative integers', () => {
  assert.throws(() => createBoard(-1));
  assert.throws(() => createBoard(1.5));
});
