import { stackLayer } from '../domain/stack.js?v=1';
import { MAX_ANGLE } from '../domain/table.js?v=3';
import { createCabinet } from './cabinet.js?v=4';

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
  const aim = root.querySelector('#aim');
  const angleLabel = root.querySelector('#angle-value');
  const hand = root.querySelector('#hand');
  const score = root.querySelector('#score');
  const best = root.querySelector('#best');
  const status = root.querySelector('#status');
  const cabinet = createCabinet(root, canvas);
  let selected = 0;
  let pointer = null;

  function drop() {
    if (settings.open) {
      settings.open = false;
      return;
    }
    actions.drop(selected);
  }

  function clampAngle(angle) {
    return Math.min(MAX_ANGLE, Math.max(-MAX_ANGLE, angle));
  }

  function aimAt(clientX) {
    const width = canvas.getBoundingClientRect().width;
    const rotation = Math.round(((clientX - pointer.startX) / width) * 2 * MAX_ANGLE);
    // The handle rotates around the pivot, opposite the muzzle.
    actions.select(clampAngle(pointer.angle - rotation));
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (event.button !== 0 || pointer !== null || settings.open || aim.disabled) return;
    pointer = { id: event.pointerId, startX: event.clientX, angle: selected };
    canvas.setPointerCapture(pointer.id);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (pointer?.id === event.pointerId) aimAt(event.clientX);
  });
  canvas.addEventListener('pointerup', (event) => {
    if (pointer?.id !== event.pointerId) return;
    aimAt(event.clientX);
    pointer = null;
  });
  const cancel = (event) => {
    if (pointer?.id === event.pointerId) pointer = null;
  };
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);
  aim.addEventListener('input', () => actions.select(-Number(aim.value)));
  bindActivation(root.querySelector('#drop'), () => drop());
  bindActivation(root.querySelector('#restart'), () => {
    settings.open = false;
    actions.restart();
  });
  bindActivation(root.querySelector('#again'), actions.restart);

  root.addEventListener('keydown', (event) => {
    if (settings.open || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.target === aim) return;
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      event.preventDefault();
      const offset = event.key === 'ArrowLeft' ? 5 : -5;
      actions.select(clampAngle(selected + offset));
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
    selected = model.angle;
    aim.value = String(-selected);
    aim.setAttribute(
      'aria-valuetext',
      (selected > 0 ? '右' : selected < 0 ? '左' : '中央') + Math.abs(selected) + '度',
    );
    setText(angleLabel, (selected > 0 ? '+' : '') + selected + '°');
    setText(hand, model.hand);
    setText(score, model.score);
    setText(best, model.best);
    setText(
      status,
      model.recentBonus
        ? '★ JACKPOT +' + model.recentBonus + '枚！'
        : model.recentPaid
          ? '+' + model.recentPaid + '枚 回収！'
          : model.hand
            ? 'ドラッグで狙いを調整'
            : '最後の回収を待っています…',
    );
    status.classList.toggle('jackpot', model.recentBonus > 0);
    aim.disabled = model.finished || model.hand === 0;
    root.querySelector('#drop').disabled = model.finished || model.hand === 0;
    root.querySelector('#finish').hidden = !model.finished;
    setText(root.querySelector('#final-score'), model.score);
    canvas.dataset.nextId = model.nextId;
    canvas.dataset.ready = String(model.ready);
    canvas.dataset.pusher = model.front.toFixed(2);
    canvas.dataset.angle = model.angle;
    canvas.dataset.bonusTotal = model.bonusTotal;
    const upper = model.coins.find((coin) => coin.onPusher);
    canvas.dataset.ridingY = upper ? upper.y.toFixed(2) : '';
    canvas.dataset.tableCoins = model.coins.length;
    canvas.dataset.stacked = model.coins.filter((coin) => stackLayer(coin) > 0).length;
    canvas.dataset.stackLevel = Math.max(0, ...model.coins.map(stackLayer));
    canvas.dataset.incoming = model.incoming.length;
    canvas.dataset.falling = model.falling.length;
    cabinet.draw(model);
  }

  return { render };
}
