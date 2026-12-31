import type { SoundEvent } from '../application/controller.js';
import { bindSoundToggle } from '../../../shared/game-settings.js';
import { effectCue } from './celebration.js';

const KEY = 'block-puzzle-audio-v1';
const EFFECTS = ['place', 'invalid', 'clear-1', 'clear-2', 'clear-3', 'clear-4', 'finish'];

export function createSound(root: Document) {
  const makeAudio = (name: string, volume: number, loop = false, version = 1) => {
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
    const stored = localStorage.getItem(KEY);
    const saved: unknown = stored === null ? null : JSON.parse(stored);
    if (typeof saved === 'object' && saved !== null) {
      preferences = {
        bgm: !('bgm' in saved && saved.bgm === false),
        se: !('se' in saved && saved.se === false),
      };
    }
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
    function settled(error?: unknown) {
      if (attempt !== token) return;
      pending = false;
      waiting = error instanceof Error && error.name === 'NotAllowedError';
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

  function play(event: SoundEvent) {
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

  function bindToggle(id: string, key: keyof typeof preferences, label: string) {
    bindSoundToggle(root.querySelector(id), label, preferences[key], (on) => {
      preferences = { ...preferences, [key]: on };
      save();
      if (key === 'bgm') {
        if (on) startMusic(true);
        else stopMusic();
      } else if (!on) {
        for (const effect of effects.values()) effect.pause();
      }
      report();
    });
  }

  bindToggle('#bgm-toggle', 'bgm', 'BGM');
  bindToggle('#se-toggle', 'se', '効果音');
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
