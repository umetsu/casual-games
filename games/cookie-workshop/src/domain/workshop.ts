export const LIMIT = 1_000_000_000_000;
export const MAX_LEVEL = 50;
export const OFFLINE_LIMIT = 8 * 60 * 60 * 1000;

export type EquipmentId = 'assistant' | 'oven' | 'bakery' | 'recipe';
export type Equipment = Readonly<{
  id: EquipmentId;
  name: string;
  icon: string;
  base: number;
  rate: number;
  tap: number;
}>;

export const equipment: readonly Equipment[] = [
  { id: 'assistant', name: 'お手伝い', icon: '🥣', base: 15, rate: 1, tap: 0 },
  { id: 'oven', name: 'オーブン', icon: '🔥', base: 100, rate: 5, tap: 0 },
  { id: 'bakery', name: 'パン工房', icon: '🏠', base: 550, rate: 25, tap: 0 },
  { id: 'recipe', name: '特製レシピ', icon: '📖', base: 40, rate: 0, tap: 1 },
];

export type Workshop = Readonly<{
  cookies: number;
  baked: number;
  levels: Readonly<Record<EquipmentId, number>>;
  remainder: number;
}>;

export function newWorkshop(): Workshop {
  return {
    cookies: 0,
    baked: 0,
    levels: { assistant: 0, oven: 0, bakery: 0, recipe: 0 },
    remainder: 0,
  };
}

export function level(workshop: Workshop, item: Equipment): number {
  return workshop.levels[item.id];
}

export function price(workshop: Workshop, item: Equipment): number {
  return Math.min(LIMIT, Math.ceil(item.base * 1.65 ** level(workshop, item)));
}

export function production(workshop: Workshop): number {
  return equipment.reduce((sum, item) => sum + item.rate * level(workshop, item), 0);
}

export function tapPower(workshop: Workshop): number {
  return 1 + equipment.reduce((sum, item) => sum + item.tap * level(workshop, item), 0);
}

function earn(workshop: Workshop, amount: number): Workshop {
  return {
    ...workshop,
    cookies: Math.min(LIMIT, workshop.cookies + amount),
    baked: Math.min(LIMIT, workshop.baked + amount),
  };
}

export function bake(workshop: Workshop): Workshop {
  return earn(workshop, tapPower(workshop));
}

export function canBuy(workshop: Workshop, item: Equipment): boolean {
  return level(workshop, item) < MAX_LEVEL && workshop.cookies >= price(workshop, item);
}

export function buy(workshop: Workshop, item: Equipment): Workshop {
  if (!canBuy(workshop, item)) return workshop;
  return {
    ...workshop,
    cookies: workshop.cookies - price(workshop, item),
    levels: { ...workshop.levels, [item.id]: level(workshop, item) + 1 },
  };
}

// ミリ秒の端数を保持し、画面更新の頻度によって生産量が変わらないようにする。
export function advance(workshop: Workshop, elapsed: number): Workshop {
  if (!Number.isSafeInteger(elapsed) || elapsed <= 0) return workshop;
  const units = Math.min(elapsed, OFFLINE_LIMIT) * production(workshop) + workshop.remainder;
  return { ...earn(workshop, Math.floor(units / 1000)), remainder: units % 1000 };
}
