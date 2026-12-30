import { initial, legal, traceMove, cpuMove, store } from './rules.js?v=oxc1';
import { createSound } from './sound.js?v=oxc1';
const $ = (id) => document.getElementById(id);
const audio = createSound();
const difficultyHelp = {
  easy: '目先の獲得＋40%はランダム',
  normal: '3手先まで読む',
  hard: '最大6手先まで読む',
};
function renderDifficulty() {
  const local = mode === 'local';
  for (const id of ['difficulty-label', 'difficulty', 'difficulty-help']) {
    const el = $(id);
    if (el) el.hidden = local;
  }
  if ($('difficulty-help'))
    $('difficulty-help').textContent = difficultyHelp[$('difficulty')?.value || 'normal'];
}
$('difficulty')?.addEventListener('change', renderDifficulty);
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
$('test-sound')?.remove();
document.addEventListener('click', () => audio.unlock());
const settings = $('settings');
if (settings) {
  $('close-settings')?.addEventListener('click', () => {
    settings.open = false;
    settings.querySelector('summary')?.focus();
  });
  document.addEventListener('click', (e) => {
    if (settings.open && !settings.contains(e.target)) settings.open = false;
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && settings.open) {
      settings.open = false;
      settings.querySelector('summary')?.focus();
    }
  });
}
let state = initial(),
  mode = 'cpu',
  timer = null,
  generation = 0,
  frame = null;
const elements = new Map(),
  speeds = { slow: 420, normal: 260, fast: 90 };
const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const pace = () => speeds[$('speed')?.value] || speeds.slow;
function names() {
  return mode === 'cpu' ? ['あなた', 'CPU'] : ['プレイヤー1', 'プレイヤー2'];
}
function cell(i, col, row, isStore = false) {
  const el = document.createElement(isStore ? 'div' : 'button');
  if (!isStore) {
    el.type = 'button';
    el.className = 'pit';
    el.addEventListener('click', () => play(i));
  } else el.className = 'store';
  el.dataset.pit = i;
  el.style.gridColumn = col;
  if (!isStore) el.style.gridRow = row;
  const count = document.createElement('span');
  count.className = 'count';
  const stones = document.createElement('span');
  stones.className = 'stones';
  stones.setAttribute('aria-hidden', 'true');
  el.append(count, stones);
  $('board').append(el);
  elements.set(i, { el, count, stones, isStore });
}
cell(13, 1, 1, true);
for (let i = 12; i >= 7; i--) cell(i, 14 - i, 1);
for (let i = 0; i < 6; i++) cell(i, i + 2, 2);
cell(6, 8, 1, true);
function render() {
  const n = names(),
    allowed = legal(state),
    waiting = mode === 'cpu' && state.turn === 1 && !state.over,
    board = frame?.board || state.board;
  $('name1').textContent = n[0];
  $('name2').textContent = n[1];
  $('top-label').textContent = n[1] + ' 側 ←';
  $('bottom-label').textContent = n[0] + ' 側 →';
  $('score1').textContent = board[6];
  $('score2').textContent = board[13];
  $('turn').textContent = frame
    ? n[state.turn] + 'が石をまいています'
    : state.over
      ? '対戦終了'
      : waiting
        ? 'CPUが考えています…'
        : n[state.turn] + 'の番';
  $('board').classList.toggle('animating', !!frame);
  for (const [i, { el, count, stones, isStore }] of elements) {
    const owner = i < 7 ? 0 : 1,
      num = board[i];
    count.textContent = num;
    el.setAttribute(
      'aria-label',
      n[owner] + ' ' + (isStore ? '貯蔵庫' : 'くぼみ ' + (i - owner * 7 + 1)) + '：' + num + '個',
    );
    if (!isStore) el.disabled = !!frame || waiting || !allowed.includes(i);
    el.classList.toggle('last', !frame && state.last?.end === i);
    el.classList.toggle('source', frame?.source === i);
    el.classList.toggle(
      'active-stone',
      Boolean(frame && (frame.target === i || frame.from?.includes(i))),
    );
    if (stones.childElementCount !== Math.min(num, 12)) {
      const dots = Array.from({ length: Math.min(num, 12) }, () => {
        const dot = document.createElement('i');
        dot.className = 'stone';
        return dot;
      });
      stones.replaceChildren(...dots);
    }
  }
  if ($('progress')) $('progress').hidden = !frame;
  if (frame) {
    if ($('progress-bar')) {
      $('progress-bar').max = frame.total;
      $('progress-bar').value = frame.total - frame.remaining;
    }
    if ($('progress-text'))
      $('progress-text').textContent =
        '手元の石：残り ' + frame.remaining + ' / ' + frame.total + ' 個';
    // Progress is visual rather than announcing each stone to screen readers.
    $('event').textContent =
      frame.kind === 'pickup'
        ? '石を全部取り出しました。'
        : frame.kind === 'capture'
          ? '向かいの石と合わせて ' + frame.captured + ' 個を獲得！'
          : frame.kind === 'sweep'
            ? '残った石をそれぞれの貯蔵庫へ。'
            : '光っているくぼみに石を1個置きました。';
  } else {
    const last = state.last;
    $('event').textContent = !last
      ? '手前のくぼみを選んで、石を反時計回りにまきましょう。'
      : state.over
        ? '全ての石を貯蔵庫に集めました。'
        : last.captured
          ? n[last.player] + 'が ' + last.captured + ' 個の石を獲得！'
          : last.extra
            ? n[last.player] + 'はもう一度！'
            : n[last.player] + 'が石をまきました。';
  }
  $('finish').hidden = !state.over || !!frame;
  if (state.over)
    $('result').textContent = state.winner === -1 ? '引き分け！' : n[state.winner] + 'の勝ち！';
}
async function play(i, computer = false) {
  if (
    frame ||
    state.over ||
    (!computer && mode === 'cpu' && state.turn === 1) ||
    !legal(state).includes(i)
  )
    return;
  if (!computer) void audio.unlock();
  const run = ++generation,
    total = state.board[i],
    { steps, result } = traceMove(state, i);
  for (const step of steps) {
    if (run !== generation) return;
    frame = { ...step, source: i, total };
    render();
    audio.sound(step.kind, step.target === store(state.turn));
    await delay(step.kind === 'sow' ? pace() : Math.max(350, pace() * 1.5));
  }
  if (run !== generation) return;
  frame = null;
  state = result;
  render();
  if (state.over) audio.sound('finish');
  schedule();
}
function schedule() {
  clearTimeout(timer);
  if (mode === 'cpu' && !state.over && state.turn === 1)
    timer = setTimeout(
      () => play(cpuMove(state, $('difficulty')?.value || 'normal'), true),
      Math.max(400, pace() * 2),
    );
}
function reset() {
  generation++;
  clearTimeout(timer);
  frame = null;
  state = initial();
  render();
}
$('mode').addEventListener('change', (e) => {
  mode = e.target.value;
  renderDifficulty();
  reset();
});
$('reset').addEventListener('click', () => {
  reset();
  if (settings) settings.open = false;
});
$('again').addEventListener('click', reset);
renderDifficulty();
render();
