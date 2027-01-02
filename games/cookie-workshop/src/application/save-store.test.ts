import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createSaveStore } from './save-store.js';
import { applyAction, type Action } from './controller.js';
import type { Save } from './save.js';
import { newWorkshop, equipment } from '../domain/workshop.js';

test('二つのタブの読み込み・更新・保存を排他し、自動生産を二重計上しない', async () => {
  let now = 0;
  let saved: Save = { workshop: { ...newWorkshop(), cookies: 15, baked: 15 }, savedAt: 0 };
  let tail = Promise.resolve();
  let held = false;
  function exclusive<T>(run: () => T): Promise<T> {
    const next = tail.then(() => {
      assert.equal(held, false);
      held = true;
      try {
        return run();
      } finally {
        held = false;
      }
    });
    tail = next.then(() => undefined);
    return next;
  }
  const deps = {
    now: () => now,
    read: () => {
      assert.equal(held, true);
      return JSON.stringify(saved);
    },
    write: (save: Save) => {
      assert.equal(held, true);
      saved = save;
    },
    exclusive,
    onUnavailable: () => assert.fail('保存できない'),
  };
  const a = createSaveStore(deps);
  const b = createSaveStore(deps);
  function submit(store: typeof a, action: Action) {
    return store.transact((current, time) => {
      const result = applyAction(current, time, action);
      return { save: result.save, result };
    });
  }
  await Promise.all([submit(a, { kind: 'tap' }), submit(b, { kind: 'tap' })]);
  assert.equal(saved.workshop.cookies, 17);
  const bought = await Promise.all([
    submit(a, { kind: 'purchase', item: equipment[0] }),
    submit(b, { kind: 'purchase', item: equipment[0] }),
  ]);
  assert.deepEqual(
    bought.map((x) => x.bought),
    [true, false],
  );
  now = 2000;
  await Promise.all([submit(a, { kind: 'tick' }), submit(b, { kind: 'tick' })]);
  assert.equal(saved.workshop.cookies, 4);
  assert.equal(saved.workshop.baked, 19);
  await submit(a, { kind: 'restart' });
  await submit(b, { kind: 'tick' });
  assert.deepEqual(saved.workshop, newWorkshop());
});

test('排他不能・保存不能では共有データを上書きせず、タブ内の進捗を保持する', async () => {
  const initial = { workshop: newWorkshop(), savedAt: 0 };
  for (const mode of ['no-lock', 'denied', 'write-error']) {
    let warnings = 0;
    let writes = 0;
    const store = createSaveStore({
      now: () => 0,
      read: () => JSON.stringify(initial),
      write: () => {
        writes++;
        throw new Error('保存不能');
      },
      exclusive:
        mode === 'no-lock'
          ? undefined
          : async (run) => {
              if (mode === 'denied') throw new Error('排他不能');
              return run();
            },
      onUnavailable: () => warnings++,
    });
    const tap = () =>
      store.transact((current, now) => {
        const result = applyAction(current, now, { kind: 'tap' });
        return { save: result.save, result: result.save.workshop.baked };
      });
    assert.equal(await tap(), 1);
    assert.equal(await tap(), 2);
    assert.equal(writes, mode === 'write-error' ? 1 : 0);
    assert.ok(warnings > 0);
  }
});
