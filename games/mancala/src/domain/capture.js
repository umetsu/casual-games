import { isOwnPit, oppositePit, storeId } from './board.js?v=domain1';

/** A final stone in one's own previously-empty pit captures the opposite stones if present. */
export function capture(board, player, end, { record = false } = {}) {
  const opposite = oppositePit(end);
  if (!isOwnPit(player, end) || board[end] !== 1 || board[opposite] <= 0) {
    return { board, count: 0, events: [] };
  }
  const nextBoard = [...board];
  const count = board[opposite] + 1;
  const target = storeId(player);
  nextBoard[target] += count;
  nextBoard[end] = nextBoard[opposite] = 0;
  const events = record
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
