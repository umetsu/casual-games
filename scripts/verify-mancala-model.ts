import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Board, Player } from '../games/mancala/src/domain/board.js';
import type { Match } from '../games/mancala/src/domain/match.js';
import { createMatch, legalMoves, playMove } from '../games/mancala/src/domain/match.js';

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

const start = prefix.reduce((match, pit) => {
  assert.ok(legalMoves(match).includes(pit), 'Fixture prefix must be legal');
  return playMove(match, pit).match;
}, createMatch());
assert.deepEqual(start.board, fixture);
assert.equal(start.turn, 0);
assert.equal(start.over, false);
assert.equal(sum(fixture), 48);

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
      'verification/mancala/Mancala.tla',
      '-config',
      'verification/mancala/' + config,
      '-workers',
      '1',
      ...extra,
    ],
    { cwd: root, encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 },
  );
  if (result.error) throw result.error;
  return { status: result.status, output: result.stdout + result.stderr };
}

/** Parse the stable TLC plain-text state format emitted by the pinned checker. */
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
        if (value === undefined) throw new Error('Missing model field: ' + name);
        return value;
      };
      const integer = (name: string) => {
        const value = Number(field(name));
        assert.ok(Number.isInteger(value), name + ' must be integer');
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

function initial(match: Match): State {
  return {
    board: match.board,
    turn: match.turn,
    phase: 'ready',
    hand: 0,
    actor: match.turn,
    cursor: 0,
    beforeCapture: fixture,
    afterCapture: fixture,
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

/** Translate real playMove(record: true) events into the model's phases.
 * No rule implementation is called from the TLA+ model itself.
 * Pickup/Sow snapshots come from events; capture/finish snapshots come from
 * the actual event/Match returned by the implementation.
 */
function observedMove(match: Match, pit: number): { match: Match; states: State[] } {
  assert.ok(legalMoves(match).includes(pit), 'Counterexample must select legal pits');
  const result = playMove(match, pit, { record: true });
  const states: State[] = [];
  let last = initial(match);
  for (const event of result.events) {
    if (event.kind === 'pickup' || event.kind === 'sow') {
      const final = event.kind === 'sow' && event.remaining === 0;
      const state: State = {
        ...initial(match),
        phase: final ? 'capture' : 'sowing',
        board: event.board,
        hand: event.remaining,
        cursor: event.target + 1,
        beforeCapture: final ? event.board : fixture,
        lastEmpty: final && last.board[event.target] === 0,
      };
      states.push(state);
      last = state;
    }
  }
  assert.equal(last.phase, 'capture', 'A legal move must finish sowing');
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
    assert.equal(sum(state.board) + state.hand, 48, 'Actual stones must be conserved');
    assert.ok(state.board.every((count) => Number.isInteger(count) && count >= 0));
    assert.ok(Number.isInteger(state.hand) && state.hand >= 0);
  }
  return { match: result.match, states };
}

/** Enumerate every legal continuation from the reachable full-board fixture.
 * Collapse only equivalent decision states (board, turn, over), because the
 * next legal move never consults previous animation/last-move metadata.
 * Every incoming move's snapshots are still included in the comparison.
 */
function actualReachable() {
  const states = new Set<string>([key(initial(start))]);
  const queue = [start];
  const decisions = new Set<string>();
  let transitions = 0;
  for (let i = 0; i < queue.length; i++) {
    const match = queue[i];
    const decision = JSON.stringify([match.board, match.turn, match.over]);
    if (decisions.has(decision)) continue;
    decisions.add(decision);
    for (const pit of legalMoves(match)) {
      const move = observedMove(match, pit);
      transitions++;
      for (const state of move.states) states.add(key(state));
      queue.push(move.match);
    }
  }
  return { states, decisions: decisions.size, transitions };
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

const small = run('Mancala.cfg');
assert.equal(small.status, 0, small.output);
assert.ok(small.output.includes('Model checking completed. No error has been found.'));
console.log(
  'Small model:',
  small.output.match(/\d+ distinct states found, 0 states left on queue\./)?.[0],
);

const temp = mkdtempSync(join(tmpdir(), 'mancala-model-'));
try {
  const dump = join(temp, 'reachable');
  const normal = run('Bridge.cfg', ['-dump', dump]);
  assert.equal(normal.status, 0, normal.output);
  assert.ok(normal.output.includes('Model checking completed. No error has been found.'));
  const model = new Set(parseStates(readFileSync(dump + '.dump', 'utf8')).map(key));
  const actual = actualReachable();
  const modelOnly = [...model].filter((state) => !actual.states.has(state));
  const codeOnly = [...actual.states].filter((state) => !model.has(state));
  assert.deepEqual(modelOnly, [], 'Model states missing from actual code');
  assert.deepEqual(codeOnly, [], 'Actual code states missing from model');
  console.log(
    'Full-board fixture:',
    JSON.stringify({
      modelStates: model.size,
      actualStates: actual.states.size,
      decisionStates: actual.decisions,
      legalMoveTransitions: actual.transitions,
    }),
  );

  for (const fault of faults) {
    const reduced = verifyFault('Fault-' + fault.name + '.cfg', fault.invariant);
    const full = verifyFault('Bridge-fault-' + fault.name + '.cfg', fault.invariant);
    const picks = [...full.output.matchAll(/^State \d+: <Pick\((\d+)\)/gm)].map(
      (match) => Number(match[1]) - 1,
    );
    assert.ok(picks.length > 0);
    let match = start;
    const observed: State[] = [initial(start)];
    for (const pit of picks) {
      const move = observedMove(match, pit);
      observed.push(...move.states);
      match = move.match;
    }
    assert.ok(observed.length >= full.trace.length);
    for (let i = 0; i < full.trace.length - 1; i++) {
      assert.equal(key(observed[i]), key(full.trace[i]), 'Trace diverged before injected fault');
    }
    const index = full.trace.length - 1;
    const broken = full.trace[index];
    const real = observed[index];
    assert.notEqual(key(broken), key(real), 'Injected violation was reproduced by actual code');
    assert.ok(
      actual.states.has(key(real)),
      'Actual state is not covered by the passing bridge model',
    );
    console.log(
      JSON.stringify({
        fault: fault.name,
        invariant: fault.invariant,
        reducedTraceStates: reduced.trace.length,
        fullTraceStates: full.trace.length,
        actualPitChoices: picks,
        broken: {
          phase: broken.phase,
          stones: sum(broken.board) + broken.hand,
          hand: broken.hand,
          turn: broken.turn,
          captured: broken.captured,
          winner: broken.winner,
          stores: [broken.board[6], broken.board[13]],
        },
        actual: {
          phase: real.phase,
          stones: sum(real.board) + real.hand,
          hand: real.hand,
          turn: real.turn,
          captured: real.captured,
          winner: real.winner,
          stores: [real.board[6], real.board[13]],
        },
      }),
    );
  }
} finally {
  rmSync(temp, { recursive: true, force: true });
}
console.log(
  'All eight injected faults detected in both models; actual code replays diverge only at the injected fault.',
);
