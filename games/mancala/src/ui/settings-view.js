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
  function bindAudioToggle(id, label, callback) {
    const button = $(id);
    if (!button) return;
    button.addEventListener('click', () => {
      const on = button.getAttribute('aria-pressed') !== 'true';
      button.setAttribute('aria-pressed', String(on));
      button.textContent = label + (on ? ' ON' : ' OFF');
      callback(on);
    });
  }
  bindAudioToggle('sfx', '効果音', audio.setEffect);
  bindAudioToggle('bgm', 'BGM', audio.setMusic);
  $('test-sound')?.remove(); // Accept an HTML page cached from older revisions.
  root.addEventListener('click', () => audio.unlock());
  const settings = $('settings');
  if (settings) {
    const close = () => {
      settings.open = false;
      settings.querySelector('summary')?.focus();
    };
    $('close-settings')?.addEventListener('click', close);
    root.addEventListener('click', (event) => {
      if (settings.open && !settings.contains(event.target)) settings.open = false;
    });
    root.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && settings.open) close();
    });
  }
  $('mode').addEventListener('change', (event) => onMode(event.target.value));
  $('difficulty')?.addEventListener('change', (event) => onDifficulty(event.target.value));
  $('speed')?.addEventListener('change', (event) => onSpeed(event.target.value));
  $('reset').addEventListener('click', () => {
    onReset();
    if (settings) settings.open = false;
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
