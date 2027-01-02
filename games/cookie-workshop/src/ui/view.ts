import { element } from '../../../shared/dom.js';
import {
  canBuy,
  equipment,
  level,
  MAX_LEVEL,
  price,
  production,
  tapPower,
  type Equipment,
  type Workshop,
} from '../domain/workshop.js';

import { appearanceFor } from './cookie-appearance.js';
import type { SoundEffect } from './sound.js';

const formatter = new Intl.NumberFormat('ja-JP', { notation: 'compact', maximumFractionDigits: 1 });
function number(value: number): string {
  return value < 10000 ? value.toLocaleString('ja-JP') : formatter.format(value);
}

type Actions = {
  tap: () => Promise<boolean>;
  purchase: (item: Equipment) => Promise<boolean>;
  restart: () => Promise<boolean>;
};

export function createView(root: Document, actions: Actions, play: (kind: SoundEffect) => void) {
  const cookies = element(root, '#cookies', HTMLElement);
  const baked = element(root, '#baked', HTMLElement);
  const rate = element(root, '#rate', HTMLElement);
  const power = element(root, '#power', HTMLElement);
  const offline = element(root, '#offline', HTMLElement);
  const crumbs = element(root, '#crumbs', HTMLElement);
  const cookie = element(root, '.cookie', HTMLElement);
  const cookieName = element(root, '#cookie-name', HTMLElement);
  let powerValue = 1;
  let previousBaked: number | undefined;
  const items = equipment.map((item) => {
    const button = root.createElement('button');
    button.className = 'upgrade';
    button.type = 'button';
    button.disabled = true;
    button.dataset.equipment = item.id;
    const icon = root.createElement('span');
    icon.className = 'upgrade-icon';
    icon.textContent = item.icon;
    icon.setAttribute('aria-hidden', 'true');
    const description = root.createElement('span');
    const name = root.createElement('span');
    name.className = 'upgrade-name';
    name.textContent = item.name;
    const effect = root.createElement('span');
    effect.className = 'upgrade-effect';
    effect.textContent = item.rate ? '毎秒 +' + item.rate : 'タップ +' + item.tap;
    description.append(name, effect);
    const details = root.createElement('span');
    const cost = root.createElement('span');
    cost.className = 'upgrade-cost';
    const count = root.createElement('span');
    count.className = 'upgrade-level';
    details.append(cost, count);
    button.append(icon, description, details);
    element(root, '#equipment', HTMLElement).append(button);
    button.addEventListener('click', async () => {
      if (await actions.purchase(item)) play('purchase');
    });
    return { item, button, cost, count };
  });
  element(root, '#bake', HTMLButtonElement).addEventListener('click', () => {
    const gain = root.createElement('span');
    gain.className = 'gain';
    gain.textContent = '+' + number(powerValue);
    crumbs.append(gain);
    while (crumbs.childElementCount > 8) crumbs.firstElementChild?.remove();
    setTimeout(() => gain.remove(), 650);
    void actions.tap();
    play('tap');
  });
  element(root, '#restart', HTMLButtonElement).addEventListener('click', () => {
    if (root.defaultView?.confirm('クッキーと強化をリセットしますか？')) {
      void actions.restart();
      crumbs.replaceChildren();
    }
  });
  function render(workshop: Workshop, bonus: number) {
    element(root, '#bake', HTMLButtonElement).disabled = false;
    element(root, '#restart', HTMLButtonElement).disabled = false;
    cookies.textContent = number(workshop.cookies);
    cookies.title = workshop.cookies.toLocaleString('ja-JP');
    baked.textContent = number(workshop.baked);
    const appearance = appearanceFor(workshop.baked);
    if (cookie.dataset.appearance !== appearance.id) {
      cookie.dataset.appearance = appearance.id;
      cookieName.textContent = appearance.name;
      // 復元・リセット時ではなく、プレイ中に累計が増えて種類が変わった時だけ鳴らす。
      if (previousBaked !== undefined && workshop.baked > previousBaked) play('appearance');
    }
    previousBaked = workshop.baked;
    rate.textContent = number(production(workshop));
    powerValue = tapPower(workshop);
    power.textContent = '+' + number(powerValue);
    offline.hidden = bonus <= 0;
    offline.textContent = bonus > 0 ? 'おかえり！ 放置中に +' + number(bonus) + ' 枚' : '';
    for (const { item, button, cost, count } of items) {
      const current = level(workshop, item);
      button.disabled = !canBuy(workshop, item);
      cost.textContent = current === MAX_LEVEL ? '最大' : '🍪 ' + number(price(workshop, item));
      cost.title = price(workshop, item).toLocaleString('ja-JP');
      count.textContent = 'Lv. ' + current;
    }
  }
  return { render };
}
