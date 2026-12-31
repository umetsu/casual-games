import { required } from '../../../../shared/test-support.test-helper.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, legalMoves, playMove } from '../../domain/match.js';
import { findBestMove } from './minimax.js';
test('search selects legal moves and can finish a game', () => {
  let s = createMatch();
  for (let i = 0; !s.over && i < 1000; i++) {
    const { pit, completed } = findBestMove(s, 3);
    assert.equal(completed, true);
    assert.ok(legalMoves(s).includes(required(pit)));
    s = playMove(s, required(pit)).match;
  }
  assert.ok(s.over);
});
test('search reports deadline and returns a legal fallback', () => {
  const s = createMatch();
  const result = findBestMove(s, 6, { shouldStop: () => true });
  assert.equal(result.completed, false);
  assert.ok(legalMoves(s).includes(required(result.pit)));
});
