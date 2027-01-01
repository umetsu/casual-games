export const APPEARANCE_INTERVAL = 50;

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
  return appearances[Math.floor(baked / APPEARANCE_INTERVAL) % appearances.length];
}
