import { isOwnPit, nextPosition, opponentOf, storeId } from './board.js';

/** Sow the selected pit's stones; skip the opponent's store. Input board is never mutated. */
import type { Board, Player } from './board.js';
export interface SowEvent {
  kind: 'pickup' | 'sow';
  target: number;
  board: Board;
  remaining: number;
}
export function sow(board: Board, player: Player, start: number, { record = false } = {}) {
  if (!isOwnPit(player, start) || !Number.isInteger(board[start]) || board[start] <= 0) {
    throw new Error('Invalid move');
  }
  const nextBoard = [...board];
  const events: SowEvent[] = [];
  let remaining = nextBoard[start];
  let end = start;
  nextBoard[start] = 0;
  const emit = (kind: SowEvent['kind'], target: number) => {
    if (record) events.push({ kind, target, board: [...nextBoard], remaining });
  };
  emit('pickup', start);
  while (remaining > 0) {
    end = nextPosition(end);
    if (end === storeId(opponentOf(player))) continue;
    nextBoard[end]++;
    remaining--;
    emit('sow', end);
  }
  return { board: nextBoard, end, events };
}
