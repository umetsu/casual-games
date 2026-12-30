import { DROP_TIME, FALL_TIME } from '../domain/game.js?v=1';
import { LANES, LIP, RADIUS, WIDTH } from '../domain/table.js?v=1';

export const SCENE_WIDTH = 320;
export const SCENE_HEIGHT = 346;
const OFFSET = 10;
const TRAY_Y = 324;

function pathRound(ctx, x, y, w, h, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
}

function round(ctx, x, y, w, h, radius, color) {
  pathRound(ctx, x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

function circle(ctx, x, y, radius, color) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function createCoinSprite(root) {
  const sprite = root.createElement('canvas');
  sprite.width = sprite.height = 96;
  const ctx = sprite.getContext('2d');
  const edge = ctx.createLinearGradient(12, 12, 88, 88);
  edge.addColorStop(0, '#fff3b2');
  edge.addColorStop(0.35, '#d7a43b');
  edge.addColorStop(1, '#80501e');
  circle(ctx, 48, 52, 43, '#39281470');
  circle(ctx, 48, 48, 43, edge);
  const face = ctx.createRadialGradient(31, 21, 1, 54, 50, 45);
  face.addColorStop(0, '#fff3a7');
  face.addColorStop(0.48, '#e9bd5b');
  face.addColorStop(1, '#c78c36');
  circle(ctx, 48, 46, 38, face);
  ctx.strokeStyle = '#926423bb';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(48, 46, 31, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = '#fff7b8b0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(48, 45, 34, Math.PI * 1.07, Math.PI * 1.75);
  ctx.stroke();
  // A simple embossed diamond, not any currency or licensed icon.
  ctx.beginPath();
  ctx.moveTo(48, 25);
  ctx.lineTo(64, 46);
  ctx.lineTo(48, 67);
  ctx.lineTo(32, 46);
  ctx.closePath();
  ctx.fillStyle = '#b77f36';
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(48, 31);
  ctx.lineTo(59, 46);
  ctx.lineTo(48, 61);
  ctx.lineTo(37, 46);
  ctx.closePath();
  ctx.fillStyle = '#f4d37d';
  ctx.fill();
  return sprite;
}

export function createCabinet(root, canvas) {
  const scale = Math.min(2, root.defaultView.devicePixelRatio || 1);
  canvas.width = Math.round(SCENE_WIDTH * scale);
  canvas.height = Math.round(SCENE_HEIGHT * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(canvas.width / SCENE_WIDTH, canvas.height / SCENE_HEIGHT);
  const sprite = createCoinSprite(root);
  const reduced = root.defaultView.matchMedia('(prefers-reduced-motion: reduce)');

  function coin(x, y, size = 1, opacity = 1, tilt = 1) {
    const radius = RADIUS * size;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(x, y);
    ctx.scale(1, tilt);
    ctx.drawImage(sprite, -radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function draw(model) {
    ctx.clearRect(0, 0, SCENE_WIDTH, SCENE_HEIGHT);
    round(ctx, 0, 0, SCENE_WIDTH, SCENE_HEIGHT, 15, '#152e2c');
    const deck = ctx.createLinearGradient(0, 0, 0, LIP);
    deck.addColorStop(0, '#54766d');
    deck.addColorStop(1, '#8d9877');
    round(ctx, OFFSET, OFFSET, WIDTH, LIP, 9, deck);

    // Fixed brass rails and front collection slot.
    round(ctx, 3, 9, 8, LIP + 7, 4, '#b3a36a');
    round(ctx, SCENE_WIDTH - 11, 9, 8, LIP + 7, 4, '#b3a36a');
    round(ctx, 12, LIP + OFFSET - 1, WIDTH - 4, 39, 9, '#0c2120');
    round(ctx, 24, TRAY_Y - 13, 272, 22, 6, '#233e34');
    round(ctx, 12, LIP + OFFSET - 3, WIDTH - 4, 5, 2, '#e4d092');

    // The visible moving plate is exactly aligned with the solid physics edge.
    const plate = ctx.createLinearGradient(0, OFFSET, 0, OFFSET + model.front);
    plate.addColorStop(0, '#345c56');
    plate.addColorStop(1, '#6c9990');
    round(ctx, OFFSET, OFFSET, WIDTH, model.front, 4, plate);
    for (let y = OFFSET + 8; y < OFFSET + model.front - 6; y += 9) {
      round(ctx, OFFSET + 6, y, WIDTH - 12, 1, 0.5, '#b5d2b944');
    }
    round(ctx, OFFSET + 2, OFFSET + model.front - 7, WIDTH - 4, 7, 2, '#b8d5c6');
    ctx.fillStyle = '#edf3d9';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('押し板', SCENE_WIDTH / 2, OFFSET + model.front - 12);

    for (const [lane, x] of LANES.entries()) {
      const active = lane === model.lane;
      circle(ctx, x + OFFSET, 15, active ? 7 : 5, active ? '#ffe29d' : '#97b2a0');
      ctx.beginPath();
      ctx.moveTo(x + OFFSET, 22);
      ctx.lineTo(x + OFFSET - 4, 18);
      ctx.lineTo(x + OFFSET + 4, 18);
      ctx.closePath();
      ctx.fillStyle = active ? '#ffe29d' : '#97b2a0';
      ctx.fill();
    }

    for (const item of model.coins) coin(item.x + OFFSET, item.y + OFFSET);
    for (const item of model.incoming) {
      const progress = Math.min(1, item.age / DROP_TIME);
      const y = 7 + (model.front + RADIUS + 5) * progress;
      coin(item.x + OFFSET, y, reduced.matches ? 1 : 1.32 - 0.32 * progress);
    }
    for (const item of model.falling) {
      const progress = Math.min(1, item.age / FALL_TIME);
      const y = LIP + OFFSET + (TRAY_Y - LIP - OFFSET) * progress;
      const tilt = reduced.matches ? 1 : 0.55 + 0.45 * Math.abs(Math.cos(progress * Math.PI));
      coin(item.x + OFFSET, y, 1 - 0.2 * progress, 1 - progress * 0.45, tilt);
    }
    ctx.fillStyle = model.recentPaid ? '#ffe3a4' : '#a6bcb0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(
      model.recentPaid ? '+' + model.recentPaid + ' 枚' : '回収トレー',
      SCENE_WIDTH / 2,
      333,
    );
  }

  return { draw };
}
