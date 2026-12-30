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

test('rapid gestures wait for the animation and restart cancels a buffered move', () => {
  const presentations = [];
  let draws = 0;
  let staticView;
  const controller = createController({
    random: () => {
      draws++;
      return 0;
    },
    readBest: () => 0,
    writeBest: () => {},
    render: (model) => {
      staticView = model;
    },
    presentMove: (model, transfers, done) => presentations.push({ model, transfers, done }),
  });
  controller.start();
  controller.move('left');
  assert.equal(presentations.length, 1);
  assert.deepEqual(presentations[0].model.board.slice(0, 4), [4, 2, 0, 0]);
  assert.deepEqual(presentations[0].transfers, [
    { from: 0, to: 0, value: 2 },
    { from: 1, to: 0, value: 2 },
  ]);
  controller.move('down');
  controller.move('right');
  assert.equal(draws, 6);
  assert.equal(presentations.length, 1);
  presentations[0].done();
  assert.equal(draws, 8);
  assert.equal(presentations.length, 2);
  assert.deepEqual(presentations[1].model.board.slice(0, 4), [2, 0, 4, 2]);
  assert.equal(presentations[1].model.score, 4);
  controller.move('left');
  controller.restart();
  assert.equal(draws, 12);
  assert.equal(staticView.score, 0);
  assert.equal(staticView.best, 4);
  presentations[1].done();
  assert.equal(draws, 12);
  assert.equal(presentations.length, 2);
  assert.deepEqual(staticView.board.slice(0, 4), [2, 2, 0, 0]);
});
