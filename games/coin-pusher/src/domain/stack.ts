import type { Coin } from './table.js';
export type Layer = 0 | 1 | 2;
export interface Position {
  x: number;
  y: number;
}
export interface LayeredPosition extends Position {
  layer?: 1 | 2;
}

export const MAX_STACK_LAYER = 2;

export function stackLayer(coin: LayeredPosition): Layer {
  return coin.layer ?? 0;
}

/** A coin is supported while its centre remains over most of the lower coin. */
export function supportAt<T extends Position>(
  coins: readonly T[],
  coin: Position,
  radius: number,
): T | null {
  let nearest: T | null = null;
  let distance = (radius * 1.45) ** 2 + 1e-9;
  for (const candidate of coins) {
    const dx = candidate.x - coin.x;
    const dy = candidate.y - coin.y;
    const squared = dx * dx + dy * dy;
    if (squared <= distance) {
      nearest = candidate;
      distance = squared;
    }
  }
  return nearest;
}

export function landingLayer(
  coin: Position,
  surface: readonly LayeredPosition[],
  radius: number,
  maxLayer = MAX_STACK_LAYER,
): Layer {
  if (
    maxLayer < 1 ||
    !supportAt(
      surface.filter((candidate) => stackLayer(candidate) === 0),
      coin,
      radius,
    )
  )
    return 0;
  if (
    maxLayer < 2 ||
    !supportAt(
      surface.filter((candidate) => stackLayer(candidate) === 1),
      coin,
      radius,
    )
  )
    return 1;
  return 2;
}

export function placeOnStack(
  coin: Coin,
  surface: readonly LayeredPosition[],
  radius: number,
): Coin {
  const layer = landingLayer(coin, surface, radius);
  const placed = { ...coin };
  if (layer) placed.layer = layer;
  else delete placed.layer;
  return placed;
}
