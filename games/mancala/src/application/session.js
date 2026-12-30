import { isStore, ownerOf, pitNumber, scoreOf } from '../domain/board.js?v=domain1';
import { createMatch, legalMoves, playMove } from '../domain/match.js?v=domain1';

const speedMs = Object.freeze({ slow: 420, normal: 260, fast: 90 });
export const getPace = (session) => speedMs[session.speed] ?? speedMs.slow;

export const createSession = () => ({
  match: createMatch(),
  mode: 'cpu',
  speed: 'slow',
  difficulty: 'normal',
  frame: null,
});
export const resetSession = (session) => ({ ...session, match: createMatch(), frame: null });
export const changeMode = (session, mode) => resetSession({ ...session, mode });
export const changeSpeed = (session, speed) => ({ ...session, speed });
export const changeDifficulty = (session, difficulty) => ({ ...session, difficulty });

export const awaitingOpponent = (session) =>
  session.mode === 'cpu' &&
  !session.match.over &&
  session.match.turn === 1 &&
  session.frame === null;

/** Compute the complete move once. The controller only presents its domain events. */
export function prepareMove(session, pit, actor = 'human') {
  if (session.frame || session.match.over || !legalMoves(session.match).includes(pit)) return null;
  const isOpponentTurn = awaitingOpponent(session);
  if ((actor === 'computer') !== isOpponentTurn) return null;
  const { match, events } = playMove(session.match, pit, { record: true });
  return { match, events, source: pit, total: session.match.board[pit] };
}

export function presentEvent(session, move, event) {
  return { ...session, frame: { ...event, source: move.source, total: move.total } };
}

export const commitMove = (session, move) => ({ ...session, match: move.match, frame: null });

/** View data: UI never calculates legal moves, scores, or whether a game is over. */
export function toViewModel(session) {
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
    active: Boolean(frame && (frame.target === id || frame.from?.includes(id))),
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
