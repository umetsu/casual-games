import { required } from '../../../shared/test-support.test-helper.js';
import type { Board, Direction } from './board.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DIRECTIONS, emptyBoard } from './board.js';
import { completeMove, continueGame, newGame, planMove } from './game.js';

test('a new game starts with two tiles and zero score', () => {
  const game = newGame([0, 0], [0, 0.95]);
  assert.deepEqual(game.board.slice(0, 3), [2, 4, 0]);
  assert.equal(game.board.filter(Boolean).length, 2);
  assert.equal(game.score, 0);
  assert.equal(game.won, false);
  assert.equal(game.finished, false);
  assert.equal(planMove(game, 'up'), null);
});

test('a valid move spawns exactly one tile and keeps old tile mass', () => {
  const game = newGame([0, 0], [0, 0]);
  const move = required(planMove(game, 'left'));
  const result = completeMove(game, move, [0, 0]);
  assert.deepEqual(result.game.board.slice(0, 4), [4, 2, 0, 0]);
  assert.deepEqual(result.merged, [0]);
  assert.equal(result.spawned, 1);
  assert.equal(result.game.score, 4);
  assert.equal(game.score, 0);
  assert.deepEqual(game.board.slice(0, 4), [2, 2, 0, 0]);
});

test('2048 is celebrated once, then the player may continue', () => {
  const board = [1024, 1024, ...Array.from({ length: 14 }, () => 0)];
  const game = { ...newGame([0, 0], [0, 0]), board };
  const result = completeMove(game, required(planMove(game, 'left')), [0, 0]);
  assert.equal(result.game.celebrating, true);
  assert.equal(result.game.won, true);
  assert.equal(result.game.score, 2048);
  assert.equal(planMove(result.game, 'right'), null);
  const continued = continueGame(result.game);
  const next = completeMove(continued, required(planMove(continued, 'right')), [0, 0]);
  assert.equal(next.game.celebrating, false);
  assert.equal(next.game.won, true);
  assert.equal(next.game.score, 2048);
  assert.ok(next.game.board.includes(2048));
});

test('game over is detected after the final free square is filled', () => {
  const board = [2, 2, 8, 16, 8, 16, 2, 4, 16, 2, 4, 8, 2, 4, 8, 16];
  const game = { ...newGame([0, 0], [0, 0]), board };
  const result = completeMove(game, required(planMove(game, 'left')), [0, 0]);
  assert.equal(result.game.finished, true);
  assert.equal(result.game.score, 4);
  assert.equal(result.game.board.includes(0), false);
  assert.equal(planMove(result.game, 'right'), null);
});

test('simulated moves conserve tile value and maintain powers of two', () => {
  let game = newGame([0.42, 0.6], [0.7, 0.94]);
  let moves = 0;
  for (let i = 0; i < 200 && !game.finished; i++) {
    if (game.celebrating) game = continueGame(game);
    const canMove = (direction: Direction) => Boolean(planMove(game, direction));
    const direction = DIRECTIONS.find(canMove);
    if (!direction) break;
    const sumTiles = (board: Board) => board.reduce((sum, tile) => sum + tile, 0);
    const total = sumTiles(game.board);
    const plan = required(planMove(game, direction));
    const sample = (i + 1) * 0.23;
    const result = completeMove(game, plan, [sample % 1, 0.2]);
    const nextTotal = sumTiles(result.game.board);
    assert.equal(nextTotal, total + 2);
    assert.equal(result.game.score, game.score + plan.points);
    const isTile = (tile: number) => tile === 0 || Number.isInteger(Math.log2(tile));
    assert.ok(result.game.board.every(isTile));
    game = result.game;
    moves++;
  }
  assert.ok(moves > 5);
  assert.deepEqual(
    emptyBoard(),
    Array.from({ length: 16 }, () => 0),
  );
});
