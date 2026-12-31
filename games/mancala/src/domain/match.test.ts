import { required } from '../../../shared/test-support.test-helper.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { countStones } from './board.js';
import { createMatch, legalMoves, playMove } from './match.js';
test('landing in own store grants extra turn without mutating original match', () => {
  const s = createMatch();
  const t = playMove(s, 2).match;
  assert.equal(t.board[6], 1);
  assert.equal(t.turn, 0);
  assert.equal(required(t.last).extra, true);
  assert.equal(s.board[2], 4);
});
test('other moves pass the turn and cannot select opponent pits', () => {
  const s = createMatch();
  const t = playMove(s, 0).match;
  assert.equal(t.turn, 1);
  assert.throws(() => playMove(s, 7));
});
test('end of match overrides extra turn; all remaining stones collected', () => {
  const s = { ...createMatch(), board: [0, 0, 0, 0, 0, 1, 23, 1, 1, 1, 1, 1, 1, 18] };
  const { match: t, events } = playMove(s, 5, { record: true });
  assert.equal(t.over, true);
  assert.equal(t.winner, -1);
  assert.equal(required(t.last).extra, false);
  assert.equal(t.board[6], 24);
  assert.equal(t.board[13], 24);
  assert.deepEqual(legalMoves(t), []);
  assert.equal(required(events.at(-1)).kind, 'sweep');
  assert.throws(() => playMove(t, 7));
});
test('simulated games conserve 48 stones and terminate', () => {
  let seed = 91;
  for (let n = 0; n < 150; n++) {
    let match = createMatch(),
      turns = 0;
    while (!match.over && turns++ < 1000) {
      const choices = legalMoves(match);
      seed = (seed * 1664525 + 1013904223) >>> 0;
      match = playMove(match, choices[seed % choices.length]).match;
      assert.equal(countStones(match.board), 48);
      assert.ok(match.board.every((x) => Number.isInteger(x) && x >= 0));
    }
    assert.ok(match.over);
    assert.equal(match.board[6] + match.board[13], 48);
  }
});
