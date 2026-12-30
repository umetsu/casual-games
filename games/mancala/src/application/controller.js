import { storeId } from '../domain/board.js?v=domain1';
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
} from './session.js?v=domain1';

/**
 * Imperative application boundary. Render, audio, timer, and move choice are injected.
 * No browser APIs or DOM are owned here. A generation invalidates an animated move on reset.
 */
export function createGameController({
  render,
  audio,
  scheduler,
  opponent,
  initialSession = createSession(),
}) {
  let session = initialSession;
  let timer = null;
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
        return play(pit, 'computer');
      },
      Math.max(400, getPace(session) * 2),
    );
  }
  async function play(pit, actor = 'human') {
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
  function setMode(mode) {
    cancel();
    session = changeMode(session, mode);
    publish();
  }
  function setSpeed(speed) {
    session = changeSpeed(session, speed);
    publish();
  }
  function setDifficulty(difficulty) {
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
