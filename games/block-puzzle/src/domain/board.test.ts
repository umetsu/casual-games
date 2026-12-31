import { required } from '../../../shared/test-support.test-helper.js';
import type { Piece } from './piece.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  SIZE,
  canPlace,
  clearLines,
  emptyBoard,
  footprint,
  hasSpace,
  placePiece,
} from './board.js';
import { PIECES } from './piece.js';

const piece = (id: number): Piece => ({ ...PIECES[id], color: 'mint' });

test('placement checks both edges, rejects overlaps and leaves source untouched', () => {
  const empty = Object.freeze(emptyBoard());
  const horizontal = piece(1);
  assert.equal(canPlace(empty, horizontal, 7), false);
  assert.equal(canPlace(empty, piece(2), 63), false);
  assert.equal(canPlace(empty, horizontal, -1), false);
  assert.equal(canPlace(empty, horizontal, 0.5), false);
  assert.equal(placePiece(empty, undefined, 0), null);
  assert.equal(required(placePiece(empty, horizontal, 8))[8], 'mint');
  assert.equal(empty[8], null);
  const placed = required(placePiece(empty, horizontal, 8));
  assert.equal(canPlace(placed, horizontal, 7), false);
  assert.equal(canPlace(placed, horizontal, 9), false);
  assert.equal(canPlace(placed, horizontal, 10), true);
  assert.equal(placePiece(placed, horizontal, 9), null);
});

test('L shape can occupy an origin whose empty corner overlaps a block', () => {
  const board = emptyBoard();
  board[0] = 'mint';
  assert.equal(canPlace(board, piece(14), 0), true);
  assert.deepEqual(footprint(piece(14), 0), [1, 8, 9]);
});

test('simultaneous row and column clear exactly once at intersection', () => {
  const board = emptyBoard();
  for (let index = 0; index < SIZE; index++) {
    board[2 * SIZE + index] = 'rose';
    board[index * SIZE + 4] = 'blue';
  }
  board[0] = 'mint';
  const result = clearLines(Object.freeze(board));
  assert.deepEqual(result.rows, [2]);
  assert.deepEqual(result.columns, [4]);
  assert.equal(result.cleared.length, 15);
  assert.equal(result.board.filter(Boolean).length, 1);
  assert.equal(result.board[0], 'mint');
  assert.equal(board.filter(Boolean).length, 16);
});

test('no clear for partly filled lines, and no room for pieces when full', () => {
  const board = emptyBoard();
  board[0] = 'rose';
  assert.deepEqual(clearLines(board).board, board);
  assert.deepEqual(clearLines(board).cleared, []);
  assert.equal(hasSpace(board, piece(12)), true);
  assert.equal(hasSpace(emptyBoard().fill('blue'), piece(0)), false);
});
