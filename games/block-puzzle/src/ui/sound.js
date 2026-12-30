import { effectCue } from './celebration.js?v=1';

const KEY = 'block-puzzle-audio-v1';
const EFFECTS = ['place', 'invalid', 'clear-1', 'clear-2', 'clear-3', 'clear-4', 'finish'];

export function createSound(root) {
  const makeAudio = (name, volume, loop = false, version = 1) => {
    const element = root.createElement('audio');
    element.src = new URL(`../../assets/audio/${name}-v${version}.wav`, import.meta.url).href;
    element.volume = volume;
    element.loop = loop;
    element.preload = 'auto';
    element.hidden = true;
    element.dataset.sound = name;
    root.body.append(element);
    return element;
  };
  const music = makeAudio('ambience', 0.48, true, 2);
  const effects = new Map(EFFECTS.map((name) => [name, makeAudio(name, 0.63)]));
  let preferences = { bgm: true, se: true };
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) preferences = { bgm: saved.bgm !== false, se: saved.se !== false };
  } catch {
    // Audio remains available when local storage is blocked.
  }

  let pending = false;
  let pendingGesture = false;
  let waiting = false;
  let token = 0;
  const status = root.querySelector('#sound-status');

  function report() {
    if (!status) return;
    if (!preferences.bgm && !preferences.se) status.textContent = '消音中';
    else if (!preferences.bgm) status.textContent = '効果音のみ';
    else if (!music.paused && !pending) status.textContent = 'BGM 再生中';
    else if (waiting) status.textContent = '最初のタップでBGMが始まります';
    else status.textContent = 'BGM 準備中';
  }

  function startMusic(gesture = false) {
    if (!preferences.bgm || root.hidden || (!music.paused && !pending)) return;
    if (pending && (pendingGesture || !gesture)) return;
    const attempt = ++token;
    pending = true;
    pendingGesture = gesture;
    waiting = false;
    function settled(error) {
      if (attempt !== token) return;
      pending = false;
      waiting = error?.name === 'NotAllowedError';
      if (!preferences.bgm) music.pause();
      report();
    }
    try {
      Promise.resolve(music.play()).then(() => settled(), settled);
    } catch (error) {
      settled(error);
    }
    report();
  }

  function stopMusic() {
    token++;
    pending = false;
    pendingGesture = false;
    waiting = false;
    music.pause();
    report();
  }

  function play(event) {
    if (!preferences.se || root.hidden) return;
    const cue = effectCue(event);
    const effect = effects.get(cue.file);
    if (!effect) return;
    try {
      effect.preservesPitch = false;
      effect.playbackRate = cue.rate;
      effect.currentTime = 0;
      Promise.resolve(effect.play()).catch(() => {});
    } catch {
      // Autoplay and device sound settings can prevent playback.
    }
  }

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(preferences));
    } catch {
      // Audio preferences still apply until the page is reloaded.
    }
  }

  function bindToggle(id, key) {
    const toggle = root.querySelector(id);
    if (!toggle) return;
    toggle.checked = preferences[key];
    toggle.addEventListener('change', () => {
      preferences = { ...preferences, [key]: toggle.checked };
      save();
      if (key === 'bgm') {
        if (toggle.checked) startMusic(true);
        else stopMusic();
      } else if (!toggle.checked) {
        for (const effect of effects.values()) effect.pause();
      }
      report();
    });
  }

  bindToggle('#bgm-toggle', 'bgm');
  bindToggle('#se-toggle', 'se');
  const unlock = () => startMusic(true);
  for (const event of ['pointerdown', 'pointerup', 'keydown', 'click']) {
    root.addEventListener(event, unlock, { capture: true });
  }
  root.addEventListener('visibilitychange', () => {
    if (root.hidden) {
      stopMusic();
      for (const effect of effects.values()) effect.pause();
    } else startMusic();
  });
  music.addEventListener('playing', report);
  startMusic();
  report();
  return { play };
}
