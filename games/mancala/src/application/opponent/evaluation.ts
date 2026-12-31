import { countPitStones, opponentOf, scoreOf } from '../../domain/board.js';

import type { Match } from '../../domain/match.js';
import type { Player } from '../../domain/board.js';
export function evaluatePosition(match: Match, player: Player) {
  const opponent = opponentOf(player);
  if (match.over) {
    if (match.winner === -1) return 0;
    return match.winner === player
      ? 1000 + scoreOf(match.board, player)
      : -1000 - scoreOf(match.board, opponent);
  }
  return (
    (scoreOf(match.board, player) - scoreOf(match.board, opponent)) * 6 +
    (countPitStones(match.board, player) - countPitStones(match.board, opponent)) * 0.25
  );
}
