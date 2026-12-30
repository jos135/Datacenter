import { DEF, projectSlots } from './catalog.ts';
import { perkChoice } from './research.ts';
import { promised, rentedNow } from './regulars.ts';
import { rackSpec, updateDue } from './sim.ts';
import type { CableKind, World } from './types.ts';

/** The one thing that holds the company back the most right now. `at` is the machine to walk to. */
export interface Advice { text: string; at?: number }
const WORD = { power: ['power', 'generator', 'p'], coolant: ['cooling', 'chiller', 'c'], network: ['network', 'modem', 'n'] } as const;
export function advise(w: World): Advice | null {
  if (w.crisis) return null;
  const racks = w.machines.filter(m => m.slots && !m.fault);
  const empty = racks.find(m => rackSpec(m).missing); if (empty) return { text: `A rack still needs ${rackSpec(empty).missing}. Open it with E.`, at: empty.id };
  for (const kind of Object.keys(WORD) as CableKind[]) {
    const [name, source, key] = WORD[kind], sources = w.machines.filter(m => DEF[m.kind].role === 'source' && DEF[m.kind].feeds === kind && !m.fault), idle = sources.find(m => m.s && m.s.cap > 0 && !m.s.load);
    const none = racks.find(m => m.s && !m.s[key]); if (none) return { text: `A rack gets no ${name}. Check its cable, and that the cable leads to a ${source}.`, at: none.id };
    const low = racks.filter(m => m.s && m.s[key] < 0.97).sort((a, b) => a.s![key] - b.s![key])[0];
    if (low) return idle ? { text: `Racks get only ${Math.round(low.s![key] * 100)}% of the ${name} they need, but this ${DEF[idle.kind].name.toLowerCase()} feeds nothing. Lead a cable from it to your racks.`, at: idle.id } : { text: `Racks get only ${Math.round(low.s![key] * 100)}% of the ${name} they need. Add a ${source}, or upgrade one with E.` };
  }
  const gap = promised(w) - rentedNow(w); if (gap > promised(w) * 0.02) return { text: `Regular customers get ${Math.ceil(gap).toLocaleString('en-US')} compute too little. Set more racks to Rental on the Racks tab.` };
  if (perkChoice(w) >= 0 && w.level > 1) return { text: 'Choose a perk for your company on the Research tab.' };
  if (racks.length && !w.projects.length) return { text: 'Nothing is being built. Plan a product: press Tab, then Products.' };
  const old = w.products.filter(p => !w.projects.some(q => q.target === p.id) && updateDue(w, p).v >= 1).sort((a, b) => b.peak - a.peak)[0];
  if (old && w.projects.length < projectSlots(w.level) && (!w.auto.updates || old.manual)) return { text: `${old.name} is losing customers. Release an update on the Products tab.` };
  return null;
}
