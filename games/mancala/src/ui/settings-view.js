import { bindGameSettings, bindSoundToggle } from '../../../shared/game-settings.js?v=1';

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
}) {
  const $ = (id) => root.getElementById(id);
  bindSoundToggle($('sfx'), '効果音', true, audio.setEffect);
  bindSoundToggle($('bgm'), 'BGM', true, audio.setMusic);
  $('test-sound')?.remove(); // Accept an HTML page cached from older revisions.
  root.addEventListener('click', () => audio.unlock());
  const settings = bindGameSettings(root);
  $('mode').addEventListener('change', (event) => onMode(event.target.value));
  $('difficulty')?.addEventListener('change', (event) => onDifficulty(event.target.value));
  $('speed')?.addEventListener('change', (event) => onSpeed(event.target.value));
  $('reset').addEventListener('click', () => {
    onReset();
    settings.close();
  });

  function render(view) {
    if ($('mode').value !== view.mode) $('mode').value = view.mode;
    if ($('difficulty') && $('difficulty').value !== view.difficulty)
      $('difficulty').value = view.difficulty;
    if ($('speed') && $('speed').value !== view.speed) $('speed').value = view.speed;
    for (const id of ['difficulty-label', 'difficulty', 'difficulty-help']) {
      const el = $(id);
      if (el) el.hidden = view.mode === 'local';
    }
    if ($('difficulty-help')) $('difficulty-help').textContent = difficultyHelp[view.difficulty];
  }
  return { render };
}
