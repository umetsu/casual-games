import { SIZE } from '../domain/board.js?v=1';
import { celebrationText, clearTier } from './celebration.js?v=1';

export function createView(root, actions) {
  const board = root.querySelector('#board');
  const hand = root.querySelector('#hand');
  const slots = [...hand.querySelectorAll('button')];
  const cells = Array.from({ length: SIZE * SIZE }, (_, index) => {
    const cell = root.createElement('button');
    cell.type = 'button';
    cell.className = 'cell';
    cell.dataset.index = index;
    cell.tabIndex = index === 0 ? 0 : -1;
    board.append(cell);
    return cell;
  });

  let drag = null;

  function clearPreview() {
    for (const cell of cells) {
      cell.classList.remove('preview-valid', 'preview-invalid');
      if (!cell.classList.contains('filled')) delete cell.dataset.color;
    }
  }

  function showPreview(origin) {
    clearPreview();
    const { valid, cells: footprint, color } = actions.preview(origin);
    for (const index of footprint) {
      const cell = cells[index];
      cell.classList.add(valid ? 'preview-valid' : 'preview-invalid');
      if (valid) cell.dataset.color = color;
    }
  }

  function originAt(x, y) {
    const node = root.elementFromPoint(x, y)?.closest('.cell');
    return node && board.contains(node) ? Number(node.dataset.index) : null;
  }

  function dragOrigin(event) {
    if (event.pointerType !== 'touch') return originAt(event.clientX, event.clientY);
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
      const offsets = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -SIZE, ArrowDown: SIZE };
      if (!(event.key in offsets)) return;
      event.preventDefault();
      const next = origin + offsets[event.key];
      if (next >= 0 && next < cells.length) {
        cell.tabIndex = -1;
        cells[next].tabIndex = 0;
        cells[next].focus();
      }
    });
  }
  board.addEventListener('pointerleave', clearPreview);
  board.addEventListener('focusout', (event) => {
    if (!board.contains(event.relatedTarget)) clearPreview();
  });

  slots.forEach((button, slot) => {
    button.addEventListener('click', (event) => {
      if (event.detail === 0) actions.select(slot);
    });
    button.addEventListener('pointerdown', (event) => {
      if (event.button !== 0 || drag) return;
      actions.select(slot);
      const shape = button.querySelector('.piece');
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
    });
    button.addEventListener('pointermove', (event) => {
      if (drag?.pointer !== event.pointerId || drag.slot !== slot) return;
      if (Math.hypot(event.clientX - drag.x, event.clientY - drag.y) > 7) drag.moved = true;
      if (!drag.moved) return;
      button.classList.add('dragging');
      const origin = dragOrigin(event);
      if (origin === null) clearPreview();
      else showPreview(origin);
    });
    const endDrag = (event, place) => {
      if (drag?.pointer !== event.pointerId || drag.slot !== slot) return;
      const origin = place && drag.moved ? dragOrigin(event) : null;
      drag = null;
      button.classList.remove('dragging');
      clearPreview();
      if (origin !== null) actions.place(origin);
    };
    button.addEventListener('pointerup', (event) => endDrag(event, true));
    button.addEventListener('pointercancel', (event) => endDrag(event, false));
    button.addEventListener('lostpointercapture', (event) => endDrag(event, false));
  });

  root.querySelector('#restart').addEventListener('click', actions.restart);
  root.querySelector('#again').addEventListener('click', actions.restart);

  function renderPiece(button, piece, slot) {
    const key = piece ? `${piece.id}-${piece.color}` : '';
    if (button.dataset.piece === key) return;
    button.dataset.piece = key;
    button.replaceChildren();
    if (!piece) return;
    const shape = root.createElement('div');
    shape.className = 'piece';
    shape.dataset.rows = piece.rows;
    shape.dataset.columns = piece.columns;
    shape.style.setProperty('--columns', piece.columns);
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

  function render(view) {
    clearPreview();
    board.dataset.clearTier = clearTier(view.clearedLines);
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
    root.querySelector('#score').textContent = view.score;
    root.querySelector('#best').textContent = view.best;
    root.querySelector('#lines').textContent = view.lines;
    const combo = root.querySelector('#combo');
    if (combo) {
      combo.textContent = view.combo ? `連鎖 ${view.combo} ×${view.multiplier}` : '連鎖 0';
    }
    const effect = root.querySelector('#clear-effect');
    if (effect) {
      effect.hidden = true;
      effect.dataset.tier = clearTier(view.clearedLines);
      if (view.clearedLines) {
        effect.textContent = celebrationText(view.clearedLines, view.combo);
        effect.getBoundingClientRect();
        effect.hidden = false;
      }
    }
    root.querySelector('#remaining').textContent = `${view.hand.filter(Boolean).length} / 3`;
    root.querySelector('#finish').hidden = !view.finished;
    root.querySelector('#final-score').textContent = view.score;
    root.querySelector('#message').textContent = view.message || 'ブロックを選んで、盤面へ。';
  }
  return { render };
}
