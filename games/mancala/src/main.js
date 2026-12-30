// Composition root: wire browser adapters to the application and opponent strategy.
import { createGameController } from './application/controller.js?v=domain1';
import { chooseOpponentMove } from './application/opponent/difficulty.js?v=domain1';
import { createBoardView } from './ui/board-view.js?v=domain1';
import { createSettingsView } from './ui/settings-view.js?v=domain1';
import { createSound } from './ui/sound.js?v=domain1';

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

const controller = createGameController({
  render: (view) => {
    board.render(view);
    settings.render(view);
  },
  audio,
  scheduler: {
    delay: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
    schedule: (callback, ms) => setTimeout(callback, ms),
    cancel: (id) => clearTimeout(id),
  },
  opponent: (match, difficulty) =>
    chooseOpponentMove(match, difficulty, {
      random: Math.random,
      now: () => performance.now(),
    }),
});
controller.start();
