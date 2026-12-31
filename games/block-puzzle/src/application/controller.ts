import { canPlace, footprint } from '../domain/board.js';
import { pieceFromSamples } from '../domain/piece.js';
import { comboMultiplier, newPuzzle, playPiece } from '../domain/puzzle.js';

import type { Puzzle } from '../domain/puzzle.js';
import type { Color } from '../domain/piece.js';
export type SoundEvent =
  | { kind: 'place' | 'invalid' | 'finish' }
  | { kind: 'clear'; lines: number; combo: number };
export interface ViewModel extends Puzzle {
  selected: number;
  best: number;
  message: string;
  cleared: readonly number[];
  clearedLines: number;
  multiplier: number;
}
export interface ControllerDeps {
  random: () => number;
  render: (model: ViewModel) => void;
  readBest: () => number;
  writeBest: (best: number) => void;
  sound?: (event: SoundEvent) => void;
}
export interface Preview {
  cells: number[];
  valid: boolean;
  color?: Color;
}
export function createController({
  random,
  render,
  readBest,
  writeBest,
  sound = () => {},
}: ControllerDeps) {
  const deal = () => Array.from({ length: 3 }, () => pieceFromSamples(random(), random()));
  let puzzle = newPuzzle(deal());
  let selected = 0;
  let best = readBest();

  function display(message = '', cleared: readonly number[] = [], clearedLines = 0) {
    const multiplier = comboMultiplier(puzzle.combo);
    render({ ...puzzle, selected, best, message, cleared, clearedLines, multiplier });
  }

  function select(slot: number) {
    if (!puzzle.finished && puzzle.hand[slot]) {
      selected = slot;
      display();
    }
  }

  function preview(origin: number): Preview {
    const piece = puzzle.hand[selected];
    if (puzzle.finished || !piece) return { cells: [], valid: false };
    return {
      cells: footprint(piece, origin),
      valid: canPlace(puzzle.board, piece, origin),
      color: piece.color,
    };
  }

  function place(origin: number) {
    if (puzzle.finished) return false;
    const piece = puzzle.hand[selected];
    if (!canPlace(puzzle.board, piece, origin)) {
      display('ここには置けないよ。');
      sound({ kind: 'invalid' });
      return false;
    }
    const nextHand = puzzle.hand.filter(Boolean).length === 1 ? deal() : [];
    const result = playPiece(puzzle, selected, origin, nextHand);
    if (!result) return false;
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
