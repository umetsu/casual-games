import { createController } from './application/controller.js?v=1';
import { createView } from './ui/game-view.js?v=1';

const BEST_KEY = '2048-best-v1';

function readBest() {
  try {
    const score = Number(localStorage.getItem(BEST_KEY));
    return Number.isSafeInteger(score) && score >= 0 ? score : 0;
  } catch {
    return 0;
  }
}

function writeBest(score) {
  try {
    localStorage.setItem(BEST_KEY, String(score));
  } catch {
    // Storage isn't required to play.
  }
}

let view;
const controller = createController({
  random: Math.random,
  readBest,
  writeBest,
  render: (model) => view.render(model),
});
view = createView(document, controller);
controller.start();
