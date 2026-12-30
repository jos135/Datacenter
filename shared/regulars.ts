// Regular customers: they stay, use computing power from the racks set to Rental, and grow when they are happy.
import { RATE } from './catalog.ts';
import { CLIENTS, news } from './market.ts';
import { ideas } from './research.ts';
import { random, type Emit } from './sim.ts';
import type { Regular, World } from './types.ts';

export const REGULAR_LEVEL = 5;
/** `pay` is compared with plain rental, `fall` is how much happiness a minute of shortage costs. */
export const TERMS = [
  { name: 'Relaxed', pay: 1.5, fall: 10, strict: false, about: 'Pays 1.5 times the rental price, and understands a slow day.' },
  { name: 'Business', pay: 2, fall: 20, strict: false, about: 'Pays 2 times the rental price, but gets impatient sooner.' },
  { name: 'Premium', pay: 2.7, fall: 40, strict: true, about: 'Pays 2.7 times the rental price, and nothing at all while it gets too little.' },
];
const RISE = 12, START = 50, AFTER_GROWTH = 60, GROWTH = 1.35, BIGGEST = 0.1;
export const regularSlots = (level: number) => (level < REGULAR_LEVEL ? 0 : Math.min(5, 2 + Math.floor((level - REGULAR_LEVEL) / 2)));
const signed = (w: World) => w.regulars.filter(q => q.terms !== null);
export const promised = (w: World) => signed(w).reduce((s, q) => s + q.need, 0);
/** The part of what was promised that the rental racks can deliver, from 0 to 1. */
export const served = (w: World, rented: number) => { const need = promised(w); return need ? Math.min(1, rented / need) : 1; };
export const rentedNow = (w: World) => w.machines.reduce((s, m) => s + (m.mode === 'rent' ? m.s?.out ?? 0 : 0), 0);
const ENOUGH = 0.98;
export const regularPay = (q: Regular, share: number) => { const t = TERMS[q.terms!]; return share < ENOUGH && t.strict ? 0 : q.need * share * RATE.rent * 60 * t.pay; };
export const nextNeed = (q: Regular) => Math.round(q.need * GROWTH);

/** How much computing power the company needs before this customer can grow. */
export const growAt = (q: Regular) => Math.ceil(nextNeed(q) / BIGGEST);

/** Moves the regular customers forward and returns what all rental racks earn in a minute. */
export function tickRegulars(w: World, dt: number, rented: number, emit: Emit) {
  const share = served(w, rented); let income = Math.max(0, rented - promised(w)) * RATE.rent * 60;
  for (const q of signed(w)) {
    income += regularPay(q, share); q.time += dt;
    q.happy = Math.round(Math.max(0, Math.min(100, q.happy + (share >= ENOUGH ? RISE : -TERMS[q.terms!].fall) * dt / 60)) * 1000) / 1000;
    if (q.happy >= 100 && !q.more) { q.more = true; emit({ type: 'good', text: `${q.name} is very happy and wants to grow with you. See the Market tab.`, sound: 'mark' }); }
    if (q.happy <= 0) { w.regulars = w.regulars.filter(x => x !== q); news(w, `${q.name} moves to another data center.`); emit({ type: 'toast', text: `${q.name} left: too little computing power for too long. It costs you nothing.` }); }
  }
  if (w.regulars.length < regularSlots(w.level) && !w.regulars.some(q => q.terms === null) && (w.nextRegular -= dt) <= 0) {
    w.nextRegular = 200 + random(w) * 120;
    const free = CLIENTS.filter(n => !w.regulars.some(q => q.name === n)), name = free[Math.floor(random(w) * free.length)];
    w.regulars.push({ id: w.nextId++, name, need: Math.max(10, Math.round(w.compute * (0.04 + random(w) * 0.04))), terms: null, happy: START, time: 0 });
    emit({ type: 'toast', text: `${name} is looking for a home for its servers. See the Market tab.`, sound: 'mark' });
  }
  return income;
}
/** These return why it can't be done, or an empty string. */
export function signRegular(w: World, id: unknown, terms: unknown, who: string) {
  const q = w.regulars.find(x => x.id === id); if (!q) return 'That customer has left.';
  if (q.terms !== null) return 'This is already signed.';
  if (!Number.isInteger(terms) || !TERMS[terms as number]) return 'Choose the terms.';
  q.terms = terms as number; q.by = who; q.happy = START; ideas(w, 1); news(w, `${q.name} moves in with ${w.name}.`); return '';
}
export function growRegular(w: World, id: unknown) {
  const q = w.regulars.find(x => x.id === id); if (!q) return 'That customer has left.';
  if (!q.more) return 'They are not ready to grow yet.';
  if (w.compute < growAt(q)) return `First grow your data center to ${growAt(q).toLocaleString('en-US')} compute.`;
  q.need = nextNeed(q); q.happy = AFTER_GROWTH; delete q.more; ideas(w, 2); return '';
}
export function endRegular(w: World, id: unknown) {
  const q = w.regulars.find(x => x.id === id); if (!q) return 'That customer has left.';
  w.regulars = w.regulars.filter(x => x !== q); return '';
}
