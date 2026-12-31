import { element } from '../../../shared/dom.js';
import type { ViewModel, Mode, Speed, Difficulty } from '../application/session.js';
interface SettingsDeps {
  root?: Document;
  onMode: (mode: Mode) => void;
  onDifficulty: (difficulty: Difficulty) => void;
  onSpeed: (speed: Speed) => void;
  onReset: () => void;
  audio: {
    unlock: () => void;
    setEffect: (enabled: boolean) => void;
    setMusic: (enabled: boolean) => void;
  };
}
import { bindGameSettings, bindSoundToggle } from '../../../shared/game-settings.js';

const difficultyHelp = {
  easy: '目先の獲得＋40%はランダム',
  normal: '3手先まで読む',
  hard: '最大6手先まで読む',
};

export function createSettingsView({
  root = document,
  onMode,
  onDifficulty,
  onSpeed,
  onReset,
  audio,
}: SettingsDeps) {
  const $ = (id: string) => root.getElementById(id);
  bindSoundToggle($('sfx'), '効果音', true, audio.setEffect);
  bindSoundToggle($('bgm'), 'BGM', true, audio.setMusic);
  $('test-sound')?.remove(); // Accept an HTML page cached from older revisions.
  root.addEventListener('click', () => audio.unlock());
  const settings = bindGameSettings(root);
  const mode = element(root, '#mode', HTMLSelectElement);
  const difficulty = $('difficulty');
  const speed = $('speed');
  mode.addEventListener('change', () => {
    if (mode.value === 'cpu' || mode.value === 'local') onMode(mode.value);
  });
  if (difficulty instanceof HTMLSelectElement)
    difficulty.addEventListener('change', () => {
      const value = difficulty.value;
      if (value === 'easy' || value === 'normal' || value === 'hard') onDifficulty(value);
    });
  if (speed instanceof HTMLSelectElement)
    speed.addEventListener('change', () => {
      const value = speed.value;
      if (value === 'slow' || value === 'normal' || value === 'fast') onSpeed(value);
    });
  element(root, '#reset', HTMLButtonElement).addEventListener('click', () => {
    onReset();
    settings.close();
  });

  function render(view: ViewModel) {
    if (mode.value !== view.mode) mode.value = view.mode;
    if (difficulty instanceof HTMLSelectElement && difficulty.value !== view.difficulty)
      difficulty.value = view.difficulty;
    if (speed instanceof HTMLSelectElement && speed.value !== view.speed) speed.value = view.speed;
    for (const id of ['difficulty-label', 'difficulty', 'difficulty-help']) {
      const el = $(id);
      if (el) el.hidden = view.mode === 'local';
    }
    const help = $('difficulty-help');
    if (help) help.textContent = difficultyHelp[view.difficulty];
  }
  return { render };
}
