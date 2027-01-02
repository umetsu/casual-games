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
    await page.waitForFunction(() => document.querySelector('#bake:enabled') !== null);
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
      await page.waitForFunction(
        (expected) => document.querySelector('#cookies')?.textContent === expected,
        String(index + 1),
      );
      assert.equal(await cookies.innerText(), String(index + 1));
    }
    const hint = page.locator('.tap-hint');
    if (mobile) await hint.tap();
    else await hint.click();
    await page.waitForFunction(() => Number(document.querySelector('#cookies')?.textContent) === 3);
    assert.equal(await cookies.innerText(), '3');
    const cookie = page.locator('.cookie');
    if (mobile) await cookie.tap();
    else await cookie.click();
    await page.waitForFunction(() => Number(document.querySelector('#cookies')?.textContent) === 4);
    assert.equal(await cookies.innerText(), '4');
    await bake.focus();
    await page.keyboard.press('Space');
    await page.waitForFunction(() => Number(document.querySelector('#cookies')?.textContent) === 5);
    assert.equal(await cookies.innerText(), '5');
    for (let i = 5; i < 15; i++) {
      if (mobile) await bake.tap();
      else await bake.click();
    }
    await page.waitForFunction(
      () => Number(document.querySelector('#cookies')?.textContent) === 15,
    );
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
    await page.waitForFunction(() => document.querySelector('#rate')?.textContent === '1');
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
    await page.waitForFunction(() => document.querySelector('#rate')?.textContent === '0');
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
  // 実際の画面で全種類の変化、最後から先頭へのループ、購入後の外観保持を確認する。
  const flavors = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  await flavors.addInitScript(() => {
    const params = new URL(location.href).searchParams;
    const baked = params.get('baked');
    const nativePlay = HTMLMediaElement.prototype.play;
    HTMLMediaElement.prototype.play = function (...args) {
      if (this.dataset.sound === 'appearance') {
        this.dataset.playCount = String(Number(this.dataset.playCount ?? 0) + 1);
      }
      return nativePlay.apply(this, args);
    };
    if (baked === null) return;
    localStorage.setItem(
      'cookie-workshop-v1',
      JSON.stringify({
        savedAt: Date.now(),
        workshop: {
          cookies: Number(baked),
          baked: Number(baked),
          levels: { assistant: 0, oven: 0, bakery: 0, recipe: Number(params.get('recipe') ?? 0) },
          remainder: 0,
        },
      }),
    );
  });
  const expected = [
    'chocolate-chip',
    'double-chocolate',
    'matcha',
    'strawberry',
    'lemon',
    'blueberry',
    'pistachio',
    'sesame',
    'caramel',
    'rainbow',
  ];
  const milestones = [50, 125, 238, 408, 663, 1046, 1621, 2484, 3779, 5722];
  const reward = flavors.locator('[data-sound="appearance"]');
  const backgrounds = new Set<string>();
  const shape = flavors.locator('.cookie');
  for (const [index, id] of expected.entries()) {
    await flavors.goto(server.url + '/games/cookie-workshop/?baked=' + (milestones[index] - 1));
    await flavors.waitForFunction(() => document.querySelector('#bake:enabled') !== null);
    assert.equal(await shape.getAttribute('data-appearance'), id);
    backgrounds.add(await shape.evaluate((node) => getComputedStyle(node).backgroundImage));
    const previousName = await flavors.locator('#cookie-name').innerText();
    assert.equal(await reward.getAttribute('data-play-count'), null);
    await flavors.locator('#bake').tap({ position: { x: 10, y: 10 } });
    const next = expected[(index + 1) % expected.length];
    await flavors.waitForFunction(
      (id) => document.querySelector('.cookie')?.getAttribute('data-appearance') === id,
      next,
    );
    assert.equal(await shape.getAttribute('data-appearance'), next);
    assert.notEqual(await flavors.locator('#cookie-name').innerText(), previousName);
    assert.equal(await reward.getAttribute('data-play-count'), '1');
    await flavors.waitForFunction(() => {
      const effect = document.querySelector('[data-sound="appearance"]');
      return effect instanceof HTMLMediaElement && effect.currentTime > 0 && effect.volume > 0;
    });
    if (process.env.COOKIE_SCREENSHOTS) {
      await flavors
        .locator('#bake')
        .screenshot({ path: process.env.COOKIE_SCREENSHOTS + '/flavor-' + index + '.png' });
    }
  }
  assert.equal(backgrounds.size, 10);
  // 最大レシピで連続タップしても、後半は見た目と達成音が頻繁に変わらない。
  await flavors.goto(server.url + '/games/cookie-workshop/?baked=100000&recipe=50');
  await flavors.waitForFunction(() => document.querySelector('#bake:enabled') !== null);
  assert.equal(await shape.getAttribute('data-appearance'), 'sesame');
  for (let i = 0; i < 20; i++) await flavors.locator('#bake').tap({ position: { x: 10, y: 10 } });
  await flavors.waitForFunction(
    () => document.querySelector('#cookies')?.getAttribute('title') === '101,020',
  );
  assert.equal(await shape.getAttribute('data-appearance'), 'sesame');
  assert.equal(await reward.getAttribute('data-play-count'), null);
  // 効果音OFFは達成音にも適用する。
  await flavors.goto(server.url + '/games/cookie-workshop/?baked=124');
  await flavors.locator('#settings > summary').tap();
  await flavors.locator('#se-toggle').tap();
  await flavors.locator('#close-settings').tap();
  await flavors.locator('#bake').tap();
  await flavors.waitForFunction(
    () => document.querySelector('.cookie')?.getAttribute('data-appearance') === 'matcha',
  );
  assert.equal(await shape.getAttribute('data-appearance'), 'matcha');
  assert.equal(await reward.getAttribute('data-play-count'), null);
  await flavors.locator('#settings > summary').tap();
  await flavors.locator('#se-toggle').tap();
  await flavors.locator('#close-settings').tap();
  await flavors.goto(server.url + '/games/cookie-workshop/?baked=50');
  await flavors.locator('[data-equipment="assistant"]').click();
  await flavors.waitForFunction(() => document.querySelector('#rate')?.textContent === '1');
  assert.equal(await shape.getAttribute('data-appearance'), 'double-chocolate');
  await flavors.goto(server.url + '/games/cookie-workshop/');
  await flavors.waitForFunction(() => document.querySelector('#bake:enabled') !== null);
  assert.equal(await shape.getAttribute('data-appearance'), 'double-chocolate');
  // 自動生産で境界をまたぐ場合も、同じ累計枚数のルールが適用される。
  await flavors.goto(server.url + '/games/cookie-workshop/?baked=49');
  await flavors.locator('[data-equipment="assistant"]').click();
  await flavors.waitForFunction(
    () => document.querySelector('.cookie')?.getAttribute('data-appearance') === 'double-chocolate',
  );
  assert.equal(await reward.getAttribute('data-play-count'), '1');
  await flavors.close();

  // 同一オリジンの2タブが共有する実際のロックとストレージで再現する。
  const context = await browser.newContext();
  const a = await context.newPage();
  const b = await context.newPage();
  const url = server.url + '/games/cookie-workshop/';
  for (const page of [a, b]) {
    await page.goto(url);
    await page.waitForFunction(() => document.querySelector('#bake:enabled') !== null);
  }
  await a.evaluate(() => {
    const button = document.querySelector('#bake');
    if (!(button instanceof HTMLButtonElement)) throw new Error('操作ボタンがない');
    for (let i = 0; i < 20; i++) button.click();
  });
  await a.waitForFunction(() => document.querySelector('#baked')?.textContent === '20');
  await b.waitForFunction(() => document.querySelector('#baked')?.textContent === '20');
  // 別タブでロックを保持したままタップし、解放前には保存できないことを確認する。
  const holder = await context.newPage();
  await holder.goto(url);
  await holder.waitForFunction(() => document.querySelector('#bake:enabled') !== null);
  await holder.evaluate(() => {
    void navigator.locks.request(
      'cookie-workshop-v1',
      () =>
        new Promise<void>((resolve) => {
          document.body.dataset.testLock = 'held';
          document.addEventListener('release-test-lock', () => resolve(), { once: true });
        }),
    );
  });
  await holder.waitForFunction(() => document.body.dataset.testLock === 'held');
  await Promise.all([a.locator('#bake').click(), b.locator('#bake').click()]);
  await holder.waitForFunction(
    async () =>
      ((await navigator.locks.query()).pending?.filter((lock) => lock.name === 'cookie-workshop-v1')
        .length ?? 0) >= 2,
  );
  assert.equal(await holder.locator('#baked').innerText(), '20');
  await holder.evaluate(() => document.dispatchEvent(new Event('release-test-lock')));
  await holder.close();
  const c = await context.newPage();
  // 両タブでの操作が保存されてから新しいタブを開く。
  await a.waitForFunction(() => {
    const raw = localStorage.getItem('cookie-workshop-v1');
    return raw !== null && JSON.parse(raw).workshop.baked === 22;
  });
  await c.goto(url);
  await c.waitForFunction(() => document.querySelector('#baked')?.textContent === '22');
  await Promise.all([
    a.locator('[data-equipment="assistant"]').click(),
    b.locator('[data-equipment="assistant"]').click(),
  ]);
  await c.waitForFunction(() => document.querySelector('#rate')?.textContent === '1');
  await c.waitForFunction(() => Number(document.querySelector('#baked')?.textContent) >= 23);
  await c.locator('#settings > summary').click();
  c.once('dialog', (dialog) => dialog.accept());
  await c.locator('#restart').click();
  await c.waitForFunction(() => document.querySelector('#baked')?.textContent === '0');
  await a.waitForFunction(() => document.querySelector('#baked')?.textContent === '0');
  await b.waitForFunction(() => document.querySelector('#baked')?.textContent === '0');
  await a.close();
  await b.close();
  await c.reload();
  await c.waitForFunction(() => document.querySelector('#bake:enabled') !== null);
  assert.equal(await c.locator('#baked').innerText(), '0');
  await context.close();
  console.log('クッキー工房: スマホ・PC・保存・放置収益・BGMと効果音を確認');
} finally {
  await browser?.close();
  await server.close();
}
