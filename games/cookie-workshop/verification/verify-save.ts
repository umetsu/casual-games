import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { applyAction, type Action } from '../src/application/controller.js';
import { createSaveStore } from '../src/application/save-store.js';
import type { Save } from '../src/application/save.js';
import { equipment, newWorkshop } from '../src/domain/workshop.js';

const initial: Save = { workshop: { ...newWorkshop(), cookies: 15, baked: 15 }, savedAt: 0 };
const actions: Action[] = [
  { kind: 'tap' },
  { kind: 'tick' },
  { kind: 'purchase', item: equipment[0] },
  { kind: 'restart' },
];
const modelDir = 'games/cookie-workshop/verification/';
function run(fault: string, extra: string[] = []) {
  const result = spawnSync(
    process.execPath,
    [
      'node_modules/tla/dist/cli.js',
      join(temp, 'SaveProtocol.tla'),
      '-config',
      join(temp, fault + '.cfg'),
      '-workers',
      '1',
      ...extra,
    ],
    { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

function parseStates(output: string) {
  return output
    .split(/^State \d+:.*$/m)
    .slice(1)
    .map((block) => {
      function field(name: string) {
        const match = block.match(new RegExp('^/\\\\\\s+' + name + ' = (.*)$', 'm'));
        assert.ok(match, name + ' が出力されていない');
        return match[1];
      }
      function numbers(name: string) {
        return [...field(name).matchAll(/\d+/g)].map((match) => Number(match[0]));
      }
      return {
        steps: Number(field('steps')),
        saved: numbers('saved'),
        expected: numbers('expected'),
        pending: numbers('pending'),
        last: numbers('last'),
      };
    });
}
const key = (steps: number, state: readonly number[]) => JSON.stringify([steps, ...state]);
const tuple = (save: Save) => [
  save.workshop.cookies,
  save.workshop.baked,
  save.workshop.levels.assistant,
  save.savedAt / 1000,
];
type Move = { tab: number; action: number; time: number };

function session() {
  let now = 0;
  let saved = initial;
  let tail = Promise.resolve();
  let held = false;
  function exclusive<T>(operation: () => T): Promise<T> {
    const next = tail.then(() => {
      assert.equal(held, false);
      held = true;
      try {
        return operation();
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
      assert.equal(held, true, '排他外で読み込んでいる');
      return JSON.stringify(saved);
    },
    write: (save: Save) => {
      assert.equal(held, true, '排他外で保存している');
      saved = save;
    },
    exclusive,
    onUnavailable: () => assert.fail('照合中に保存不能'),
  };
  const tabs = [createSaveStore(deps), createSaveStore(deps)];
  return {
    async commit(move: Move) {
      now = move.time * 1000;
      const result = await tabs[move.tab].transact((current, time) => {
        const next = applyAction(current, time, actions[move.action - 1]).save;
        return { save: next, result: tuple(next) };
      });
      assert.deepEqual(tuple(saved), result, '実際に保存された状態と戻り値が不一致');
      return tuple(saved);
    },
  };
}

// 二つの同一ストアを使い続け、各タブの操作列を最大3回まで実コードで再生する。
// モデルと実コード双方の保存状態集合（操作回数込み）の一致を検査する。
async function actualStates(transitions: ReadonlyMap<string, readonly number[]>) {
  const states = new Set([key(0, tuple(initial))]);
  const moves: Move[] = [];
  for (const tab of [0, 1])
    for (const action of [1, 2, 3, 4])
      for (const time of [0, 1]) {
        moves.push({ tab, action, time });
      }
  for (const a of moves)
    for (const b of moves)
      for (const c of moves) {
        const actual = session();
        let steps = 0;
        let previous = tuple(initial);
        for (const move of [a, b, c]) {
          steps++;
          const expected = transitions.get(JSON.stringify([...previous, move.action, move.time]));
          assert.ok(expected, 'モデルに存在しない遷移');
          const observed = await actual.commit(move);
          assert.deepEqual(
            observed,
            expected,
            '同じ操作列でモデルと実コードの遷移が不一致: ' + JSON.stringify({ previous, move }),
          );
          previous = observed;
          states.add(key(steps, observed));
        }
      }
  return states;
}

const temp = mkdtempSync(join(tmpdir(), 'cookie-save-model-'));
try {
  // モデル検査器が出す反例ファイルも一時領域だけに保存する。
  for (const file of ['SaveProtocol.tla', 'none.cfg', 'stale.cfg', 'unlocked.cfg']) {
    copyFileSync(modelDir + file, join(temp, file));
  }
  const dump = join(temp, 'states');
  const healthy = run('none', ['-dump', dump]);
  assert.equal(healthy.status, 0, healthy.output);
  assert.ok(healthy.output.includes('Model checking completed. No error has been found.'));
  const count = healthy.output.match(/(\d+) distinct states found, 0 states left on queue\./)?.[1];
  assert.ok(count);
  const model = parseStates(readFileSync(dump + '.dump', 'utf8'));
  assert.equal(model.length, Number(count));
  const modelSaves = new Set(model.map((s) => key(s.steps, s.saved)));
  // モデルの各コミットが記録した直前状態・操作・時刻を鍵として遷移表を作る。
  const transitions = new Map<string, readonly number[]>();
  for (const state of model) {
    if (state.steps === 0) continue;
    const edge = JSON.stringify(state.last);
    const known = transitions.get(edge);
    if (known) assert.deepEqual(known, state.saved);
    transitions.set(edge, state.saved);
  }
  const actual = await actualStates(transitions);
  assert.deepEqual(
    [...actual].sort(),
    [...modelSaves].sort(),
    'モデルと実コードの到達可能保存状態が不一致',
  );
  console.log(
    '正常モデル: ' + count + '状態、未探索0、実コードと保存状態' + actual.size + '件が一致',
  );

  console.log('モデルの保存遷移' + transitions.size + '件を操作列ごとに実コードと照合');
  for (const fault of ['stale', 'unlocked']) {
    const broken = run(fault);
    assert.equal(broken.status, 12, broken.output);
    assert.ok(
      broken.output.includes('Error: Invariant SaveConsistent is violated.'),
      broken.output,
    );
    const trace = parseStates(broken.output);
    assert.ok(trace.length >= 3);
    const actual = session();
    const history: Move[] = [];
    for (let i = 1; i < trace.length; i++) {
      const before = trace[i - 1];
      const after = trace[i];
      if (before.steps === after.steps) continue;
      const tab = [0, 1].find((t) => before.pending[t * 2] !== 0 && after.pending[t * 2] === 0);
      assert.notEqual(tab, undefined);
      if (tab === undefined) throw new Error('コミットしたタブが不明');
      const move = { tab, action: before.pending[tab * 2], time: before.pending[tab * 2 + 1] };
      history.push(move);
      const result = await actual.commit(move);
      assert.deepEqual(result, after.expected, '反例の操作列を実装で再生して逐次仕様と照合');
      if (i === trace.length - 1)
        assert.notDeepEqual(result, after.saved, '故障版と同じ巻き戻りが実装にもある');
    }
    console.log(
      JSON.stringify({
        故障: fault,
        反例状態数: trace.length,
        操作列: history,
        故障版: trace.at(-1)?.saved,
        修正実装: trace.at(-1)?.expected,
      }),
    );
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
