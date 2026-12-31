import type { Board, Samples } from './board.js';
import { emptyBoard, hasMove, slideBoard, spawnTile } from './board.js';

export interface Game {
  board: Board;
  score: number;
  won: boolean;
  celebrating: boolean;
  finished: boolean;
}
export type Move = NonNullable<ReturnType<typeof slideBoard>>;

export const TARGET = 2048;

export function newGame(first: Samples, second: Samples): Game {
  const board = spawnTile(spawnTile(emptyBoard(), first).board, second).board;
  return { board, score: 0, won: false, celebrating: false, finished: false };
}

export function planMove(game: Game, direction: unknown) {
  if (game.finished || game.celebrating) return null;
  const move = slideBoard(game.board, direction);
  return move?.moved ? move : null;
}

export function completeMove(game: Game, move: Move, samples: Samples) {
  const { board, index } = spawnTile(move.board, samples);
  const celebrating = !game.won && board.some((tile) => tile >= TARGET);
  return {
    game: {
      board,
      score: game.score + move.points,
      won: game.won || celebrating,
      celebrating,
      finished: !hasMove(board),
    },
    spawned: index,
    merged: move.merged,
    points: move.points,
  };
}

export function continueGame(game: Game): Game {
  return { ...game, celebrating: false };
}
