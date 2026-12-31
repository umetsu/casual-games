import { required } from '../../../shared/test-support.test-helper.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createSession,
  changeMode,
  changeDifficulty,
  changeSpeed,
  resetSession,
  prepareMove,
  presentEvent,
  commitMove,
  toViewModel,
} from './session.js';
test('only human legal pits are enabled and frames do not change committed match', () => {
  const s = createSession();
  const view = toViewModel(s);
  assert.equal(view.phase, 'ready');
  assert.equal(view.cells.filter((x) => x.enabled).length, 6);
  const plan = prepareMove(s, 2);
  assert.ok(plan);
  const during = presentEvent(s, plan, plan.events[0]);
  assert.equal(during.match, s.match);
  assert.equal(toViewModel(during).phase, 'animating');
  assert.equal(toViewModel(during).cells.filter((x) => x.enabled).length, 0);
  const next = commitMove(during, plan);
  assert.equal(required(next.match.last).extra, true);
  assert.equal(s.match.board[6], 0);
  assert.equal(next.match.board[6], 1);
});
test('CPU turns are gated and changing/resetting mode preserves selected settings', () => {
  let s = changeSpeed(changeDifficulty(createSession(), 'hard'), 'fast');
  const plan = prepareMove(s, 0);
  s = commitMove(s, required(plan));
  assert.equal(toViewModel(s).phase, 'thinking');
  assert.equal(prepareMove(s, 7), null);
  assert.ok(prepareMove(s, 7, 'computer'));
  s = changeMode(s, 'local');
  assert.equal(toViewModel(s).phase, 'ready');
  assert.equal(s.difficulty, 'hard');
  assert.equal(s.speed, 'fast');
  assert.equal(resetSession(s).match.board[6], 0);
});
