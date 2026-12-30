export function clearTier(lines) {
  return Math.min(4, Math.max(0, lines));
}

export function celebrationText(lines, combo) {
  const label = lines > 1 ? `${lines} ライン同時消し！` : '1 ライン消去！';
  return combo > 1 ? `${label} ${combo} 連鎖` : label;
}

export function effectCue({ kind, lines, combo }) {
  if (kind !== 'clear') return { file: kind, rate: 1 };
  const tier = clearTier(lines);
  const rate = 1 + Math.min(4, Math.max(0, combo - 1)) * 0.07;
  return { file: `clear-${tier}`, rate };
}
