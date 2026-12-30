export const WIDTH = 300;
export const LIP = 286;
export const RADIUS = 11;
export const CYCLE = 2.8;
export const STEP = 1 / 60;
export const LANES = [36, 93, 150, 207, 264];

const MIN_X = RADIUS;
const MAX_X = WIDTH - RADIUS;
const DIAMETER = RADIUS * 2;
const PASSES = 7;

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

export function landedCoin(incoming, front) {
  return { id: incoming.id, x: incoming.x, y: front + RADIUS + 2, vx: incoming.vx, vy: 90 };
}

function constrain(coin, front, speed) {
  if (coin.x < MIN_X) {
    coin.x = MIN_X;
    coin.vx = Math.max(0, coin.vx);
  } else if (coin.x > MAX_X) {
    coin.x = MAX_X;
    coin.vx = Math.min(0, coin.vx);
  }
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

/** Pure fixed-step circle collisions, driven by a moving solid pusher edge. */
export function advanceTable(coins, oldTime, dt = STEP) {
  const front = pusherFront(oldTime + dt);
  const speed = (front - pusherFront(oldTime)) / dt;
  const damping = Math.exp(-3.5 * dt);
  const next = coins.map((coin) => ({
    ...coin,
    x: coin.x + coin.vx * dt,
    y: coin.y + coin.vy * dt,
    vx: coin.vx * damping,
    vy: coin.vy * damping,
  }));
  for (let pass = 0; pass < PASSES; pass++) {
    for (let i = 0; i < next.length; i++) {
      const a = next[i];
      constrain(a, front, speed);
      for (let j = i + 1; j < next.length; j++) separate(a, next[j]);
    }
  }
  const onTable = [];
  const escaped = [];
  for (const coin of next) {
    constrain(coin, front, speed);
    if (coin.y >= LIP) escaped.push(coin);
    else onTable.push(coin);
  }
  return { coins: onTable, escaped };
}
