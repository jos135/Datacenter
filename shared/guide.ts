import { DEF } from './catalog.ts';
import { freePort } from './commands.ts';
import type { CableKind, World } from './types.ts';

/** What a new team can do next. `item` is a thing in the shop, `at` a machine to walk to, `tab` a tab of the Mission Board. */
export interface Hint { step: number; title: string; text: string; item?: string; at?: number; tab?: string }
export const GUIDE_STEPS = 12;
const SOURCES: [CableKind, string, string, string, string][] = [
  ['power', 'gen1', 'generator', 'Racks run on power.', 'Power'], ['coolant', 'cool1', 'chiller', 'Racks get hot and need cooling.', 'Cooling'], ['network', 'net1', 'modem', 'Without a network nobody can reach you.', 'Network'],
];

/** The guided start. It looks only at the company itself, so friends can do steps in any order and it always fits. */
export function guide(w: World, me = ''): Hint | null {
  if (w.level > 2 || w.location) return null;
  const racks = w.machines.filter(m => DEF[m.kind].role === 'rack'), made = w.projects.length + w.products.length;
  const buy = (step: number, item: string, name: string, text: string, group: string): Hint => ({ step, title: `Buy a ${name}`, text: `${text} Press B, choose ${group}, and click on the floor to put it down.`, item });
  if (!racks.length) return buy(1, 'rack1', 'rack', 'A rack holds your computers.', 'Racks');
  const parts = (step: number, i: number): Hint | null => (racks[i].slots!.filter(Boolean).length < 6 && !racks[i].s?.on ? { step, title: 'Fill the rack', text: 'Walk to the rack, press E and choose "Fill empty bays for me".', at: racks[i].id } : null);
  const cables = (step: number, i: number): Hint | null => {
    const rack = racks[i], held = w.cables.find(c => c.holder === me && me);
    for (const [n, [kind, item, name]] of SOURCES.entries()) {
      if (w.cables.some(c => c.kind === kind && c.b !== null && (c.a === rack.id || c.b === rack.id))) continue;
      const from = w.machines.find(m => DEF[m.kind].feeds === kind && freePort(w, m, kind) >= 0), s = step + (i ? 0 : n);
      if (held?.kind === kind) return { step: s, title: 'Bring the cable to the rack', text: 'Walk to the rack and press C again. You can click on the floor to lay the cable around a corner.', at: held.a === rack.id ? from?.id : rack.id };
      if (held) continue;
      return from ? { step: s, title: `Connect the ${name}`, text: `Look at the ${name} and press C to pull out a cable.`, at: from.id } : buy(s, item, name, 'All sockets are in use.', DEF[item].group);
    }
    return null;
  };
  const first = parts(2, 0); if (first) return first;
  for (const [i, [kind, item, name, why, group]] of SOURCES.entries()) if (!w.machines.some(m => DEF[m.kind].feeds === kind && DEF[m.kind].role === 'source')) return buy(3 + i, item, name, why, group);
  const wires = cables(6, 0); if (wires) return wires;
  if (!made) return { step: 9, title: 'Plan your first product', text: 'Press Tab and open Products. Pick a genre, set the three values and press Start.', tab: 'products' };
  if (made + w.projects.length < 2 && w.products.length) return { step: 10, title: 'Make a second product', text: 'The review of the first one tells you which values to change. Press Tab and open Products.', tab: 'products' };
  if (racks.length < 2) return w.money < DEF.rack1.price ? { step: 10, title: 'Your product is being built', text: 'Watch the bar at the bottom right. It launches by itself and then earns money every minute. Meanwhile, press L and train your first AI model.' } : buy(11, 'rack1', 'second rack', 'More racks build products faster.', 'Racks');
  const second = parts(11, 1) ?? cables(12, 1); if (second) return second;
  return made < 2 ? { step: 12, title: 'Make a second product', text: 'Press Tab and open Products.', tab: 'products' } : null;
}
