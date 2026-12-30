import { BAYS, DEF, DEFS, PART, PARTS, RESALE } from './catalog.ts';
import { fx } from './research.ts';
import { rackSpec } from './sim.ts';
import type { Machine, World } from './types.ts';

export interface UpgradePlan { cost: number; gain: number; kw: number; changes: { id: number; kind: string; slots: (string | null)[] }[] }
interface Offer { cost: number; gain: number; kind: string; slots: (string | null)[] }
/** The best upgrades for these racks within the budget: better frames and parts, most computing power per dollar first. Cables, jobs and places stay as they are. */
export function planUpgrades(w: World, racks: Machine[], budget = w.money): UpgradePlan {
  const price = (kind: string) => Math.round(DEF[kind].price * fx(w, 'penny', 0.92)), part = (id: string) => Math.round(PART[id].price * fx(w, 'tinker', 0.92)), back = (n: number) => Math.floor(n * RESALE);
  const frames = DEFS.filter(d => d.role === 'rack' && d.level <= w.level), open = PARTS.filter(p => p.level <= w.level);
  const offers = (r: { kind: string; slots: (string | null)[] }): Offer[] => {
    const now = rackSpec(r as Machine).out, list: Offer[] = [], add = (cost: number, kind: string, slots: (string | null)[]) => {
      let s = rackSpec({ kind, slots } as Machine);
      // Stronger parts may need a bigger power supply.
      if (s.missing.includes('power supply')) { const p = open.find(q => q.type === 'psu' && q.supply! >= s.watts); if (!p) return; const old = slots[7]; slots = [...slots]; slots[7] = p.id; cost += part(p.id) - (old ? back(PART[old].price) : 0); s = rackSpec({ kind, slots } as Machine); }
      if (s.out > now + 0.001) list.push({ cost, gain: s.out - now, kind, slots });
    };
    for (const d of frames) if (d.boost! > DEF[r.kind].boost!) add(price(d.id) - back(DEF[r.kind].price), d.id, r.slots);
    BAYS.forEach((type, i) => { const old = r.slots[i], k = r.slots[i] ? open.findIndex(p => p.id === old) : -1; if (type !== 'psu') open.forEach((p, n) => { if (p.type === type && n > k) add(part(p.id) - (old ? back(PART[old].price) : 0), r.kind, r.slots.map((q, j) => (j === i ? p.id : q))); }); });
    return list;
  };
  const work = racks.filter(m => m.slots && !m.fault && !rackSpec(m).missing).map(m => { const r = { id: m.id, kind: m.kind, slots: [...m.slots!] }; return { r, changed: false, list: offers(r) }; });
  const plan: UpgradePlan = { cost: 0, gain: 0, kw: 0, changes: [] };
  for (let guard = 0; guard < 5000; guard++) {
    let best: Offer | null = null, who: (typeof work)[number] | null = null;
    for (const q of work) for (const o of q.list) if (o.cost <= budget - plan.cost && (!best || o.gain / Math.max(1, o.cost) > best.gain / Math.max(1, best.cost))) { best = o; who = q; }
    if (!best || !who) break;
    plan.cost += best.cost; plan.gain += best.gain; Object.assign(who.r, { kind: best.kind, slots: best.slots }); who.changed = true; who.list = offers(who.r);
  }
  for (const q of work) if (q.changed) { plan.changes.push(q.r); plan.kw += (rackSpec(q.r as Machine).watts - rackSpec(racks.find(m => m.id === q.r.id)!).watts) / 1000; }
  return plan;
}
