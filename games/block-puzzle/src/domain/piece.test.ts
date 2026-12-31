import assert from 'node:assert/strict';
import { test } from 'node:test';
import { COLORS, PIECES, pieceFromSamples } from './piece.js';

test('piece catalogue has unique cells with bounded, top-left anchored shapes', () => {
  assert.ok(PIECES.length > 20);
  for (const piece of PIECES) {
    assert.ok(piece.cells.length >= 1 && piece.cells.length <= 9);
    assert.ok(piece.rows <= 5 && piece.columns <= 5);
    assert.equal(
      new Set(piece.cells.map(({ row, column }) => `${row},${column}`)).size,
      piece.cells.length,
    );
    assert.ok(
      piece.cells.every(
        ({ row, column }) => row >= 0 && row < piece.rows && column >= 0 && column < piece.columns,
      ),
    );
    assert.equal(Math.min(...piece.cells.map((cell) => cell.row)), 0);
    assert.equal(Math.min(...piece.cells.map((cell) => cell.column)), 0);
  }
});

test('explicit random samples deterministically select shape and color', () => {
  assert.deepEqual(pieceFromSamples(0, 0), { ...PIECES[0], color: COLORS[0] });
  assert.deepEqual(pieceFromSamples(0.9999, 0.9999), { ...PIECES.at(-1), color: COLORS.at(-1) });
});
