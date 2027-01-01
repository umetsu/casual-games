import assert from 'node:assert/strict';
import { chromium, type Browser } from 'playwright';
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
    { width: 360, height: 640 },
    { width: 1200, height: 800 },
  ]) {
    const mobile = viewport.width < 600;
    const page = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));
    await page.goto(server.url);
    await page.getByRole('link', { name: /クッキー工房/ }).click();
    const bake = page.getByRole('button', { name: 'クッキーを焼く' });
    const assistant = page.locator('[data-equipment="assistant"]');
    const cookies = page.locator('#cookies');
    await assistant.waitFor();
    assert.equal(await assistant.isDisabled(), true);
    assert.equal(await cookies.innerText(), '0');
    const panel = page.locator('.baking');
    const bounds = await panel.boundingBox();
    assert.ok(bounds);
    // クッキー以外の背景・説明文を実際にタップして、各操作で1枚だけ増えることを確認する。
    const positions = [
      { x: 10, y: 10 },
      { x: bounds.width - 10, y: 10 },
    ];
    for (const [index, position] of positions.entries()) {
      if (mobile) await panel.tap({ position });
      else await panel.click({ position });
      assert.equal(await cookies.innerText(), String(index + 1));
    }
    const hint = page.locator('.tap-hint');
    if (mobile) await hint.tap();
    else await hint.click();
    assert.equal(await cookies.innerText(), '3');
    const cookie = page.locator('.cookie');
    if (mobile) await cookie.tap();
    else await cookie.click();
    assert.equal(await cookies.innerText(), '4');
    await bake.focus();
    await page.keyboard.press('Space');
    assert.equal(await cookies.innerText(), '5');
    for (let i = 5; i < 15; i++) {
      if (mobile) await bake.tap();
      else await bake.click();
    }
    assert.equal(await cookies.innerText(), '15');
    assert.equal(await assistant.isEnabled(), true);
    await page.waitForFunction(() => {
      const music = document.querySelector('[data-sound="bakery"]');
      return music instanceof HTMLMediaElement && music.currentTime > 0 && music.volume > 0;
    });
    await page.waitForFunction(() => {
      const effect = document.querySelector('[data-sound="tap"]');
      return effect instanceof HTMLMediaElement && effect.currentTime > 0;
    });
    await assistant.click();
    assert.equal(await page.locator('#rate').innerText(), '1');
    assert.equal(await assistant.locator('.upgrade-level').innerText(), 'Lv. 1');
    await page.waitForFunction(() => Number(document.querySelector('#cookies')?.textContent) >= 1);
    await page.waitForFunction(() => {
      const effect = document.querySelector('[data-sound="purchase"]');
      return effect instanceof HTMLMediaElement && effect.currentTime > 0;
    });
    await page.reload();
    await page.waitForFunction(() => document.querySelector('#rate')?.textContent === '1');
    assert.equal(await page.locator('#rate').innerText(), '1');
    assert.equal(await assistant.locator('.upgrade-level').innerText(), 'Lv. 1');
    await page.locator('#settings > summary').click();
    await page.locator('#bgm-toggle').click();
    await page.locator('#se-toggle').click();
    assert.equal(await page.locator('#bgm-toggle').getAttribute('aria-pressed'), 'false');
    await page.reload();
    await page.locator('#settings > summary').click();
    assert.equal(await page.locator('#bgm-toggle').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#se-toggle').getAttribute('aria-pressed'), 'false');
    page.once('dialog', (dialog) => dialog.accept());
    await page.locator('#restart').click();
    await page.locator('#close-settings').click();
    assert.equal(await page.locator('#rate').innerText(), '0');
    assert.equal(await cookies.innerText(), '0');
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    assert.deepEqual(errors, []);
    if (process.env.COOKIE_SCREENSHOTS)
      await page.screenshot({
        path: process.env.COOKIE_SCREENSHOTS + '/cookie-' + viewport.width + '.png',
        fullPage: true,
      });
    await page.close();
  }
  const offline = await browser.newPage();
  await offline.addInitScript(() => {
    localStorage.setItem(
      'cookie-workshop-v1',
      JSON.stringify({
        savedAt: Date.now() - 60000,
        workshop: {
          cookies: 0,
          baked: 15,
          levels: { assistant: 1, oven: 0, bakery: 0, recipe: 0 },
          remainder: 0,
        },
      }),
    );
  });
  await offline.goto(server.url + '/games/cookie-workshop/');
  await offline.locator('#offline').waitFor();
  assert.match(await offline.locator('#offline').innerText(), /放置中に \+60 枚/);
  assert.ok(Number(await offline.locator('#cookies').innerText()) >= 60);
  await offline.close();
  console.log('クッキー工房: スマホ・PC・保存・放置収益・BGMと効果音を確認');
} finally {
  await browser?.close();
  await server.close();
}
