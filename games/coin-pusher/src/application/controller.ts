import { advanceGame, awardBonus, canDrop, dropCoin, newGame } from '../domain/game.js';
import { pusherFront, STEP, validAngle } from '../domain/table.js';

import type { Game } from '../domain/game.js';
export type SoundKind = 'drop' | 'payout' | 'jackpot';
export interface ViewModel extends Game {
  best: number;
  angle: number;
  front: number;
  ready: boolean;
  recentPaid: number;
  recentBonus: number;
}
export interface ControllerDeps {
  random: () => number;
  readBest: () => number;
  writeBest: (best: number) => void;
  render: (model: ViewModel) => void;
  playSound: (kind: SoundKind) => void;
  requestFrame: (callback: FrameRequestCallback) => number;
}
export function createController({
  random,
  readBest,
  writeBest,
  render,
  playSound,
  requestFrame,
}: ControllerDeps) {
  let game = newGame();
  let best = readBest();
  let angle = 0;
  let recentPaid = 0;
  let lastPaid = -10;
  let recentBonus = 0;
  let lastBonus = -10;
  let lastSound = -10;
  let frameHandle: number | null = null;
  let lastTime: number | null = null;
  let accumulator = 0;

  function display() {
    render({
      ...game,
      best,
      angle,
      front: pusherFront(game.time),
      ready: canDrop(game),
      recentPaid: game.time - lastPaid < 1.2 ? recentPaid : 0,
      recentBonus: game.time - lastBonus < 3 ? recentBonus : 0,
    });
  }

  function schedule() {
    if (frameHandle === null && !game.finished) frameHandle = requestFrame(frame);
  }

  function frame(timestamp: number) {
    frameHandle = null;
    if (lastTime === null) lastTime = timestamp;
    // Do not fast-forward all the physics if the tab was in the background.
    accumulator += Math.min(0.1, Math.max(0, (timestamp - lastTime) / 1000));
    lastTime = timestamp;
    let paid = 0;
    let bonus = 0;
    while (accumulator >= STEP && !game.finished) {
      const result = advanceGame(game);
      const samples = Array.from({ length: result.bonusChances }, () => random());
      const awarded = awardBonus(result.game, samples);
      game = awarded.game;
      paid += result.paid;
      bonus += awarded.bonus;
      accumulator -= STEP;
    }
    if (bonus) {
      recentBonus = game.time - lastBonus < 3 ? recentBonus + bonus : bonus;
      lastBonus = game.time;
      playSound('jackpot');
    }
    if (paid) {
      recentPaid = game.time - lastPaid < 0.35 ? recentPaid + paid : paid;
      lastPaid = game.time;
      if (!bonus && game.time - lastSound >= 0.18) {
        playSound('payout');
        lastSound = game.time;
      }
      if (game.score > best) {
        best = game.score;
        writeBest(best);
      }
    }
    display();
    schedule();
  }

  function select(next: number) {
    if (!validAngle(next)) return;
    angle = next;
    display();
  }

  function drop(next = angle) {
    if (!validAngle(next)) return false;
    angle = next;
    if (!canDrop(game)) {
      display();
      return false;
    }
    const updated = dropCoin(game, angle, random());
    if (!updated) return false;
    game = updated;
    playSound('drop');
    display();
    return true;
  }

  function restart() {
    game = newGame();
    angle = 0;
    lastPaid = lastSound = lastBonus = -10;
    recentPaid = recentBonus = 0;
    lastTime = null;
    accumulator = 0;
    display();
    schedule();
  }

  function start() {
    display();
    schedule();
  }

  return { start, select, drop, restart };
}
