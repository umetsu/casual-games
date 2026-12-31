import { required } from '../../shared/test-support.test-helper.js';
import type { Browser, Locator } from 'playwright';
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
    });
    await page.goto(server.url);
    await page.getByRole('link', { name: /ブロックパズル/ }).click();
    await page.locator('.cell').first().waitFor();
    const press = (locator: Locator) => (mobile ? locator.tap() : locator.click());
    const cell = (index: number) => page.locator(`[data-index="${index}"]`);
    const slot = (index: number) => page.locator(`[data-slot="${index}"]`);
    assert.equal(await page.locator('.cell').count(), 64);
    assert.equal(await page.locator('#hand button:enabled').count(), 3);
    assert.equal(await page.locator('#drag-hint').isVisible(), true);
    const handBox = required(await page.locator('#hand').boundingBox());
    assert.ok(handBox && handBox.y + handBox.height <= viewport.height);
    await press(slot(2));
    await page.waitForFunction(() => {
      return (() => {
        const media = document.querySelector('[data-sound="ambience"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0;
      })();
    });
    const music = page.locator('[data-sound="ambience"]');
    assert.match(required(await music.getAttribute('src')), /ambience-v2\.wav$/);
    assert.equal(await slot(2).getAttribute('aria-pressed'), 'true');
    assert.equal(await page.locator('.drag-ghost').count(), 0);
    assert.equal(await page.locator('#drag-hint').isVisible(), true);
    await press(cell(0));
    assert.equal(await slot(2).isDisabled(), true);
    assert.equal(await cell(0).getAttribute('data-color'), 'mint');
    await press(cell(0));
    assert.equal(await page.locator('#score').innerText(), '1');
    assert.match(await page.locator('#message').innerText(), /置けない/);
    for (let i = 1; i < 8; i++) await press(cell(i));
    assert.equal(await page.locator('#score').innerText(), '18');
    assert.equal(await page.locator('#lines').innerText(), '1');
    assert.equal(await page.locator('#combo').innerText(), '連鎖 1 ×1');
    assert.equal(await page.locator('#clear-effect').getAttribute('data-tier'), '1');
    await page.waitForFunction(() => {
      return (() => {
        const media = document.querySelector('[data-sound="clear-1"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0;
      })();
    });
    assert.equal(await page.locator('.cell.filled').count(), 0);
    if (mobile) {
      const from = required(await page.locator('#hand button:enabled').first().boundingBox());
      const to = required(await cell(9).boundingBox());
      const finger = { x: to.x + to.width / 2, y: to.y + to.height + 24 };
      const touch = await page.context().newCDPSession(page);
      const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
      const ghost = page.locator('.drag-ghost');
      await ghost.waitFor({ state: 'visible' });
      const lifted = required(await ghost.boundingBox());
      assert.ok(Math.abs(lifted.width - to.width) < 1);
      assert.ok(Math.abs(lifted.x + lifted.width / 2 - start.x) < 1);
      assert.ok(Math.abs(lifted.y + lifted.height + 24 - start.y) < 1);
      assert.equal(await ghost.evaluate((el) => getComputedStyle(el).pointerEvents), 'none');
      if (process.env.BLOCK_DRAG_SCREENSHOT_PATH) {
        await page.screenshot({ path: process.env.BLOCK_DRAG_SCREENSHOT_PATH });
      }
      const bottom = required(await cell(63).boundingBox());
      const between = { x: start.x + 16, y: bottom.y + bottom.height + to.height + 24 };
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [between] });
      assert.equal(await ghost.isVisible(), true);
      const floating = required(await ghost.boundingBox());
      assert.ok(Math.abs(floating.x + floating.width / 2 - between.x) < 1);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [finger] });
      await ghost.waitFor({ state: 'hidden' });
      assert.equal(await cell(9).evaluate((el) => el.classList.contains('preview-valid')), true);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      assert.equal(await page.locator('#score').innerText(), '19');
      assert.equal(await cell(9).evaluate((el) => el.classList.contains('filled')), true);
      assert.equal(await ghost.count(), 0);
      const another = required(await page.locator('#hand button:enabled').first().boundingBox());
      const next = { x: another.x + another.width / 2, y: another.y + another.height / 2 };
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [next] });
      await ghost.waitFor({ state: 'visible' });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await ghost.waitFor({ state: 'detached' });
      assert.equal(await ghost.count(), 0);
      assert.equal(await page.locator('#score').innerText(), '19');
      await touch.detach();
    } else {
      const from = required(await page.locator('#hand button:enabled').first().boundingBox());
      const to = required(await cell(9).boundingBox());
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
      assert.equal(await cell(9).evaluate((el) => el.classList.contains('preview-valid')), true);
      await page.mouse.up();
      assert.equal(await page.locator('#score').innerText(), '19');
      assert.equal(await cell(9).evaluate((el) => el.classList.contains('filled')), true);
    }
    assert.equal(await page.locator('#drag-hint').isHidden(), true);
    assert.equal(await page.locator('#hand-caption').isVisible(), true);
    assert.equal(await page.locator('#combo').innerText(), '連鎖 0');
    await page.locator('#settings > summary').click();
    await page.locator('#bgm-toggle').click();
    assert.equal(
      await page.locator('[data-sound="ambience"]').evaluate((el) => {
        if (!(el instanceof HTMLMediaElement)) throw new Error('Expected audio');
        return el.paused;
      }),
      true,
    );
    await page.locator('#se-toggle').click();
    const best = await page.locator('#best').innerText();
    await page.reload();
    await page.locator('.cell').first().waitFor();
    assert.equal(await page.locator('#best').innerText(), best);
    assert.equal(await page.locator('#score').innerText(), '0');
    assert.equal(await page.locator('#drag-hint').isHidden(), true);
    await page.locator('#settings > summary').click();
    assert.equal(await page.locator('#bgm-toggle').getAttribute('aria-pressed'), 'false');
    assert.equal(await page.locator('#se-toggle').getAttribute('aria-pressed'), 'false');
    await page.locator('#close-settings').click();
    await press(cell(2));
    await press(page.locator('#settings > summary'));
    await press(page.locator('#restart'));
    assert.equal(await page.locator('#score').innerText(), '0');
    assert.equal(await page.locator('#hand button:enabled').count(), 3);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      true,
    );
    assert.deepEqual(errors, []);
    if (process.env.BLOCK_SCREENSHOT_PATH && mobile)
      await page.screenshot({ path: process.env.BLOCK_SCREENSHOT_PATH, fullPage: true });
    await page.close();

    const comboPage = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
    await comboPage.addInitScript(() => {
      Math.random = () => 0;
    });
    await comboPage.goto(server.url + '/games/block-puzzle/');
    await comboPage.locator('.cell').first().waitFor();
    const place = async (index: number) => {
      const target = comboPage.locator(`[data-index="${index}"]`);
      if (mobile) await target.tap();
      else await target.click();
    };
    for (let i = 0; i < 7; i++) {
      await place(i);
      await place(i + 8);
    }
    await place(7);
    await place(15);
    assert.equal(await comboPage.locator('#score').innerText(), '39');
    assert.equal(await comboPage.locator('#combo').innerText(), '連鎖 2 ×1.25');
    assert.match(await comboPage.locator('#clear-effect').innerText(), /2 連鎖/);
    await comboPage.reload();
    await comboPage.locator('.cell').first().waitFor();
    for (let i = 1; i < 8; i++) {
      await place(i);
      await place(i * 8);
    }
    await place(0);
    assert.equal(await comboPage.locator('#score').innerText(), '55');
    assert.equal(await comboPage.locator('#lines').innerText(), '2');
    assert.equal(await comboPage.locator('#clear-effect').getAttribute('data-tier'), '2');
    await comboPage.waitForFunction(() => {
      return (() => {
        const media = document.querySelector('[data-sound="clear-2"]');
        return media instanceof HTMLMediaElement && media.currentTime > 0;
      })();
    });
    await comboPage.close();

    const endPage = await browser.newPage({ viewport, hasTouch: mobile, isMobile: mobile });
    await endPage.addInitScript(() => {
      Math.random = () => 12.5 / 29;
    });
    await endPage.goto(server.url + '/games/block-puzzle/');
    await endPage.locator('.cell').first().waitFor();
    for (const origin of [0, 3, 24, 27]) {
      const target = endPage.locator(`[data-index="${origin}"]`);
      if (mobile) await target.tap();
      else await target.click();
    }
    assert.equal(await endPage.locator('#finish').isVisible(), true);
    assert.equal(await endPage.locator('#final-score').innerText(), '36');
    await endPage.locator('#again').click();
    assert.equal(await endPage.locator('#finish').isHidden(), true);
    assert.equal(await endPage.locator('#score').innerText(), '0');
    await endPage.close();
    console.log('Block puzzle browser passed at', viewport.width, 'px');
  }

  const edgePage = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  await edgePage.addInitScript(() => {
    Math.random = () => 14.5 / 29;
  });
  await edgePage.goto(server.url + '/games/block-puzzle/');
  await edgePage.locator('.cell').first().waitFor();
  const cell = (index: number) => edgePage.locator(`[data-index="${index}"]`);
  const slot = edgePage.locator('[data-slot="0"]');
  const from = required(await slot.boundingBox());
  const first = required(await cell(0).boundingBox());
  const nextColumn = required(await cell(1).boundingBox());
  const nextRow = required(await cell(8).boundingBox());
  const stepX = nextColumn.x - first.x;
  const stepY = nextRow.y - first.y;
  const fingerAt = async (index: number) => {
    const box = required(await cell(index).boundingBox());
    return { x: box.x + (box.width + stepX) / 2, y: box.y + box.height + stepY + 24 };
  };
  const touch = await edgePage.context().newCDPSession(edgePage);
  const start = { x: from.x + from.width / 2, y: from.y + from.height / 2 };
  const ghost = edgePage.locator('.drag-ghost');
  assert.equal(await slot.locator('.tile').count(), 3);
  assert.equal(await edgePage.locator('#drag-hint').isVisible(), true);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  await ghost.waitFor({ state: 'visible' });
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [await fingerAt(63)],
  });
  assert.equal(await edgePage.locator('.preview-valid, .preview-invalid').count(), 0);
  assert.equal(await ghost.isVisible(), true, 'piece must remain visible with an empty footprint');
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.equal(await edgePage.locator('#score').innerText(), '0');
  assert.equal(await edgePage.locator('#hand button:enabled').count(), 3);
  assert.equal(await ghost.count(), 0);

  await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [start] });
  await touch.send('Input.dispatchTouchEvent', {
    type: 'touchMove',
    touchPoints: [await fingerAt(54)],
  });
  await ghost.waitFor({ state: 'hidden' });
  assert.equal(await edgePage.locator('.preview-valid').count(), 3);
  await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  assert.equal(await edgePage.locator('#score').innerText(), '3');
  assert.equal(await edgePage.locator('#hand button:enabled').count(), 2);
  for (const index of [55, 62, 63]) {
    assert.equal(await cell(index).evaluate((el) => el.classList.contains('filled')), true);
  }
  assert.equal(await edgePage.locator('#drag-hint').isHidden(), true);
  await touch.detach();
  await edgePage.close();
} finally {
  await browser?.close();
  await server.close();
}
