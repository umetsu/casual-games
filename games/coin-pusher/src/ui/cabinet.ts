import { browserWindow } from '../../../shared/dom.js';
import type { ViewModel } from '../application/controller.js';
import type { Coin } from '../domain/table.js';
import { BONUS_RADIUS, BONUS_X } from '../domain/bonus.js';
import { DROP_TIME, FALL_TIME } from '../domain/game.js';
import {
  aimX,
  DROP_Y,
  dropLandingY,
  LAUNCH_X,
  LAUNCH_Y,
  LIP,
  RADIUS,
  WIDTH,
} from '../domain/table.js';

import { stackLayer } from '../domain/stack.js';

export const SCENE_WIDTH = 320;
export const SCENE_HEIGHT = 346;
const OFFSET = 10;
const TRAY_Y = 324;

function pathRound(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
}

function round(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  color: string | CanvasGradient,
) {
  pathRound(ctx, x, y, w, h, radius);
  ctx.fillStyle = color;
  ctx.fill();
}

function circle(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  color: string | CanvasGradient,
) {
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}

function createCoinSprite(root: Document) {
  const sprite = root.createElement('canvas');
  sprite.width = sprite.height = 96;
  const ctx = sprite.getContext('2d');
  if (!ctx) throw new Error('Canvas context unavailable');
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

export function createCabinet(root: Document, canvas: HTMLCanvasElement) {
  const scale = Math.min(2, browserWindow(root).devicePixelRatio || 1);
  canvas.width = Math.round(SCENE_WIDTH * scale);
  canvas.height = Math.round(SCENE_HEIGHT * scale);
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas context unavailable');
  const ctx = context;
  ctx.scale(canvas.width / SCENE_WIDTH, canvas.height / SCENE_HEIGHT);
  const sprite = createCoinSprite(root);
  const reduced = browserWindow(root).matchMedia('(prefers-reduced-motion: reduce)');
  let heights = new Map<number, number>();
  let lastTime = 0;

  function coin(x: number, y: number, size = 1, opacity = 1, tilt = 1) {
    const radius = RADIUS * size;
    ctx.save();
    ctx.globalAlpha = opacity;
    ctx.translate(x, y);
    ctx.scale(1, tilt);
    ctx.drawImage(sprite, -radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }

  function draw(model: ViewModel) {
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
    for (let y = OFFSET + model.front - 16; y > OFFSET + 2; y -= 9) {
      round(ctx, OFFSET + 6, y, WIDTH - 12, 1, 0.5, '#b5d2b944');
    }
    round(ctx, OFFSET + 2, OFFSET + model.front - 7, WIDTH - 4, 7, 2, '#b8d5c6');
    round(ctx, OFFSET + 2, OFFSET + model.front, WIDTH - 4, 4, 1, '#254640');
    ctx.fillStyle = '#edf3d9';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('押し板', SCENE_WIDTH / 2, OFFSET + model.front - 12);

    // Paint each surface in height order; a falling stack eases down to its new layer.
    if (model.time < lastTime) heights.clear();
    lastTime = model.time;
    const nextHeights = new Map<number, number>();
    for (const item of model.coins) {
      const target = stackLayer(item);
      const previous = heights.get(item.id) ?? target;
      const eased = previous + (target - previous) * 0.3;
      nextHeights.set(item.id, reduced.matches || Math.abs(target - eased) < 0.04 ? target : eased);
    }
    heights = nextHeights;
    const paint = (items: readonly Coin[]) => {
      const ordered = [...items].sort(
        (a, b) => (heights.get(a.id) ?? 0) - (heights.get(b.id) ?? 0) || a.y - b.y,
      );
      for (const item of ordered) {
        const height = heights.get(item.id) ?? 0;
        const x = item.x + OFFSET;
        const y = item.y + OFFSET - height * 4.6;
        if (height > 0 || item.onPusher) {
          circle(ctx, x + 1, y + 3 + height * 2, RADIUS, '#182f2f88');
          if (height > 0) circle(ctx, x, y + 2, RADIUS - 0.8, '#a36e29');
        }
        coin(x, y);
      }
    };
    paint(model.coins.filter((item) => !item.onPusher));
    paint(model.coins.filter((item) => item.onPusher));

    // The visible golden pocket matches the domain's recovery interval.
    const pocketY = LIP + OFFSET;
    round(
      ctx,
      BONUS_X + OFFSET - BONUS_RADIUS,
      pocketY - 4,
      2 * BONUS_RADIUS,
      13,
      4,
      model.recentBonus ? '#fff3bd' : '#d8a84d',
    );
    ctx.fillStyle = '#533b19';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('★', BONUS_X + OFFSET - 16, pocketY + 6);
    ctx.fillText('★', BONUS_X + OFFSET + 16, pocketY + 6);

    // The real launch direction, from the fixed chute to the selected landing point.
    const targetX = aimX(model.angle) + OFFSET;
    const targetY = DROP_Y + OFFSET;
    const startX = LAUNCH_X + OFFSET;
    const startY = LAUNCH_Y + OFFSET;
    ctx.save();
    ctx.strokeStyle = '#fff2bd';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(startX, startY);
    ctx.lineTo(targetX, targetY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(targetX, targetY, RADIUS + 2, 0, Math.PI * 2);
    ctx.stroke();
    ctx.translate(startX, startY);
    ctx.rotate(Math.PI + (model.angle * Math.PI) / 180);
    // A straight tube pivots around its centre: its grip and muzzle point oppositely.
    round(ctx, -6, -20, 12, 39, 5, '#b68e53');
    round(ctx, -7, 4, 14, 17, 4, '#e6c077');
    round(ctx, -4, 13, 8, 5, 2, '#533b19');
    round(ctx, -10, -23, 20, 12, 5, '#f3d494');
    circle(ctx, 0, 0, 7, '#705636');
    circle(ctx, 0, 0, 3, '#f3d494');
    ctx.restore();
    for (const item of model.incoming) {
      const progress = Math.min(1, item.age / DROP_TIME);
      const x = LAUNCH_X + (item.x - LAUNCH_X) * progress + OFFSET;
      const y = LAUNCH_Y + (dropLandingY(model.front) - LAUNCH_Y) * progress + OFFSET;
      // Scale and shadow make the coin rise over the lower deck before landing.
      const lift = reduced.matches ? 0 : Math.sin(progress * Math.PI);
      circle(ctx, x + 3, y + 5, RADIUS * (1 - 0.25 * lift), '#172f2b66');
      coin(x, y - 12 * lift, 1 + 0.25 * lift);
    }
    for (const item of model.falling) {
      const progress = Math.min(1, item.age / FALL_TIME);
      const y = LIP + OFFSET + (TRAY_Y - LIP - OFFSET) * progress;
      const tilt = reduced.matches ? 1 : 0.55 + 0.45 * Math.abs(Math.cos(progress * Math.PI));
      coin(item.x + OFFSET, y, 1 - 0.2 * progress, 1 - progress * 0.45, tilt);
    }
    ctx.fillStyle = model.recentPaid ? '#ffe3a4' : '#a6bcb0';
    ctx.font = 'bold 12px system-ui, sans-serif';
    ctx.fillText(model.recentPaid ? '+' + model.recentPaid + ' 枚' : '回収トレー', 247, 333);
  }

  return { draw };
}
