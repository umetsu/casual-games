// Kalah board: player 1 pits 0–5, store 6; player 2 pits 7–12, store 13.
export const store = (p) => (p === 0 ? 6 : 13);
export const pits = (p) => Array.from({ length: 6 }, (_, i) => i + p * 7);
export function initial(stones = 4) {
  const board = Array(14).fill(stones);
  board[6] = board[13] = 0;
  return { board, turn: 0, over: false, winner: null, last: null };
}
export const legal = (state) =>
  state.over ? [] : pits(state.turn).filter((i) => state.board[i] > 0);
function applyMove(state, start, steps) {
  if (!legal(state).includes(start)) throw new Error('Invalid move');
  const board = [...state.board],
    player = state.turn,
    own = store(player);
  let count = board[start],
    i = start;
  board[start] = 0;
  const record = (kind, target, extra = {}) => {
    if (steps) steps.push({ kind, target, board: [...board], remaining: count, ...extra });
  };
  record('pickup', start);
  while (count > 0) {
    i = (i + 1) % 14;
    if (i === store(1 - player)) continue;
    board[i]++;
    count--;
    record('sow', i);
  }
  let captured = 0;
  if (pits(player).includes(i) && board[i] === 1 && board[12 - i] > 0) {
    captured = board[12 - i] + 1;
    board[own] += captured;
    board[i] = board[12 - i] = 0;
    record('capture', own, { captured, from: [i, 12 - i] });
  }
  const extra = i === own;
  const over = [0, 1].some((p) => pits(p).every((j) => board[j] === 0));
  let winner = null;
  if (over) {
    for (const p of [0, 1])
      for (const j of pits(p)) {
        board[store(p)] += board[j];
        board[j] = 0;
      }
    record('sweep', null);
    winner = board[6] === board[13] ? -1 : board[6] > board[13] ? 0 : 1;
  }
  return {
    board,
    turn: extra ? player : 1 - player,
    over,
    winner,
    last: { player, start, end: i, captured, extra: extra && !over },
  };
}
export function move(state, start) {
  return applyMove(state, start);
}
export function traceMove(state, start) {
  const steps = [];
  const result = applyMove(state, start, steps);
  return { steps, result };
}
function evaluate(s, p) {
  if (s.over)
    return s.winner === p
      ? 1000 + s.board[store(p)]
      : s.winner === -1
        ? 0
        : -1000 - s.board[store(1 - p)];
  return (
    (s.board[store(p)] - s.board[store(1 - p)]) * 6 +
    (pits(p).reduce((sum, i) => sum + s.board[i], 0) -
      pits(1 - p).reduce((sum, i) => sum + s.board[i], 0)) *
      0.25
  );
}
// A "move" is one pit selection, even if the player earns an extra turn.
// Alpha-beta pruning preserves minimax decisions without exploring irrelevant branches.
const TIME_LIMIT = Symbol('search deadline');
function search(s, p, depth, alpha, beta, limit) {
  if ((++limit.nodes & 63) === 0 && performance.now() > limit.end) throw TIME_LIMIT;
  if (s.over || depth === 0) return evaluate(s, p);
  const maximize = s.turn === p;
  let best = maximize ? -Infinity : Infinity;
  for (const i of legal(s)) {
    const score = search(move(s, i), p, depth - 1, alpha, beta, limit);
    if (maximize) {
      best = Math.max(best, score);
      alpha = Math.max(alpha, best);
    } else {
      best = Math.min(best, score);
      beta = Math.min(beta, best);
    }
    if (alpha >= beta) break;
  }
  return best;
}
function bestMove(s, depth, limit, preferred = null) {
  const choices = legal(s);
  if (preferred !== null && choices.includes(preferred)) {
    choices.splice(choices.indexOf(preferred), 1);
    choices.unshift(preferred);
  }
  let best = choices[0] ?? null,
    score = -Infinity;
  for (const i of choices) {
    const value = search(move(s, i), s.turn, depth - 1, score, Infinity, limit);
    if (value > score) {
      best = i;
      score = value;
    }
  }
  return best;
}
export const difficultyLevels = Object.freeze({
  easy: { depth: 1, randomChance: 0.4 },
  normal: { depth: 3, randomChance: 0 },
  hard: { depth: 6, randomChance: 0 },
});
export function cpuMove(s, difficulty = 'normal', options = {}) {
  const choices = legal(s);
  if (!choices.length) return null;
  // Numeric depth is also accepted for deterministic rule-engine tests.
  const level =
    typeof difficulty === 'number'
      ? { depth: Math.max(1, Math.floor(difficulty)), randomChance: 0 }
      : difficultyLevels[difficulty] || difficultyLevels.normal;
  const rng = options.rng || Math.random;
  if (level.randomChance && rng() < level.randomChance)
    return choices[Math.floor(rng() * choices.length)];
  if (difficulty !== 'hard') return bestMove(s, level.depth, { end: Infinity, nodes: 0 });
  // Improve the best already-completed search; keep it if mobile time is exhausted.
  const limit = { end: performance.now() + (options.budgetMs ?? 160), nodes: 0 };
  let best = choices[0];
  for (let depth = 1; depth <= level.depth; depth++) {
    try {
      best = bestMove(s, depth, limit, best);
    } catch (error) {
      if (error === TIME_LIMIT) break;
      throw error;
    }
    if (performance.now() > limit.end) break;
  }
  return best;
}
