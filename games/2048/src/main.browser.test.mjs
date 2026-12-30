import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { serveTestSite } from '../../../scripts/test-server.mjs';

const server = await serveTestSite();
let browser;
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
    const errors = [];
    page.on('pageerror', (error) => errors.push(error.message));
    await page.addInitScript(() => {
      Math.random = () => 0;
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
    await page.keyboard.press('ArrowUp');
    assert.deepEqual(await readBoard(), initial);
    assert.equal(await page.locator('#score').innerText(), '0');
    const controls = await page.locator('.controls').boundingBox();
    assert.ok(controls && controls.y + controls.height <= viewport.height);

    const right = page.getByRole('button', { name: '右へ' });
    let session;
    if (mobile) {
      await right.tap();
      await page.locator('[data-index="3"][data-value="4"]').waitFor();
      assert.deepEqual((await readBoard()).slice(0, 4), [2, 0, 0, 4]);
      await page.getByRole('button', { name: '最初から' }).tap();
      await page.waitForFunction(() => document.querySelector('#score').textContent === '0');
      assert.deepEqual(await readBoard(), initial);
      const board = await page.locator('#board').boundingBox();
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
    await page.waitForFunction(() => document.querySelector('#score').textContent === '4');
    assert.deepEqual((await readBoard()).slice(0, 4), [4, 2, 0, 0]);
    assert.equal(await page.locator('#largest').innerText(), '4');
    assert.equal(await page.locator('#best').innerText(), '4');
    if (mobile) {
      const box = await right.boundingBox();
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
    await page.reload();
    await page.locator('.cell').first().waitFor();
    assert.equal(await page.locator('#best').innerText(), '4');
    assert.equal(await page.locator('#score').innerText(), '0');
    await page.keyboard.press('ArrowLeft');
    await page.waitForFunction(() => document.querySelector('#score').textContent === '4');
    assert.equal(await page.locator('#score').innerText(), '4');
    const restart = page.getByRole('button', { name: '最初から' });
    if (mobile) await restart.tap();
    else await restart.click();
    await page.waitForFunction(() => document.querySelector('#score').textContent === '0');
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
} finally {
  await browser?.close();
  await server.close();
}
