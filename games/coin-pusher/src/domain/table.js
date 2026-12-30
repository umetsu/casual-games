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

export function pusherFront(time) {
  return 34 + (58 * (1 - Math.cos((2 * Math.PI * (time % CYCLE)) / CYCLE))) / 2;
}

export function seedTable() {
  const coins = [];
  for (let row = 0; row < 10; row++) {
    const start = row % 2 ? 24 : 13;
    for (let x = start; x <= MAX_X; x += 22.15) {
      coins.push({ id: coins.length, x, y: 112 + row * 19.3, vx: 0, vy: 0 });
    }
  }
  return coins;
}

export function aimX(angle) {
  return LAUNCH_X + Math.tan((angle * Math.PI) / 180) * (LAUNCH_Y - DROP_Y);
}

export function aimAngle(x) {
  const angle = (Math.atan((x - LAUNCH_X) / (LAUNCH_Y - DROP_Y)) * 180) / Math.PI;
  return Math.round(Math.max(-MAX_ANGLE, Math.min(MAX_ANGLE, angle)));
}

export function validAngle(angle) {
  return Number.isInteger(angle) && Math.abs(angle) <= MAX_ANGLE;
}

export function dropLandingY(front) {
  return front >= DROP_Y + RADIUS ? DROP_Y : Math.max(DROP_Y, front + RADIUS + 2);
}

export function landedCoin(incoming, front) {
  const onPusher = front >= DROP_Y + RADIUS;
  return {
    id: incoming.id,
    x: incoming.x,
    y: dropLandingY(front),
    vx: incoming.vx,
    vy: onPusher ? 0 : 90,
    ...(onPusher ? { onPusher: true } : {}),
  };
}

function constrainRails(coin) {
  if (coin.x < MIN_X) {
    coin.x = MIN_X;
    coin.vx = Math.max(0, coin.vx);
  } else if (coin.x > MAX_X) {
    coin.x = MAX_X;
    coin.vx = Math.min(0, coin.vx);
  }
}

function constrainDeck(coin, front, speed) {
  constrainRails(coin);
  const behindPusher = front + RADIUS - coin.y;
  if (behindPusher > 0) {
    coin.y += behindPusher;
    coin.vy = Math.max(coin.vy, speed, 0);
  }
}

function separate(a, b) {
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

function constrainPusher(coin) {
  constrainRails(coin);
  if (coin.y < RADIUS) {
    coin.y = RADIUS;
    coin.vy = Math.max(0, coin.vy);
  }
}

function resolveCollisions(coins, constrain) {
  for (let pass = 0; pass < PASSES; pass++) {
    for (let i = 0; i < coins.length; i++) {
      const a = coins[i];
      constrain(a);
      for (let j = i + 1; j < coins.length; j++) separate(a, coins[j]);
    }
  }
  for (const coin of coins) constrain(coin);
}

/** Upper coins ride the moving surface; lower coins collide with its solid edge. */
export function advanceTable(coins, oldTime, dt = STEP) {
  const front = pusherFront(oldTime + dt);
  const travel = front - pusherFront(oldTime);
  const speed = travel / dt;
  const damping = Math.exp(-3.5 * dt);
  const upper = [];
  const lower = [];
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

  resolveCollisions(upper, constrainPusher);
  const riding = [];
  for (const coin of upper) {
    if (coin.y >= front) {
      // The centre has slipped past the raised edge, onto the lower deck.
      delete coin.onPusher;
      coin.y = front + RADIUS + 2;
      coin.vy = Math.max(90, speed + coin.vy + PUSHER_SLIDE);
      lower.push(coin);
    } else {
      riding.push(coin);
    }
  }

  resolveCollisions(lower, (coin) => constrainDeck(coin, front, speed));
  const onTable = [...riding];
  const escaped = [];
  for (const coin of lower) {
    if (coin.y >= LIP) escaped.push(coin);
    else onTable.push(coin);
  }
  return { coins: onTable, escaped };
}
