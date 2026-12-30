import { bindSoundToggle } from '../../../shared/game-settings.js?v=1';

const KEY = '2048-bgm-v1';

export function createSound(root) {
  const music = root.createElement('audio');
  music.src = new URL('../../assets/audio/focus-v1.wav', import.meta.url).href;
  music.volume = 0.48;
  music.loop = true;
  music.preload = 'auto';
  music.hidden = true;
  music.dataset.sound = 'focus';
  root.body.append(music);
  const toggle = root.querySelector('#bgm-toggle');
  const status = root.querySelector('#sound-status');

  let enabled = true;
  try {
    enabled = localStorage.getItem(KEY) !== 'false';
  } catch {
    // Sound can work without storage.
  }
  let pending = false;
  let pendingGesture = false;
  let token = 0;

  function report(message) {
    status.textContent = !enabled ? 'BGM オフ' : message;
  }

  function start(gesture = false) {
    if (!enabled || root.hidden || (!music.paused && !pending)) return;
    if (pending && (pendingGesture || !gesture)) return;
    const attempt = ++token;
    pending = true;
    pendingGesture = gesture;
    const settled = (error) => {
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
  const unlock = () => start(true);
  for (const event of ['pointerdown', 'pointerup', 'keydown', 'click']) {
    root.addEventListener(event, unlock, { capture: true });
  }
  root.addEventListener('visibilitychange', () => {
    if (root.hidden) stop();
    else start();
  });
  report('BGM 準備中');
  start();
}
