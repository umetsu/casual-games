import { isOwnPit, oppositePit, storeId } from './board.js';

/** A final stone in one's own previously-empty pit captures the opposite stones if present. */
import type { Board, Player } from './board.js';
export interface CaptureEvent {
  kind: 'capture';
  target: number;
  board: Board;
  remaining: number;
  captured: number;
  from: readonly number[];
}
export function capture(board: Board, player: Player, end: number, { record = false } = {}) {
  const opposite = oppositePit(end);
  if (!isOwnPit(player, end) || board[end] !== 1 || board[opposite] <= 0) {
    return { board, count: 0, events: [] };
  }
  const nextBoard = [...board];
  const count = board[opposite] + 1;
  const target = storeId(player);
  nextBoard[target] += count;
  nextBoard[end] = nextBoard[opposite] = 0;
  const events: CaptureEvent[] = record
    ? [
        {
          kind: 'capture',
          target,
          board: [...nextBoard],
          remaining: 0,
          captured: count,
          from: [end, opposite],
        },
      ]
    : [];
  return { board: nextBoard, count, events };
}
