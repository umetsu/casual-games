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
    await page.getByRole('link', { name: /ブロックパズル/ }).click();
    await page.locator('.cell').first().waitFor();
    const press = (locator) => (mobile ? locator.tap() : locator.click());
    const cell = (index) => page.locator(`[data-index="${index}"]`);
    const slot = (index) => page.locator(`[data-slot="${index}"]`);
    assert.equal(await page.locator('.cell').count(), 64);
    assert.equal(await page.locator('#hand button:enabled').count(), 3);
    const handBox = await page.locator('#hand').boundingBox();
    assert.ok(handBox && handBox.y + handBox.height <= viewport.height);
    await press(slot(2));
    assert.equal(await slot(2).getAttribute('aria-pressed'), 'true');
    await press(cell(0));
    assert.equal(await slot(2).isDisabled(), true);
    assert.equal(await cell(0).getAttribute('data-color'), 'mint');
    await press(cell(0));
    assert.equal(await page.locator('#score').innerText(), '1');
    assert.match(await page.locator('#message').innerText(), /置けない/);
    for (let i = 1; i < 8; i++) await press(cell(i));
    assert.equal(await page.locator('#score').innerText(), '18');
    assert.equal(await page.locator('#lines').innerText(), '1');
    assert.equal(await page.locator('.cell.filled').count(), 0);
    if (mobile) {
      const from = await page.locator('#hand button:enabled').first().boundingBox();
      const to = await cell(9).boundingBox();
      const finger = { x: to.x + to.width / 2, y: to.y + to.height + 24 };
      const touch = await page.context().newCDPSession(page);
      await touch.send('Input.dispatchTouchEvent', {
        type: 'touchStart',
        touchPoints: [{ x: from.x + from.width / 2, y: from.y + from.height / 2 }],
      });
      await touch.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [finger] });
      assert.equal(await cell(9).evaluate((el) => el.classList.contains('preview-valid')), true);
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      assert.equal(await page.locator('#score').innerText(), '19');
      assert.equal(await cell(9).evaluate((el) => el.classList.contains('filled')), true);
      await touch.detach();
    } else {
      const from = await page.locator('#hand button:enabled').first().boundingBox();
      const to = await cell(9).boundingBox();
      await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
      await page.mouse.down();
      await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 10 });
      assert.equal(await cell(9).evaluate((el) => el.classList.contains('preview-valid')), true);
      await page.mouse.up();
      assert.equal(await page.locator('#score').innerText(), '19');
      assert.equal(await cell(9).evaluate((el) => el.classList.contains('filled')), true);
    }
    const best = await page.locator('#best').innerText();
    await page.reload();
    await page.locator('.cell').first().waitFor();
    assert.equal(await page.locator('#best').innerText(), best);
    assert.equal(await page.locator('#score').innerText(), '0');
    await press(cell(2));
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
} finally {
  await browser?.close();
  await server.close();
}
