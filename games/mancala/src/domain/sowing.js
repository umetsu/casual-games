import { isOwnPit, nextPosition, opponentOf, storeId } from './board.js?v=domain1';

/** Sow the selected pit's stones; skip the opponent's store. Input board is never mutated. */
export function sow(board, player, start, { record = false } = {}) {
  if (!isOwnPit(player, start) || !Number.isInteger(board[start]) || board[start] <= 0) {
    throw new Error('Invalid move');
  }
  const nextBoard = [...board];
  const events = [];
  let remaining = nextBoard[start];
  let end = start;
  nextBoard[start] = 0;
  const emit = (kind, target) => {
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
