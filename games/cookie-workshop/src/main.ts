import { bindGameSettings } from '../../shared/game-settings.js';
import { createController } from './application/controller.js';
import { SAVE_KEY, type Save } from './application/save.js';
import { createSound } from './ui/sound.js';
import { createView } from './ui/view.js';

function read() {
  try {
    return localStorage.getItem(SAVE_KEY);
  } catch {
    return null;
  }
}

function write(save: Save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // 保存できない端末でも現在のゲームは続けられる。
  }
}

const sound = createSound(document);
let view: ReturnType<typeof createView>;
const controller = createController({
  now: Date.now,
  read,
  write,
  render: (workshop, offline) => view.render(workshop, offline),
});
view = createView(document, controller, sound.play);
controller.start();
setInterval(() => controller.tick(), 1000);
document.addEventListener('visibilitychange', () => controller.tick());
window.addEventListener('pagehide', () => controller.tick());
bindGameSettings(document);
