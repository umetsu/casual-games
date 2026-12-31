export type Color = 'mint' | 'amber' | 'rose' | 'blue' | 'violet';
export interface Shape {
  id: number;
  rows: number;
  columns: number;
  cells: readonly { row: number; column: number }[];
}
export interface Piece extends Shape {
  color: Color;
}
export const COLORS: readonly Color[] = ['mint', 'amber', 'rose', 'blue', 'violet'];

const SHAPES = [
  ['■'],
  ['■■'],
  ['■', '■'],
  ['■■■'],
  ['■', '■', '■'],
  ['■■■■'],
  ['■', '■', '■', '■'],
  ['■■■■■'],
  ['■', '■', '■', '■', '■'],
  ['■■', '■■'],
  ['■■■', '■■■'],
  ['■■', '■■', '■■'],
  ['■■■', '■■■', '■■■'],
  ['■ ', '■■'],
  [' ■', '■■'],
  ['■■', '■ '],
  ['■■', ' ■'],
  ['■  ', '■  ', '■■■'],
  ['  ■', '  ■', '■■■'],
  ['■■■', '■  ', '■  '],
  ['■■■', '  ■', '  ■'],
  ['■■■', ' ■ '],
  [' ■ ', '■■■'],
  ['■ ', '■■', '■ '],
  [' ■', '■■', ' ■'],
  ['■■ ', ' ■■'],
  [' ■■', '■■ '],
  ['■ ', '■■', ' ■'],
  [' ■', '■■', '■ '],
];

export const PIECES: readonly Shape[] = SHAPES.map((rows, index) => ({
  id: index,
  rows: rows.length,
  columns: Math.max(...rows.map((row) => row.length)),
  cells: rows.flatMap((row, r) =>
    [...row].flatMap((symbol, c) => (symbol === '■' ? [{ row: r, column: c }] : [])),
  ),
}));

export function pieceFromSamples(shapeSample: number, colorSample: number): Piece {
  const shape = PIECES[Math.floor(shapeSample * PIECES.length)];
  const color = COLORS[Math.floor(colorSample * COLORS.length)];
  return { ...shape, color };
}
