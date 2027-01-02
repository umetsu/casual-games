import { bindGameSettings } from '../../shared/game-settings.js';
import { createController } from './application/controller.js';
import { SAVE_KEY } from './application/save.js';
import { createSaveStore } from './application/save-store.js';
import { createSound } from './ui/sound.js';
import { createView } from './ui/view.js';
import { element } from '../../shared/dom.js';

const status = element(document, '#save-status', HTMLElement);
const store = createSaveStore({
  now: Date.now,
  read: () => localStorage.getItem(SAVE_KEY),
  write: (save) => localStorage.setItem(SAVE_KEY, JSON.stringify(save)),
  // 同一オリジンのすべてのタブで同じロック名を使う。
  exclusive: navigator.locks
    ? (operation) => navigator.locks.request(SAVE_KEY, operation)
    : undefined,
  onUnavailable: () => {
    status.hidden = false;
    status.textContent = '自動保存できません。このタブを閉じると今回の進捗は失われます。';
  },
});
const sound = createSound(document);
let view: ReturnType<typeof createView>;
const controller = createController({
  store,
  render: (workshop, offline) => view.render(workshop, offline),
});
view = createView(document, controller, sound.play);
await controller.start();
setInterval(() => void controller.tick(), 1000);
document.addEventListener('visibilitychange', () => void controller.tick());
bindGameSettings(document);
