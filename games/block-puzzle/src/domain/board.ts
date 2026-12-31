import type { Color, Piece } from './piece.js';
export type Board = (Color | null)[];
export const SIZE = 8;

export const emptyBoard = (): Board => Array.from({ length: SIZE * SIZE }, () => null);

export function footprint(piece: Piece | null | undefined, origin: number) {
  if (!piece || !Number.isInteger(origin) || origin < 0 || origin >= SIZE * SIZE) return [];
  const row = Math.floor(origin / SIZE);
  const column = origin % SIZE;
  return piece.cells.flatMap((cell) => {
    const r = row + cell.row;
    const c = column + cell.column;
    return r < SIZE && c < SIZE ? [r * SIZE + c] : [];
  });
}

export function canPlace(
  board: readonly (Color | null)[],
  piece: Piece | null | undefined,
  origin: number,
) {
  if (!piece) return false;
  const cells = footprint(piece, origin);
  return cells.length === piece.cells.length && cells.every((index) => board[index] === null);
}

export function hasSpace(board: readonly (Color | null)[], piece: Piece) {
  return board.some((_, origin) => canPlace(board, piece, origin));
}

export function placePiece(
  board: readonly (Color | null)[],
  piece: Piece | null | undefined,
  origin: number,
) {
  if (!piece || !canPlace(board, piece, origin)) return null;
  const filled = board.slice();
  for (const cell of footprint(piece, origin)) filled[cell] = piece.color;
  return filled;
}

export function clearLines(board: readonly (Color | null)[]) {
  const rows = [];
  const columns = [];
  const cleared = new Set<number>();
  for (let line = 0; line < SIZE; line++) {
    const row = Array.from({ length: SIZE }, (_, i) => line * SIZE + i);
    const column = Array.from({ length: SIZE }, (_, i) => i * SIZE + line);
    if (row.every((index) => board[index] !== null)) {
      rows.push(line);
      for (const index of row) cleared.add(index);
    }
    if (column.every((index) => board[index] !== null)) {
      columns.push(line);
      for (const index of column) cleared.add(index);
    }
  }
  return {
    board: board.map((value, index) => (cleared.has(index) ? null : value)),
    rows,
    columns,
    cleared: [...cleared],
  };
}
