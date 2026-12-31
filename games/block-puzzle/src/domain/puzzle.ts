import { clearLines, emptyBoard, hasSpace, placePiece } from './board.js';

import type { Board } from './board.js';
import type { Piece } from './piece.js';
export type Hand = (Piece | null)[];
export interface Puzzle {
  board: Board;
  hand: Hand;
  score: number;
  lines: number;
  combo: number;
  finished: boolean;
}
export function comboMultiplier(combo: number) {
  return 1 + Math.min(4, Math.max(0, combo - 1)) / 4;
}

export function scoreMove(blocks: number, lines: number, combo = 1) {
  return blocks + Math.round(10 * lines ** 2 * comboMultiplier(combo));
}

export function isFinished(board: Board, hand: readonly (Piece | null)[]) {
  return !hand.some((piece) => piece && hasSpace(board, piece));
}

export function newPuzzle(hand: readonly (Piece | null)[]): Puzzle {
  return { board: emptyBoard(), hand: [...hand], score: 0, lines: 0, combo: 0, finished: false };
}

export function playPiece(
  puzzle: Puzzle,
  slot: number,
  origin: number,
  nextHand: readonly (Piece | null)[],
) {
  if (puzzle.finished || !Number.isInteger(slot)) return null;
  const piece = puzzle.hand[slot];
  const filled = placePiece(puzzle.board, piece, origin);
  if (!piece || !filled) return null;

  const { board, rows, columns, cleared } = clearLines(filled);
  const remaining = puzzle.hand.map((item, index) => (index === slot ? null : item));
  const refilled = remaining.every((item) => item === null);
  const hand = refilled ? [...nextHand] : remaining;
  const lines = rows.length + columns.length;
  const combo = lines ? puzzle.combo + 1 : 0;
  const points = scoreMove(piece.cells.length, lines, combo);
  return {
    puzzle: {
      board,
      hand,
      score: puzzle.score + points,
      lines: puzzle.lines + lines,
      combo,
      finished: isFinished(board, hand),
    },
    points,
    lines,
    cleared,
    refilled,
  };
}
