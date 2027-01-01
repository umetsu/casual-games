const FIRST_INTERVAL = 50;
const INTERVAL_GROWTH = 1.5;

export const appearances = [
  { id: 'chocolate-chip', name: 'チョコチップ' },
  { id: 'double-chocolate', name: 'ダブルチョコ' },
  { id: 'matcha', name: '抹茶' },
  { id: 'strawberry', name: 'いちご' },
  { id: 'lemon', name: 'レモン' },
  { id: 'blueberry', name: 'ブルーベリー' },
  { id: 'pistachio', name: 'ピスタチオ' },
  { id: 'sesame', name: '黒ごま' },
  { id: 'caramel', name: 'キャラメル' },
  { id: 'rainbow', name: 'レインボー' },
];

// 所持枚数ではなく、累計生産数だけで現在の見た目を決める。
export function appearanceFor(baked: number) {
  if (!Number.isSafeInteger(baked) || baked < 0) throw new RangeError('累計枚数が不正です');
  let remaining = baked;
  let interval = FIRST_INTERVAL;
  let index = 0;
  // 一周しても間隔はリセットしない。ゲームの後半ほど長い間隔になる。
  while (remaining >= interval) {
    remaining -= interval;
    interval = Math.ceil(interval * INTERVAL_GROWTH);
    index = (index + 1) % appearances.length;
  }
  return appearances[index];
}
