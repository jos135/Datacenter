// The world outside: rivals, big customers, viral hits, copycats, heat waves and the news.
import { GENRE, GENRES, KINDS } from './catalog.ts';
import { fx, ideas, knows } from './research.ts';
import { random, type Emit } from './sim.ts';
import type { Deal, Kind, Product, World } from './types.ts';

export const RIVALS = [
  { name: 'Moss & Modem', about: 'Two siblings in a shed. Friendly, but fast.' },
  { name: 'Plinth Cloud', about: 'Very serious. Owns forty identical suits.' },
  { name: 'Octopod', about: 'Eight offices, eight coffee machines, one idea.' },
];
export const VIRAL = 2.5, COPIED = 0.75, HEAT = 0.8;
export const VIRAL_SECONDS = 90, COPY_SECONDS = 240, HEAT_SECONDS = 180;
/** About what a company earns each minute at each level. Rivals and rewards follow it. */
const USUAL = [120, 350, 900, 1800, 5000, 11000, 28000, 75000, 180000, 420000, 800000, 1300000, 1500000, 1700000, 2000000];
/** Later levels use the last number, so that a longer campaign can never break the money. */
export const usual = (w: World) => USUAL[Math.min(w.level, USUAL.length) - 1];
export const CLIENTS = ['Pickle Airlines', 'The Tuba Museum', 'Granny Goose Bakery', 'Harbor Hospital', 'Big Sock', 'The Weather Club', 'Umbrella Rental', 'Moonlight Cinema', 'Turtle Express', 'City Zoo', 'Soup of the Day', 'Paperclip Bank'];
const pick = <T>(w: World, l: T[]) => l[Math.floor(random(w) * l.length)];
const cash = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;

export function news(w: World, text: string) { w.news = [{ at: Math.floor(w.clock), text }, ...w.news].slice(0, 12); }
/** The place of the company among its rivals, from 1. */
export const rank = (w: World) => 1 + w.rivals.filter(r => r.income > w.income).length;

/** What a deal asks for, in words. */
export function dealText(d: Deal) {
  if (d.type === 'launch') return `Launch ${d.genre ? `a product of the type ${GENRE[d.genre].name}` : `${d.kind === 'app' ? 'an' : 'a'} ${KINDS[d.kind!].name === 'Game' ? 'game' : KINDS[d.kind!].name}`} that scores ${d.target} or more`;
  if (d.type === 'rent') return `Set racks to Rental until you rent out ${d.target.toLocaleString('en-US')} compute, for 2 minutes`;
  if (d.type === 'update') return `Release ${d.target} updates`;
  return 'Go 4 minutes without a fault that lasts longer than 45 seconds';
}
export const dealGoal = (d: Deal) => (d.type === 'launch' ? 1 : d.type === 'rent' ? 120 : d.type === 'update' ? d.target : 240);

function offer(w: World, emit: Emit) {
  const types: Deal['type'][] = ['launch', 'launch', 'launch']; if (w.level >= 3) types.push('uptime'); if (w.products.length > 2) types.push('update', 'update'); if (w.level >= 5) types.push('rent');
  const type = pick(w, types), special = type === 'launch' && random(w) < 0.5, g = pick(w, GENRES), kind = pick(w, ['app', 'game', 'saas'] as Kind[]);
  const reward = Math.round(Math.max(usual(w), w.income) * (type === 'launch' ? (special ? 1.8 : 1.3) : type === 'uptime' ? 0.9 : 1.2) * fx(w, 'open', 1.3) / 50) * 50;
  const d: Deal = { id: w.nextId++, client: pick(w, CLIENTS), type, target: type === 'launch' ? [60, 65, 70, 75, 80][Math.min(4, Math.floor(w.level / 2))] : type === 'rent' ? Math.max(20, Math.round(w.compute * 0.25)) : type === 'update' ? 2 : 1, ...(type === 'launch' && (special ? { genre: g.id } : { kind })), reward, left: 150, done: 0, on: false };
  w.deals.push(d); emit({ type: 'toast', text: `${d.client} has a job for you: ${dealText(d)}. Reward: ${cash(reward)}. See the Market tab.`, sound: 'mark' });
}
function finish(w: World, d: Deal, emit: Emit) {
  w.deals = w.deals.filter(q => q !== d); w.money += d.reward; w.earned += d.reward; w.dealsDone++; ideas(w, 3);
  news(w, `${d.client} is a happy customer of ${w.name}.`); emit({ type: 'good', text: `${d.client} pays you ${cash(d.reward)}. Well done!`, sound: 'cash' });
}
export function onLaunch(w: World, p: Product, emit: Emit) {
  ideas(w, p.score / 30 * (1 + p.scope * 0.5)); if (knows(w, 'hype')) p.viral = 30;
  const d = w.deals.find(q => q.on && q.type === 'launch' && p.score >= q.target && (!q.genre || q.genre === p.genre) && (!q.kind || q.kind === p.kind)); if (d) finish(w, d, emit);
  if (p.score >= 90) news(w, `${p.name} scores ${p.score}. Critics are smiling, which is rare.`);
}
export function onUpdate(w: World, p: Product, emit: Emit) {
  if (p.copy) { news(w, `${p.name} is ahead of its copy again.`); emit({ type: 'good', text: `Customers choose the real ${p.name} again, and tell their friends.` }); delete p.copy; p.peak *= 1.12; }
  for (const d of [...w.deals]) if (d.on && d.type === 'update' && ++d.done >= d.target) finish(w, d, emit);
}
export const boost = (p: Product) => (p.viral ? VIRAL : 1) * (p.copy ? COPIED : 1);

