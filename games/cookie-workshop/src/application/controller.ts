import {
  advance,
  bake,
  buy,
  newWorkshop,
  type Equipment,
  type Workshop,
} from '../domain/workshop.js';
import { decode, type Save } from './save.js';

type Dependencies = {
  now: () => number;
  read: () => string | null;
  write: (save: Save) => void;
  render: (workshop: Workshop, offline: number) => void;
};

export function createController(deps: Dependencies) {
  const initial = decode(deps.read(), deps.now());
  let workshop = initial.workshop;
  let savedAt = initial.savedAt;
  let offline = 0;

  function updateTime() {
    const now = deps.now();
    if (now <= savedAt) return;
    workshop = advance(workshop, now - savedAt);
    savedAt = now;
  }

  function refresh() {
    deps.render(workshop, offline);
    deps.write({ workshop, savedAt });
  }

  function start() {
    const before = workshop.cookies;
    updateTime();
    offline = workshop.cookies - before;
    refresh();
  }

  function tick() {
    updateTime();
    refresh();
  }

  function tap() {
    updateTime();
    workshop = bake(workshop);
    refresh();
  }

  function purchase(item: Equipment) {
    updateTime();
    const next = buy(workshop, item);
    const bought = next !== workshop;
    workshop = next;
    refresh();
    return bought;
  }

  function restart() {
    workshop = newWorkshop();
    savedAt = deps.now();
    offline = 0;
    refresh();
  }

  return { start, tick, tap, purchase, restart };
}
