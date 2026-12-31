import { bindGameSettings } from '../../shared/game-settings.js';
import { createController } from './application/controller.js';
import { createView } from './ui/puzzle-view.js';
import { createSound } from './ui/sound.js';

const BEST_KEY = 'block-puzzle-best-v1';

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
    // The game remains playable when browser storage is unavailable.
  }
}

const sound = createSound(document);
let view: ReturnType<typeof createView>;
const controller = createController({
  random: Math.random,
  readBest,
  writeBest,
  render: (model) => view.render(model),
  sound: sound.play,
});
view = createView(document, controller);
controller.start();
bindGameSettings(document);
