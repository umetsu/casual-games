import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createController } from './controller.js';

test('random samples are consumed only after valid moves and best survives restart', () => {
  let draws = 0;
  let view;
  const saved = [];
  const controller = createController({
    random: () => {
      draws++;
      return 0;
    },
    render: (model) => {
      view = model;
    },
    readBest: () => 2,
    writeBest: (best) => saved.push(best),
  });
  controller.start();
  assert.equal(draws, 4);
  assert.equal(controller.move('up'), false);
  assert.equal(draws, 4);
  assert.equal(controller.move('left'), true);
  assert.equal(draws, 6);
  assert.equal(view.score, 4);
  assert.equal(view.best, 4);
  assert.deepEqual(saved, [4]);
  assert.equal(view.spawned, 1);
  assert.deepEqual(view.merged, [0]);
  controller.restart();
  assert.equal(draws, 10);
  assert.equal(view.score, 0);
  assert.equal(view.best, 4);
  assert.equal(view.board.filter(Boolean).length, 2);
});
