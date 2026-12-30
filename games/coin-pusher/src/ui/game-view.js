import { LANES } from '../domain/table.js?v=1';
import { createCabinet, SCENE_WIDTH } from './cabinet.js?v=1';

function bindActivation(button, activate) {
  let pointer = null;
  button.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer !== null) return;
    pointer = event.pointerId;
    button.setPointerCapture(pointer);
  });
  button.addEventListener('pointerup', (event) => {
    if (pointer !== event.pointerId) return;
    pointer = null;
    const rect = button.getBoundingClientRect();
    if (
      event.clientX >= rect.left &&
      event.clientX <= rect.right &&
      event.clientY >= rect.top &&
      event.clientY <= rect.bottom
    )
      activate();
  });
  const cancel = (event) => {
    if (event.pointerId === pointer) pointer = null;
  };
  button.addEventListener('pointercancel', cancel);
  button.addEventListener('lostpointercapture', cancel);
  button.addEventListener('click', (event) => {
    if (event.detail === 0) activate();
  });
}

export function createView(root, actions) {
  const canvas = root.querySelector('#board');
  const settings = root.querySelector('#settings');
  const lanes = [...root.querySelectorAll('[data-lane]')];
  const hand = root.querySelector('#hand');
  const score = root.querySelector('#score');
  const best = root.querySelector('#best');
  const status = root.querySelector('#status');
  const cabinet = createCabinet(root, canvas);
  let selected = 2;
  let pointer = null;

  function drop(lane = selected) {
    if (settings.open) {
      settings.open = false;
      return;
    }
    actions.drop(lane);
  }

  function laneAt(clientX) {
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * SCENE_WIDTH - 10;
    let nearest = 0;
    for (let lane = 1; lane < LANES.length; lane++) {
      if (Math.abs(x - LANES[lane]) < Math.abs(x - LANES[nearest])) nearest = lane;
    }
    return nearest;
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer) return;
    pointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    canvas.setPointerCapture(pointer.id);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (pointer?.id !== event.pointerId) return;
    const travel = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
    pointer = null;
    if (travel < 24) drop(laneAt(event.clientX));
  });
  const cancel = (event) => {
    if (pointer?.id === event.pointerId) pointer = null;
  };
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);
  for (const button of lanes) bindActivation(button, () => drop(Number(button.dataset.lane)));
  bindActivation(root.querySelector('#drop'), () => drop());
  bindActivation(root.querySelector('#restart'), () => {
    settings.open = false;
    actions.restart();
  });
  bindActivation(root.querySelector('#again'), actions.restart);

  root.addEventListener('keydown', (event) => {
    if (settings.open || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const offset = event.key === 'ArrowLeft' ? -1 : 1;
      actions.select(Math.min(LANES.length - 1, Math.max(0, selected + offset)));
    }
    if (
      (event.key === ' ' || event.key === 'Enter') &&
      (event.target === canvas || event.target === root.body)
    ) {
      event.preventDefault();
      drop();
    }
  });

  function setText(node, value) {
    const next = String(value);
    if (node.textContent !== next) node.textContent = next;
  }

  function render(model) {
    selected = model.lane;
    setText(hand, model.hand);
    setText(score, model.score);
    setText(best, model.best);
    setText(
      status,
      model.recentPaid
        ? '+' + model.recentPaid + '枚 回収！'
        : model.hand
          ? '投入位置を選ぼう'
          : '最後の回収を待っています…',
    );
    for (const button of lanes) {
      button.setAttribute('aria-pressed', String(Number(button.dataset.lane) === selected));
      button.disabled = model.finished || model.hand === 0;
    }
    root.querySelector('#drop').disabled = model.finished || model.hand === 0;
    root.querySelector('#finish').hidden = !model.finished;
    setText(root.querySelector('#final-score'), model.score);
    canvas.dataset.nextId = model.nextId;
    canvas.dataset.ready = String(model.ready);
    canvas.dataset.pusher = model.front.toFixed(2);
    canvas.dataset.tableCoins = model.coins.length;
    canvas.dataset.incoming = model.incoming.length;
    canvas.dataset.falling = model.falling.length;
    cabinet.draw(model);
  }

  return { render };
}
