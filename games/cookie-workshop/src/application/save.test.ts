import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decode } from './save.js';
import { newWorkshop, bake } from '../domain/workshop.js';

test('保存した工房を復元する', () => {
  const saved = { workshop: bake(newWorkshop()), savedAt: 1000 };
  assert.deepEqual(decode(JSON.stringify(saved), 2000), saved);
});

test('欠落、破損、不正な値は新規の工房に戻す', () => {
  const fresh = { workshop: newWorkshop(), savedAt: 2000 };
  for (const raw of [
    null,
    '{',
    '{}',
    JSON.stringify({ workshop: { ...newWorkshop(), cookies: -1 }, savedAt: 1000 }),
    JSON.stringify({ workshop: { ...newWorkshop(), levels: { assistant: 51 } }, savedAt: 1000 }),
  ]) {
    assert.deepEqual(decode(raw, 2000), fresh);
  }
});
