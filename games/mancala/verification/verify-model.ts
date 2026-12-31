import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import type { Board, Player } from '../src/domain/board.js';
import type { Match } from '../src/domain/match.js';
import { createMatch, legalMoves, playMove } from '../src/domain/match.js';

type Phase = 'ready' | 'sowing' | 'capture' | 'settle' | 'done';
type ModelWinner = -2 | -1 | Player;
interface State {
  board: Board;
  turn: Player;
  phase: Phase;
  hand: number;
  actor: Player;
  cursor: number;
  beforeCapture: Board;
  afterCapture: Board;
  lastEmpty: boolean;
  captured: number;
  completed: boolean;
  extra: boolean;
  winner: ModelWinner;
}

const prefix = [
  3, 9, 7, 5, 12, 2, 7, 0, 11, 4, 10, 2, 9, 10, 0, 7, 4, 3, 12, 2, 11, 1, 10, 2, 11, 9, 3, 0, 12, 4,
  8, 4, 9, 5, 12, 0, 11, 2, 12, 9, 4, 10, 1, 3, 12, 7, 2, 8, 5, 11,
];
const fixture: Board = [0, 0, 0, 1, 2, 0, 23, 1, 1, 1, 1, 0, 0, 18];
const sum = (board: Board) => board.reduce((total, value) => total + value, 0);

function replayStart(picks: readonly number[], board: Board, turn: Player): Match {
  const match = picks.reduce((current, pit) => {
    assert.ok(legalMoves(current).includes(pit), '初期盤面を再現する手順は合法でなければならない');
    return playMove(current, pit).match;
  }, createMatch());
  assert.deepEqual(match.board, board, '合法手の再生で初期盤面が一致しない');
  assert.equal(match.turn, turn);
  assert.equal(match.over, false);
  assert.equal(sum(board), 48);
  return match;
}

const start = replayStart(prefix, fixture, 0);
const drawPrefix = [
  0, 8, 5, 10, 0, 11, 0, 12, 1, 7, 11, 12, 4, 9, 1, 11, 8, 5, 12, 1, 7, 3, 11, 8, 0, 12, 4, 11, 2,
  10, 2, 8, 5, 9, 4, 1, 8, 5, 11, 4, 10, 0, 12, 0, 11, 3,
];
const drawStart = replayStart(drawPrefix, [0, 3, 3, 0, 2, 0, 16, 0, 0, 0, 0, 0, 1, 23], 1);

const root = process.cwd();
const checker = join(root, 'node_modules', 'tla', 'dist', 'cli.js');
const installed: unknown = JSON.parse(
  readFileSync(join(root, 'node_modules', 'tla', 'package.json'), 'utf8'),
);
assert.ok(typeof installed === 'object' && installed !== null && 'version' in installed);
assert.equal(installed.version, '0.0.37');

