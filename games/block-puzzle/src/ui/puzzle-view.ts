import { element, elements } from '../../../shared/dom.js';
import type { ViewModel, createController } from '../application/controller.js';
import type { Piece } from '../domain/piece.js';
import { SIZE } from '../domain/board.js';
import { celebrationText, clearTier } from './celebration.js';
import { createDragGhost } from './drag-ghost.js';

const HINT_KEY = 'block-puzzle-drag-hint-v1';

export function createView(
  root: Document,
  actions: Pick<ReturnType<typeof createController>, 'select' | 'preview' | 'place' | 'restart'>,
) {
  const board = element(root, '#board', HTMLElement);
  const hand = element(root, '#hand', HTMLElement);
  const slots = [...elements(hand, 'button', HTMLButtonElement)];
  const cells = Array.from({ length: SIZE * SIZE }, (_, index) => {
    const cell = root.createElement('button');
    cell.type = 'button';
    cell.className = 'cell';
    cell.dataset.index = String(index);
    cell.tabIndex = index === 0 ? 0 : -1;
    board.append(cell);
    return cell;
  });

  let drag: {
    slot: number;
    pointer: number;
    x: number;
    y: number;
    moved: boolean;
    rows: number;
    columns: number;
  } | null = null;
  const ghost = createDragGhost(root, [cells[0], cells[1], cells[SIZE]]);
  const hint = element(root, '#drag-hint', HTMLElement);
  const caption = element(root, '#hand-caption', HTMLElement);
  let dragLearned = false;
  try {
    dragLearned = localStorage.getItem(HINT_KEY) === '1';
  } catch {
    // The hint still works for this visit if storage is unavailable.
  }

  function showHint() {
    if (hint) hint.hidden = dragLearned;
    if (caption) caption.hidden = !dragLearned;
  }

  function learnDrag() {
    dragLearned = true;
    showHint();
    try {
      localStorage.setItem(HINT_KEY, '1');
    } catch {
      // No persistent setting is needed to play.
    }
  }
  showHint();

  function clearPreview() {
    for (const cell of cells) {
      cell.classList.remove('preview-valid', 'preview-invalid');
      if (!cell.classList.contains('filled')) delete cell.dataset.color;
    }
  }

  function showPreview(origin: number) {
    clearPreview();
    const { valid, cells: footprint, color } = actions.preview(origin);
    for (const index of footprint) {
      const cell = cells[index];
      cell.classList.add(valid ? 'preview-valid' : 'preview-invalid');
      if (valid && color) cell.dataset.color = color;
    }
    return footprint.length > 0;
  }

  function originAt(x: number, y: number) {
    const node = root.elementFromPoint(x, y)?.closest('.cell');
    return node instanceof HTMLElement && board.contains(node) ? Number(node.dataset.index) : null;
  }

  function dragOrigin(event: PointerEvent) {
    if (event.pointerType !== 'touch') return originAt(event.clientX, event.clientY);
    if (!drag) return null;
    const { rows, columns } = drag;
    const first = cells[0].getBoundingClientRect();
    const nextColumn = cells[1].getBoundingClientRect();
    const nextRow = cells[SIZE].getBoundingClientRect();
    const stepX = nextColumn.left - first.left;
    const stepY = nextRow.top - first.top;
    const x = event.clientX - ((columns - 1) * stepX) / 2;
    const y = event.clientY - (rows - 1) * stepY - first.height / 2 - 24;
    const column = Math.round((x - first.left - first.width / 2) / stepX);
    const row = Math.round((y - first.top - first.height / 2) / stepY);
    if (column < 0 || column >= SIZE || row < 0 || row >= SIZE) return null;
    return row * SIZE + column;
  }

  for (const cell of cells) {
    const origin = Number(cell.dataset.index);
    cell.addEventListener('pointerenter', (event) => {
      if (event.pointerType !== 'touch' && !drag) showPreview(origin);
    });
    cell.addEventListener('focus', () => showPreview(origin));
    cell.addEventListener('click', () => actions.place(origin));
    cell.addEventListener('keydown', (event) => {
      const offsets: Partial<Record<string, number>> = {
        ArrowLeft: -1,
        ArrowRight: 1,
        ArrowUp: -SIZE,
        ArrowDown: SIZE,
      };
      const offset = offsets[event.key];
      if (offset === undefined) return;
      event.preventDefault();
      const next = origin + offset;
      if (next >= 0 && next < cells.length) {
        cell.tabIndex = -1;
        cells[next].tabIndex = 0;
        cells[next].focus();
      }
    });
  }
  board.addEventListener('pointerleave', clearPreview);
  board.addEventListener('focusout', (event) => {
    if (!(event.relatedTarget instanceof Node) || !board.contains(event.relatedTarget))
      clearPreview();
  });

  function clearDrag(releaseCapture = false) {
    if (!drag) return;
    const { slot, pointer } = drag;
    const button = slots[slot];
    drag = null;
    button.classList.remove('dragging', 'touch-lift');
    ghost.clear();
    clearPreview();
    if (releaseCapture && button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
  }

  slots.forEach((button, slot) => {
    button.addEventListener('click', (event) => {
      if (event.detail === 0) actions.select(slot);
    });
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || drag) return;
      actions.select(slot);
      const shape = button.querySelector('.piece');
      if (!(shape instanceof HTMLElement)) return;
      drag = {
        slot,
        pointer: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        moved: false,
        rows: Number(shape.dataset.rows),
        columns: Number(shape.dataset.columns),
      };
      button.setPointerCapture(event.pointerId);
      if (event.pointerType === 'touch') {
        button.classList.add('dragging', 'touch-lift');
        ghost.lift(shape, event);
      }
    });
    button.addEventListener('pointermove', (event) => {
      if (drag?.pointer !== event.pointerId || drag.slot !== slot) return;
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 7) drag.moved = true;
      ghost.move(event);
      if (!drag.moved) return;
      button.classList.add('dragging');
      const origin = dragOrigin(event);
      if (origin === null) clearPreview();
      ghost.snap(origin !== null && showPreview(origin));
    });
    const endDrag = (event: PointerEvent, place: boolean) => {
      if (drag?.pointer !== event.pointerId || drag.slot !== slot) return;
      const origin = place && drag.moved ? dragOrigin(event) : null;
      clearDrag();
      if (origin !== null && actions.place(origin)) learnDrag();
    };
    button.addEventListener('pointerup', (event) => endDrag(event, true));
    button.addEventListener('pointercancel', (event) => endDrag(event, false));
    button.addEventListener('lostpointercapture', (event) => endDrag(event, false));
  });

  const restart = () => {
    clearDrag(true);
    actions.restart();
    root.getElementById('settings')?.removeAttribute('open');
  };
  element(root, '#restart', HTMLButtonElement).addEventListener('click', restart);
  element(root, '#again', HTMLButtonElement).addEventListener('click', restart);

  function renderPiece(button: HTMLButtonElement, piece: Piece | null, slot: number) {
    const key = piece ? `${piece.id}-${piece.color}` : '';
    if (button.dataset.piece === key) return;
    button.dataset.piece = key;
    button.replaceChildren();
    if (!piece) return;
    const shape = root.createElement('div');
    shape.className = 'piece';
    shape.dataset.rows = String(piece.rows);
    shape.dataset.columns = String(piece.columns);
    shape.style.setProperty('--columns', String(piece.columns));
    shape.style.setProperty('--rows', String(piece.rows));
    shape.setAttribute('aria-hidden', 'true');
    for (let row = 0; row < piece.rows; row++) {
      for (let column = 0; column < piece.columns; column++) {
        const tile = root.createElement('div');
        const occupied = piece.cells.some((cell) => cell.row === row && cell.column === column);
        tile.className = occupied ? 'tile' : 'tile-empty';
        tile.dataset.color = piece.color;
        shape.append(tile);
      }
    }
    button.append(shape);
    button.setAttribute('aria-label', `ブロック${slot + 1}、${piece.cells.length}マス`);
  }

  function render(view: ViewModel) {
    clearPreview();
    board.dataset.clearTier = String(clearTier(view.clearedLines));
    for (const [index, cell] of cells.entries()) {
      const color = view.board[index];
      cell.className = 'cell';
      if (color) {
        cell.classList.add('filled');
        cell.dataset.color = color;
      } else delete cell.dataset.color;
      if (view.cleared.includes(index)) cell.classList.add('cleared');
      cell.disabled = view.finished;
      cell.setAttribute(
        'aria-label',
        `${Math.floor(index / SIZE) + 1}行${(index % SIZE) + 1}列、${color ? '配置済み' : '空き'}`,
      );
    }
    for (const [slot, button] of slots.entries()) {
      const piece = view.hand[slot];
      renderPiece(button, piece, slot);
      button.disabled = !piece || view.finished;
      button.setAttribute('aria-pressed', String(slot === view.selected && !view.finished));
      if (!piece) button.setAttribute('aria-label', `ブロック${slot + 1}、使用済み`);
    }
    element(root, '#score', HTMLElement).textContent = String(view.score);
    element(root, '#best', HTMLElement).textContent = String(view.best);
    element(root, '#lines', HTMLElement).textContent = String(view.lines);
    const combo = element(root, '#combo', HTMLElement);
    if (combo) {
      combo.textContent = view.combo ? `連鎖 ${view.combo} ×${view.multiplier}` : '連鎖 0';
    }
    const effect = element(root, '#clear-effect', HTMLElement);
    if (effect) {
      effect.hidden = true;
      effect.dataset.tier = String(clearTier(view.clearedLines));
      if (view.clearedLines) {
        effect.textContent = celebrationText(view.clearedLines, view.combo);
        effect.getBoundingClientRect();
        effect.hidden = false;
      }
    }
    element(root, '#remaining', HTMLElement).textContent =
      `${view.hand.filter(Boolean).length} / 3`;
    element(root, '#finish', HTMLElement).hidden = !view.finished;
    element(root, '#final-score', HTMLElement).textContent = String(view.score);
    element(root, '#message', HTMLElement).textContent =
      view.message || 'ブロックを選んで、盤面へ。';
  }
  return { render };
}
