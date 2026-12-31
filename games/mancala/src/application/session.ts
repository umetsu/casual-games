import { isStore, ownerOf, pitNumber, scoreOf } from '../domain/board.js';
import { createMatch, legalMoves, playMove } from '../domain/match.js';

import type { Match, MoveEvent } from '../domain/match.js';
export type Mode = 'cpu' | 'local';
export type Speed = 'slow' | 'normal' | 'fast';
export type Difficulty = 'easy' | 'normal' | 'hard';
export type Actor = 'human' | 'computer';
export type Frame = MoveEvent & { source: number; total: number };
export interface Session {
  match: Match;
  mode: Mode;
  speed: Speed;
  difficulty: Difficulty;
  frame: Frame | null;
}
export interface PreparedMove {
  match: Match;
  events: MoveEvent[];
  source: number;
  total: number;
}
const speedMs = Object.freeze({ slow: 420, normal: 260, fast: 90 });
export const getPace = (session: Session) => speedMs[session.speed] ?? speedMs.slow;

export const createSession = (): Session => ({
  match: createMatch(),
  mode: 'cpu',
  speed: 'slow',
  difficulty: 'normal',
  frame: null,
});
export const resetSession = (session: Session): Session => ({
  ...session,
  match: createMatch(),
  frame: null,
});
export const changeMode = (session: Session, mode: Mode): Session =>
  resetSession({ ...session, mode });
export const changeSpeed = (session: Session, speed: Speed): Session => ({ ...session, speed });
export const changeDifficulty = (session: Session, difficulty: Difficulty): Session => ({
  ...session,
  difficulty,
});

export const awaitingOpponent = (session: Session) =>
  session.mode === 'cpu' &&
  !session.match.over &&
  session.match.turn === 1 &&
  session.frame === null;

/** Compute the complete move once. The controller only presents its domain events. */
export function prepareMove(
  session: Session,
  pit: number,
  actor: Actor = 'human',
): PreparedMove | null {
  if (session.frame || session.match.over || !legalMoves(session.match).includes(pit)) return null;
  const isOpponentTurn = awaitingOpponent(session);
  if ((actor === 'computer') !== isOpponentTurn) return null;
  const { match, events } = playMove(session.match, pit, { record: true });
  return { match, events, source: pit, total: session.match.board[pit] };
}

export function presentEvent(session: Session, move: PreparedMove, event: MoveEvent): Session {
  return { ...session, frame: { ...event, source: move.source, total: move.total } };
}

export const commitMove = (session: Session, move: PreparedMove): Session => ({
  ...session,
  match: move.match,
  frame: null,
});

/** View data: UI never calculates legal moves, scores, or whether a game is over. */
export function toViewModel(session: Session) {
  const { match, mode, frame, speed, difficulty } = session;
  const board = frame?.board ?? match.board;
  const allowed = frame || awaitingOpponent(session) ? [] : legalMoves(match);
  const cells = board.map((count, id) => ({
    id,
    owner: ownerOf(id),
    ordinal: pitNumber(id),
    isStore: isStore(id),
    count,
    enabled: allowed.includes(id),
    source: frame?.source === id,
    active: Boolean(
      frame && (frame.target === id || (frame.kind === 'capture' && frame.from.includes(id))),
    ),
    last: !frame && match.last?.end === id,
  }));
  return {
    cells,
    scores: [scoreOf(board, 0), scoreOf(board, 1)],
    mode,
    speed,
    difficulty,
    currentPlayer: match.turn,
    phase: frame
      ? 'animating'
      : match.over
        ? 'finished'
        : awaitingOpponent(session)
          ? 'thinking'
          : 'ready',
    frame,
    last: match.last,
    winner: match.winner,
    over: match.over,
  };
}

export type ViewModel = ReturnType<typeof toViewModel>;
export type CellModel = ViewModel['cells'][number];
