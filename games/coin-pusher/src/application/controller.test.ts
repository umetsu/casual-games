import { required } from '../../../shared/test-support.test-helper.js';
import type { ViewModel, SoundKind } from './controller.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { INITIAL_HAND } from '../domain/game.js';
import { createController } from './controller.js';

test('frame scheduling, real payout events, best and sound can be driven by deterministic inputs', () => {
  let view: ViewModel | null = null;
  const current = () => required(view);
  let scheduled: FrameRequestCallback | null = null;
  const nextFrame = () => required(scheduled);
  let draws = 0;
  let frames = 0;
  const sounds: SoundKind[] = [];
  const saves: number[] = [];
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
  assert.equal(current().hand, INITIAL_HAND);
  controller.select(-18);
  assert.equal(current().angle, -18);
  assert.equal(controller.drop(0), true);
  assert.equal(current().hand, INITIAL_HAND - 1);
  assert.equal(draws, 1);
  assert.equal(controller.drop(0), false);
  assert.equal(draws, 1);
  assert.deepEqual(sounds, ['drop']);
  for (let i = 0; i < 350; i++) nextFrame()((i * 1000) / 60);
  assert.ok(current().score > 0);
  assert.equal(current().hand, INITIAL_HAND - 1 + current().score);
  assert.equal(current().best, current().score);
  assert.ok(saves.length > 0);
  assert.ok(sounds.includes('payout'));
  const best = current().best;
  controller.restart();
  assert.equal(current().score, 0);
  assert.equal(current().hand, INITIAL_HAND);
  assert.equal(current().best, best);
  assert.equal(current().angle, 0);
});
