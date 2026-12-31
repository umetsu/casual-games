import { storeId } from '../domain/board.js';
import {
  awaitingOpponent,
  changeDifficulty,
  changeMode,
  changeSpeed,
  commitMove,
  createSession,
  getPace,
  prepareMove,
  presentEvent,
  resetSession,
  toViewModel,
} from './session.js';

import type { Match, MoveEvent } from '../domain/match.js';
import type { Actor, Difficulty, Mode, Session, Speed, ViewModel } from './session.js';
export interface AudioPort {
  unlock: () => void;
  sound: (kind: MoveEvent['kind'] | 'finish', store?: boolean) => void;
}
export interface Scheduler<Handle> {
  delay: (ms: number) => Promise<void>;
  schedule: (callback: () => void | Promise<boolean>, ms: number) => Handle;
  cancel: (handle: Handle) => void;
}
export interface ControllerDeps<Handle> {
  render: (view: ViewModel) => void;
  audio: AudioPort;
  scheduler: Scheduler<Handle>;
  opponent: (match: Match, difficulty: Difficulty) => number | null;
  initialSession?: Session;
}
/**
 * Imperative application boundary. Render, audio, timer, and move choice are injected.
 * No browser APIs or DOM are owned here. A generation invalidates an animated move on reset.
 */
export function createGameController<Handle>({
  render,
  audio,
  scheduler,
  opponent,
  initialSession = createSession(),
}: ControllerDeps<Handle>) {
  let session = initialSession;
  let timer: Handle | null = null;
  let generation = 0;
  const publish = () => render(toViewModel(session));
  function cancel() {
    generation++;
    if (timer !== null) scheduler.cancel(timer);
    timer = null;
  }
  function scheduleOpponent() {
    if (timer !== null) scheduler.cancel(timer);
    timer = null;
    if (!awaitingOpponent(session)) return;
    const run = generation;
    timer = scheduler.schedule(
      () => {
        timer = null;
        if (run !== generation || !awaitingOpponent(session)) return;
        const pit = opponent(session.match, session.difficulty);
        if (pit !== null) return play(pit, 'computer');
      },
      Math.max(400, getPace(session) * 2),
    );
  }
  async function play(pit: number, actor: Actor = 'human') {
    const move = prepareMove(session, pit, actor);
    if (!move) return false;
    if (actor === 'human') audio.unlock();
    const run = ++generation;
    for (const event of move.events) {
      if (run !== generation) return false;
      session = presentEvent(session, move, event);
      publish();
      audio.sound(event.kind, event.target === storeId(session.match.turn));
      await scheduler.delay(
        event.kind === 'sow' ? getPace(session) : Math.max(350, getPace(session) * 1.5),
      );
    }
    if (run !== generation) return false;
    session = commitMove(session, move);
    publish();
    if (session.match.over) audio.sound('finish');
    scheduleOpponent();
    return true;
  }
  function reset() {
    cancel();
    session = resetSession(session);
    publish();
  }
  function setMode(mode: Mode) {
    cancel();
    session = changeMode(session, mode);
    publish();
  }
  function setSpeed(speed: Speed) {
    session = changeSpeed(session, speed);
    publish();
  }
  function setDifficulty(difficulty: Difficulty) {
    session = changeDifficulty(session, difficulty);
    publish();
  }
  return {
    start: publish,
    play,
    reset,
    setMode,
    setSpeed,
    setDifficulty,
    getSession: () => session,
  };
}
