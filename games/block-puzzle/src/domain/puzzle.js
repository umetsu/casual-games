import { clearLines, emptyBoard, hasSpace, placePiece } from './board.js?v=1';

export function scoreMove(blocks, lines) {
  return blocks + 10 * lines ** 2;
}

export function isFinished(board, hand) {
  return !hand.some((piece) => piece && hasSpace(board, piece));
}

export function newPuzzle(hand) {
  return { board: emptyBoard(), hand: [...hand], score: 0, lines: 0, finished: false };
}

export function playPiece(puzzle, slot, origin, nextHand) {
  if (puzzle.finished || !Number.isInteger(slot)) return null;
  const piece = puzzle.hand[slot];
  const filled = placePiece(puzzle.board, piece, origin);
  if (!filled) return null;

  const { board, rows, columns, cleared } = clearLines(filled);
  const remaining = puzzle.hand.map((item, index) => (index === slot ? null : item));
  const refilled = remaining.every((item) => item === null);
  const hand = refilled ? [...nextHand] : remaining;
  const lines = rows.length + columns.length;
  const points = scoreMove(piece.cells.length, lines);
  return {
    puzzle: {
      board,
      hand,
      score: puzzle.score + points,
      lines: puzzle.lines + lines,
      finished: isFinished(board, hand),
    },
    points,
    lines,
    cleared,
    refilled,
  };
}
