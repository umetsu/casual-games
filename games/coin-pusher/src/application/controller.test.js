import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_HAND } from '../domain/game.js';
import { createController } from './controller.js';

test('frame scheduling, real payout events, best and sound can be driven by deterministic inputs', () => {
  let view;
  let scheduled;
  let draws = 0;
  let frames = 0;
  const sounds = [];
  const saves = [];
  const controller = createController({
    random: () => {
      draws++;
      return 0.5;
    },
    readBest: () => 0,
    writeBest: (value) => saves.push(value),
    render: (value) => {
      view = value;
    },
    playSound: (kind) => sounds.push(kind),
    requestFrame: (fn) => {
      scheduled = fn;
      return ++frames;
    },
  });
  controller.start();
  assert.equal(view.hand, INITIAL_HAND);
  controller.select(-18);
  assert.equal(view.angle, -18);
  assert.equal(controller.drop(0), true);
  assert.equal(view.hand, INITIAL_HAND - 1);
  assert.equal(draws, 1);
  assert.equal(controller.drop(0), false);
  assert.equal(draws, 1);
  assert.deepEqual(sounds, ['drop']);
  for (let i = 0; i < 350; i++) scheduled((i * 1000) / 60);
  assert.ok(view.score > 0);
  assert.equal(view.hand, INITIAL_HAND - 1 + view.score);
  assert.equal(view.best, view.score);
  assert.ok(saves.length > 0);
  assert.ok(sounds.includes('payout'));
  const best = view.best;
  controller.restart();
  assert.equal(view.score, 0);
  assert.equal(view.hand, INITIAL_HAND);
  assert.equal(view.best, best);
  assert.equal(view.angle, 0);
});
