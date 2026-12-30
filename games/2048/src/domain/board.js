export const SIZE = 4;
export const DIRECTIONS = ['left', 'right', 'up', 'down'];

export const emptyBoard = () => Array(SIZE * SIZE).fill(0);

export function mergeLine(line) {
  const tiles = line.filter(Boolean);
  const result = [];
  const merged = [];
  let points = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (tiles[i] === tiles[i + 1]) {
      const doubled = tiles[i] * 2;
      merged.push(result.length);
      result.push(doubled);
      points += doubled;
      i++;
    } else {
      result.push(tiles[i]);
    }
  }
  return {
    line: [...result, ...Array(SIZE - result.length).fill(0)],
    points,
    merged,
  };
}

function lineIndices(direction, line) {
  return Array.from({ length: SIZE }, (_, offset) => {
    if (direction === 'left') return line * SIZE + offset;
    if (direction === 'right') return line * SIZE + SIZE - 1 - offset;
    if (direction === 'up') return offset * SIZE + line;
    return (SIZE - 1 - offset) * SIZE + line;
  });
}

export function slideBoard(board, direction) {
  if (!DIRECTIONS.includes(direction)) return null;
  const next = board.slice();
  const merged = [];
  let points = 0;

  for (let line = 0; line < SIZE; line++) {
    const indices = lineIndices(direction, line);
    const result = mergeLine(indices.map((index) => board[index]));
    for (const [offset, index] of indices.entries()) next[index] = result.line[offset];
    for (const offset of result.merged) merged.push(indices[offset]);
    points += result.points;
  }
  return {
    board: next,
    points,
    merged,
    moved: next.some((tile, index) => tile !== board[index]),
  };
}

export function hasMove(board) {
  return DIRECTIONS.some((direction) => slideBoard(board, direction).moved);
}

export function spawnTile(board, [positionSample, valueSample]) {
  const empty = board.flatMap((tile, index) => (tile === 0 ? [index] : []));
  if (!empty.length) return { board, index: null };
  const index = empty[Math.floor(positionSample * empty.length)];
  const next = board.slice();
  next[index] = valueSample < 0.9 ? 2 : 4;
  return { board: next, index };
}
