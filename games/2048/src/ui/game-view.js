import { SIZE } from '../domain/board.js?v=1';
import { swipeDirection } from './swipe.js?v=1';

const KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

export function createView(root, actions) {
  const board = root.querySelector('#board');
  const controls = [...root.querySelectorAll('[data-direction]')];
  const cells = Array.from({ length: SIZE * SIZE }, (_, index) => {
    const cell = root.createElement('div');
    cell.className = 'cell';
    cell.dataset.index = index;
    cell.setAttribute('role', 'img');
    board.append(cell);
    return cell;
  });
  let pointer = null;

  root.addEventListener('keydown', (event) => {
    const direction = KEYS[event.key];
    if (!direction || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    actions.move(direction);
  });

  board.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    board.setPointerCapture(event.pointerId);
  });
  board.addEventListener('pointerup', (event) => {
    if (pointer?.id !== event.pointerId) return;
    const direction = swipeDirection(event.clientX - pointer.x, event.clientY - pointer.y);
    pointer = null;
    if (direction) actions.move(direction);
  });
  const cancelPointer = (event) => {
    if (pointer?.id === event.pointerId) pointer = null;
  };
  board.addEventListener('pointercancel', cancelPointer);
  board.addEventListener('lostpointercapture', cancelPointer);

  for (const button of controls) {
    button.addEventListener('click', () => actions.move(button.dataset.direction));
  }
  root.querySelector('#restart').addEventListener('click', actions.restart);
  root.querySelector('#again').addEventListener('click', actions.restart);
  root.querySelector('#keep-playing').addEventListener('click', actions.keepPlaying);

  function render(view) {
    for (const [index, cell] of cells.entries()) {
      const tile = view.board[index];
      cell.textContent = tile || '';
      cell.dataset.value = tile;
      cell.className = 'cell';
      if (tile) cell.classList.add('tile', tile > 2048 ? 'tile-super' : `tile-${tile}`);
      if (view.merged.includes(index)) cell.classList.add('merged');
      if (view.spawned === index) cell.classList.add('spawned');
      const label = `${Math.floor(index / SIZE) + 1}行${(index % SIZE) + 1}列、${tile || '空き'}`;
      cell.setAttribute('aria-label', label);
    }
    root.querySelector('#score').textContent = view.score;
    root.querySelector('#best').textContent = view.best;
    root.querySelector('#largest').textContent = Math.max(...view.board);
    const stopped = view.finished || view.celebrating;
    root.querySelector('#overlay').hidden = !stopped;
    const title = view.celebrating ? '2048 達成！' : 'おしまい！';
    root.querySelector('#overlay-title').textContent = title;
    root.querySelector('#overlay-message').textContent = view.celebrating
      ? 'さらに大きな数字を目指そう。'
      : 'もう動かせるタイルがありません。';
    root.querySelector('#final-score').textContent = view.score;
    root.querySelector('#keep-playing').hidden = !view.celebrating;
    for (const button of controls) button.disabled = stopped;
  }

  return { render };
}