function surprise(w: World, emit: Emit) {
  const calm = w.products.filter(p => !p.viral && !p.copy), best = [...calm].sort((a, b) => b.income - a.income);
  const list: [number, () => void][] = [];
  if (w.deals.length < 3) list.push([w.deals.some(d => !d.on) ? 1 : 5, () => offer(w, emit)]);
  if (w.level >= 3 && calm.length) list.push([2, () => { const p = pick(w, calm); const secs = VIRAL_SECONDS * fx(w, 'mouth', 2); p.viral = secs; news(w, `Everybody is talking about ${p.name}.`); emit({ type: 'good', text: `${p.name} goes viral! It earns ${VIRAL} times as much for ${secs} seconds.`, sound: 'launch' }); }]);
  if (w.level >= 4 && best.length > 1) list.push([2, () => { const p = best[Math.floor(random(w) * 2)], by = Math.floor(random(w) * RIVALS.length); p.copy = { by, left: COPY_SECONDS }; news(w, `${RIVALS[by].name} shows a product that looks a lot like ${p.name}.`); emit({ type: 'bad', text: `${RIVALS[by].name} copied ${p.name}. It earns 25% less for a while. An update puts you ahead again.`, sound: 'no' }); }]);
  if (w.level >= 4 && !w.heat) list.push([1, () => { w.heat = { wait: 60, left: HEAT_SECONDS }; news(w, 'Heat wave on the way. Ice cream is sold out.'); emit({ type: 'toast', text: 'A heat wave starts in one minute. Chillers will cool 20% less for 3 minutes.', sound: 'mark' }); }]);
  if (!list.length) return;
  let n = random(w) * list.reduce((s, q) => s + q[0], 0); for (const [weight, run] of list) if ((n -= weight) <= 0) { run(); return; }
}

export function tickMarket(w: World, dt: number, rented: number, emit: Emit) {
  for (const p of w.products) {
    if (p.viral && (p.viral -= dt) <= 0) { delete p.viral; emit({ type: 'toast', text: `The hype around ${p.name} is over.` }); }
    if (p.copy && (p.copy.left -= dt) <= 0) { delete p.copy; emit({ type: 'toast', text: `Nobody remembers the copy of ${p.name}.` }); }
  }
  const late = w.machines.some(m => m.fault && m.fault.age > 45);
  for (const d of [...w.deals]) {
    d.left -= dt;
    if (d.on && d.type === 'uptime') d.done = late ? 0 : d.done + dt;
    if (d.on && d.type === 'rent' && rented >= d.target) d.done += dt;
    if (d.on && (d.type === 'uptime' || d.type === 'rent') && d.done >= dealGoal(d)) finish(w, d, emit);
    else if (d.left <= 0) { w.deals = w.deals.filter(q => q !== d); if (d.on) emit({ type: 'toast', text: `Time is up. ${d.client} found someone else. It costs you nothing.` }); }
  }
  if (w.heat) {
    if (w.heat.wait > 0) { if ((w.heat.wait -= dt) <= 0) emit({ type: 'bad', text: 'The heat wave is here.' }); }
    else if ((w.heat.left -= dt) <= 0) { w.heat = null; emit({ type: 'good', text: 'The heat wave is over.' }); }
  }
  // Rivals grow with the company, each at its own pace, so that there is always someone to beat.
  if (!w.rivals.length) w.rivals = RIVALS.map((_, i) => { const income = usual(w) * [0.55, 1, 1.6][i]; return { income, beaten: w.income > income }; });
  w.rivals.forEach((r, i) => {
    const goal = usual(w) * [0.55, 1, 1.6][i] * (1 + 0.2 * Math.sin(w.clock / 170 + i * 2));
    r.income = Math.round((r.income + (goal - r.income) * Math.min(1, dt * 0.004)) * 100) / 100;
    if (!r.beaten && w.income > r.income * 1.1 && w.level > 1) { r.beaten = true; const bonus = Math.round(usual(w) * 0.8); w.money += bonus; w.earned += bonus; news(w, `${w.name} is now bigger than ${RIVALS[i].name}.`); emit({ type: 'good', text: `You passed ${RIVALS[i].name}! The press loves it: ${cash(bonus)}.`, sound: 'launch' }); }
    else if (r.beaten && r.income > w.income * 1.25) { r.beaten = false; news(w, `${RIVALS[i].name} overtakes ${w.name}.`); emit({ type: 'toast', text: `${RIVALS[i].name} is ahead of you again.` }); }
  });
  if (w.level >= 2 && (w.nextSurprise -= dt) <= 0) { w.nextSurprise = 130 + random(w) * 110; surprise(w, emit); }
}
export function acceptDeal(w: World, id: number) {
  const d = w.deals.find(q => q.id === id); if (!d) return 'That customer has left.';
  if (d.on) return 'You already said yes.';
  if (w.deals.filter(q => q.on).length >= 2) return 'Finish one of your other jobs first.';
  d.on = true; d.left = d.type === 'uptime' || d.type === 'rent' ? 420 : 480; return '';
}
