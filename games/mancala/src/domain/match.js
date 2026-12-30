import { availablePits, createBoard, opponentOf } from './board.js?v=domain1';
import { applyMove } from './move.js?v=domain1';
import { settleResult } from './result.js?v=domain1';

export const createMatch = (stonesPerPit = 4) => ({
  board: createBoard(stonesPerPit),
  turn: 0,
  over: false,
  winner: null,
  last: null,
});

export const legalMoves = (match) => (match.over ? [] : availablePits(match.board, match.turn));

/** Complete a move, settle the result if needed, decide whose turn is next. */
export function playMove(match, pit, { record = false } = {}) {
  if (!legalMoves(match).includes(pit)) throw new Error('Invalid move');
  const player = match.turn;
  const move = applyMove(match.board, { player, pit }, { record });
  const settlement = settleResult(move.board, { record });
  return {
    match: {
      board: settlement.board,
      turn: move.landedInOwnStore ? player : opponentOf(player),
      over: settlement.over,
      winner: settlement.winner,
      last: {
        player,
        start: pit,
        end: move.end,
        captured: move.captured,
        extra: move.landedInOwnStore && !settlement.over,
      },
    },
    events: [...move.events, ...settlement.events],
  };
}
