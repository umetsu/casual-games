import { element } from '../../../shared/dom.js';
import type { ViewModel, createController } from '../application/controller.js';
import { stackLayer } from '../domain/stack.js';
import { MAX_ANGLE } from '../domain/table.js';
import { createCabinet } from './cabinet.js';

function bindActivation(button: HTMLButtonElement, activate: () => void) {
  let pointer: number | null = null;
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
  const cancel = (event: PointerEvent) => {
    if (event.pointerId === pointer) pointer = null;
  };
  button.addEventListener('pointercancel', cancel);
  button.addEventListener('lostpointercapture', cancel);
  button.addEventListener('click', (event) => {
    if (event.detail === 0) activate();
  });
}

export function createView(
  root: Document,
  actions: Pick<ReturnType<typeof createController>, 'drop' | 'select' | 'restart'>,
) {
  const canvas = element(root, '#board', HTMLCanvasElement);
  const settings = element(root, '#settings', HTMLDetailsElement);
  const aim = element(root, '#aim', HTMLInputElement);
  const angleLabel = element(root, '#angle-value', HTMLOutputElement);
  const hand = element(root, '#hand', HTMLElement);
  const score = element(root, '#score', HTMLElement);
  const best = element(root, '#best', HTMLElement);
  const status = element(root, '#status', HTMLElement);
  const cabinet = createCabinet(root, canvas);
  let selected = 0;
  let pointer: { id: number; startX: number; angle: number } | null = null;

  function drop() {
    if (settings.open) {
      settings.open = false;
      return;
    }
    actions.drop(selected);
  }

  function clampAngle(angle: number) {
    return Math.min(MAX_ANGLE, Math.max(-MAX_ANGLE, angle));
  }

  function aimAt(clientX: number) {
    if (!pointer) return;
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
  const cancel = (event: PointerEvent) => {
    if (pointer?.id === event.pointerId) pointer = null;
  };
  canvas.addEventListener('pointercancel', cancel);
  canvas.addEventListener('lostpointercapture', cancel);
  aim.addEventListener('input', () => actions.select(-Number(aim.value)));
  bindActivation(element(root, '#drop', HTMLButtonElement), () => drop());
  bindActivation(element(root, '#restart', HTMLButtonElement), () => {
    settings.open = false;
    actions.restart();
  });
  bindActivation(element(root, '#again', HTMLButtonElement), actions.restart);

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

  function setText(node: Element, value: string | number) {
    const next = String(value);
    if (node.textContent !== next) node.textContent = next;
  }

  function render(model: ViewModel) {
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
    element(root, '#drop', HTMLButtonElement).disabled = model.finished || model.hand === 0;
    element(root, '#finish', HTMLElement).hidden = !model.finished;
    setText(element(root, '#final-score', HTMLElement), model.score);
    canvas.dataset.nextId = String(model.nextId);
    canvas.dataset.ready = String(model.ready);
    canvas.dataset.pusher = model.front.toFixed(2);
    canvas.dataset.angle = String(model.angle);
    canvas.dataset.bonusTotal = String(model.bonusTotal);
    const upper = model.coins.find((coin) => coin.onPusher);
    canvas.dataset.ridingY = upper ? upper.y.toFixed(2) : '';
    canvas.dataset.tableCoins = String(model.coins.length);
    canvas.dataset.stacked = String(model.coins.filter((coin) => stackLayer(coin) > 0).length);
    canvas.dataset.stackLevel = String(Math.max(0, ...model.coins.map(stackLayer)));
    canvas.dataset.incoming = String(model.incoming.length);
    canvas.dataset.falling = String(model.falling.length);
    cabinet.draw(model);
  }

  return { render };
}
