import { DEF, GENRES, PLACES, productSlots } from './catalog.ts';
import { LEVELS } from './campaign.ts';
import { apply, names } from './commands.ts';
import { productName } from './names.ts';
import { PERKS, TOPICS } from './research.ts';
import { newWorld, scoreOf, tick } from './sim.ts';
import type { CableKind, Command, Machine, Mode, Player, World } from './types.ts';

/** A full campus to walk around in and to copy ideas from. It is built with ordinary commands, so every rule holds. */
export function exampleWorld(name = 'Example campus'): World {
  const w = newWorld(name, 2026), me: Player = { id: 'builder', name: 'Example', color: '#ffffff', face: 0, x: 0, z: 0, yaw: 0, pitch: 0, coffee: 0 };
  const go = (c: Command) => apply(w, me, c, () => {}), last = () => w.machines.at(-1)!;
  w.level = LEVELS.length - 1; w.location = PLACES.length - 1; w.money = 1e12;
  const put = (kind: string, x: number, z: number, r = 0): Machine => { go({ c: 'place', kind, x, z, r }); return last(); };
  const wire = (kind: CableKind, from: Machine, to: Machine) => { go({ c: 'cstart', id: from.id, kind }); go({ c: 'cplug', id: to.id }); };

  // Machines on the left and right feed one combiner for each line.
  const power = put('mixp3', -12.5, -5, 1), cooling = put('mixc3', 12.5, -5, 3), net = put('mixn3', 0, -13.5, 0);
  for (const [kind, z] of [['gen7', -12], ['gen4', -8.5], ['gen4', -5], ['gen7', -1.5]] as const) wire('power', put(kind, -17.5, z, 1), power);
  for (const [kind, z] of [['cool7', -12], ['cool4', -8.5], ['cool4', -5], ['cool7', -1.5]] as const) wire('coolant', put(kind, 17.5, z, 3), cooling);
  for (const [kind, x] of [['net3', -4.5], ['net6', 5]] as const) wire('network', put(kind, x, -13.5, 0), net);

  // Eight blocks of ten racks. Each block has one splitter for power, one for cooling and one for network.
  const kinds = ['rack3', 'rack6', 'rack6', 'rack7'], jobs: Mode[] = ['ai', 'build', 'train', 'build', 'rent', 'build', 'ai', 'build']; let block = 0;
  for (const [row, z] of [-10.5, -7.25, -4, -0.75].entries()) for (const side of [-1, 1]) {
    const split = { power: put('hubp2', side * 5.5 - 3, z + 1.25), network: put('hubn2', side * 5.5, z + 1.25), coolant: put('hubc2', side * 5.5 + 3, z + 1.25) };
    wire('power', power, split.power); wire('coolant', cooling, split.coolant); wire('network', net, split.network);
    for (let i = 0; i < 10; i++) {
      const rack = put(kinds[row], side * 5.5 + (i - 4.5) * 0.875, z);
      ['g6', 'g6', 'g6', 'g6', 'c4', 'r4', 'd3', 'p4'].forEach((part, slot) => go({ c: 'part', id: rack.id, slot, part }));
      go({ c: 'mode', id: rack.id, mode: jobs[block] });
      for (const kind of ['power', 'coolant', 'network'] as const) wire(kind, split[kind], rack);
    }
    block++;
  }

  // The team, a place to relax and the Gigawatt Core.
  for (let i = 0; i < 6; i++) { const d = put('desk', -17 + (i % 3) * 2.25, 5 + Math.floor(i / 3) * 3); go({ c: 'hire', id: d.id, role: (['technician', 'developer', 'marketer'] as const)[i % 3] }); }
  put('dock', -9, 5); put('dock', -9, 7); put('coffee', -19, 11, 1);
  put('core', 0, 7.5); w.core.stage = 4;
  put('pad', -6, 11.5); w.swarm = { sats: 396, flights: 9, ready: 2, count: 0, awake: false };
  for (const [kind, x, z, r] of [['rug', 13, 8, 0], ['sofa', 13, 10, 2], ['tank', 15.5, 10, 2], ['plant', 11.4, 10, 0], ['lamp', 17, 10, 0], ['arcade', 18.5, 10, 2], ['pong', 17.5, 6.5, 0], ['neon', 9.5, 10, 2], ['trophy', 9.5, 7, 0]] as const) put(kind, x, z, r);

  for (const p of [0, 1, 2, 3]) w.perks.push(PERKS.find(q => q.place === p)!.id);
  w.research = { points: 40, done: TOPICS.slice(0, 11).map(t => t.id) }; w.hats = ['cap', 'phones', 'wizard', 'crown'];
  w.model = { gen: 4, done: 0 }; w.ai = { open: true, users: 180000 }; w.counts = { launches: { app: 14, game: 12, saas: 13 }, biggest: 4, best: 97, updates: 21, repairs: 40, streak: 300 }; w.earned = 4e8;
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  for (let i = 0; i < Math.min(8, productSlots(w.level) - 3); i++) {
    const g = GENRES[i * 2], pl = { kind: g.kind, genre: g.id, audience: g.audience, price: g.audience, scope: 4, mix: g.mix, name: productName(g.id, names(w), rnd), logo: i * 37 };
    w.products.push({ ...pl, id: w.nextId++, score: Math.round(scoreOf(w, pl)), review: 'A perfect match. Reviewers love it.', peak: 60000 + i * 9000, age: 40 + i * 45, version: 1 + i % 3, income: 0 });
  }
  for (const i of [1, 9]) { const g = GENRES[i]; go({ c: 'develop', plan: { kind: g.kind, genre: g.id, audience: g.audience, price: g.audience, scope: 4, mix: g.mix, name: productName(g.id, names(w), rnd) } }); }
  w.money = 60e6; w.crew = []; w.nextCrisis = w.nextSurprise = 600; w.nextFault = 240; w.clock = 5 * 3600; w.crisis = null; w.crates = [];
  tick(w, 0.1, () => {}); return w;
}
/** Checks the example, for the tests. */
export const exampleFacts = (w: World) => ({ racks: w.machines.filter(m => m.slots).length, running: w.machines.filter(m => m.slots && m.s?.on).length, load: Math.max(...w.machines.filter(m => DEF[m.kind].role === 'mix').map(m => m.s!.load)) });
