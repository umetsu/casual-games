import type { Match } from '../../domain/match.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, playMove } from '../../domain/match.js';
import { evaluatePosition } from './evaluation.js';
test('evaluation is symmetric on equal board and favors extra stored stones', () => {
  const initial = createMatch();
  assert.equal(evaluatePosition(initial, 0), 0);
  const after = playMove(initial, 2).match;
  assert.ok(evaluatePosition(after, 0) > 0);
  assert.equal(evaluatePosition(after, 0), -evaluatePosition(after, 1));
});
test('terminal win, loss and draw rank beyond normal evaluation', () => {
  const win: Match = { ...createMatch(), over: true, winner: 0 };
  assert.ok(evaluatePosition(win, 0) > 100);
  assert.ok(evaluatePosition(win, 1) < -100);
  assert.equal(evaluatePosition({ ...win, winner: -1 }, 0), 0);
});
