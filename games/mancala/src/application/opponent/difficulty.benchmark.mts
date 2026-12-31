// Paired openings control for the first-move and board-state advantage.
// Each result is evidence for this sample, not a guaranteed human win rate.
import { createMatch, legalMoves, playMove } from '../../domain/match.js';
import { chooseOpponentMove } from './difficulty.js';
let seed = 125101;
const rng = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
const openings = [];
for (let n = 0; n < 24; n++) {
  let s = createMatch();
  for (let i = 0; i < 4 && !s.over; i++) {
    const a = legalMoves(s);
    s = playMove(s, a[Math.floor(rng() * a.length)]).match;
  }
  openings.push(s);
}
for (const [a, b] of [
  ['normal', 'easy'],
  ['hard', 'normal'],
]) {
  let wins = 0,
    losses = 0,
    ties = 0,
    margin = 0,
    maxMs = 0;
  for (const opening of openings)
    for (const side of [0, 1]) {
      let s = opening;
      for (let i = 0; !s.over && i < 300; i++) {
        const start = performance.now(),
          choice = chooseOpponentMove(s, s.turn === side ? a : b, {
            random: rng,
            now: () => performance.now(),
          });
        maxMs = Math.max(maxMs, performance.now() - start);
        if (choice === null) throw new Error('No legal move');
        s = playMove(s, choice).match;
      }
      if (!s.over) throw Error('game did not end');
      if (s.winner === side) wins++;
      else if (s.winner === -1) ties++;
      else losses++;
      margin += s.board[side ? 13 : 6] - s.board[side ? 6 : 13];
    }
  console.log(
    a,
    'vs',
    b,
    JSON.stringify({
      wins,
      losses,
      ties,
      avgMargin: margin / (wins + losses + ties),
      maxMs: Math.round(maxMs),
    }),
  );
}
