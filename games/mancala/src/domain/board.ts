// A Board is a value: 12 pits and two stores in counter-clockwise sowing order.
// Player IDs are 0 and 1. A Stone is represented by its count, not an identity.
export type Player = 0 | 1;
export type Board = readonly number[];
export const PLAYERS: readonly Player[] = Object.freeze([0, 1]);
export const POSITION_COUNT = 14;
const PITS = Object.freeze([
  Object.freeze([0, 1, 2, 3, 4, 5]),
  Object.freeze([7, 8, 9, 10, 11, 12]),
]);
export const opponentOf = (player: Player): Player => (player === 0 ? 1 : 0);
export const pitIds = (player: Player) => PITS[player];
export const storeId = (player: Player) => (player === 0 ? 6 : 13);
export const isOwnPit = (player: Player, position: number) => pitIds(player).includes(position);
export const oppositePit = (position: number) => 12 - position;
export const ownerOf = (position: number): Player => (position < 7 ? 0 : 1);
export const isStore = (position: number) => position === storeId(ownerOf(position));
export const pitNumber = (position: number) =>
  isStore(position) ? null : position - ownerOf(position) * 7 + 1;
export const nextPosition = (position: number) => (position + 1) % POSITION_COUNT;

export function createBoard(stonesPerPit = 4) {
  if (!Number.isInteger(stonesPerPit) || stonesPerPit < 0) throw new Error('Invalid stone count');
  const board = Array.from({ length: POSITION_COUNT }, () => stonesPerPit);
  for (const player of PLAYERS) board[storeId(player)] = 0;
  return board;
}

export const countStones = (board: Board) => board.reduce((sum, count) => sum + count, 0);
export const countPitStones = (board: Board, player: Player) =>
  pitIds(player).reduce((sum, pit) => sum + board[pit], 0);
export const scoreOf = (board: Board, player: Player) => board[storeId(player)];
export const availablePits = (board: Board, player: Player) =>
  pitIds(player).filter((pit) => board[pit] > 0);
