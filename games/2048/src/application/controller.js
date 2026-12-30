import { completeMove, continueGame, newGame, planMove } from '../domain/game.js?v=1';

export function createController({ random, readBest, writeBest, render }) {
  const samples = () => [random(), random()];
  const deal = () => newGame(samples(), samples());
  let game = deal();
  let best = readBest();

  function display(spawned = null, merged = []) {
    render({ ...game, best, spawned, merged });
  }

  function move(direction) {
    const plan = planMove(game, direction);
    if (!plan) return false;
    const result = completeMove(game, plan, samples());
    game = result.game;
    if (game.score > best) {
      best = game.score;
      writeBest(best);
    }
    display(result.spawned, result.merged);
    return true;
  }

  function restart() {
    game = deal();
    display();
  }

  function keepPlaying() {
    game = continueGame(game);
    display();
  }

  return { move, restart, keepPlaying, start: () => display() };
}
