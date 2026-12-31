import { required } from '../../../../shared/test-support.test-helper.js';
import type { Match } from '../../domain/match.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createMatch, legalMoves, playMove } from '../../domain/match.js';
import { findBestMove } from './minimax.js';
import { chooseOpponentMove, opponentStrategies } from './difficulty.js';
const deps = { random: () => 0.99, now: () => 0 };
test('all difficulty levels return legal choices and normal matches depth 3', () => {
  const s = createMatch();
  for (const level of ['easy', 'normal', 'hard'])
    assert.ok(legalMoves(s).includes(required(chooseOpponentMove(s, level, deps))));
  assert.equal(chooseOpponentMove(s, 'normal', deps), findBestMove(s, 3).pit);
  let t = 0;
  assert.ok(
    legalMoves(s).includes(
      required(chooseOpponentMove(s, 'hard', { ...deps, now: () => t++, budgetMs: 0 })),
    ),
  );
});
test('easy can deliberately choose a random legal pit; otherwise uses depth 1', () => {
  const s = createMatch(),
    values = [0, 0.99];
  assert.equal(
    chooseOpponentMove(s, 'easy', { ...deps, random: () => required(values.shift()) }),
    5,
  );
  assert.equal(chooseOpponentMove(s, 'easy', deps), findBestMove(s, 1).pit);
  const extra = playMove(s, 2).match;
  assert.ok(legalMoves(extra).includes(required(chooseOpponentMove(extra, 'hard', deps))));
});
test('a new strategy can be registered without modifying the match or search', () => {
  const s = createMatch();
  const strategies = { ...opponentStrategies, custom: (m: Match) => legalMoves(m).at(-1) ?? null };
  assert.equal(chooseOpponentMove(s, 'custom', { ...deps, strategies }), 5);
});
