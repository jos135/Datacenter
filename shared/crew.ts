// Playing together: mild crises, carrying crates, team spirit and who did what.
import { DEF, PLACES, size } from './catalog.ts';
import { fx, ideas, knows } from './research.ts';
import { random, type Emit } from './sim.ts';
import type { Crate, CrewStat, Machine, Player, World } from './types.ts';

/** Crises stay mild: racks slow down a little, nothing breaks and nothing is lost when time runs out. */
export const CRISES: Record<string, { name: string; about: string; spot: string; steps: string[]; hits: 'p' | 'c' | 'n' | 'money'; level?: number }> = {
  blackout: { name: 'Power dip', about: 'Racks run a little slower until the breakers are back on.', spot: 'Tripped breaker', steps: ['Open the box', 'Flip the breaker'], hits: 'p' },
  flood: { name: 'Leaking roof', about: 'Cooling is a little weaker until the puddles are gone.', spot: 'Puddle', steps: ['Put down a towel', 'Mop it up'], hits: 'c' },
  jam: { name: 'Network jam', about: 'The network is a little slower until the relays are reset.', spot: 'Jammed relay', steps: ['Hold the reset button', 'Wait for green'], hits: 'n' },
  hack: { name: 'Hackers', about: 'Customers are a little nervous. Income is lower until every strange laptop is unplugged.', spot: 'Strange laptop', steps: ['Pull the plug', 'Close the lid'], hits: 'money', level: 5 },
};
export const CRISIS_SLOWDOWN = 0.8;
/** How much is left of the normal speed or income. */
export const slowdown = (w: World) => (knows(w, 'calm') ? 1 - (1 - CRISIS_SLOWDOWN) / 2 : CRISIS_SLOWDOWN);
export const CRISIS_SECONDS = 120;
export const CARRY_DISCOUNT = 0.15;
export const SPIRIT_SPEED = 0.25;
/** Every kind of decoration makes the mood last a little longer. */
export const cozy = (w: World) => 1 - 0.06 * new Set(w.machines.filter(m => DEF[m.kind].role === 'decor').map(m => m.kind)).size;
export const spiritBoost = (w: World) => 1 + SPIRIT_SPEED * w.spirit / 100;

export function stat(w: World, who: string): CrewStat {
  let s = w.crew.find(q => q.name === who);
  if (!s) { if (w.crew.length >= 40) w.crew.shift(); w.crew.push(s = { name: who, repairs: 0, cables: 0, carried: 0, crises: 0, helped: 0 }); }
  return s;
}
/** Doing something together lifts the mood, which speeds up development. */
export function together(w: World, names: string[], n: number) {
  w.spirit = Math.min(100, w.spirit + n);
  if (names.length > 1) for (const q of names) stat(w, q).helped++;
}
export const andList = (n: string[]) => (n.length < 2 ? n[0] ?? 'Someone' : `${n.slice(0, -1).join(', ')} and ${n.at(-1)}`);

/** A free spot on the floor that a player can stand next to. */
function freeSpot(w: World, taken: { x: number; z: number }[]) {
  const room = PLACES[w.location];
  for (let i = 0; i < 80; i++) {
    const x = Math.round((random(w) - 0.5) * (room.w - 1.8) * 8) / 8, z = Math.round((random(w) - 0.5) * (room.d - 1.8) * 8) / 8;
    const hit = (ox: number, oz: number, ow: number, od: number) => Math.abs(x - ox) < ow / 2 + 0.5 && Math.abs(z - oz) < od / 2 + 0.5;
    if (room.blocked.some(b => hit(...b)) || w.machines.some(m => hit(m.x, m.z, ...size(DEF[m.kind], m.r))) || taken.some(t => Math.hypot(t.x - x, t.z - z) < 1.5)) continue;
    return { x, z };
  }
  return null;
}

export function startCrisis(w: World, type: string, players: number, emit: Emit) {
  const spots: { id: number; x: number; z: number; step: number }[] = [];
  for (let i = 0; i < 1 + Math.max(1, players); i++) { const p = freeSpot(w, spots); if (p) spots.push({ id: i + 1, ...p, step: 0 }); }
  if (!spots.length) return;
  w.crisis = { type, left: CRISIS_SECONDS, spots, total: spots.length, by: [] };
  emit({ type: 'crisis', text: `${CRISES[type].name}. ${CRISES[type].about}`, sound: 'alarm' });
}

export function fixSpot(w: World, me: Player, id: number, emit: Emit): string {
  const c = w.crisis, s = c?.spots.find(q => q.id === id);
  if (!c || !s) return 'This is already fixed.';
  if (Math.hypot(me.x - s.x, me.z - s.z) > 3) return 'Come closer.';
  if (++s.step < CRISES[c.type].steps.length) return '';
  c.spots = c.spots.filter(q => q !== s); if (!c.by.includes(me.name)) c.by.push(me.name); stat(w, me.name).crises++;
  if (c.spots.length) { emit({ type: 'toast', text: '', sound: 'part' }); return ''; }
  const team = c.by.length > 1, bonus = Math.round((150 * w.level + w.income * 0.6) * (team ? 1.5 : 1));
  w.money += bonus; w.earned += bonus; together(w, c.by, team ? 22 : 12); w.crisis = null; ideas(w, team ? 3 : 2);
  emit({ type: 'good', text: `${CRISES[c.type].name} solved by ${andList(c.by)}. ${team ? 'Team bonus' : 'Bonus'}: $${bonus.toLocaleString('en-US')}.`, sound: 'fixed' });
  return '';
}

