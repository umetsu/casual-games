import { element, elements, browserWindow } from '../../../shared/dom.js';
import type { Direction, Transfer } from '../domain/board.js';
import { isDirection } from '../domain/board.js';
import type { ViewModel, createController } from '../application/controller.js';
import { SIZE } from '../domain/board.js';
import { swipeDirection } from './swipe.js';

const SLIDE_MS = 150;
const REACTION_MS = 155;

const KEYS: Partial<Record<string, Direction>> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

function bindActivation(button: HTMLButtonElement, activate: () => void) {
  let activePointer: number | null = null;
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || activePointer !== null) return;
    activePointer = event.pointerId;
    button.setPointerCapture(event.pointerId);
  });
  button.addEventListener('pointerup', (event) => {
    if (activePointer !== event.pointerId) return;
    activePointer = null;
    const bounds = button.getBoundingClientRect();
    const inside =
      event.clientX >= bounds.left &&
      event.clientX <= bounds.right &&
      event.clientY >= bounds.top &&
      event.clientY <= bounds.bottom;
    if (inside) activate();
  });
  const cancel = (event: PointerEvent) => {
    if (activePointer === event.pointerId) activePointer = null;
  };
  button.addEventListener('pointercancel', cancel);
  button.addEventListener('lostpointercapture', cancel);
  button.addEventListener('click', (event) => {
    if (event.detail === 0) activate();
  });
}

export function createView(
  root: Document,
  actions: Pick<ReturnType<typeof createController>, 'move' | 'restart' | 'keepPlaying'>,
  sound: (kind: 'slide' | 'merge') => void = () => {},
) {
  const board = element(root, '#board', HTMLElement);
  const controls = [...elements(root, '[data-direction]', HTMLButtonElement)];
  const cells = Array.from({ length: SIZE * SIZE }, (_, index) => {
    const cell = root.createElement('div');
    cell.className = 'cell';
    cell.dataset.index = String(index);
    cell.setAttribute('role', 'img');
    board.append(cell);
    return cell;
  });
  let pointer: { id: number; x: number; y: number } | null = null;
  let presentation = 0;
  let movingTiles: HTMLDivElement[] = [];
  let animations: Animation[] = [];
  let reactionTimer: ReturnType<typeof setTimeout> | null = null;
  const motionLayer = root.createElement('div');
  motionLayer.className = 'motion-layer';
  motionLayer.setAttribute('aria-hidden', 'true');
  board.append(motionLayer);

  function removeMotion() {
    for (const animation of animations) animation.cancel();
    animations = [];
    for (const tile of movingTiles) tile.remove();
    movingTiles = [];
    board.classList.remove('sliding');
  }

  function cancelPresentation() {
    presentation++;
    if (reactionTimer !== null) clearTimeout(reactionTimer);
    reactionTimer = null;
    removeMotion();
  }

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
  const cancelPointer = (event: PointerEvent) => {
    if (pointer?.id === event.pointerId) pointer = null;
  };
  board.addEventListener('pointercancel', cancelPointer);
  board.addEventListener('lostpointercapture', cancelPointer);

  for (const button of controls) {
    bindActivation(button, () => {
      if (isDirection(button.dataset.direction)) actions.move(button.dataset.direction);
    });
  }
  bindActivation(element(root, '#restart', HTMLButtonElement), () => {
    actions.restart();
    root.getElementById('settings')?.removeAttribute('open');
  });
  bindActivation(element(root, '#again', HTMLButtonElement), actions.restart);
  bindActivation(element(root, '#keep-playing', HTMLButtonElement), actions.keepPlaying);

  function paint(view: ViewModel) {
    for (const [index, cell] of cells.entries()) {
      const tile = view.board[index];
      cell.textContent = String(tile || '');
      cell.dataset.value = String(tile);
      cell.className = 'cell';
      if (tile) cell.classList.add('tile', tile > 2048 ? 'tile-super' : `tile-${tile}`);
      if (view.merged.includes(index)) cell.classList.add('merged');
      if (view.spawned === index) cell.classList.add('spawned');
      const label = `${Math.floor(index / SIZE) + 1}行${(index % SIZE) + 1}列、${tile || '空き'}`;
      cell.setAttribute('aria-label', label);
    }
    element(root, '#score', HTMLElement).textContent = String(view.score);
    element(root, '#best', HTMLElement).textContent = String(view.best);
    element(root, '#largest', HTMLElement).textContent = String(Math.max(...view.board));
    const stopped = view.finished || view.celebrating;
    element(root, '#overlay', HTMLElement).hidden = !stopped;
    const title = view.celebrating ? '2048 達成！' : 'おしまい！';
    element(root, '#overlay-title', HTMLElement).textContent = title;
    element(root, '#overlay-message', HTMLElement).textContent = view.celebrating
      ? 'さらに大きな数字を目指そう。'
      : 'もう動かせるタイルがありません。';
    element(root, '#final-score', HTMLElement).textContent = String(view.score);
    element(root, '#keep-playing', HTMLButtonElement).hidden = !view.celebrating;
    for (const button of controls) button.disabled = stopped;
  }

  function render(view: ViewModel) {
    cancelPresentation();
    paint(view);
  }

  function presentMove(view: ViewModel, transfers: readonly Transfer[], done: () => void) {
    cancelPresentation();
    const token = presentation;
    sound('slide');
    const reduceMotion = browserWindow(root).matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduceMotion || typeof cells[0].animate !== 'function') {
      paint(view);
      if (view.merged.length) sound('merge');
      done();
      return;
    }

    for (const cell of cells) cell.classList.remove('merged', 'spawned');
    const bounds = board.getBoundingClientRect();
    const positions = cells.map((cell) => cell.getBoundingClientRect());
    for (const { from, to, value } of transfers) {
      const source = positions[from];
      const target = positions[to];
      const tile = root.createElement('div');
      tile.className = `motion-tile tile ${value > 2048 ? 'tile-super' : `tile-${value}`}`;
      tile.dataset.from = String(from);
      tile.dataset.to = String(to);
      tile.textContent = String(value);
      Object.assign(tile.style, {
        left: `${source.left - bounds.left}px`,
        top: `${source.top - bounds.top}px`,
        width: `${source.width}px`,
        height: `${source.height}px`,
      });
      motionLayer.append(tile);
      movingTiles.push(tile);
      const dx = target.left - source.left;
      const dy = target.top - source.top;
      animations.push(
        tile.animate(
          [{ transform: 'translate(0px, 0px)' }, { transform: `translate(${dx}px, ${dy}px)` }],
          { duration: SLIDE_MS, easing: 'cubic-bezier(0.2, 0.65, 0.25, 1)', fill: 'forwards' },
        ),
      );
    }
    board.classList.add('sliding');
    Promise.allSettled(animations.map((animation) => animation.finished)).then(() => {
      if (token !== presentation) return;
      removeMotion();
      paint(view);
      if (view.merged.length) sound('merge');
      // Finish the merge/new-tile reaction before starting the next buffered gesture.
      reactionTimer = setTimeout(() => {
        if (token !== presentation) return;
        reactionTimer = null;
        done();
      }, REACTION_MS);
    });
  }

  return { render, presentMove };
}