function run(config: string, extra: string[] = []) {
  const result = spawnSync(
    process.execPath,
    [
      checker,
      'games/mancala/verification/Mancala.tla',
      '-config',
      'games/mancala/verification/' + config,
      '-workers',
      '1',
      ...extra,
    ],
    { cwd: root, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

/** 固定バージョンの検査器が出力する TLC のプレーンテキスト形式の状態を読み取る。 */
function parseStates(output: string): State[] {
  return output
    .split(/^State \d+:.*$/m)
    .slice(1)
    .map((block) => {
      const fields = new Map<string, string>();
      for (const line of block.split('\n')) {
        const match = line.match(/^\/\\\s+(\w+)\s+=\s+(.*)$/);
        if (match) fields.set(match[1], match[2].trim());
      }
      const field = (name: string) => {
        const value = fields.get(name);
        if (value === undefined) throw new Error('モデルの項目が不足しています: ' + name);
        return value;
      };
      const integer = (name: string) => {
        const value = Number(field(name));
        assert.ok(Number.isInteger(value), name + ' は整数でなければならない');
        return value;
      };
      const bool = (name: string) => {
        const value = field(name);
        assert.ok(value === 'TRUE' || value === 'FALSE');
        return value === 'TRUE';
      };
      const player = (name: string): Player => {
        const value = integer(name);
        assert.ok(value === 0 || value === 1);
        return value;
      };
      const sequence = (name: string): Board => {
        const value = field(name);
        assert.ok(value.startsWith('<<') && value.endsWith('>>'));
        const numbers = value.slice(2, -2).split(',').map(Number);
        assert.ok(numbers.every(Number.isInteger));
        return numbers;
      };
      const phase = field('phase').replaceAll('"', '');
      assert.ok(
        phase === 'ready' ||
          phase === 'sowing' ||
          phase === 'capture' ||
          phase === 'settle' ||
          phase === 'done',
      );
      const winner = integer('winner');
      assert.ok(winner === -2 || winner === -1 || winner === 0 || winner === 1);
      return {
        board: sequence('board'),
        turn: player('turn'),
        phase,
        hand: integer('hand'),
        actor: player('actor'),
        cursor: integer('cursor'),
        beforeCapture: sequence('beforeCapture'),
        afterCapture: sequence('afterCapture'),
        lastEmpty: bool('lastEmpty'),
        captured: integer('captured'),
        completed: bool('completed'),
        extra: bool('extra'),
        winner,
      };
    });
}

function initial(match: Match, startBoard: Board): State {
  return {
    board: match.board,
    turn: match.turn,
    phase: 'ready',
    hand: 0,
    actor: match.turn,
    cursor: 0,
    beforeCapture: startBoard,
    afterCapture: startBoard,
    lastEmpty: false,
    captured: 0,
    completed: false,
    extra: false,
    winner: -2,
  };
}

function key(state: State) {
  return JSON.stringify([
    state.board,
    state.turn,
    state.phase,
    state.hand,
    state.actor,
    state.cursor,
    state.beforeCapture,
    state.afterCapture,
    state.lastEmpty,
    state.captured,
    state.completed,
    state.extra,
    state.winner,
  ]);
}

/** 実コードの playMove(record: true) のイベントをモデルの段階に対応づける。
 * TLA+ モデル自体は実装のルール関数を呼び出さない。
 * 石の取り出し・石まきはイベント、横取り・終局は実際のイベントと
 * 実装が返した Match の盤面から状態を取得する。
 */
function observedMove(
  match: Match,
  pit: number,
  startBoard: Board,
): { match: Match; states: State[] } {
  assert.ok(legalMoves(match).includes(pit), '反例は合法な穴を選択しなければならない');
  const result = playMove(match, pit, { record: true });
  const states: State[] = [];
  let last = initial(match, startBoard);
  for (const event of result.events) {
    if (event.kind === 'pickup' || event.kind === 'sow') {
      const final = event.kind === 'sow' && event.remaining === 0;
      const state: State = {
        ...initial(match, startBoard),
        phase: final ? 'capture' : 'sowing',
        board: event.board,
        hand: event.remaining,
        cursor: event.target + 1,
        beforeCapture: final ? event.board : startBoard,
        lastEmpty: final && last.board[event.target] === 0,
      };
      states.push(state);
      last = state;
    }
  }
  assert.equal(last.phase, 'capture', '合法手は石まきを完了しなければならない');
  const capture = result.events.find((event) => event.kind === 'capture');
  const captured = capture?.captured ?? 0;
  const afterCapture = capture?.board ?? last.board;
  const settle: State = {
    ...last,
    phase: 'settle',
    board: afterCapture,
    afterCapture,
    captured,
  };
  states.push(settle);

  const move = result.match.last;
  assert.ok(move);
  assert.equal(move.captured, captured);
  const finished: State = {
    ...settle,
    board: result.match.board,
    turn: result.match.turn,
    phase: result.match.over ? 'done' : 'ready',
    completed: true,
    extra: move.extra,
    winner: result.match.winner ?? -2,
  };
  states.push(finished);
  for (const state of states) {
    assert.equal(sum(state.board) + state.hand, 48, '実コードの石の総数は保存されなければならない');
    assert.ok(state.board.every((count) => Number.isInteger(count) && count >= 0));
    assert.ok(Number.isInteger(state.hand) && state.hand >= 0);
  }
  return { match: result.match, states };
}

/** 実際に到達できる標準盤面から、すべての合法手を順に展開する。
 * 次の合法手は前のアニメーションや一手の情報に依存しないため、
 * 盤面・手番・終局状態が等しい次の手の選択状態だけを重複排除する。
 * 各手の途中・完了時の状態はすべて照合対象に含める。
 */
function actualReachable(initialMatch: Match) {
  const startBoard = initialMatch.board;
  const states = new Set<string>([key(initial(initialMatch, startBoard))]);
  const queue = [initialMatch];
  const decisions = new Set<string>();
  let transitions = 0;
  let maxPicked = 0;
  const winners = new Set<ModelWinner>();
  for (let i = 0; i < queue.length; i++) {
    const match = queue[i];
    const decision = JSON.stringify([match.board, match.turn, match.over]);
    if (decisions.has(decision)) continue;
    decisions.add(decision);
    if (match.over && match.winner !== null) winners.add(match.winner);
    for (const pit of legalMoves(match)) {
      maxPicked = Math.max(maxPicked, match.board[pit]);
      const move = observedMove(match, pit, startBoard);
      transitions++;
      for (const state of move.states) states.add(key(state));
      queue.push(move.match);
    }
  }
  return { states, decisions: decisions.size, transitions, maxPicked, winners };
}

const faults = [
  { name: 'stone', invariant: 'StoneConservation' },
  { name: 'negative', invariant: 'Nonnegative' },
  { name: 'turn', invariant: 'TurnAndEnd' },
  { name: 'finish', invariant: 'TurnAndEnd' },
  { name: 'winner', invariant: 'TurnAndEnd' },
  { name: 'capture', invariant: 'CaptureCorrect' },
  { name: 'misscapture', invariant: 'CaptureCorrect' },
  { name: 'credit', invariant: 'CaptureCorrect' },
];

function verifyFault(config: string, invariant: string) {
  const result = run(config);
  assert.equal(result.status, 12, result.output);
  assert.ok(
    result.output.includes('Error: Invariant ' + invariant + ' is violated.'),
    result.output,
  );
  const trace = parseStates(result.output);
  assert.ok(trace.length >= 2);
  return { trace, output: result.output };
}

function verifySmall() {
  const small = run('Mancala.cfg');
  assert.equal(small.status, 0, small.output);
  assert.ok(small.output.includes('Model checking completed. No error has been found.'));
  console.log(
    '縮小モデル:',
    small.output.match(/(\d+) distinct states found, 0 states left on queue\./)?.[1] +
      ' 状態、未探索キュー0',
  );
}

function verifyBridge(initialMatch: Match, config: string, label: string, temp: string) {
  const dump = join(temp, config);
  const normal = run(config, ['-dump', dump]);
  assert.equal(normal.status, 0, normal.output);
  assert.ok(normal.output.includes('Model checking completed. No error has been found.'));
  const model = new Set(parseStates(readFileSync(dump + '.dump', 'utf8')).map(key));
  const actual = actualReachable(initialMatch);
  const modelOnly = [...model].filter((state) => !actual.states.has(state));
  const codeOnly = [...actual.states].filter((state) => !model.has(state));
  assert.deepEqual(modelOnly, [], '実コードに存在しないモデルの状態');
  assert.deepEqual(codeOnly, [], 'モデルに存在しない実コードの状態');
  console.log(
    label + ':',
    JSON.stringify({
      モデル状態数: model.size,
      実コード状態数: actual.states.size,
      手の選択状態数: actual.decisions,
      合法手遷移数: actual.transitions,
      一手の最大石数: actual.maxPicked,
      終局の勝者: [...actual.winners],
    }),
  );

  return actual;
}

function verifyAll() {
  verifySmall();
  const temp = mkdtempSync(join(tmpdir(), 'mancala-model-'));
  try {
    const actual = verifyBridge(start, 'Bridge.cfg', '実盤面終盤モデル', temp);
    const draw = verifyBridge(drawStart, 'Draw.cfg', '引き分け実盤面モデル', temp);
    assert.ok(draw.winners.has(-1), '引き分け終局の状態が検証範囲に含まれていない');

    for (const fault of faults) {
      const reduced = verifyFault('Fault-' + fault.name + '.cfg', fault.invariant);
      const full = verifyFault('Bridge-fault-' + fault.name + '.cfg', fault.invariant);
      const picks = [...full.output.matchAll(/^State \d+: <Pick\((\d+)\)/gm)].map(
        (match) => Number(match[1]) - 1,
      );
      assert.ok(picks.length > 0);
      let match = start;
      const observed: State[] = [initial(start, start.board)];
      for (const pit of picks) {
        const move = observedMove(match, pit, start.board);
        observed.push(...move.states);
        match = move.match;
      }
      assert.ok(observed.length >= full.trace.length);
      for (let i = 0; i < full.trace.length - 1; i++) {
        assert.equal(key(observed[i]), key(full.trace[i]), '意図した故障より前に手順が不一致');
      }
      const index = full.trace.length - 1;
      const broken = full.trace[index];
      const real = observed[index];
      assert.notEqual(key(broken), key(real), '意図した違反が実コードでも再現された');
      assert.ok(actual.states.has(key(real)), '実コードの状態が正常な実盤面モデルに含まれていない');
      console.log(
        JSON.stringify({
          故障: fault.name,
          不変条件: fault.invariant,
          縮小版反例状態数: reduced.trace.length,
          実盤面版反例状態数: full.trace.length,
          実コードの穴選択: picks,
          故障版: {
            段階: broken.phase,
            石の総数: sum(broken.board) + broken.hand,
            手元の石: broken.hand,
            手番: broken.turn,
            横取り数: broken.captured,
            勝者: broken.winner,
            ストア: [broken.board[6], broken.board[13]],
          },
          実コード: {
            段階: real.phase,
            石の総数: sum(real.board) + real.hand,
            手元の石: real.hand,
            手番: real.turn,
            横取り数: real.captured,
            勝者: real.winner,
            ストア: [real.board[6], real.board[13]],
          },
        }),
      );
    }
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
  console.log(
    '縮小・実盤面終盤の両モデルで8種類の意図した故障を検出し、実コードとの差は故障した遷移で初めて発生した。',
  );
}

function main() {
  const args = process.argv.slice(2);
  if (args.length === 0) {
    verifyAll();
    return;
  }
  const { values } = parseArgs({
    args,
    options: { model: { type: 'string' }, fault: { type: 'string' } },
  });
  const model = values.model;
  const faultName = values.fault;
  assert.ok(
    model === 'small' || model === 'bridge' || model === 'draw',
    '使用方法: npm run verify:mancala -- --model small|bridge|draw [--fault 故障名]',
  );
  if (faultName !== undefined) {
    assert.ok(model !== 'draw', '引き分けモデルは正常版のみ指定可能');
    const fault = faults.find(({ name }) => name === faultName);
    assert.ok(fault, '未定義の故障名: ' + faultName);
    const config = (model === 'small' ? 'Fault-' : 'Bridge-fault-') + fault.name + '.cfg';
    const result = verifyFault(config, fault.invariant);
    console.log(result.output);
    console.log('意図した反例を検出: ' + fault.invariant);
    return;
  }
  const config = model === 'small' ? 'Mancala.cfg' : model === 'draw' ? 'Draw.cfg' : 'Bridge.cfg';
  const result = run(config);
  assert.equal(result.status, 0, result.output);
  assert.ok(result.output.includes('Model checking completed. No error has been found.'));
  console.log(result.output);
}

main();