/** Where a new crate waits: near the entrance, on a free piece of floor. */
export function doorSpot(w: World) {
  const room = PLACES[w.location];
  for (let r = 0; r < 12; r++) for (const dz of [0, 1, -1, 2, -2]) {
    const x = Math.max(-room.w / 2 + 0.9, room.w / 2 - 1 - r * 0.8), z = Math.max(-room.d / 2 + 0.9, Math.min(room.d / 2 - 0.9, 0.7 + dz)), hit = (ox: number, oz: number, ow: number, od: number) => Math.abs(x - ox) < ow / 2 + 0.45 && Math.abs(z - oz) < od / 2 + 0.45;
    if (!room.blocked.some(b => hit(...b)) && !w.machines.some(m => hit(m.x, m.z, ...size(DEF[m.kind], m.r))) && !w.crates.some(c => Math.hypot(c.x - x, c.z - z) < 0.9)) return { x, z };
  }
  return { x: 0, z: 1.5 };
}

/** Moves crates with the players who hold them, and unpacks a crate that arrives. */
function crates(w: World, players: Player[], emit: Emit) {
  for (const c of [...w.crates]) {
    const hands = c.holders.map(id => players.find(p => p.id === id)).filter(p => !!p) as Player[];
    if (hands.length !== c.holders.length) c.holders = hands.map(p => p.id);
    if (!hands.length) continue;
    const far = hands.length > 1 ? hands.filter(p => Math.hypot(p.x - c.x, p.z - c.z) > 3.2) : [];
    if (far.length) c.holders = c.holders.filter(id => !far.some(p => p.id === id));
    const at = hands.filter(p => !far.includes(p)), k = at.length || 1;
    let x = at.reduce((s, p) => s + p.x - Math.sin(p.yaw) * 0.85, 0) / k, z = at.reduce((s, p) => s + p.z - Math.cos(p.yaw) * 0.85, 0) / k;
    const room = PLACES[w.location]; x = Math.max(-room.w / 2 + 0.5, Math.min(room.w / 2 - 0.5, x)); z = Math.max(-room.d / 2 + 0.5, Math.min(room.d / 2 - 0.5, z));
    c.x = Math.round(x * 20) / 20; c.z = Math.round(z * 20) / 20;
    for (const p of at) if (!c.by.includes(p.name)) c.by.push(p.name);
    const [sx, sz] = size(DEF[c.kind], c.r);
    if (Math.max(0, Math.abs(c.x - c.tx) - sx / 2) + Math.max(0, Math.abs(c.z - c.tz) - sz / 2) < 0.35) unpack(w, c, at.length > 1, emit);
  }
}
function unpack(w: World, c: Crate, team: boolean, emit: Emit) {
  w.crates = w.crates.filter(q => q !== c);
  const m = newMachine(w, c.kind, c.tx, c.tz, c.r); w.machines.push(m);
  for (const n of c.by) stat(w, n).carried++;
  together(w, team ? c.by : c.by.slice(0, 1), team ? 9 : 3);
  emit({ type: 'good', text: `${andList(c.by)} carried in the ${DEF[c.kind].name.toLowerCase()}.${team ? ' Good teamwork!' : ''}`, sound: 'place' });
}
export function newMachine(w: World, kind: string, x: number, z: number, r: number): Machine {
  const d = DEF[kind], m: Machine = { id: w.nextId++, kind, x, z, r };
  if (d.role === 'rack') { m.slots = Array(8).fill(null); m.mode = 'build'; }
  if (d.role === 'dock') m.worker = { role: 'drone', name: 'A drone' };
  return m;
}

export function tickCrew(w: World, dt: number, players: Player[], emit: Emit) {
  w.spirit = Math.max(0, w.spirit - dt * 0.035 * cozy(w) * fx(w, 'rituals', 0.5));
  w.fiveIn = Math.max(0, w.fiveIn - dt);
  crates(w, players, emit);
  if (w.crisis) {
    w.crisis.left -= dt;
    if (w.crisis.left <= 0) { emit({ type: 'toast', text: `The ${CRISES[w.crisis.type].name.toLowerCase()} is over. Everything runs normally again.` }); w.crisis = null; }
  } else if (w.level >= 3 && !w.feud.duel && w.machines.some(m => m.s?.on && m.slots) && (w.nextCrisis -= dt) <= 0) {
    w.nextCrisis = 420 + random(w) * 300;
    const types = Object.keys(CRISES).filter(t => w.level >= (CRISES[t].level ?? 1)); startCrisis(w, types[Math.floor(random(w) * types.length)], players.length, emit);
  }
}
