import { PLAYERS, countPitStones, pitIds, scoreOf, storeId } from './board.js?v=domain1';

export const isFinished = (board) => PLAYERS.some((player) => countPitStones(board, player) === 0);

/** End-of-match settlement: each side keeps its own remaining stones. */
export function settleResult(board, { record = false } = {}) {
  if (!isFinished(board)) return { board, over: false, winner: null, events: [] };
  const nextBoard = [...board];
  for (const player of PLAYERS) {
    for (const pit of pitIds(player)) {
      nextBoard[storeId(player)] += nextBoard[pit];
      nextBoard[pit] = 0;
    }
  }
  const first = scoreOf(nextBoard, 0);
  const second = scoreOf(nextBoard, 1);
  const winner = first === second ? -1 : first > second ? 0 : 1;
  const events = record
    ? [{ kind: 'sweep', target: null, board: [...nextBoard], remaining: 0 }]
    : [];
  return { board: nextBoard, over: true, winner, events };
}
