import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createController } from './controller.js';
import { newWorkshop, equipment, type Workshop } from '../domain/workshop.js';
import { createSaveStore } from './save-store.js';
import type { Save } from './save.js';

test('時計を注入して放置収益・購入・再読込・時計の巻き戻しを検証する', async () => {
  let now = 1000;
  let saved: Save = { workshop: { ...newWorkshop(), cookies: 15, baked: 15 }, savedAt: now };
  let shown: Workshop = newWorkshop();
  let offline = 0;
  const store = createSaveStore({
    now: () => now,
    read: () => JSON.stringify(saved),
    write: (value: Save) => {
      saved = value;
    },
    exclusive: async (run) => run(),
    onUnavailable: () => assert.fail('保存できない'),
  });
  const deps = {
    store,
    render: (value: Workshop, bonus: number) => {
      shown = value;
      offline = bonus;
    },
  };
  const controller = createController(deps);
  await controller.start();
  assert.equal(await controller.purchase(equipment[0]), true);
  assert.equal(await controller.purchase(equipment[1]), false);
  now += 1500;
  await controller.tick();
  assert.equal(shown.cookies, 1);
  now += 500;
  await controller.tap();
  assert.equal(shown.cookies, 3);
  now += 10 * 3600000;
  const restored = createController(deps);
  await restored.start();
  assert.equal(offline, 28800);
  assert.equal(shown.cookies, 28803);
  const originalTime = now;
  now -= 5000;
  await restored.tick();
  now = originalTime;
  await restored.tick();
  assert.equal(shown.cookies, 28803);
  await restored.restart();
  assert.deepEqual(shown, newWorkshop());
  assert.equal(offline, 0);
});
