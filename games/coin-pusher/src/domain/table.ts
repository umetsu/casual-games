import { landingLayer, MAX_STACK_LAYER, placeOnStack, stackLayer, supportAt } from './stack.js';

export interface Coin {
  id: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  layer?: 1 | 2;
  onPusher?: boolean;
}
export interface IncomingPosition {
  id: number;
  x: number;
  vx: number;
}

export const WIDTH = 300;
export const LIP = 286;
export const RADIUS = 11;
export const CYCLE = 2.8;
export const STEP = 1 / 60;
export const MAX_ANGLE = 25;
export const LAUNCH_X = WIDTH / 2;
export const LAUNCH_Y = LIP + 20;
export const DROP_Y = 60;

const MIN_X = RADIUS;
const MAX_X = WIDTH - RADIUS;
const DIAMETER = RADIUS * 2;
const PASSES = 7;
const PUSHER_SLIDE = 16;

export function pusherFront(time: number) {
  return 34 + (58 * (1 - Math.cos((2 * Math.PI * (time % CYCLE)) / CYCLE))) / 2;
}

export function seedTable() {
  const coins: Coin[] = [];
  for (let row = 0; row < 10; row++) {
    const start = row % 2 ? 24 : 13;
    for (let x = start; x <= MAX_X; x += 22.15) {
      coins.push({ id: coins.length, x, y: 112 + row * 19.3, vx: 0, vy: 0 });
    }
  }
  // Small staggered piles are visible from the start without changing the base deck.
  const bases = coins.slice();
  for (let row = 1; row <= 7; row += 2) {
    const band = bases.filter((coin) => Math.round((coin.y - 112) / 19.3) === row);
    for (let col = 1; col < band.length - 1; col += 3) {
      const base = band[col];
      const offset = col % 2 ? 5 : -5;
      const middle: Coin = {
        id: coins.length,
        x: base.x + offset,
        y: base.y - 4,
        vx: 0,
        vy: 0,
        layer: 1,
      };
      coins.push(middle);
      if ((row + col) % 4 === 2) {
        coins.push({
          ...middle,
          id: coins.length,
          x: middle.x - offset * 1.6,
          y: middle.y - 3,
          layer: 2,
        });
      }
    }
  }
  return coins.sort((a, b) => stackLayer(a) - stackLayer(b));
}

export function aimX(angle: number) {
  return LAUNCH_X + Math.tan((angle * Math.PI) / 180) * (LAUNCH_Y - DROP_Y);
}

export function aimAngle(x: number) {
  const angle = (Math.atan((x - LAUNCH_X) / (LAUNCH_Y - DROP_Y)) * 180) / Math.PI;
  return Math.round(Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle)));
}

export function validAngle(angle: number) {
  return Number.isInteger(angle) && Math.abs(angle) <= MAX_ANGLE;
}

export function dropLandingY(front: number) {
  return front >= DROP_Y + RADIUS ? DROP_Y : Math.max(DROP_Y, front + RADIUS + 2);
}

export function landedCoin(
  incoming: IncomingPosition,
  front: number,
  coins: readonly Coin[] = [],
): Coin {
  const onPusher = front >= DROP_Y + RADIUS;
  const coin: Coin = {
    id: incoming.id,
    x: incoming.x,
    y: dropLandingY(front),
    vx: incoming.vx,
    vy: onPusher ? 0 : 90,
    ...(onPusher ? { onPusher: true } : {}),
  };
  return placeOnStack(
    coin,
    coins.filter((item) => Boolean(item.onPusher) === onPusher),
    RADIUS,
  );
}

function constrainRails(coin: Coin) {
  if (coin.x < MIN_X) {
    coin.x = MIN_X;
    coin.vx = Math.max(0, coin.vx);
  } else if (coin.x > MAX_X) {
    coin.x = MAX_X;
    coin.vx = Math.min(0, coin.vx);
  }
}

function constrainDeck(coin: Coin, front: number, speed: number) {
  constrainRails(coin);
  const behindPusher = front + RADIUS - coin.y;
  if (behindPusher > 0) {
    coin.y += behindPusher;
    coin.vy = Math.max(coin.vy, speed, 0);
  }
}

function separate(a: Coin, b: Coin) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= DIAMETER || Math.abs(dy) >= DIAMETER) return;
  const squared = dx * dx + dy * dy;
  if (squared >= DIAMETER * DIAMETER) return;
  const distance = Math.sqrt(squared);
  const nx = distance > 0.001 ? dx / distance : 0;
  const ny = distance > 0.001 ? dy / distance : 1;
  const correction = (DIAMETER - distance) / 2;
  a.x -= nx * correction;
  a.y -= ny * correction;
  b.x += nx * correction;
  b.y += ny * correction;
  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing < 0) {
    const impulse = -closing * 0.53;
    a.vx -= nx * impulse;
    a.vy -= ny * impulse;
    b.vx += nx * impulse;
    b.vy += ny * impulse;
  }
}

