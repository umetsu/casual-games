declare global {
  interface Window {
    audioStarted: { noise: number; tone: number; autoBlocked: number };
  }
}
import { required } from '../../shared/test-support.test-helper.js';
import type { Browser } from 'playwright';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveTestSite } from '../../../scripts/test-server.js';
const server = await serveTestSite();
let browser: Browser | undefined;
try {
  const url = server.url;
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--no-sandbox', '--autoplay-policy=no-user-gesture-required'],
  });
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 1200, height: 800 },
  ]) {
    const mobile = viewport.width === 390;
    const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.addInitScript((forceBlocked) => {
      window.audioStarted = { noise: 0, tone: 0, autoBlocked: 0 };
      const native = HTMLMediaElement.prototype.play;
      HTMLMediaElement.prototype.play = function (...args) {
        if (this.dataset.sound === 'ambience') {
          window.audioStarted.tone++;
          if (forceBlocked && !navigator.userActivation.hasBeenActive) {
            window.audioStarted.autoBlocked++;
            return Promise.reject(new DOMException('Autoplay blocked for test', 'NotAllowedError'));
          }
        } else if (this.dataset.sound) window.audioStarted.noise++;
        return native.apply(this, args);
      };
    }, mobile);
    await page.goto(url);
    assert.equal(await page.getByRole('link', { name: /マンカラ/ }).isVisible(), true);
    await page.goto(url + '/games/mancala/');
    await page.locator('button.pit').first().waitFor({ state: 'visible' });
    assert.equal(await page.locator('#test-sound').count(), 0);
    assert.equal(
      await page.locator('#settings').evaluate((el) => {
        if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
        return el.open;
      }),
      false,
    );
    assert.equal(await page.locator('#mode').isHidden(), true);
    assert.equal(await page.locator('#bgm').isHidden(), true);
    assert.equal(
      await page.locator('.rules').evaluate((el) => {
        if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
        return el.open;
      }),
      false,
    );
    const box = required(await page.locator('#board').boundingBox());
    assert.ok(box && box.y + box.height < viewport.height);
    const openSettings = async () => {
      if (
        !(await page.locator('#settings').evaluate((el) => {
          if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
          return el.open;
        }))
      )
        await page.locator('#settings summary').click();
    };
    const closeSettings = async () => {
      if (
        await page.locator('#settings').evaluate((el) => {
          if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
          return el.open;
        })
      )
        await page.locator('#close-settings').click();
    };
    assert.equal(await page.locator('#bgm').getAttribute('aria-pressed'), 'true');
    if (mobile) {
      await page.waitForFunction(() => window.audioStarted.autoBlocked > 0);
      assert.match(required(await page.locator('#sound-status').textContent()), /最初のタップ/);
      await page.locator('h1').tap();
    }
    await page.waitForFunction(() => {
      const a = document.querySelector('audio[data-sound="ambience"]');
      return a instanceof HTMLMediaElement && !a.paused && a.currentTime > 0.05;
    });
    assert.match(required(await page.locator('#sound-status').textContent()), /BGM 再生中/);
    await openSettings();
    await page.locator('#bgm').click();
    assert.equal(await page.locator('#bgm').getAttribute('aria-pressed'), 'false');
    assert.equal(
      await page.locator('audio[data-sound="ambience"]').evaluate((el) => {
        if (!(el instanceof HTMLMediaElement)) throw new Error('Expected audio');
        return el.paused;
      }),
      true,
    );
    await page.locator('#bgm').click();
    await page.waitForFunction(() =>
      (() => {
        const media = document.querySelector('audio[data-sound="ambience"]');
        return media instanceof HTMLMediaElement && !media.paused;
      })(),
    );
    await page.locator('#bgm').click();
    assert.equal(await page.locator('#difficulty').inputValue(), 'normal');
    await page.locator('#difficulty').selectOption('hard');
    assert.match(await page.locator('#difficulty-help').innerText(), /6手/);
    await page.locator('#mode').selectOption('local');
    assert.equal(await page.locator('#difficulty').isHidden(), true);
    await closeSettings();
    await page.locator('[data-pit="2"]').click();
    assert.equal(await page.locator('.board.animating').count(), 1);
    assert.equal(await page.locator('[data-pit="2"] .count').innerText(), '0');
    assert.match(await page.locator('#progress-text').innerText(), /4 \/ 4/);
    assert.equal(await page.locator('button.pit:enabled').count(), 0);
    await page.waitForFunction(() =>
      document.querySelector('[data-pit="3"]')?.classList.contains('active-stone'),
    );
    assert.equal(await page.locator('[data-pit="3"] .count').innerText(), '5');
    await page.waitForFunction(() => window.audioStarted.noise > 0);
    await openSettings();
    await page.locator('#sfx').click();
    assert.equal(await page.locator('#sfx').getAttribute('aria-pressed'), 'false');
    const noises = await page.evaluate(() => window.audioStarted.noise);
    await page.locator('#speed').selectOption('fast');
    await closeSettings();
    await page.waitForFunction(
      () => document.querySelector('.board')?.classList.contains('animating') === false,
    );
    assert.equal(await page.evaluate(() => window.audioStarted.noise), noises);
    assert.equal(await page.locator('#score1').innerText(), '1');
    assert.match(await page.locator('#turn').innerText(), /プレイヤー1/);
    for (let i = 0; i < 300 && (await page.locator('#finish').isHidden()); i++) {
      const choices = page.locator('button.pit:enabled');
      assert.ok(await choices.count());
      await choices.first().click();
      await page.waitForFunction(
        () => document.querySelector('.board')?.classList.contains('animating') === false,
      );
    }
    assert.equal(await page.locator('#finish').isVisible(), true);
    assert.equal(
      Number(await page.locator('#score1').innerText()) +
        Number(await page.locator('#score2').innerText()),
      48,
    );
    await page.locator('#again').click();
    assert.equal(await page.locator('#score1').innerText(), '0');
    await page.locator('[data-pit="0"]').click();
    await openSettings();
    await page.locator('#reset').click();
    await page.waitForTimeout(500);
    assert.equal(await page.locator('[data-pit="0"] .count').innerText(), '4');
    assert.equal(await page.locator('.board.animating').count(), 0);
    await openSettings();
    await page.locator('#mode').selectOption('cpu');
    assert.equal(await page.locator('#difficulty').isVisible(), true);
    await page.locator('#difficulty').selectOption('easy');
    assert.match(await page.locator('#difficulty-help').innerText(), /40%/);
    await page.locator('#difficulty').selectOption('hard');
    await closeSettings();
    await page.locator('[data-pit="0"]').click();
    await page.waitForFunction(
      () =>
        document.getElementById('turn')?.textContent === 'あなたの番' ||
        document.getElementById('finish')?.hidden === false,
    );
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      true,
    );
    assert.deepEqual(errors, []);
    if (process.env.SCREENSHOT_PATH && viewport.width === 390)
      await page.screenshot({ path: process.env.SCREENSHOT_PATH, fullPage: true });
    await page.close();
    console.log('Browser game passed at', viewport.width, 'px');
  }
} finally {
  await browser?.close();
  await server.close();
}
