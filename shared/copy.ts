// Copying a rack: the same frame, parts and job, with its cables already connected.
import { CABLE, DEF, PART } from './catalog.ts';
import { cableLength, costOf, freePort, partCost, placeProblem, reach, route } from './commands.ts';
import { fx } from './research.ts';
import type { Cable, CableKind, Machine, World } from './types.ts';

export interface CopyPlan { price: number; why: string; wires: Cable[]; /** Cables that find no free socket nearby. */ open: CableKind[] }
const KINDS = Object.keys(CABLE) as CableKind[];

/** Everything on the same line as this machine, for one kind of cable. */
function line(w: World, id: number, kind: CableKind) {
  const seen = new Set([id]), todo = [id], next = new Map<number, number[]>();
  for (const c of w.cables) if (c.kind === kind && c.b !== null) for (const [a, b] of [[c.a, c.b], [c.b, c.a]]) next.set(a, [...next.get(a) ?? [], b]);
  while (todo.length) for (const n of next.get(todo.pop()!) ?? []) if (!seen.has(n)) { seen.add(n); todo.push(n); }
  return seen;
}

/** What a copy of this rack costs here, and which cables it gets. Each cable goes to the nearest free socket on the line of the original. */
export function planCopy(w: World, m: Machine, x: number, z: number, r: number): CopyPlan {
  const plan: CopyPlan = { price: costOf(w, m.kind) + m.slots!.reduce((s, q) => s + (q ? partCost(w, PART[q].price) : 0), 0), why: placeProblem(w, m.kind, x, z, r), wires: [], open: [] };
  const copy: Machine = { id: -1, kind: m.kind, x, z, r }, trial = { ...w, machines: [...w.machines, copy] };
  for (const kind of KINDS) {
    const on = line(w, m.id, kind); if (on.size < 2) continue;
    let best: Cable | null = null, far = reach(w);
    for (const q of w.machines) {
      if (!on.has(q.id) || q.slots) continue;
      const pa = freePort(w, q, kind, DEF[q.kind].ins ? false : undefined); if (pa < 0) continue;
      const c: Cable = { id: 0, kind, a: q.id, pa, b: -1, pb: 0, pts: [], holder: null }, len = cableLength(route(trial, c));
      if (len <= far) { best = c; far = len; }
    }
    if (best) { plan.wires.push(best); plan.price += far * CABLE[kind].price * fx(w, 'clips', 0.5); } else plan.open.push(kind);
  }
  plan.price = Math.ceil(plan.price);
  return plan;
}
