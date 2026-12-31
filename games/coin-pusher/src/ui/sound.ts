import { browserWindow } from '../../../shared/dom.js';
import { bindSoundToggle } from '../../../shared/game-settings.js';

const KEY = 'coin-pusher-bgm-v1';
const SE_KEY = 'coin-pusher-se-v1';

export function createSound(root: Document) {
  function audio(name: string, volume: number, loop = false) {
    const element = root.createElement('audio');
    element.src = new URL(`../../assets/audio/${name}-v1.wav`, import.meta.url).href;
    element.volume = volume;
    element.loop = loop;
    element.preload = 'auto';
    element.hidden = true;
    element.dataset.sound = name;
    root.body.append(element);
    return element;
  }
  const music = audio('cabinet', 0.46, true);
  const effects = {
    drop: audio('drop', 0.52),
    payout: audio('payout', 0.58),
    jackpot: audio('jackpot', 0.58),
  };
  const toggle = root.querySelector('#bgm-toggle');
  const status = root.querySelector('#sound-status');

  let enabled = true;
  let se = true;
  try {
    enabled = localStorage.getItem(KEY) !== 'false';
    se = localStorage.getItem(SE_KEY) !== 'false';
  } catch {
    // Sound can work without storage.
  }
  let pending = false;
  let pendingGesture = false;
  let token = 0;

  function report(message: string) {
    if (status) status.textContent = !enabled ? 'BGM オフ' : message;
  }

  function start(gesture = false) {
    if (!enabled || root.hidden || (!music.paused && !pending)) return;
    if (pending && (pendingGesture || !gesture)) return;
    const attempt = ++token;
    pending = true;
    pendingGesture = gesture;
    const settled = (error?: unknown) => {
      if (attempt !== token) return;
      pending = false;
      if (!enabled) music.pause();
      report(error ? '最初の操作でBGMが始まります' : 'BGM 再生中');
    };
    try {
      Promise.resolve(music.play()).then(() => settled(), settled);
    } catch (error) {
      settled(error);
    }
  }

  function stop() {
    token++;
    pending = false;
    pendingGesture = false;
    music.pause();
  }

  bindSoundToggle(toggle, 'BGM', enabled, (on) => {
    enabled = on;
    try {
      localStorage.setItem(KEY, String(enabled));
    } catch {
      // Preference still applies for this session.
    }
    if (enabled) start(true);
    else {
      stop();
      report('');
    }
  });
  bindSoundToggle(root.querySelector('#se-toggle'), '効果音', se, (on) => {
    se = on;
    try {
      localStorage.setItem(SE_KEY, String(se));
    } catch {
      // Preference still applies without storage.
    }
    if (!se) {
      for (const effect of Object.values(effects)) effect.pause();
    }
  });
  function play(kind: 'drop' | 'payout' | 'jackpot') {
    if (!se || root.hidden || !effects[kind]) return;
    try {
      const effect = effects[kind];
      effect.currentTime = 0;
      Promise.resolve(effect.play()).catch(() => {});
    } catch {
      // Device settings can prevent playback.
    }
  }
  const unlock = () => {
    // Touch sometimes grants activation only on pointerup, not pointerdown.
    if (browserWindow(root).navigator.userActivation?.hasBeenActive !== false) start(true);
  };
  for (const event of ['pointerdown', 'pointerup', 'keydown', 'click']) {
    root.addEventListener(event, unlock, { capture: true });
  }
  root.addEventListener('visibilitychange', () => {
    if (root.hidden) {
      stop();
      for (const effect of Object.values(effects)) effect.pause();
    } else start();
  });
  report('BGM 準備中');
  start();
  return { play };
}
