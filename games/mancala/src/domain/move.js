import { storeId } from './board.js?v=domain1';
import { capture } from './capture.js?v=domain1';
import { sow } from './sowing.js?v=domain1';

/** One legal pit selection, composed of sowing and capture. No turn or game-over policy here. */
export function applyMove(board, { player, pit }, { record = false } = {}) {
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
