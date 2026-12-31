import { required } from '../../../shared/test-support.test-helper.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyBoard, hasMove, mergeLine, slideBoard, spawnTile } from './board.js';

test('a tile can merge only once in a single move', () => {
  const cases = [
    { before: [2, 2, 4, 0], line: [4, 4, 0, 0], points: 4, merged: [0] },
    { before: [2, 2, 2, 2], line: [4, 4, 0, 0], points: 8, merged: [0, 1] },
    { before: [4, 4, 8, 8], line: [8, 16, 0, 0], points: 24, merged: [0, 1] },
    { before: [2, 0, 2, 0], line: [4, 0, 0, 0], points: 4, merged: [0] },
    { before: [0, 0, 0, 0], line: [0, 0, 0, 0], points: 0, merged: [] },
  ];
  for (const { before, line, points, merged } of cases) {
    const result = mergeLine(before);
    assert.deepEqual(result.line, line);
    assert.equal(result.points, points);
    assert.deepEqual(result.merged, merged);
  }
});

test('motion trace assigns both merge sources to the resulting tile', () => {
  assert.deepEqual(mergeLine([0, 2, 2, 4]).transfers, [
    { from: 1, to: 0, value: 2 },
    { from: 2, to: 0, value: 2 },
    { from: 3, to: 1, value: 4 },
  ]);
  const horizontal = [0, 2, 2, 4, ...Array.from({ length: 12 }, () => 0)];
  assert.deepEqual(required(slideBoard(horizontal, 'right')).transfers, [
    { from: 3, to: 3, value: 4 },
    { from: 2, to: 2, value: 2 },
    { from: 1, to: 2, value: 2 },
  ]);
  const vertical = emptyBoard();
  vertical[1] = 2;
  vertical[9] = 2;
  assert.deepEqual(required(slideBoard(vertical, 'down')).transfers, [
    { from: 9, to: 13, value: 2 },
    { from: 1, to: 13, value: 2 },
  ]);
  assert.deepEqual(required(slideBoard(vertical, 'up')).transfers, [
    { from: 1, to: 1, value: 2 },
    { from: 9, to: 1, value: 2 },
  ]);
});

test('horizontal slide merges nearest the direction of travel without mutating the board', () => {
  const board = Object.freeze([0, 2, 2, 4, 4, 0, 0, 4, ...Array.from({ length: 8 }, () => 0)]);
  const left = required(slideBoard(board, 'left'));
  assert.deepEqual(left.board.slice(0, 8), [4, 4, 0, 0, 8, 0, 0, 0]);
  assert.deepEqual(left.merged, [0, 4]);
  assert.equal(left.points, 12);
  assert.equal(left.moved, true);
  const right = required(slideBoard(board, 'right'));
  assert.deepEqual(right.board.slice(0, 8), [0, 0, 4, 4, 0, 0, 0, 8]);
  assert.deepEqual(right.merged, [2, 7]);
  assert.equal(right.points, 12);
  assert.deepEqual(board.slice(0, 8), [0, 2, 2, 4, 4, 0, 0, 4]);
});

test('vertical slide preserves column ownership and merges toward the selected edge', () => {
  const board = [2, 0, 0, 0, 2, 0, 0, 0, 4, 0, 0, 0, 4, 0, 0, 0];
  const up = required(slideBoard(board, 'up'));
  assert.deepEqual(up.board, [4, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(up.merged, [0, 4]);
  const down = required(slideBoard(board, 'down'));
  assert.deepEqual(down.board, [0, 0, 0, 0, 0, 0, 0, 0, 4, 0, 0, 0, 8, 0, 0, 0]);
  assert.deepEqual(down.merged, [12, 8]);
  assert.equal(down.points, 12);
});

test('illegal directions and stationary boards do not produce a move', () => {
  const board = [2, 0, 0, 0, ...Array.from({ length: 12 }, () => 0)];
  assert.equal(required(slideBoard(board, 'left')).moved, false);
  assert.equal(required(slideBoard(board, 'up')).moved, false);
  assert.equal(slideBoard(board, 'diagonal'), null);
  assert.equal(hasMove(board), true);
  const checkerboard = [2, 4, 2, 4, 4, 2, 4, 2, 2, 4, 2, 4, 4, 2, 4, 2];
  assert.equal(hasMove(checkerboard), false);
  checkerboard[1] = 2;
  assert.equal(hasMove(checkerboard), true);
});

test('tile spawn chooses an empty square, uses 90% twos and leaves the source intact', () => {
  const board = Object.freeze([2, ...Array.from({ length: 15 }, () => 0)]);
  const first = spawnTile(board, [0, 0.899]);
  assert.equal(first.index, 1);
  assert.equal(first.board[1], 2);
  const last = spawnTile(first.board, [0.9999, 0.9]);
  assert.equal(last.index, 15);
  assert.equal(last.board[15], 4);
  assert.equal(board[1], 0);
  assert.deepEqual(
    spawnTile(
      Array.from({ length: 16 }, () => 2),
      [0, 0],
    ),
    { board: Array.from({ length: 16 }, () => 2), index: null },
  );
  assert.equal(emptyBoard().length, 16);
});
