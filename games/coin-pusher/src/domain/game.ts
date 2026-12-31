import { bonusMedals, isBonusPocket } from './bonus.js';
import {
  advanceTable,
  aimX,
  CYCLE,
  landedCoin,
  pusherFront,
  seedTable,
  STEP,
  validAngle,
} from './table.js';

import type { Coin, IncomingPosition } from './table.js';
export interface IncomingCoin extends IncomingPosition {
  age: number;
}
export interface FallingCoin {
  id: number;
  x: number;
  age: number;
}
export interface Game {
  coins: readonly Coin[];
  incoming: readonly IncomingCoin[];
  falling: readonly FallingCoin[];
  hand: number;
  score: number;
  bonusTotal: number;
  nextId: number;
  time: number;
  nextDrop: number;
  lastDrop: number;
  finished: boolean;
}
export const INITIAL_HAND = 25;
export const DROP_TIME = 0.27;
export const FALL_TIME = 0.38;
const DROP_INTERVAL = 0.16;

export function newGame(): Game {
  const coins = seedTable();
  return {
    coins,
    incoming: [],
    falling: [],
    hand: INITIAL_HAND,
    score: 0,
    bonusTotal: 0,
    nextId: coins.length,
    time: 0,
    nextDrop: 0,
    lastDrop: 0,
    finished: false,
  };
}

export function canDrop(game: Game) {
  return !game.finished && game.hand > 0 && game.time >= game.nextDrop;
}

export function dropCoin(game: Game, angle: number, sample: number): Game | null {
  if (!canDrop(game) || !validAngle(angle)) return null;
  const offset = (sample - 0.5) * 4;
  const incoming = {
    id: game.nextId,
    x: aimX(angle) + offset,
    vx: angle * 0.4 + offset * 3,
    age: 0,
  };
  return {
    ...game,
    incoming: [...game.incoming, incoming],
    hand: game.hand - 1,
    nextId: game.nextId + 1,
    nextDrop: game.time + DROP_INTERVAL,
    lastDrop: game.time,
  };
}

export function advanceGame(game: Game, dt = STEP) {
  if (game.finished) return { game, paid: 0, landed: 0, bonusChances: 0 };
  const time = game.time + dt;
  const incoming = [];
  const landed: Coin[] = [];
  for (const entry of game.incoming) {
    const next = { ...entry, age: entry.age + dt };
    if (next.age >= DROP_TIME) {
      landed.push(landedCoin(next, pusherFront(time), [...game.coins, ...landed]));
    } else incoming.push(next);
  }
  const table = advanceTable([...game.coins, ...landed], game.time, dt);
  const falling = [];
  let paid = 0;
  let bonusChances = 0;
  for (const coin of game.falling) {
    const next = { ...coin, age: coin.age + dt };
    if (next.age >= FALL_TIME) {
      paid++;
      if (isBonusPocket(next.x)) bonusChances++;
    } else falling.push(next);
  }
  for (const coin of table.escaped) falling.push({ id: coin.id, x: coin.x, age: 0 });

  const hand = game.hand + paid;
  const finished =
    hand === 0 && incoming.length === 0 && falling.length === 0 && time - game.lastDrop > 2 * CYCLE;
  return {
    game: {
      ...game,
      time,
      hand,
      score: game.score + paid,
      coins: table.coins,
      incoming,
      falling,
      finished,
    },
    paid,
    bonusChances,
    landed: landed.length,
  };
}

export function awardBonus(game: Game, samples: readonly number[]) {
  const bonus = bonusMedals(samples);
  if (!bonus) return { game, bonus };
  return {
    game: {
      ...game,
      hand: game.hand + bonus,
      score: game.score + bonus,
      bonusTotal: game.bonusTotal + bonus,
    },
    bonus,
  };
}

export function tokenCount(game: Game) {
  return game.hand + game.coins.length + game.incoming.length + game.falling.length;
}
