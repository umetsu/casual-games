import { required } from '../../../shared/test-support.test-helper.js';
import type { Game } from './game.js';
import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  advanceGame,
  awardBonus,
  canDrop,
  dropCoin,
  FALL_TIME,
  INITIAL_HAND,
  newGame,
  tokenCount,
} from './game.js';
import { aimX, CYCLE, MAX_ANGLE, STEP } from './table.js';
import { stackLayer } from './stack.js';
import { BONUS_MEDALS, BONUS_X } from './bonus.js';

function advance(game: Game, seconds: number) {
  for (let i = 0; i < Math.ceil(seconds / STEP); i++) game = advanceGame(game).game;
  return game;
}

test('a legal insertion spends one virtual coin and uses the selected angle before landing', () => {
  const initial = newGame();
  const inserted = required(dropCoin(initial, -17, 0.5));
  assert.equal(initial.hand, INITIAL_HAND);
  assert.equal(inserted.hand, INITIAL_HAND - 1);
  assert.equal(inserted.score, 0);
  assert.equal(inserted.incoming.length, 1);
  assert.equal(inserted.incoming[0].x, aimX(-17));
  assert.equal(inserted.coins.length, initial.coins.length);
  assert.equal(canDrop(inserted), false);
  assert.equal(dropCoin(inserted, 2, 0.5), null);
  assert.equal(dropCoin(initial, MAX_ANGLE + 1, 0.5), null);
  assert.equal(dropCoin(initial, -MAX_ANGLE - 1, 0.5), null);
  const landed = advance(inserted, 0.35);
  assert.equal(landed.incoming.length, 0);
  assert.equal(landed.coins.length, initial.coins.length + 1);
  assert.equal(canDrop(landed), true);
  assert.equal(tokenCount(landed), tokenCount(initial));
});

test('different angles can physically push coins past the lip with different pusher timings', () => {
  const initialCount = tokenCount(newGame());
  for (const angle of [-25, -12, 0, 12, 25]) {
    for (const delay of [0, 0.5, 1.2, 2]) {
      const before = advance(newGame(), delay);
      assert.equal(before.score, 0);
      const result = advance(required(dropCoin(before, angle, 0.5)), 8);
      assert.ok(result.score > 0, 'angle ' + angle + ' phase ' + delay);
      assert.equal(result.hand, INITIAL_HAND - 1 + result.score);
      assert.equal(tokenCount(result), initialCount);
    }
  }
});

test('a coin in the collection tray is counted only once after its fall', () => {
  const game = { ...newGame(), coins: [], hand: 0, falling: [{ id: 1, x: 100, age: 0 }] };
  const early = advance(game, FALL_TIME / 2);
  assert.equal(early.score, 0);
  assert.equal(early.hand, 0);
  const paid = advance(early, FALL_TIME);
  assert.equal(paid.score, 1);
  assert.equal(paid.hand, 1);
  assert.equal(paid.falling.length, 0);
  assert.equal(advance(paid, 1).score, 1);
});

test('depleted hands allow two sweeps for recoveries and then finish without new drops', () => {
  const game = { ...newGame(), coins: [], hand: 0, lastDrop: 0 };
  const waiting = advance(game, CYCLE);
  assert.equal(waiting.finished, false);
  const finished = advance(waiting, CYCLE + 0.1);
  assert.equal(finished.finished, true);
  assert.equal(dropCoin(finished, 2, 0.5), null);
  assert.equal(advance(finished, 2), finished);
});

test('a minute of repeated insertions conserves unique tokens without deadlock', () => {
  let game = newGame();
  const count = tokenCount(game);
  let drops = 0;
  let formed = 0;
  let collapsed = 0;
  for (let i = 0; i < 3600; i++) {
    if (i % 30 === 0 && canDrop(game)) {
      game = required(dropCoin(game, [-25, -12, 0, 12, 25][drops % 5], 0.3 + (drops % 7) / 15));
      drops++;
    }
    const before = new Map(game.coins.map((coin) => [coin.id, stackLayer(coin)]));
    game = advanceGame(game).game;
    for (const coin of game.coins) {
      const layer = stackLayer(coin);
      const old = before.get(coin.id) ?? 0;
      assert.ok(layer >= 0 && layer <= 2);
      if (layer > old) formed++;
      if (layer < old) collapsed++;
    }
    assert.equal(tokenCount(game), count);
    const ids = [...game.coins, ...game.incoming, ...game.falling].map((coin) => coin.id);
    assert.equal(new Set(ids).size, ids.length);
  }
  assert.equal(drops, 120);
  assert.ok(formed > 0);
  assert.ok(collapsed > 0);
  assert.ok(game.score > 80);
  assert.ok(game.hand > 0);
  assert.equal(game.finished, false);
});

test('only a completed pocket recovery is eligible, and its bonus increases tokens once', () => {
  const initial = {
    ...newGame(),
    coins: [],
    falling: [
      { id: 0, x: BONUS_X, age: FALL_TIME - STEP / 2 },
      { id: 1, x: 30, age: FALL_TIME - STEP / 2 },
    ],
  };
  const result = advanceGame(initial);
  assert.equal(result.paid, 2);
  assert.equal(result.bonusChances, 1);
  assert.equal(advanceGame(result.game).bonusChances, 0);
  const missed = awardBonus(result.game, [0.1]);
  assert.equal(missed.game, result.game);
  const won = awardBonus(result.game, [0.09]);
  assert.equal(won.bonus, BONUS_MEDALS);
  assert.equal(won.game.score, 2 + BONUS_MEDALS);
  assert.equal(won.game.hand, INITIAL_HAND + 2 + BONUS_MEDALS);
  assert.equal(won.game.bonusTotal, BONUS_MEDALS);
  assert.equal(tokenCount(won.game), tokenCount(initial) + BONUS_MEDALS);
  assert.equal(result.game.bonusTotal, 0);
  assert.equal(newGame().bonusTotal, 0);
});
