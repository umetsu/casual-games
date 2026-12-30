import { canPlace, footprint } from '../domain/board.js?v=1';
import { pieceFromSamples } from '../domain/piece.js?v=1';
import { comboMultiplier, newPuzzle, playPiece } from '../domain/puzzle.js?v=2';

export function createController({ random, render, readBest, writeBest, sound = () => {} }) {
  const deal = () => Array.from({ length: 3 }, () => pieceFromSamples(random(), random()));
  let puzzle = newPuzzle(deal());
  let selected = 0;
  let best = readBest();

  function display(message = '', cleared = [], clearedLines = 0) {
    const multiplier = comboMultiplier(puzzle.combo);
    render({ ...puzzle, selected, best, message, cleared, clearedLines, multiplier });
  }

  function select(slot) {
    if (!puzzle.finished && puzzle.hand[slot]) {
      selected = slot;
      display();
    }
  }

  function preview(origin) {
    const piece = puzzle.hand[selected];
    if (puzzle.finished || !piece) return { cells: [], valid: false };
    return {
      cells: footprint(piece, origin),
      valid: canPlace(puzzle.board, piece, origin),
      color: piece.color,
    };
  }

  function place(origin) {
    if (puzzle.finished) return false;
    const piece = puzzle.hand[selected];
    if (!canPlace(puzzle.board, piece, origin)) {
      display('ここには置けないよ。');
      sound({ kind: 'invalid' });
      return false;
    }
    const nextHand = puzzle.hand.filter(Boolean).length === 1 ? deal() : [];
    const result = playPiece(puzzle, selected, origin, nextHand);
    puzzle = result.puzzle;
    selected = puzzle.hand.findIndex(Boolean);
    if (puzzle.score > best) {
      best = puzzle.score;
      writeBest(best);
    }
    display(
      result.lines ? `${result.lines} ライン消去！ +${result.points}` : `+${result.points}`,
      result.cleared,
      result.lines,
    );
    if (result.lines) sound({ kind: 'clear', lines: result.lines, combo: puzzle.combo });
    else if (puzzle.finished) sound({ kind: 'finish' });
    else sound({ kind: 'place' });
    return true;
  }

  function restart() {
    puzzle = newPuzzle(deal());
    selected = 0;
    display();
  }

  return { select, preview, place, restart, start: () => display() };
}
