export const MAX_STACK_LAYER = 2;

export function stackLayer(coin) {
  return coin.layer ?? 0;
}

/** A coin is supported while its centre remains over most of the lower coin. */
export function supportAt(coins, coin, radius) {
  let nearest = null;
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

export function landingLayer(coin, surface, radius, maxLayer = MAX_STACK_LAYER) {
  let layer = 0;
  while (
    layer < maxLayer &&
    supportAt(
      surface.filter((candidate) => stackLayer(candidate) === layer),
      coin,
      radius,
    )
  ) {
    layer++;
  }
  return layer;
}

export function placeOnStack(coin, surface, radius) {
  const layer = landingLayer(coin, surface, radius);
  const placed = { ...coin };
  if (layer) placed.layer = layer;
  else delete placed.layer;
  return placed;
}
