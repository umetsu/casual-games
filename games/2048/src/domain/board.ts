export const SIZE = 4;
export type Direction = 'left' | 'right' | 'up' | 'down';
export type Board = readonly number[];
export type Samples = readonly [number, number];
export type Transfer = { value: number; from: number; to: number };
export const DIRECTIONS: readonly Direction[] = ['left', 'right', 'up', 'down'];
export function isDirection(value: unknown): value is Direction {
  return DIRECTIONS.some((direction) => direction === value);
}

export const emptyBoard = (): number[] => Array.from({ length: SIZE * SIZE }, () => 0);

export function mergeLine(line: Board) {
  const tiles = line.flatMap((value, from) => (value ? [{ value, from }] : []));
  const result = [];
  const merged = [];
  const transfers = [];
  let points = 0;
  for (let i = 0; i < tiles.length; i++) {
    const tile = tiles[i];
    const to = result.length;
    transfers.push({ ...tile, to });
    if (tile.value === tiles[i + 1]?.value) {
      transfers.push({ ...tiles[i + 1], to });
      const doubled = tile.value * 2;
      merged.push(result.length);
      result.push(doubled);
      points += doubled;
      i++;
    } else {
      result.push(tile.value);
    }
  }
  return {
    line: [...result, ...Array.from({ length: SIZE - result.length }, () => 0)],
    points,
    merged,
    transfers,
  };
}

function lineIndices(direction: Direction, line: number) {
  return Array.from({ length: SIZE }, (_, offset) => {
    if (direction === 'left') return line * SIZE + offset;
    if (direction === 'right') return line * SIZE + SIZE - 1 - offset;
    if (direction === 'up') return offset * SIZE + line;
    return (SIZE - 1 - offset) * SIZE + line;
  });
}

export function slideBoard(board: Board, direction: unknown) {
  if (!isDirection(direction)) return null;
  const next = board.slice();
  const merged = [];
  const transfers = [];
  let points = 0;

  for (let line = 0; line < SIZE; line++) {
    const indices = lineIndices(direction, line);
    const result = mergeLine(indices.map((index) => board[index]));
    for (const [offset, index] of indices.entries()) next[index] = result.line[offset];
    for (const offset of result.merged) merged.push(indices[offset]);
    for (const { from, to, value } of result.transfers) {
      transfers.push({ from: indices[from], to: indices[to], value });
    }
    points += result.points;
  }
  return {
    board: next,
    points,
    merged,
    transfers,
    moved: next.some((tile, index) => tile !== board[index]),
  };
}

export function hasMove(board: Board) {
  return DIRECTIONS.some((direction) => slideBoard(board, direction)?.moved === true);
}

export function spawnTile(board: Board, [positionSample, valueSample]: Samples) {
  const empty = board.flatMap((tile, index) => (tile === 0 ? [index] : []));
  if (!empty.length) return { board, index: null };
  const index = empty[Math.floor(positionSample * empty.length)];
  const next = board.slice();
  next[index] = valueSample < 0.9 ? 2 : 4;
  return { board: next, index };
}
