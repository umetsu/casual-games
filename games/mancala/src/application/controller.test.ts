import { required } from '../../../shared/test-support.test-helper.js';
import type { ViewModel, Difficulty } from './session.js';
import type { Scheduler } from './controller.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createGameController } from './controller.js';

function harness({ hold = false } = {}) {
  const views: ViewModel[] = [];
  const sounds: string[] = [];
  const tasks = new Map<number, { fn: () => void | Promise<boolean>; ms: number }>();
  const delays: (() => void)[] = [];
  const choices: Difficulty[] = [];
  let nextId = 0;
  const scheduler: Scheduler<number> = {
    delay: () => (hold ? new Promise<void>((resolve) => delays.push(resolve)) : Promise.resolve()),
    schedule: (fn, ms) => {
      const id = ++nextId;
      tasks.set(id, { fn, ms });
      return id;
    },
    cancel: (id) => tasks.delete(id),
  };
  const controller = createGameController({
    render: (view) => views.push(view),
    audio: { unlock: () => sounds.push('unlock'), sound: (kind) => sounds.push(kind) },
    scheduler,
    opponent: (match, difficulty) => {
      choices.push(difficulty);
      return match.board.findIndex((n, i) => i >= 7 && i <= 12 && n > 0);
    },
  });
  controller.start();
  return { controller, views, sounds, tasks, delays, choices };
}
test('controller renders one frame per event and sounds, then preserves extra turn', async () => {
  const h = harness();
  assert.equal(await h.controller.play(2), true);
  assert.deepEqual(h.sounds, ['unlock', 'pickup', 'sow', 'sow', 'sow', 'sow']);
  assert.equal(h.views.filter((v) => v.phase === 'animating').length, 5);
  assert.equal(required(h.views.at(-1)).scores[0], 1);
  assert.equal(h.tasks.size, 0);
});
test('opponent strategy is injected and chosen using current difficulty', async () => {
  const h = harness();
  await h.controller.play(0);
  assert.equal(required(h.views.at(-1)).phase, 'thinking');
  assert.equal(h.tasks.size, 1);
  h.controller.setDifficulty('hard');
  await [...h.tasks.values()][0].fn();
  assert.deepEqual(h.choices, ['hard']);
  assert.ok(h.views.some((v) => v.phase === 'animating' && v.currentPlayer === 1));
});
test('reset while animating cancels stale completion and keeps original board', async () => {
  const h = harness({ hold: true });
  const pending = h.controller.play(0);
  assert.equal(required(h.views.at(-1)).phase, 'animating');
  h.controller.reset();
  required(h.delays.shift())();
  assert.equal(await pending, false);
  assert.equal(required(h.views.at(-1)).phase, 'ready');
  assert.deepEqual(required(h.views.at(-1)).scores, [0, 0]);
  assert.equal(h.controller.getSession().match.board[0], 4);
  assert.equal(h.tasks.size, 0);
});
test('mode change cancels a queued computer turn', async () => {
  const h = harness();
  await h.controller.play(0);
  const stale = [...h.tasks.values()][0].fn;
  h.controller.setMode('local');
  assert.equal(h.tasks.size, 0);
  await stale();
  assert.deepEqual(h.choices, []);
  assert.equal(required(h.views.at(-1)).mode, 'local');
});
