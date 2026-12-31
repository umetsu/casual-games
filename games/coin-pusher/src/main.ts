import { bindGameSettings } from '../../shared/game-settings.js';
import { createController } from './application/controller.js';
import { createView } from './ui/game-view.js';
import { createSound } from './ui/sound.js';

const BEST_KEY = 'coin-pusher-best-v1';

function readBest() {
  try {
    const score = Number(localStorage.getItem(BEST_KEY));
    return Number.isSafeInteger(score) && score >= 0 ? score : 0;
  } catch {
    return 0;
  }
}

function writeBest(score: number) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Play is possible without storage.
  }
}

const sound = createSound(document);
let view: ReturnType<typeof createView>;
const controller = createController({
  random: Math.random,
  readBest,
  writeBest,
  render: (model) => view.render(model),
  playSound: sound.play,
  requestFrame: requestAnimationFrame.bind(window),
});
view = createView(document, controller);
bindGameSettings(document);
controller.start();
