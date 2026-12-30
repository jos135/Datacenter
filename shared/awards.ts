// Achievements of the whole team. They look only at the company itself, so old saves get what they already earned.
import { DEF, GENRES } from './catalog.ts';
import { rank } from './market.ts';
import { ideas, TOPICS } from './research.ts';
import type { Emit } from './sim.ts';
import type { CrewStat, World } from './types.ts';

export interface Award { id: string; name: string; about: string; target: number; value: (w: World) => number }
const a = (id: string, name: string, about: string, target: number, value: Award['value']): Award => ({ id, name, about, target, value });
const crew = (k: 'repairs' | 'cables' | 'carried' | 'crises' | 'helped') => (w: World) => w.crew.reduce((s: number, q: CrewStat) => s + q[k], 0);
const running = (w: World) => w.machines.filter(m => m.slots && m.s?.on).length;
const launches = (w: World) => w.counts.launches.app + w.counts.launches.game + w.counts.launches.saas;
const decor = new Set(Object.values(DEF).filter(d => d.role === 'decor').map(d => d.id));
export const AWARD_IDEAS = 2;
export const AWARDS: Award[] = [
  a('friends', 'Better together', 'Help each other 10 times.', 10, crew('helped')),
  a('crew', 'One big family', 'Have four people who each helped a friend.', 4, w => w.crew.filter(q => q.helped > 0).length),
  a('movers', 'Moving company', 'Carry in 10 crates.', 10, crew('carried')),
  a('storm', 'Calm in every storm', 'Finish 25 crisis jobs.', 25, crew('crises')),
  a('spirit', 'In the zone', 'Get team spirit up to 90%.', 90, w => w.spirit),
  a('spaghetti', 'Spaghetti', 'Connect 50 cables by hand.', 50, crew('cables')),
  a('fixer', 'Turn it off and on again', 'Repair 40 faults.', 40, w => w.counts.repairs),
  a('ten', 'Row one', 'Run 10 racks at once.', 10, running),
  a('forty', 'Forty friends', 'Run 40 racks at once.', 40, running),
  a('steady', 'Boring is good', 'Run 4 racks for 20 minutes without a long outage.', 1200, w => w.counts.streak),
  a('cozy', 'Feels like home', 'Own one of every decoration.', decor.size, w => new Set(w.machines.filter(m => decor.has(m.kind)).map(m => m.kind)).size),
  a('knock', 'Knock, knock', 'Calm the neighbours 5 times by knocking.', 5, w => w.feud.calmed),
  a('peace', 'Good neighbours', 'Become friends with the neighbours.', 1, w => Number(w.feud.friends)),
  a('king', 'King of the street', 'Win 5 bass battles.', 5, w => w.feud.wins),
  a('ship', 'Ship it', 'Launch 25 products.', 25, launches),
  a('loved', 'Critics cried', 'Launch a product that scores 95.', 95, w => w.counts.best),
  a('genres', 'A bit of everything', `Learn the right mix for all ${GENRES.length} genres.`, GENRES.length, w => GENRES.filter(g => w.known[g.id]?.mix).length),
  a('fresh', 'Version 2.0.1.7', 'Release 30 updates.', 30, w => w.counts.updates),
  a('teacher', 'Teacher of the year', 'Train a model that scores 95 in the AI lab.', 95, w => w.lab.best),
  a('school', 'Whole school', 'Train 20 models in the AI lab.', 20, w => w.lab.trained),
  a('jobs', 'The customer is king', 'Finish 15 jobs for big customers.', 15, w => w.dealsDone),
  a('loyal', 'Old friends', 'Keep a regular customer for 30 minutes.', 1800, w => Math.max(0, ...w.regulars.map(q => (q.terms === null ? 0 : q.time)))),
  a('first', 'Number one', 'Earn more than every rival.', 1, w => (w.rivals.length && w.income > 0 && rank(w) === 1 ? 1 : 0)),
  a('million', 'First million', 'Earn $1 million in total.', 1e6, w => w.earned),
  a('billion', 'Three commas', 'Earn $1 billion in total.', 1e9, w => w.earned),
  a('wise', 'Know it all', 'Finish all research.', TOPICS.length, w => w.research.done.length),
  a('star', 'Hello, universe', 'Wake the swarm.', 1, w => (w.swarm.awake ? 1 : 0)),
];
/** Looks once a second. A company from before the achievements gets everything it already earned in one message. */
export function tickAwards(w: World, dt: number, emit: Emit) {
  if (Math.floor(w.clock) === Math.floor(w.clock - dt)) return;
  const fresh = AWARDS.filter(q => !w.awards.includes(q.id) && q.value(w) >= q.target); if (!fresh.length) return;
  w.awards.push(...fresh.map(q => q.id)); ideas(w, fresh.length * AWARD_IDEAS);
  emit({ type: 'good', text: fresh.length > 2 ? `Your team earned ${fresh.length} achievements. See the Achievements tab.` : `Achievement: ${fresh.map(q => q.name).join(' and ')}. You get ${fresh.length * AWARD_IDEAS} ideas.`, sound: 'level' });
}
