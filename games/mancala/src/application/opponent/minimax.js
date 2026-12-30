import { legalMoves, playMove } from '../../domain/match.js?v=domain1';
import { evaluatePosition } from './evaluation.js?v=domain1';

const STOPPED = Symbol('search stopped');
function search(match, player, depth, alpha, beta, budget, evaluate) {
  if ((++budget.nodes & 63) === 0 && budget.shouldStop()) throw STOPPED;
  if (match.over || depth === 0) return evaluate(match, player);
  const maximize = match.turn === player;
  let best = maximize ? -Infinity : Infinity;
  for (const pit of legalMoves(match)) {
    const value = search(
      playMove(match, pit).match,
      player,
      depth - 1,
      alpha,
      beta,
      budget,
      evaluate,
    );
    if (maximize) {
      best = Math.max(best, value);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, value);
      beta = Math.min(beta, best);
    }
    if (alpha >= beta) break;
  }
  return best;
}

/** One minimax ply is one pit selection (including extra turns). */
export function findBestMove(
  match,
  depth,
  { preferred = null, shouldStop = () => false, evaluate = evaluatePosition } = {},
) {
  const choices = legalMoves(match);
  if (!choices.length) return { pit: null, completed: true };
  if (preferred !== null && choices.includes(preferred)) {
    choices.splice(choices.indexOf(preferred), 1);
    choices.unshift(preferred);
  }
  const budget = { nodes: 0, shouldStop };
  let pit = choices[0];
  let score = -Infinity;
  try {
    for (const choice of choices) {
      const value = search(
        playMove(match, choice).match,
        match.turn,
        Math.max(1, depth) - 1,
        score,
        Infinity,
        budget,
        evaluate,
      );
      if (value > score) {
        pit = choice;
        score = value;
      }
    }
    return { pit, completed: true };
  } catch (error) {
    if (error !== STOPPED) throw error;
    return { pit, completed: false };
  }
}
