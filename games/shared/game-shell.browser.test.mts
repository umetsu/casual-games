import { required } from './test-support.test-helper.js';
import type { Browser, Page } from 'playwright';
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveTestSite } from '../../scripts/test-server.js';

const server = await serveTestSite();
let browser: Browser | undefined;
try {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROMIUM_PATH || undefined,
    args: ['--no-sandbox'],
  });
  for (const viewport of [
    { width: 360, height: 640 },
    { width: 390, height: 844 },
    { width: 768, height: 1024 },
    { width: 1200, height: 800 },
  ]) {
    let headerBaseline;
    const mobile = viewport.width < 600;
    const portal = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
    await portal.goto(server.url);
    const heading = portal.locator('h1');
    assert.equal(await heading.innerText(), 'ちょっと、ひと遊び。');
    assert.equal(
      await heading.evaluate((el) => {
        const lineHeight = Number.parseFloat(getComputedStyle(el).lineHeight);
        const fitsHeight = el.getBoundingClientRect().height <= lineHeight + 1;
        return fitsHeight && el.scrollWidth <= el.clientWidth;
      }),
      true,
      'portal headline fits on a single line',
    );
    const cards = await portal.locator('a.preview').all();
    assert.ok(cards.length >= 5);
    assert.equal(await portal.locator('a[href="./games/cookie-workshop/"]').count(), 1);
    assert.equal(await portal.locator('a[href="./games/coin-pusher/"]').count(), 1);
    const columns = await portal.locator('.game-grid').evaluate((el) => {
      return getComputedStyle(el).gridTemplateColumns.split(' ').length;
    });
    assert.equal(columns, viewport.width < 700 ? 1 : viewport.width < 1000 ? 2 : 3);
    const cardBoxes = await Promise.all(
      cards.map(async (card) => required(await card.boundingBox())),
    );
    for (let i = 1; i < Math.min(columns, cardBoxes.length); i++) {
      assert.equal(cardBoxes[i].y, cardBoxes[0].y);
      assert.ok(cardBoxes[i].x > cardBoxes[i - 1].x);
    }
    if (cardBoxes.length > columns) {
      assert.ok(cardBoxes[columns].y >= cardBoxes[0].y + cardBoxes[0].height);
      assert.equal(cardBoxes[columns].x, cardBoxes[0].x);
    }
    let artSize;
    for (const card of cards) {
      const copy = required(await card.locator('.preview-copy').boundingBox());
      const art = required(await card.locator('.preview-art').boundingBox());
      assert.ok(copy && art);
      assert.ok(Math.abs(art.width - art.height) < 1);
      if (!artSize) artSize = [art.width, art.height];
      else assert.deepEqual([art.width, art.height], artSize);
      if (viewport.width <= 480 || viewport.width >= 700) assert.ok(copy.y + copy.height <= art.y);
      else assert.ok(copy.x + copy.width <= art.x);
      assert.equal(await card.locator('h3').count(), 1);
      assert.equal(await card.locator('.play').innerText(), '遊ぶ →');
      assert.equal(await card.locator('.preview-art').getAttribute('aria-hidden'), 'true');
    }
    if (process.env.GAME_SHELL_SCREENSHOTS) {
      await portal.screenshot({
        path: process.env.GAME_SHELL_SCREENSHOTS + '/portal-' + viewport.width + '.png',
        fullPage: true,
      });
    }
    await portal.close();

    for (const [slug, playControl] of [
      ['mancala', '#board'],
      ['block-puzzle', '#hand'],
      ['2048', '.controls'],
      ['coin-pusher', '.controls'],
      ['cookie-workshop', '#bake'],
    ]) {
      const page: Page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
      if (slug === 'block-puzzle') {
        // The tallest 5-cell shape must fit, not just a randomly small initial hand.
        await page.addInitScript(() => {
          Math.random = () => 8.5 / 29;
        });
      }
      await page.goto(server.url + '/games/' + slug + '/');
      const bar = page.locator('.topbar');
      const title = page.locator('.intro h1');
      const settings = page.locator('#settings');
      const summary = settings.locator('summary').first();
      const back = bar.locator('.back');
      assert.equal(await back.innerText(), '← ゲーム一覧');
      assert.equal((await summary.innerText()).replace(/\s+/g, ' '), '⚙ 設定');
      const titleCenter = required(await title.boundingBox());
      assert.ok(Math.abs(titleCenter.x + titleCenter.width / 2 - viewport.width / 2) < 1);
      assert.equal(
        await settings.evaluate((el) => {
          if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
          return el.open;
        }),
        false,
      );
      assert.equal(
        await page.locator('.rules').evaluate((el) => {
          if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
          return el.open;
        }),
        false,
      );
      const values: [
        { x: number; y: number; width: number; height: number },
        { x: number; y: number; width: number; height: number },
        string,
      ] = [
        required(await bar.boundingBox()),
        required(await summary.boundingBox()),
        await title.evaluate((el) => getComputedStyle(el).fontSize),
      ];
      if (!headerBaseline) headerBaseline = values;
      else assert.deepEqual(values, headerBaseline);
      assert.equal(await page.locator('#reset, #restart').isHidden(), true);
      if (slug === 'block-puzzle') {
        await page.locator('.piece[data-rows="5"]').first().waitFor();
        assert.equal(await page.locator('#hand .piece[data-rows="5"]').count(), 3);
      }
      const playArea = required(await page.locator(playControl).boundingBox());
      assert.ok(
        playArea.y + playArea.height <= viewport.height,
        `${slug} play control fits at ${viewport.width}×${viewport.height}`,
      );
      if (mobile) await summary.tap();
      else await summary.click();
      assert.equal(
        await settings.evaluate((el) => {
          if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
          return el.open;
        }),
        true,
      );
      assert.equal(await page.locator('#reset, #restart').isVisible(), true);
      const bgm = settings.locator('#bgm, #bgm-toggle');
      assert.equal(await bgm.isVisible(), true);
      assert.match(required(await bgm.getAttribute('aria-pressed')), /^(true|false)$/);
      const music = page.locator('audio[loop]');
      assert.equal(await music.count(), 1);
      assert.ok(await music.getAttribute('src'));

      const panel = required(await settings.locator('.settings-panel').boundingBox());
      assert.ok(panel.x >= 0 && panel.x + panel.width <= viewport.width);
      await page.keyboard.press('Escape');
      assert.equal(
        await settings.evaluate((el) => {
          if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
          return el.open;
        }),
        false,
      );
      await summary.click();
      await page.locator('#close-settings').click();
      assert.equal(
        await settings.evaluate((el) => {
          if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
          return el.open;
        }),
        false,
      );
      await summary.click();
      await bar.click({ position: { x: values[0].width / 2, y: 5 } });
      assert.equal(
        await settings.evaluate((el) => {
          if (!(el instanceof HTMLDetailsElement)) throw new Error('Expected details');
          return el.open;
        }),
        false,
      );
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
      );
      if (process.env.GAME_SHELL_SCREENSHOTS) {
        await page.screenshot({
          path: process.env.GAME_SHELL_SCREENSHOTS + '/' + slug + '-' + viewport.width + '.png',
          fullPage: true,
        });
      }
      await page.close();
    }
  }
} finally {
  await browser?.close();
  await server.close();
}
