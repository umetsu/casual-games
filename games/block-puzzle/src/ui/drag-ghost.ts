// Match the board's existing touch hit-target: the piece is horizontally
// centered and its bottom edge stays 24 CSS px above the fingertip.
export function ghostPosition(
  { x, y }: { x: number; y: number },
  { width, height }: { width: number; height: number },
  { stepX, stepY, rows, columns }: { stepX: number; stepY: number; rows: number; columns: number },
) {
  const pieceWidth = width + (columns - 1) * stepX;
  const pieceHeight = height + (rows - 1) * stepY;
  return { left: x - pieceWidth / 2, top: y - pieceHeight - 24, pieceWidth };
}

export function createDragGhost(
  root: Document,
  [firstCell, nextColumn, nextRow]: readonly [HTMLElement, HTMLElement, HTMLElement],
) {
  let ghost: HTMLElement | null = null;

  function move(event: PointerEvent) {
    if (!ghost) return;
    const first = firstCell.getBoundingClientRect();
    const stepX = nextColumn.getBoundingClientRect().left - first.left;
    const stepY = nextRow.getBoundingClientRect().top - first.top;
    const rows = Number(ghost.dataset.rows);
    const columns = Number(ghost.dataset.columns);
    const point = { x: event.clientX, y: event.clientY };
    const position = ghostPosition(point, first, { stepX, stepY, rows, columns });
    ghost.style.left = `${position.left}px`;
    ghost.style.top = `${position.top}px`;
    ghost.style.width = `${position.pieceWidth}px`;
    ghost.style.columnGap = `${stepX - first.width}px`;
    ghost.style.rowGap = `${stepY - first.height}px`;
  }

  function clear() {
    ghost?.remove();
    ghost = null;
  }

  function lift(shape: HTMLElement, event: PointerEvent) {
    clear();
    const clone = shape.cloneNode(true);
    if (!(clone instanceof HTMLElement)) throw new Error('Invalid drag ghost');
    ghost = clone;
    ghost.classList.add('drag-ghost');
    root.body.append(ghost);
    move(event);
  }

  function snap(snapped: boolean) {
    if (ghost) ghost.hidden = snapped;
  }

  return { lift, move, snap, clear };
}
