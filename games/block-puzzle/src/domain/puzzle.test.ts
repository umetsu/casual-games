import { required } from '../../../shared/test-support.test-helper.js';
import type { Piece } from './piece.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyBoard } from './board.js';
import { PIECES } from './piece.js';
import { comboMultiplier, isFinished, newPuzzle, playPiece, scoreMove } from './puzzle.js';

const piece = (id: number): Piece => ({ ...PIECES[id], color: 'mint' });
const hand = [piece(0), piece(1), piece(2)];
const nextHand = [piece(12), piece(9), piece(3)];

test('score includes placed squares and bonuses for simultaneous lines', () => {
  assert.equal(scoreMove(4, 0), 4);
  assert.equal(scoreMove(4, 1), 14);
  assert.equal(scoreMove(4, 2), 44);
  assert.equal(scoreMove(4, 3), 94);
  assert.equal(scoreMove(4, 4), 164);
});

test('any hand slot can play, consumed slots stay empty until all three have been used', () => {
  const initial = newPuzzle(hand);
  const first = required(playPiece(initial, 2, 0, nextHand));
  assert.equal(first.puzzle.hand[2], null);
  assert.equal(first.puzzle.score, 2);
  assert.equal(first.refilled, false);
  assert.deepEqual(initial.board, emptyBoard());
  assert.equal(initial.hand[2], hand[2]);
  assert.equal(playPiece(first.puzzle, 2, 6, nextHand), null);
  const second = required(playPiece(first.puzzle, 1, 2, nextHand));
  const third = required(playPiece(second.puzzle, 0, 63, nextHand));
  assert.equal(third.refilled, true);
  assert.deepEqual(third.puzzle.hand, nextHand);
  assert.equal(third.puzzle.score, 5);
  assert.equal(third.puzzle.board.filter(Boolean).length, 5);
});

test('completed lines are cleared before game-over evaluation', () => {
  const initial = newPuzzle([piece(0), piece(1), piece(0)]);
  for (let i = 0; i < 7; i++) initial.board[i] = 'rose';
  const result = required(playPiece(initial, 0, 7, nextHand));
  assert.equal(result.lines, 1);
  assert.equal(result.puzzle.lines, 1);
  assert.equal(result.puzzle.score, 11);
  assert.equal(result.puzzle.board.filter(Boolean).length, 0);
  assert.equal(result.puzzle.finished, false);
});

test('game over requires that all remaining pieces are impossible, not just one', () => {
  const board = emptyBoard().fill('blue');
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
    puzzle = required(playPiece(puzzle, slot, origin, largeHand)).puzzle;
  }
  assert.equal(puzzle.finished, true);
  assert.equal(puzzle.score, 36);
});

test('line bonuses grow with consecutive clears, but the placement score does not', () => {
  const multipliers = Array.from({ length: 7 }, (_, combo) => comboMultiplier(combo));
  assert.deepEqual(multipliers, [1, 1, 1.25, 1.5, 1.75, 2, 2]);
  assert.equal(scoreMove(1, 1, 2), 14);
  assert.equal(scoreMove(1, 2, 3), 61);
  assert.equal(scoreMove(1, 4, 8), 321);
  assert.equal(scoreMove(4, 0, 8), 4);
});

test('crossing two lines scores twice but each intersecting square clears once', () => {
  const initial = newPuzzle([piece(0), piece(0), piece(0)]);
  for (let i = 1; i < 8; i++) {
    initial.board[i] = 'rose';
    initial.board[i * 8] = 'blue';
  }
  const result = required(playPiece(initial, 0, 0, nextHand));
  assert.equal(result.lines, 2);
  assert.equal(result.cleared.length, 15);
  assert.equal(result.points, 41);
  assert.equal(result.puzzle.combo, 1);
});

test('consecutive clears survive hand refill and invalid moves, then reset on a non-clear', () => {
  const singles = [piece(0), piece(0), piece(0)];
  const initial = newPuzzle([piece(0), null, null]);
  for (let i = 0; i < 7; i++) {
    initial.board[i] = 'rose';
    initial.board[i + 8] = 'blue';
  }
  const first = required(playPiece(initial, 0, 7, singles));
  assert.equal(first.refilled, true);
  assert.equal(first.puzzle.combo, 1);
  assert.equal(first.points, 11);
  assert.equal(playPiece(first.puzzle, 0, 8, singles), null);
  const second = required(playPiece(first.puzzle, 0, 15, singles));
  assert.equal(second.puzzle.combo, 2);
  assert.equal(second.points, 14);
  const third = required(playPiece(second.puzzle, 1, 16, singles));
  assert.equal(third.puzzle.combo, 0);
  assert.equal(third.points, 1);
  assert.equal(initial.combo, 0);
});
