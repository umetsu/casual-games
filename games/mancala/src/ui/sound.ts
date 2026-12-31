// Original rendered MP3 ambience and stone impacts. Standard HTML audio works
// with browser autoplay policies: try on load, retry on the first real tap.
export function createSound() {
  const $ = (id: string) => document.getElementById(id);
  const files = {
    pickup: 'pickup',
    sow: 'stone',
    store: 'store',
    capture: 'capture',
    sweep: 'capture',
    finish: 'finish',
  };
  const makeAudio = (name: string, volume: number, loop = false) => {
    const el = document.createElement('audio');
    el.src = new URL('../../assets/audio/' + name + '-v1.mp3', import.meta.url).href;
    el.preload = 'auto';
    el.volume = volume;
    el.loop = loop;
    el.hidden = true;
    el.dataset.sound = name;
    document.body.append(el);
    return el;
  };
  const music = makeAudio('ambience', 0.6, true);
  const effects = new Map(
    [...new Set(Object.values(files))].map((name) => [name, makeAudio(name, 0.88)]),
  );
  let fx = true,
    bgm = true,
    pending = false,
    pendingGesture = false,
    blocked = false,
    waitingForTap = false,
    attempt = 0;
  const report = () => {
    const el = $('sound-status');
    if (!el) return;
    el.textContent =
      !fx && !bgm
        ? '消音中'
        : blocked
          ? '再生できません。端末のメディア音量やサイト設定をご確認ください。'
          : !bgm
            ? '効果音のみ'
            : !music.paused && !pending
              ? 'BGM 再生中'
              : waitingForTap
                ? '最初のタップでBGMが始まります'
                : 'BGM 準備中';
  };
  function startMusic(gesture = false) {
    if (
      !bgm ||
      document.hidden ||
      (!music.paused && !pending) ||
      (pending && (pendingGesture || !gesture))
    ) {
      report();
      return;
    }
    const token = ++attempt;
    pending = true;
    pendingGesture = gesture;
    waitingForTap = false;
    blocked = false;
    function failed(err: unknown) {
      if (token !== attempt) return;
      pending = false;
      if (!bgm) return;
      waitingForTap = err instanceof Error && err.name === 'NotAllowedError';
      blocked = !waitingForTap && !(err instanceof Error && err.name === 'AbortError');
      report();
    }
    // On a user click invoke play immediately, never after an awaited fetch or timer.
    try {
      Promise.resolve(music.play()).then(() => {
        if (token !== attempt) return;
        pending = false;
        waitingForTap = false;
        blocked = false;
        report();
      }, failed);
    } catch (error) {
      failed(error);
    }
    report();
  }
  function unlock() {
    startMusic(true);
  }
  function sound(kind: keyof typeof files, store = false) {
    if (!fx) return;
    const el = effects.get(store && kind === 'sow' ? 'store' : files[kind]);
    if (!el) return;
    try {
      el.currentTime = 0;
      Promise.resolve(el.play()).then(
        () => report(),
        (err) => {
          if (!(err instanceof Error && err.name === 'AbortError') && fx) {
            blocked = true;
            report();
          }
        },
      );
    } catch {
      blocked = true;
      report();
    }
  }
  function setEffect(value: boolean) {
    fx = value;
    if (!fx)
      for (const el of effects.values()) {
        el.pause();
        el.currentTime = 0;
      }
    blocked = false;
    report();
  }
  function stopMusic() {
    attempt++;
    pending = false;
    waitingForTap = false;
    music.pause();
    report();
  }
  function setMusic(value: boolean) {
    bgm = value;
    blocked = false;
    if (bgm) unlock();
    else stopMusic();
    report();
  }
  music.addEventListener('playing', () => {
    if (!bgm) music.pause();
    else {
      blocked = false;
      waitingForTap = false;
      report();
    }
  });
  music.addEventListener('error', () => {
    if (bgm) {
      blocked = true;
      report();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopMusic();
    else if (bgm) startMusic();
  });
  startMusic();
  return { unlock, sound, setEffect, setMusic };
}
