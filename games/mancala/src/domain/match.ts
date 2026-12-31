import { availablePits, createBoard, opponentOf } from './board.js';
import { applyMove } from './move.js';
import { settleResult } from './result.js';

import type { Board, Player } from './board.js';
import type { SowEvent } from './sowing.js';
import type { CaptureEvent } from './capture.js';
import type { SweepEvent, Winner } from './result.js';
export type MoveEvent = SowEvent | CaptureEvent | SweepEvent;
export interface LastMove {
  player: Player;
  start: number;
  end: number;
  captured: number;
  extra: boolean;
}
export interface Match {
  board: Board;
  turn: Player;
  over: boolean;
  winner: Winner;
  last: LastMove | null;
}
export const createMatch = (stonesPerPit = 4): Match => ({
  board: createBoard(stonesPerPit),
  turn: 0,
  over: false,
  winner: null,
  last: null,
});

export const legalMoves = (match: Match) =>
  match.over ? [] : availablePits(match.board, match.turn);

/** Complete a move, settle the result if needed, decide whose turn is next. */
export function playMove(
  match: Match,
  pit: number,
  { record = false } = {},
): { match: Match; events: MoveEvent[] } {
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
