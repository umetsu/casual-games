export const COLORS = ['mint', 'amber', 'rose', 'blue', 'violet'];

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

export const PIECES = SHAPES.map((rows, index) => ({
  id: index,
  rows: rows.length,
  columns: Math.max(...rows.map((row) => row.length)),
  cells: rows.flatMap((row, r) =>
    [...row].flatMap((symbol, c) => (symbol === '■' ? [{ row: r, column: c }] : [])),
  ),
}));

export function pieceFromSamples(shapeSample, colorSample) {
  const shape = PIECES[Math.floor(shapeSample * PIECES.length)];
  const color = COLORS[Math.floor(colorSample * COLORS.length)];
  return { ...shape, color };
}
