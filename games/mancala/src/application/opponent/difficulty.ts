import { legalMoves } from '../../domain/match.js';
import { findBestMove } from './minimax.js';

import type { Match } from '../../domain/match.js';
interface StrategyDeps {
  random: () => number;
  now: () => number;
  budgetMs?: number;
}
type Strategy = (match: Match, deps: StrategyDeps) => number | null;
interface StrategySet {
  normal: Strategy;
  [name: string]: Strategy | undefined;
}
interface ChooseOptions extends StrategyDeps {
  strategies?: StrategySet;
}
function easy(match: Match, { random }: StrategyDeps) {
  const choices = legalMoves(match);
  if (random() < 0.4) return choices[Math.floor(random() * choices.length)];
  return findBestMove(match, 1).pit;
}
function normal(match: Match) {
  return findBestMove(match, 3).pit;
}
function hard(match: Match, { now, budgetMs = 160 }: StrategyDeps) {
  const deadline = now() + budgetMs;
  let best: number | null = legalMoves(match)[0] ?? null;
  for (let depth = 1; depth <= 6; depth++) {
    const result = findBestMove(match, depth, {
      preferred: best,
      shouldStop: () => now() > deadline,
    });
    if (!result.completed) break;
    best = result.pit;
    if (now() > deadline) break;
  }
  return best;
}
/** New opponent strategies can be registered without changing the match or controller. */
export const opponentStrategies = Object.freeze({ easy, normal, hard });
export function chooseOpponentMove(
  match: Match,
  difficulty: string,
  { random, now, budgetMs, strategies = opponentStrategies }: ChooseOptions,
) {
  if (!legalMoves(match).length) return null;
  const strategy = strategies[difficulty] ?? strategies.normal;
  return strategy(match, { random, now, budgetMs });
}
