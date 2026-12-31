import { element } from '../../../shared/dom.js';
import type { ViewModel, CellModel, Mode } from '../application/session.js';
interface BoardViewDeps {
  root?: Document;
  onSelect: (pit: number) => void | Promise<boolean>;
  onReset: () => void;
}
// Presentation only: all legal moves and scores are supplied by the application view model.
const labelsFor = (mode: Mode) =>
  mode === 'cpu' ? ['あなた', 'CPU'] : ['プレイヤー1', 'プレイヤー2'];

export function createBoardView({ root = document, onSelect, onReset }: BoardViewDeps) {
  const $ = (id: string) => element(root, '#' + id, HTMLElement);
  const elements = new Map<
    number,
    { el: HTMLButtonElement | HTMLDivElement; count: HTMLSpanElement; stones: HTMLSpanElement }
  >();
  function cell(id: number, col: number, row: number, store = false) {
    const el = root.createElement(store ? 'div' : 'button');
    if (el instanceof HTMLButtonElement) {
      el.type = 'button';
      el.className = 'pit';
      el.addEventListener('click', () => onSelect(id));
    } else el.className = 'store';
    el.dataset.pit = String(id);
    el.style.gridColumn = String(col);
    if (!store) el.style.gridRow = String(row);
    const count = root.createElement('span');
    count.className = 'count';
    const stones = root.createElement('span');
    stones.className = 'stones';
    stones.setAttribute('aria-hidden', 'true');
    el.append(count, stones);
    $('board').append(el);
    elements.set(id, { el, count, stones });
  }

  // Arrange the supplied position models, without knowing the numeric board encoding.
  function initialize(cells: readonly CellModel[]) {
    const top = cells.filter((item) => item.owner === 1 && !item.isStore).reverse();
    const bottom = cells.filter((item) => item.owner === 0 && !item.isStore);
    const leftStore = cells.find((item) => item.owner === 1 && item.isStore);
    const rightStore = cells.find((item) => item.owner === 0 && item.isStore);
    if (!leftStore || !rightStore) throw new Error('Board stores missing');
    cell(leftStore.id, 1, 1, true);
    top.forEach((item, index) => cell(item.id, index + 2, 1));
    bottom.forEach((item, index) => cell(item.id, index + 2, 2));
    cell(rightStore.id, bottom.length + 2, 1, true);
  }
  $('again').addEventListener('click', onReset);

  function render(view: ViewModel) {
    if (elements.size === 0) initialize(view.cells);
    const { phase, frame, last, over, winner } = view;
    const names = labelsFor(view.mode);
    $('name1').textContent = names[0];
    $('name2').textContent = names[1];
    $('top-label').textContent = names[1] + ' 側 ←';
    $('bottom-label').textContent = names[0] + ' 側 →';
    $('score1').textContent = String(view.scores[0]);
    $('score2').textContent = String(view.scores[1]);
    $('turn').textContent =
      phase === 'animating'
        ? names[view.currentPlayer] + 'が石をまいています'
        : phase === 'finished'
          ? '対戦終了'
          : phase === 'thinking'
            ? 'CPUが考えています…'
            : names[view.currentPlayer] + 'の番';
    $('board').classList.toggle('animating', phase === 'animating');
    for (const item of view.cells) {
      const entry = elements.get(item.id);
      if (!entry) throw new Error('Board cell missing');
      const { el, count, stones } = entry;
      count.textContent = String(item.count);
      el.setAttribute(
        'aria-label',
        names[item.owner] +
          ' ' +
          (item.isStore ? '貯蔵庫' : 'くぼみ ' + item.ordinal) +
          '：' +
          item.count +
          '個',
      );
      if (el instanceof HTMLButtonElement) el.disabled = !item.enabled;
      el.classList.toggle('last', item.last);
      el.classList.toggle('source', item.source);
      el.classList.toggle('active-stone', item.active);
      const dotCount = Math.min(item.count, 12);
      if (stones.childElementCount !== dotCount) {
        const dots = Array.from({ length: dotCount }, () => {
          const dot = root.createElement('i');
          dot.className = 'stone';
          return dot;
        });
        stones.replaceChildren(...dots);
      }
    }
    const progress = root.getElementById('progress');
    if (progress) progress.hidden = !frame;
    if (frame) {
      const bar = root.getElementById('progress-bar');
      if (bar instanceof HTMLProgressElement) {
        bar.max = frame.total;
        bar.value = frame.total - frame.remaining;
      }
      const progressText = root.getElementById('progress-text');
      if (progressText)
        progressText.textContent =
          '手元の石：残り ' + frame.remaining + ' / ' + frame.total + ' 個';
      $('event').textContent =
        frame.kind === 'pickup'
          ? '石を全部取り出しました。'
          : frame.kind === 'capture'
            ? '向かいの石と合わせて ' + frame.captured + ' 個を獲得！'
            : frame.kind === 'sweep'
              ? '残った石をそれぞれの貯蔵庫へ。'
              : '光っているくぼみに石を1個置きました。';
    } else {
      $('event').textContent = !last
        ? '手前のくぼみを選んで、石を反時計回りにまきましょう。'
        : over
          ? '全ての石を貯蔵庫に集めました。'
          : last.captured
            ? names[last.player] + 'が ' + last.captured + ' 個の石を獲得！'
            : last.extra
              ? names[last.player] + 'はもう一度！'
              : names[last.player] + 'が石をまきました。';
    }
    $('finish').hidden = phase !== 'finished';
    if (over && winner !== null)
      $('result').textContent = winner === -1 ? '引き分け！' : names[winner] + 'の勝ち！';
  }
  return { render };
}
