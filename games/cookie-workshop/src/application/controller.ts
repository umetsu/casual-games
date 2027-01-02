import {
  advance,
  bake,
  buy,
  newWorkshop,
  type Equipment,
  type Workshop,
} from '../domain/workshop.js';
import type { Save } from './save.js';
import type { createSaveStore } from './save-store.js';

export type Action =
  | { kind: 'start' | 'tick' | 'tap' | 'restart' }
  | { kind: 'purchase'; item: Equipment };

export function applyAction(current: Save, now: number, action: Action) {
  if (action.kind === 'restart') {
    return { save: { workshop: newWorkshop(), savedAt: now }, bought: false, offline: 0 };
  }
  const savedAt = Math.max(now, current.savedAt);
  const advanced = advance(current.workshop, savedAt - current.savedAt);
  const offline = action.kind === 'start' ? advanced.cookies - current.workshop.cookies : 0;
  const workshop =
    action.kind === 'tap'
      ? bake(advanced)
      : action.kind === 'purchase'
        ? buy(advanced, action.item)
        : advanced;
  return {
    save: { workshop, savedAt },
    bought: action.kind === 'purchase' && workshop !== advanced,
    offline,
  };
}

type Dependencies = {
  store: ReturnType<typeof createSaveStore>;
  render: (workshop: Workshop, offline: number) => void;
};

export function createController(deps: Dependencies) {
  let offline = 0;

  async function dispatch(action: Action) {
    const result = await deps.store.transact((current, now) => {
      const result = applyAction(current, now, action);
      return { save: result.save, result };
    });
    if (action.kind === 'start' || action.kind === 'restart') offline = result.offline;
    deps.render(result.save.workshop, offline);
    return result.bought;
  }

  return {
    start: () => dispatch({ kind: 'start' }),
    tick: () => dispatch({ kind: 'tick' }),
    tap: () => dispatch({ kind: 'tap' }),
    purchase: (item: Equipment) => dispatch({ kind: 'purchase', item }),
    restart: () => dispatch({ kind: 'restart' }),
  };
}
