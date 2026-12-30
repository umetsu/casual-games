import { advanceGame, canDrop, dropCoin, newGame } from '../domain/game.js?v=1';
import { LANES, pusherFront, STEP } from '../domain/table.js?v=1';

export function createController({ random, readBest, writeBest, render, playSound, requestFrame }) {
  let game = newGame();
  let best = readBest();
  let lane = 2;
  let recentPaid = 0;
  let lastPaid = -10;
  let lastSound = -10;
  let frameHandle = null;
  let lastTime = null;
  let accumulator = 0;

  function display() {
    render({
      ...game,
      best,
      lane,
      front: pusherFront(game.time),
      ready: canDrop(game),
      recentPaid: game.time - lastPaid < 1.2 ? recentPaid : 0,
    });
  }

  function schedule() {
    if (frameHandle === null && !game.finished) frameHandle = requestFrame(frame);
  }

  function frame(timestamp) {
    frameHandle = null;
    if (lastTime === null) lastTime = timestamp;
    // Do not fast-forward all the physics if the tab was in the background.
    accumulator += Math.min(0.1, Math.max(0, (timestamp - lastTime) / 1000));
    lastTime = timestamp;
    let paid = 0;
    while (accumulator >= STEP && !game.finished) {
      const result = advanceGame(game);
      game = result.game;
      paid += result.paid;
      accumulator -= STEP;
    }
    if (paid) {
      recentPaid = game.time - lastPaid < 0.35 ? recentPaid + paid : paid;
      lastPaid = game.time;
      if (game.time - lastSound >= 0.18) {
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

  function select(next) {
    if (!Number.isInteger(next) || next < 0 || next >= LANES.length) return;
    lane = next;
    display();
  }

  function drop(next = lane) {
    if (!Number.isInteger(next) || next < 0 || next >= LANES.length) return false;
    lane = next;
    if (!canDrop(game)) {
      display();
      return false;
    }
    const updated = dropCoin(game, lane, random());
    game = updated;
    playSound('drop');
    display();
    return true;
  }

  function restart() {
    game = newGame();
    lane = 2;
    lastPaid = lastSound = -10;
    recentPaid = 0;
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
