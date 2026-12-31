declare global {
  interface Window {
    motionRecords: { from: number; to: number; dx: number; dy: number; duration: number }[];
    reactionRecords: { name: string; index: number }[];
    blockedAutoplay: number;
  }
}
import { required } from '../../shared/test-support.test-helper.js';
import type { Browser, CDPSession } from 'playwright';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveTestSite } from '../../../scripts/test-server.js';

const server = await serveTestSite();
let browser: Browser | undefined;
try {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--no-sandbox'],
  });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1200, height: 800 },
  ]) {
    const mobile = viewport.width === 390;
    const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      Math.random = () => 0;
      window.motionRecords = [];
      window.reactionRecords = [];
      const nativeAnimate = Element.prototype.animate;
      Element.prototype.animate = function (...args) {
        const animation = nativeAnimate.apply(this, args);
        if (this instanceof HTMLElement && this.classList.contains('motion-tile')) {
          const start = this.getBoundingClientRect();
          const from = Number(this.dataset.from);
          const to = Number(this.dataset.to);
          animation.finished
            .then(() => {
              const end = this.getBoundingClientRect();
              const duration = animation.effect?.getTiming().duration;
              if (typeof duration !== 'number') throw new Error('Expected numeric duration');
              window.motionRecords.push({
                from,
                to,
                dx: end.left - start.left,
                dy: end.top - start.top,
                duration,
              });
            })
            .catch(() => {});
        }
        return animation;
      };
      document.addEventListener('animationstart', (event) => {
        if (event.target instanceof HTMLElement && event.target.classList.contains('cell')) {
          window.reactionRecords.push({
            name: event.animationName,
            index: Number(event.target.dataset.index),
          });
        }
      });
    });
    await page.goto(server.url);
    await page.getByRole('link', { name: /2048/ }).click();
    await page.locator('.cell').first().waitFor();
    assert.equal(await page.locator('.cell').count(), 16);
    assert.equal(await page.locator('.tile').count(), 2);
    const readBoard = () =>
      page.locator('.cell').evaluateAll((cells) => cells.map((cell) => Number(cell.dataset.value)));
    const initial = await readBoard();
    assert.deepEqual(initial.slice(0, 4), [2, 2, 0, 0]);
    if (mobile) await page.getByRole('button', { name: '上へ' }).tap();
    else await page.keyboard.press('ArrowUp');
    const music = page.locator('[data-sound="focus"]');
    await page.waitForFunction(() => {
      return (() => {
        const media = document.querySelector('[data-sound="focus"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0;
      })();
    });
    assert.match(required(await music.getAttribute('src')), /focus-v1\.wav$/);
    assert.deepEqual(await readBoard(), initial);
    assert.equal(await page.locator('#score').innerText(), '0');
    const controls = required(await page.locator('.controls').boundingBox());
    assert.ok(controls && controls.y + controls.height <= viewport.height);
    const positions = new Map<string, { x: number; y: number; width: number; height: number }>();
    for (const direction of ['up', 'left', 'right', 'down']) {
      positions.set(
        direction,
        required(await page.locator(`[data-direction="${direction}"]`).boundingBox()),
      );
    }
    assert.equal(required(positions.get('up')).x, required(positions.get('down')).x);
    assert.equal(required(positions.get('left')).y, required(positions.get('right')).y);
    assert.ok(
      required(positions.get('left')).x < required(positions.get('up')).x &&
        required(positions.get('up')).x < required(positions.get('right')).x,
    );
    assert.ok(
      required(positions.get('up')).y < required(positions.get('left')).y &&
        required(positions.get('left')).y < required(positions.get('down')).y,
    );

    const right = page.getByRole('button', { name: '右へ' });
    let session: CDPSession | undefined;
    if (mobile) {
      await right.tap();
      await page.locator('[data-index="3"][data-value="4"]').waitFor();
      assert.deepEqual((await readBoard()).slice(0, 4), [2, 0, 0, 4]);
      await page.locator('#settings > summary').tap();
      await page.getByRole('button', { name: '最初から' }).tap();
      await page.waitForFunction(() => document.getElementById('score')?.textContent === '0');
      assert.deepEqual(await readBoard(), initial);
      const board = required(await page.locator('#board').boundingBox());
      session = await page.context().newCDPSession(page);
      const y = Math.round(board.y + board.height / 2);
      const start = Math.round(board.x + board.width * 0.8);
      const end = Math.round(board.x + board.width * 0.2);
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: start, y }],
      });
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchMove',
        touchPoints: [{ x: end, y }],
      });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    } else {
      await page.keyboard.press('ArrowLeft');
    }
    await page.waitForFunction(() => document.getElementById('score')?.textContent === '4');
    assert.deepEqual((await readBoard()).slice(0, 4), [4, 2, 0, 0]);
    await page.waitForFunction(() =>
      window.motionRecords.some((record) => record.from === 1 && record.to === 0),
    );
    const movement = required(
      await page.evaluate(() =>
        window.motionRecords.find((record) => record.from === 1 && record.to === 0),
      ),
    );
    assert.ok(movement.dx < -20);
    assert.ok(Math.abs(movement.dy) < 1);
    assert.equal(movement.duration, 150);
    await page.waitForFunction(
      () =>
        window.reactionRecords.some((event) => event.name === 'merge-pop' && event.index === 0) &&
        window.reactionRecords.some((event) => event.name === 'appear' && event.index === 1),
    );
    assert.equal(await page.locator('.motion-tile').count(), 0);
    assert.equal(await page.locator('#largest').innerText(), '4');
    assert.equal(await page.locator('#best').innerText(), '4');
    await page.waitForFunction(() => {
      return (() => {
        const media = document.querySelector('[data-sound="merge"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0;
      })();
    });
    assert.ok(
      await page
        .locator('[data-sound="slide"]')
        .evaluate((el) => el instanceof HTMLMediaElement && el.currentTime > 0),
    );
    if (mobile) {
      if (!session) throw new Error('Touch session missing');
      const box = required(await right.boundingBox());
      const x = Math.round(box.x + box.width / 2);
      const y = Math.round(box.y + box.height / 2);
      await session.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x, y }],
      });
      await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await session.detach();
    } else {
      await right.click();
    }
    await page.locator('[data-index="2"][data-value="4"]').waitFor();
    assert.deepEqual((await readBoard()).slice(0, 4), [2, 0, 4, 2]);
    assert.equal(await page.locator('#score').innerText(), '4');
    const settings = page.locator('#settings > summary');
    if (mobile) await settings.tap();
    else await settings.click();
    await page.locator('#bgm-toggle').click();
    await page.locator('#se-toggle').click();
    await page.waitForFunction(() =>
      (() => {
        const media = document.querySelector('[data-sound="focus"]');
        return media instanceof HTMLMediaElement && media.paused;
      })(),
    );
    await page.reload();
    await page.locator('.cell').first().waitFor();
    await page.locator('#settings > summary').click();
    assert.equal(await page.locator('#bgm-toggle').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#se-toggle').getAttribute('aria-pressed'), 'false');
    await page.locator('#bgm-toggle').click();
    await page.waitForFunction(() => {
      return (() => {
        const media = document.querySelector('[data-sound="focus"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0;
      })();
    });
    await page.locator('#settings > summary').click();
    assert.equal(await page.locator('#best').innerText(), '4');
    assert.equal(await page.locator('#score').innerText(), '0');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowRight');
    await page.locator('[data-index="2"][data-value="4"]').waitFor();
    assert.deepEqual((await readBoard()).slice(0, 4), [2, 0, 4, 2]);
    assert.equal(await page.locator('#score').innerText(), '4');
    assert.equal(
      await page.locator('[data-sound="merge"]').evaluate((el) => {
        if (!(el instanceof HTMLMediaElement)) throw new Error('Expected audio');
        return el.currentTime;
      }),
      0,
    );
    const restart = page.getByRole('button', { name: '最初から' });
    await page.locator('#settings > summary').click();
    if (mobile) await restart.tap();
    else await restart.click();
    await page.waitForFunction(() => document.getElementById('score')?.textContent === '0');
    assert.deepEqual(await readBoard(), initial);
    assert.equal(await page.locator('#score').innerText(), '0');
    assert.equal(await page.locator('#overlay').isHidden(), true);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
    );
    assert.deepEqual(errors, []);
    await page.close();
    console.log('2048 browser passed at', viewport.width, 'px');
  }
  const firstSwipe = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await firstSwipe.addInitScript(() => {
    Math.random = () => 0;
    window.blockedAutoplay = 0;
    const native = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (this.dataset.sound === 'focus' && !navigator.userActivation.hasBeenActive) {
        window.blockedAutoplay++;
        return Promise.reject(new DOMException('Autoplay blocked', 'NotAllowedError'));
      }
      return native.apply(this, args);
    };
  });
  await firstSwipe.goto(server.url + '/games/2048/');
  await firstSwipe.waitForFunction(() => window.blockedAutoplay > 0);
  const board = required(await firstSwipe.locator('#board').boundingBox());
  const touch = await firstSwipe.context().newCDPSession(firstSwipe);
  const y = board.y + board.height / 2;
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchStart',
    touchPoints: [{ x: board.x + board.width * 0.8, y }],
  });
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [{ x: board.x + board.width * 0.2, y }],
  });
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await firstSwipe.waitForFunction(() => {
    return (() => {
      const media = document.querySelector('[data-sound="focus"]');
      return media instanceof HTMLMediaElement && media.currentTime > 0;
    })();
  });
  await firstSwipe.waitForFunction(() => document.getElementById('score')?.textContent === '4');
  await firstSwipe.waitForFunction(() => {
    return (() => {
      const media = document.querySelector('[data-sound="merge"]');
      return media instanceof HTMLMediaElement && media.currentTime > 0;
    })();
  });
  await touch.detach();
  await firstSwipe.close();

  const reduced = await browser.newPage({
    viewport: { width: 390, height: 844 },
    reducedMotion: 'reduce',
  });
  await reduced.addInitScript(() => {
    Math.random = () => 0;
  });
  await reduced.goto(server.url + '/games/2048/');
  await reduced.locator('.cell').first().waitFor();
  await reduced.keyboard.press('ArrowLeft');
  await reduced.locator('[data-index="0"][data-value="4"]').waitFor();
  assert.equal(await reduced.locator('.motion-tile').count(), 0);
  const merged = reduced.locator('.cell.merged');
  assert.equal(await merged.evaluate((cell) => getComputedStyle(cell).animationName), 'none');
  await reduced.close();
} finally {
  await browser?.close();
  await server.close();
}
