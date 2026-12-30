import { SIZE } from '../domain/board.js?v=2';
import { swipeDirection } from './swipe.js?v=1';

const SLIDE_MS = 150;
const REACTION_MS = 155;

const KEYS = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
};

function bindActivation(button, activate) {
  let activePointer = null;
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
  const cancel = (event) => {
    if (activePointer === event.pointerId) activePointer = null;
  };
  button.addEventListener('pointercancel', cancel);
  button.addEventListener('lostpointercapture', cancel);
  button.addEventListener('click', (event) => {
    if (event.detail === 0) activate();
  });
}

export function createView(root, actions, sound = () => {}) {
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
  let presentation = 0;
  let movingTiles = [];
  let animations = [];
  let reactionTimer = null;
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
    clearTimeout(reactionTimer);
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
  const cancelPointer = (event) => {
    if (pointer?.id === event.pointerId) pointer = null;
  };
  board.addEventListener('pointercancel', cancelPointer);
  board.addEventListener('lostpointercapture', cancelPointer);

  for (const button of controls) {
    bindActivation(button, () => actions.move(button.dataset.direction));
  }
  bindActivation(root.querySelector('#restart'), () => {
    actions.restart();
    root.getElementById('settings')?.removeAttribute('open');
  });
  bindActivation(root.querySelector('#again'), actions.restart);
  bindActivation(root.querySelector('#keep-playing'), actions.keepPlaying);

  function paint(view) {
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

  function render(view) {
    cancelPresentation();
    paint(view);
  }

  function presentMove(view, transfers, done) {
    cancelPresentation();
    const token = presentation;
    sound('slide');
    const reduceMotion = root.defaultView.matchMedia('(prefers-reduced-motion: reduce)').matches;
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
      tile.dataset.from = from;
      tile.dataset.to = to;
      tile.textContent = value;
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
