import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ghostPosition } from './drag-ghost.js';

test('a single tile is centered and lifted above a fingertip', () => {
  const point = { x: 180, y: 500 };
  const first = { width: 36, height: 36 };
  const geometry = { stepX: 40, stepY: 40, rows: 1, columns: 1 };
  assert.deepEqual(ghostPosition(point, first, geometry), {
    left: 162,
    top: 440,
    pieceWidth: 36,
  });
});

test('large shapes stay centered and lifted by the same gap', () => {
  const point = { x: 180, y: 500 };
  const first = { width: 36, height: 36 };
  const geometry = { stepX: 40, stepY: 40, rows: 3, columns: 5 };
  assert.deepEqual(ghostPosition(point, first, geometry), {
    left: 82,
    top: 360,
    pieceWidth: 196,
  });
});
