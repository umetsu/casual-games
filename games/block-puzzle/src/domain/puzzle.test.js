import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyBoard } from './board.js';
import { PIECES } from './piece.js';
import { isFinished, newPuzzle, playPiece, scoreMove } from './puzzle.js';

const piece = (id) => ({ ...PIECES[id], color: 'mint' });
const hand = [piece(0), piece(1), piece(2)];
const nextHand = [piece(12), piece(9), piece(3)];

test('score includes placed squares and bonuses for simultaneous lines', () => {
  assert.equal(scoreMove(4, 0), 4);
  assert.equal(scoreMove(4, 1), 14);
  assert.equal(scoreMove(4, 2), 44);
});

test('any hand slot can play, consumed slots stay empty until all three have been used', () => {
  const initial = newPuzzle(hand);
  const first = playPiece(initial, 2, 0, nextHand);
  assert.equal(first.puzzle.hand[2], null);
  assert.equal(first.puzzle.score, 2);
  assert.equal(first.refilled, false);
  assert.deepEqual(initial.board, emptyBoard());
  assert.equal(initial.hand[2], hand[2]);
  assert.equal(playPiece(first.puzzle, 2, 6, nextHand), null);
  const second = playPiece(first.puzzle, 1, 2, nextHand);
  const third = playPiece(second.puzzle, 0, 63, nextHand);
  assert.equal(third.refilled, true);
  assert.deepEqual(third.puzzle.hand, nextHand);
  assert.equal(third.puzzle.score, 5);
  assert.equal(third.puzzle.board.filter(Boolean).length, 5);
});

test('completed lines are cleared before game-over evaluation', () => {
  const initial = newPuzzle([piece(0), piece(1), piece(0)]);
  for (let i = 0; i < 7; i++) initial.board[i] = 'rose';
  const result = playPiece(initial, 0, 7, nextHand);
  assert.equal(result.lines, 1);
  assert.equal(result.puzzle.lines, 1);
  assert.equal(result.puzzle.score, 11);
  assert.equal(result.puzzle.board.filter(Boolean).length, 0);
  assert.equal(result.puzzle.finished, false);
});

test('game over requires that all remaining pieces are impossible, not just one', () => {
  const board = Array(64).fill('blue');
  board[0] = null;
  assert.equal(isFinished(board, [piece(9), null, piece(0)]), false);
  assert.equal(isFinished(board, [piece(9), null, piece(1)]), true);
  const puzzle = { ...newPuzzle([piece(0), null, null]), board, finished: true };
  assert.equal(playPiece(puzzle, 0, 0, nextHand), null);
});

test('a board with four non-overlapping 3×3 blocks has no room for another', () => {
  const largeHand = Array.from({ length: 3 }, () => piece(12));
  let puzzle = newPuzzle(largeHand);
  for (const [slot, origin] of [
    [0, 0],
    [1, 3],
    [2, 24],
    [0, 27],
  ]) {
    puzzle = playPiece(puzzle, slot, origin, largeHand).puzzle;
  }
  assert.equal(puzzle.finished, true);
  assert.equal(puzzle.score, 36);
});
