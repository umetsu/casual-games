import { storeId } from './board.js';
import { capture } from './capture.js';
import { sow } from './sowing.js';

/** One legal pit selection, composed of sowing and capture. No turn or game-over policy here. */
import type { Board, Player } from './board.js';
export function applyMove(
  board: Board,
  { player, pit }: { player: Player; pit: number },
  { record = false } = {},
) {
  const sowing = sow(board, player, pit, { record });
  const captured = capture(sowing.board, player, sowing.end, { record });
  return {
    board: captured.board,
    player,
    start: pit,
    end: sowing.end,
    captured: captured.count,
    landedInOwnStore: sowing.end === storeId(player),
    events: [...sowing.events, ...captured.events],
  };
}
