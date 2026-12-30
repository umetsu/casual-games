import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createController } from './controller.js';

test('controller remembers best, selects another piece and replenishes exactly when needed', () => {
  let draws = 0;
  let view;
  const writes = [];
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
  assert.equal(view.selected, 2);
  assert.equal(controller.place(0), true);
  assert.equal(view.selected, 0);
  assert.equal(view.hand[2], null);
  assert.equal(controller.place(0), false);
  assert.equal(view.score, 1);
  assert.equal(controller.preview(0).valid, false);
  assert.equal(controller.preview(1).valid, true);
  assert.equal(controller.place(1), true);
  assert.equal(draws, 6);
  assert.equal(controller.place(2), true);
  assert.equal(draws, 12);
  assert.deepEqual(writes, [3]);
  assert.equal(view.hand.filter(Boolean).length, 3);
  assert.equal(view.best, 3);
  controller.restart();
  assert.equal(draws, 18);
  assert.equal(view.score, 0);
  assert.equal(view.best, 3);
});

test('sound follows actual placement outcomes and the view carries the combo', () => {
  let view;
  const sounds = [];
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
  assert.equal(view.clearedLines, 1);
  assert.equal(view.combo, 1);
  assert.equal(view.multiplier, 1);
  controller.place(8);
  assert.deepEqual(sounds.at(-1), { kind: 'place' });
  assert.equal(view.combo, 0);
  controller.place(8);
  assert.deepEqual(sounds.at(-1), { kind: 'invalid' });
});
