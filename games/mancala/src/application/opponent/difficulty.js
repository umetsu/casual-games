import { legalMoves } from '../../domain/match.js?v=domain1';
import { findBestMove } from './minimax.js?v=domain1';

function easy(match, { random }) {
  const choices = legalMoves(match);
  if (random() < 0.4) return choices[Math.floor(random() * choices.length)];
  return findBestMove(match, 1).pit;
}
function normal(match) {
  return findBestMove(match, 3).pit;
}
function hard(match, { now, budgetMs = 160 }) {
  const deadline = now() + budgetMs;
  let best = legalMoves(match)[0];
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
  match,
  difficulty,
  { random, now, budgetMs, strategies = opponentStrategies },
) {
  if (!legalMoves(match).length) return null;
  const strategy = strategies[difficulty] ?? strategies.normal;
  return strategy(match, { random, now, budgetMs });
}
