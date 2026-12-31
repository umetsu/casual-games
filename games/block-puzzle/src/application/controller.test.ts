import { required } from '../../../shared/test-support.test-helper.js';
import type { ViewModel, SoundEvent } from './controller.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createController } from './controller.js';

test('controller remembers best, selects another piece and replenishes exactly when needed', () => {
  let draws = 0;
  let view: ViewModel | null = null;
  const current = () => required(view);
  const writes: number[] = [];
  const controller = createController({
    random: () => {
      draws++;
      return 0;
    },
    render: (value) => {
      view = value;
    },
    readBest: () => 2,
    writeBest: (best) => writes.push(best),
  });
  controller.start();
  assert.equal(draws, 6);
  controller.select(2);
  assert.equal(current().selected, 2);
  assert.equal(controller.place(0), true);
  assert.equal(current().selected, 0);
  assert.equal(current().hand[2], null);
  assert.equal(controller.place(0), false);
  assert.equal(current().score, 1);
  assert.equal(controller.preview(0).valid, false);
  assert.equal(controller.preview(1).valid, true);
  assert.equal(controller.place(1), true);
  assert.equal(draws, 6);
  assert.equal(controller.place(2), true);
  assert.equal(draws, 12);
  assert.deepEqual(writes, [3]);
  assert.equal(current().hand.filter(Boolean).length, 3);
  assert.equal(current().best, 3);
  controller.restart();
  assert.equal(draws, 18);
  assert.equal(current().score, 0);
  assert.equal(current().best, 3);
});

test('sound follows actual placement outcomes and the view carries the combo', () => {
  let view: ViewModel | null = null;
  const current = () => required(view);
  const sounds: SoundEvent[] = [];
  const controller = createController({
    random: () => 0,
    readBest: () => 0,
    writeBest: () => {},
    render: (value) => {
      view = value;
    },
    sound: (value) => sounds.push(value),
  });
  controller.start();
  for (let i = 0; i < 8; i++) controller.place(i);
  assert.deepEqual(sounds.at(-1), { kind: 'clear', lines: 1, combo: 1 });
  assert.equal(current().clearedLines, 1);
  assert.equal(current().combo, 1);
  assert.equal(current().multiplier, 1);
  controller.place(8);
  assert.deepEqual(sounds.at(-1), { kind: 'place' });
  assert.equal(current().combo, 0);
  controller.place(8);
  assert.deepEqual(sounds.at(-1), { kind: 'invalid' });
});