function constrainPusher(coin: Coin) {
  constrainRails(coin);
  if (coin.y < RADIUS) {
    coin.y = RADIUS;
    coin.vy = Math.max(0, coin.vy);
  }
}

function resolveCollisions(coins: Coin[], constrain: (coin: Coin) => void) {
  for (let pass = 0; pass < PASSES; pass++) {
    for (let i = 0; i < coins.length; i++) {
      const a = coins[i];
      constrain(a);
      for (let j = i + 1; j < coins.length; j++) separate(a, coins[j]);
    }
  }
  for (const coin of coins) constrain(coin);
}

// Resolve each height independently. A moving support carries only part of its
// upper coin's displacement, so a large shove or missing support lets it slide off.
function settleSurface(
  coins: Coin[],
  previous: ReadonlyMap<number, Coin>,
  constrain: (coin: Coin) => void,
  commonTravel = 0,
) {
  const layers = Array.from({ length: MAX_STACK_LAYER + 1 }, (): Coin[] => []);
  const oldLayers = Array.from({ length: MAX_STACK_LAYER + 1 }, (): Coin[] => []);
  for (const coin of coins) {
    layers[stackLayer(coin)].push(coin);
    const old = previous.get(coin.id);
    if (old && Boolean(old.onPusher) === Boolean(coin.onPusher)) {
      oldLayers[stackLayer(old)].push(old);
    }
  }
  resolveCollisions(layers[0], constrain);
  for (let layer = 1; layer <= MAX_STACK_LAYER; layer++) {
    const supports = new Map(layers[layer - 1].map((coin) => [coin.id, coin]));
    for (const coin of layers[layer]) {
      const old = previous.get(coin.id);
      if (!old || Boolean(old.onPusher) !== Boolean(coin.onPusher)) continue;
      const prior = supportAt(oldLayers[layer - 1], old, RADIUS);
      const moved = prior && supports.get(prior.id);
      if (prior && moved) {
        coin.x += 0.68 * (moved.x - prior.x);
        coin.y += 0.68 * (moved.y - prior.y - commonTravel);
      }
    }
    resolveCollisions(layers[layer], constrain);
    const standing = [];
    const touched = new Set<number>();
    for (const coin of layers[layer]) {
      if (supportAt(layers[layer - 1], coin, RADIUS)) {
        standing.push(coin);
        continue;
      }
      // Fall to the highest layer that still has support, then resolve that collision.
      const lower = layers.slice(0, layer).flat();
      const nextLayer = landingLayer(coin, lower, RADIUS, layer - 1);
      if (nextLayer === 0) delete coin.layer;
      else coin.layer = nextLayer;
      coin.vy = Math.max(coin.vy, 12);
      layers[nextLayer].push(coin);
      touched.add(nextLayer);
    }
    layers[layer] = standing;
    for (const changed of touched) resolveCollisions(layers[changed], constrain);
  }
  return layers.flat();
}

/** Upper coins ride the moving surface; lower coins collide with its solid edge. */
export function advanceTable(coins: readonly Coin[], oldTime: number, dt = STEP) {
  const front = pusherFront(oldTime + dt);
  const travel = front - pusherFront(oldTime);
  const speed = travel / dt;
  const damping = Math.exp(-3.5 * dt);
  const upper = [];
  const lower = [];
  const previous = new Map(coins.map((coin) => [coin.id, coin]));
  for (const coin of coins) {
    const next = {
      ...coin,
      x: coin.x + coin.vx * dt,
      y: coin.y + coin.vy * dt,
      vx: coin.vx * damping,
      vy: coin.vy * damping,
    };
    if (coin.onPusher) {
      // Velocity on the raised surface is relative to the plate.
      next.y += travel + PUSHER_SLIDE * dt;
      upper.push(next);
    } else {
      lower.push(next);
    }
  }

  const riding = [];
  for (const coin of settleSurface(upper, previous, constrainPusher, travel + PUSHER_SLIDE * dt)) {
    if (coin.y >= front) {
      // The centre has slipped past the raised edge, onto the lower deck.
      delete coin.onPusher;
      coin.y = front + RADIUS + 2;
      coin.vy = Math.max(90, speed + coin.vy + PUSHER_SLIDE);
      delete coin.layer;
      lower.push(placeOnStack(coin, lower, RADIUS));
    } else {
      riding.push(coin);
    }
  }

  const settled = settleSurface(lower, previous, (coin) => constrainDeck(coin, front, speed));
  const onTable = [...riding];
  const escaped = [];
  for (const coin of settled) {
    if (coin.y >= LIP) escaped.push(coin);
    else onTable.push(coin);
  }
  return { coins: onTable, escaped };
}
