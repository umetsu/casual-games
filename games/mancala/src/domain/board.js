// A Board is a value: 12 pits and two stores in counter-clockwise sowing order.
// Player IDs are 0 and 1. A Stone is represented by its count, not an identity.
export const PLAYERS = Object.freeze([0, 1]);
export const POSITION_COUNT = 14;
const PITS = Object.freeze([
  Object.freeze([0, 1, 2, 3, 4, 5]),
  Object.freeze([7, 8, 9, 10, 11, 12]),
]);
export const opponentOf = (player) => 1 - player;
export const pitIds = (player) => PITS[player];
export const storeId = (player) => (player === 0 ? 6 : 13);
export const isOwnPit = (player, position) => pitIds(player).includes(position);
export const oppositePit = (position) => 12 - position;
export const ownerOf = (position) => (position < 7 ? 0 : 1);
export const isStore = (position) => position === storeId(ownerOf(position));
export const pitNumber = (position) =>
  isStore(position) ? null : position - ownerOf(position) * 7 + 1;
export const nextPosition = (position) => (position + 1) % POSITION_COUNT;

export function createBoard(stonesPerPit = 4) {
  if (!Number.isInteger(stonesPerPit) || stonesPerPit < 0) throw new Error('Invalid stone count');
  const board = Array(POSITION_COUNT).fill(stonesPerPit);
  for (const player of PLAYERS) board[storeId(player)] = 0;
  return board;
}

export const countStones = (board) => board.reduce((sum, count) => sum + count, 0);
export const countPitStones = (board, player) =>
  pitIds(player).reduce((sum, pit) => sum + board[pit], 0);
export const scoreOf = (board, player) => board[storeId(player)];
export const availablePits = (board, player) => pitIds(player).filter((pit) => board[pit] > 0);
