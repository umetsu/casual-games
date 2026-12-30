import { emptyBoard, hasMove, slideBoard, spawnTile } from './board.js?v=2';

export const TARGET = 2048;

export function newGame(first, second) {
  const board = spawnTile(spawnTile(emptyBoard(), first).board, second).board;
  return { board, score: 0, won: false, celebrating: false, finished: false };
}

export function planMove(game, direction) {
  if (game.finished || game.celebrating) return null;
  const move = slideBoard(game.board, direction);
  return move?.moved ? move : null;
}

export function completeMove(game, move, samples) {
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

export function continueGame(game) {
  return { ...game, celebrating: false };
}
