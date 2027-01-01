import { equipment, LIMIT, MAX_LEVEL, type Workshop, newWorkshop } from '../domain/workshop.js';

export const SAVE_KEY = 'cookie-workshop-v1';
export type Save = Readonly<{ workshop: Workshop; savedAt: number }>;

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

function integer(value: unknown, max: number): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 && value <= max;
}

export function decode(raw: string | null, now: number): Save {
  const fresh = { workshop: newWorkshop(), savedAt: now };
  if (raw === null) return fresh;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (
      !record(parsed) ||
      !integer(parsed.savedAt, Number.MAX_SAFE_INTEGER) ||
      !record(parsed.workshop)
    )
      return fresh;
    const { cookies, baked, levels, remainder } = parsed.workshop;
    if (
      !integer(cookies, LIMIT) ||
      !integer(baked, LIMIT) ||
      cookies > baked ||
      !integer(remainder, 999) ||
      !record(levels)
    )
      return fresh;
    const valid = { ...fresh.workshop.levels };
    for (const item of equipment) {
      const count = levels[item.id];
      if (!integer(count, MAX_LEVEL)) return fresh;
      valid[item.id] = count;
    }
    return { workshop: { cookies, baked, levels: valid, remainder }, savedAt: parsed.savedAt };
  } catch {
    return fresh;
  }
}
