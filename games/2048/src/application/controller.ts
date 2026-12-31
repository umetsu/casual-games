import type { Direction, Samples, Transfer } from '../domain/board.js';
import type { Game } from '../domain/game.js';
import { completeMove, continueGame, newGame, planMove } from '../domain/game.js';

export interface ViewModel extends Game {
  best: number;
  spawned: number | null;
  merged: readonly number[];
}
export interface ControllerDeps {
  random: () => number;
  readBest: () => number;
  writeBest: (best: number) => void;
  render: (model: ViewModel) => void;
  presentMove?: (model: ViewModel, transfers: readonly Transfer[], done: () => void) => void;
}

export function createController({
  random,
  readBest,
  writeBest,
  render,
  presentMove,
}: ControllerDeps) {
  const samples = (): Samples => [random(), random()];
  const deal = () => newGame(samples(), samples());
  const present =
    presentMove ??
    ((model, _transfers, done) => {
      render(model);
      done();
    });
  let game = deal();
  let best = readBest();
  let generation = 0;
  let busy = false;
  let pendingDirection: Direction | null = null;

  function model(spawned: number | null = null, merged: readonly number[] = []): ViewModel {
    return { ...game, best, spawned, merged };
  }

  function move(direction: Direction) {
    if (busy) {
      // Keep at most the latest buffered gesture so holding a key cannot build up a long backlog.
      pendingDirection = direction;
      return true;
    }
    const plan = planMove(game, direction);
    if (!plan) return false;
    const result = completeMove(game, plan, samples());
    game = result.game;
    if (game.score > best) {
      best = game.score;
      writeBest(best);
    }
    const token = ++generation;
    busy = true;
    present(model(result.spawned, result.merged), plan.transfers, () => {
      if (token !== generation) return;
      busy = false;
      const next = pendingDirection;
      pendingDirection = null;
      if (next !== null) move(next);
    });
    return true;
  }

  function clearPending() {
    generation++;
    busy = false;
    pendingDirection = null;
  }

  function restart() {
    clearPending();
    game = deal();
    render(model());
  }

  function keepPlaying() {
    clearPending();
    game = continueGame(game);
    render(model());
  }

  return { move, restart, keepPlaying, start: () => render(model()) };
}
