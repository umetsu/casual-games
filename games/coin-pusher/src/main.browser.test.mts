declare global {
  interface Window {
    forceJackpot?: boolean;
    observedFalling: boolean;
    observedRetraction: boolean;
  }
}
import { required } from '../../shared/test-support.test-helper.js';
import type { Browser, Locator, Page } from 'playwright';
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
    const page: Page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      Math.random = () => (window.forceJackpot ? 0 : 0.5);
    });
    await page.goto(server.url);
    await page.getByRole('link', { name: /コインプッシャー/ }).click();
    const board: Locator = page.locator('#board');
    await board.locator('xpath=..').waitFor();
    await page.waitForFunction(() => document.getElementById('board')?.dataset.nextId);
    const initialId: number = Number(await board.getAttribute('data-next-id'));
    const tokenCount = (): Promise<number> =>
      page.evaluate(() => {
        const canvas = document.getElementById('board');
        if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Board missing');
        const { tableCoins, incoming, falling } = canvas.dataset;
        return (
          Number(tableCoins) +
          Number(incoming) +
          Number(falling) +
          Number(document.getElementById('hand')?.textContent)
        );
      });
    const count = await tokenCount();
    assert.equal(count, initialId + 25);
    assert.ok(Number(await board.getAttribute('data-stacked')) > 0);
    assert.equal(await board.getAttribute('data-stack-level'), '2');
    assert.equal(await page.locator('#hand').innerText(), '25');
    assert.equal(await page.locator('#score').innerText(), '0');
    const controls = required(await page.locator('.controls').boundingBox());
    assert.ok(controls.y + controls.height <= viewport.height);
    const before = Number(await board.getAttribute('data-pusher'));
    const frame = await board.evaluate((el) => {
      if (!(el instanceof HTMLCanvasElement)) throw new Error('Board missing');
      return el.toDataURL();
    });
    await page.waitForFunction((value) => {
      return Math.abs(Number(document.getElementById('board')?.dataset.pusher) - value) > 3;
    }, before);
    assert.notEqual(
      await board.evaluate((el) => {
        if (!(el instanceof HTMLCanvasElement)) throw new Error('Board missing');
        return el.toDataURL();
      }),
      frame,
    );
    assert.equal(await page.locator('#score').innerText(), '0');

    // Drag the board to aim without consuming a coin.
    const bounds = required(await board.boundingBox());
    const from = { x: bounds.x + bounds.width / 2, y: bounds.y + bounds.height / 3 };
    const to = { x: bounds.x + bounds.width * 0.65, y: from.y };
    if (mobile) {
      const cdp = await page.context().newCDPSession(page);
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [to] });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await cdp.detach();
    } else {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(to.x, to.y, { steps: 5 });
      await page.mouse.up();
    }
    await page.waitForFunction(() =>
      (() => {
        const aim = document.getElementById('aim');
        return aim instanceof HTMLInputElement && Number(aim.value) > 5;
      })(),
    );
    assert.equal(await board.getAttribute('data-next-id'), String(initialId));
    const angle = Number(await board.getAttribute('data-angle'));
    assert.ok(angle < -5 && angle >= -25);
    assert.equal(await page.locator('#aim').inputValue(), String(-angle));
    assert.equal(await page.locator('#angle-value').innerText(), angle + '°');

    await page.evaluate(() => {
      const canvas = document.getElementById('board');
      if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Board missing');
      window.observedFalling = false;
      window.observedRetraction = false;
      let prior: { y: number; front: number } | null = null;
      new MutationObserver(() => {
        if (Number(canvas.dataset.falling) > 0) window.observedFalling = true;
        const y = canvas.dataset.ridingY;
        if (y === '') {
          prior = null;
          return;
        }
        const current = { y: Number(y), front: Number(canvas.dataset.pusher) };
        if (prior && current.front < prior.front && current.y < prior.y)
          window.observedRetraction = true;
        prior = current;
      }).observe(canvas, { attributes: true });
    });
    // Launch near the front of the stroke, so this drop lands on the raised plate.
    await page.waitForFunction(() => Number(document.getElementById('board')?.dataset.pusher) > 90);
    if (mobile) await page.locator('#drop').tap();
    else {
      await board.focus();
      await page.keyboard.press('Space');
    }
    await page.waitForFunction((id) => {
      return Number(document.getElementById('board')?.dataset.nextId) === id + 1;
    }, initialId);
    await page.waitForFunction(() =>
      (() => {
        const media = document.querySelector('[data-sound="cabinet"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0.03;
      })(),
    );
    await page.waitForFunction(() =>
      (() => {
        const media = document.querySelector('[data-sound="drop"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0;
      })(),
    );
    await page.waitForFunction(() => Number(document.getElementById('score')?.textContent) > 0);
    assert.equal(await page.evaluate(() => window.observedFalling), true);
    assert.equal(await page.evaluate(() => window.observedRetraction), true);
    await page.waitForFunction(() =>
      (() => {
        const media = document.querySelector('[data-sound="payout"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0;
      })(),
    );
    assert.equal(await tokenCount(), count);
    const scores = await page.evaluate(() => {
      return [
        Number(document.getElementById('score')?.textContent),
        Number(document.getElementById('hand')?.textContent),
      ];
    });
    assert.equal(scores[1], 24 + scores[0]);
    assert.match(await page.locator('#status').innerText(), /回収/);
    const music = page.locator('[data-sound="cabinet"]');
    assert.match(required(await music.getAttribute('src')), /cabinet-v1\.wav$/);

    await page.waitForFunction(() => document.getElementById('board')?.dataset.ready === 'true');
    const slider = page.locator('#aim');
    await slider.focus();
    await page.keyboard.press('Home');
    await page.waitForFunction(
      () => Number(document.getElementById('board')?.dataset.angle) === 25,
    );
    if (mobile) await page.locator('#drop').tap();
    else await page.locator('#drop').click();
    await page.waitForFunction((id) => {
      return Number(document.getElementById('board')?.dataset.nextId) === id + 2;
    }, initialId);
    assert.equal(await slider.inputValue(), '-25');
    assert.equal(await tokenCount(), count);

    // Start afresh, then deterministically hit a successful pocket draw.
    await page.locator('#settings > summary').click();
    await page.locator('#restart').click();
    await page.waitForFunction((id) => {
      return Number(document.getElementById('board')?.dataset.nextId) === id;
    }, initialId);
    await page.evaluate(() => {
      window.forceJackpot = true;
    });
    if (mobile) await page.locator('#drop').tap();
    else await page.locator('#drop').click();
    await page.waitForFunction(
      () => Number(document.getElementById('board')?.dataset.bonusTotal) > 0,
    );
    const jackpot = await page.evaluate(() => {
      const canvas = document.getElementById('board');
      if (!(canvas instanceof HTMLCanvasElement)) throw new Error('Board missing');
      const { tableCoins, incoming, falling, bonusTotal } = canvas.dataset;
      return {
        bonus: Number(bonusTotal),
        tokens:
          Number(tableCoins) +
          Number(incoming) +
          Number(falling) +
          Number(document.getElementById('hand')?.textContent),
      };
    });
    assert.ok(jackpot.bonus >= 20 && jackpot.bonus % 20 === 0);
    assert.equal(jackpot.tokens, count + jackpot.bonus);
    assert.match(await page.locator('#status').innerText(), /JACKPOT/);
    await page.waitForFunction(() =>
      (() => {
        const media = document.querySelector('[data-sound="jackpot"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0;
      })(),
    );
    await page.evaluate(() => {
      window.forceJackpot = false;
    });

    if (process.env.COIN_SCREENSHOT_PATH && mobile)
      await page.screenshot({ path: process.env.COIN_SCREENSHOT_PATH, fullPage: true });

    await page.locator('#settings > summary').click();
    await page.locator('#bgm-toggle').click();
    assert.equal(
      await music.evaluate((el) => {
        if (!(el instanceof HTMLMediaElement)) throw new Error('Expected audio');
        return el.paused;
      }),
      true,
    );
    assert.equal(await page.locator('#se-toggle').getAttribute('aria-pressed'), 'true');
    await page.locator('#se-toggle').click();
    await page.locator('#bgm-toggle').click();
    await page.waitForFunction(() =>
      (() => {
        const media = document.querySelector('[data-sound="cabinet"]');
        return media instanceof HTMLMediaElement && !media.paused;
      })(),
    );
    assert.equal(await page.locator('#se-toggle').getAttribute('aria-pressed'), 'false');
    await page.locator('#bgm-toggle').click();
    const best = Number(await page.locator('#best').innerText());
    await page.reload();
    await page.waitForFunction(() => document.getElementById('board')?.dataset.ready === 'true');
    assert.ok(Number(await page.locator('#best').innerText()) >= best);
    assert.equal(await page.locator('#score').innerText(), '0');
    assert.equal(await page.locator('#hand').innerText(), '25');
    await page.locator('#settings > summary').click();
    assert.equal(await page.locator('#bgm-toggle').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#se-toggle').getAttribute('aria-pressed'), 'false');
    await page.locator('#close-settings').click();
    if (mobile) await page.locator('#drop').tap();
    else await page.locator('#drop').click();
    await page.waitForFunction((id) => {
      return Number(document.getElementById('board')?.dataset.nextId) === id + 1;
    }, initialId);
    await page.locator('#settings > summary').click();
    if (mobile) await page.locator('#restart').tap();
    else await page.locator('#restart').click();
    await page.waitForFunction((id) => {
      return Number(document.getElementById('board')?.dataset.nextId) === id;
    }, initialId);
    assert.equal(await page.locator('#hand').innerText(), '25');
    assert.equal(await page.locator('#score').innerText(), '0');
    assert.equal(await tokenCount(), count);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    assert.deepEqual(errors, []);
    await page.close();
    console.log('Coin pusher browser passed at', viewport.width, 'px');
  }
} finally {
  await browser?.close();
  await server.close();
}
