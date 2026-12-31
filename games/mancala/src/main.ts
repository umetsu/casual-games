// Composition root: wire browser adapters to the application and opponent strategy.
import { createGameController } from './application/controller.js';
import { chooseOpponentMove } from './application/opponent/difficulty.js';
import { createBoardView } from './ui/board-view.js';
import { createSettingsView } from './ui/settings-view.js';
import { createSound } from './ui/sound.js';

const audio = createSound();
const board = createBoardView({
  onSelect: (pit) => controller.play(pit),
  onReset: () => controller.reset(),
});
const settings = createSettingsView({
  onMode: (mode) => controller.setMode(mode),
  onDifficulty: (difficulty) => controller.setDifficulty(difficulty),
  onSpeed: (speed) => controller.setSpeed(speed),
  onReset: () => controller.reset(),
  audio,
});

const controller = createGameController<number>({
  render: (view) => {
    board.render(view);
    settings.render(view);
  },
  audio,
  scheduler: {
    delay: (ms) => new Promise((resolve) => window.setTimeout(resolve, ms)),
    schedule: (callback, ms) => window.setTimeout(callback, ms),
    cancel: (id) => window.clearTimeout(id),
  },
  opponent: (match, difficulty) =>
    chooseOpponentMove(match, difficulty, {
      random: Math.random,
      now: () => performance.now(),
    }),
});
controller.start();
