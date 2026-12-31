import { WIDTH } from './table.js';

export const BONUS_X = WIDTH / 2;
export const BONUS_RADIUS = 24;
export const BONUS_CHANCE = 0.1;
export const BONUS_MEDALS = 20;

export function isBonusPocket(x: number) {
  return Math.abs(x - BONUS_X) <= BONUS_RADIUS;
}

/** Only actual pocket recoveries earn a draw; samples come from the caller. */
export function bonusMedals(samples: readonly number[]) {
  return samples.filter((sample) => sample >= 0 && sample < BONUS_CHANCE).length * BONUS_MEDALS;
}
