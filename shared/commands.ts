import { productName } from './names.ts';
import { BAYS, CABLE, CORE, DEF, GENRE, KINDS, MAX_CABLE, MODES, nextUp, PART, PARTS, PLACES, portPos, productSlots, projectSlots, RESALE, ROLES, SCOPES, size, STAFF_NAMES } from './catalog.ts';
import { andList, CARRY_DISCOUNT, doorSpot, fixSpot, newMachine, stat, together } from './crew.ts';
import { acceptDeal } from './market.ts';
import { labName, labPick, labSell, labStart, labStop, labUse, SHARES } from './lab.ts';
import { COUNTDOWN, MIND, ROCKETS, SWARM } from './orbit.ts';
import { choosePerk, fx, study } from './research.ts';
import { HATS } from './style.ts';
import { ask, bass, host, knock, startBattle } from './feud.ts';
import { planUpgrades } from './upgrade.ts';
import { planCopy } from './copy.ts';
import { dropPos, planTray, TRAY, trayInWay, trayLength, trayWay, usesTray } from './trays.ts';
import { endRegular, growRegular, signRegular } from './regulars.ts';
import { rackSpec, random, repairStep, startUpdate, type Emit } from './sim.ts';
import type { Cable, CableKind, Command, Machine, Player, Project, Vec2, World } from './types.ts';

export class Refused extends Error {}
const no = (why: string): never => { throw new Refused(why); };
const money = (n: number) => `$${Math.ceil(n).toLocaleString('en-US')}`;

/** Why a machine can't stand here, or an empty string if it can. */
export function placeProblem(w: World, kind: string, x: number, z: number, r: number, ignore = -1): string {
  const d = DEF[kind], room = PLACES[w.location], [sx, sz] = size(d, r);
  if (Math.abs(x) + sx / 2 > room.w / 2 - 0.1 || Math.abs(z) + sz / 2 > room.d / 2 - 0.1) return 'Too close to the wall.';
  const hit = (ox: number, oz: number, ow: number, od: number) => Math.abs(x - ox) < (sx + ow) / 2 - 0.01 && Math.abs(z - oz) < (sz + od) / 2 - 0.01;
  if (room.blocked.some(b => hit(...b))) return 'Something is in the way.';
  for (const m of w.machines) if (m.id !== ignore) { const [ow, od] = size(DEF[m.kind], m.r); if (hit(m.x, m.z, ow, od)) return 'Something is in the way.'; }
  for (const c of w.crates) { const [ow, od] = size(DEF[c.kind], c.r); if (hit(c.tx, c.tz, ow, od)) return 'A crate will be unpacked here.'; }
  if (trayInWay(w, kind, x, z, r)) return 'A cable tray hangs too low here.';
  return '';
}

/** The full path of a cable, on the floor or over the trays. Corners are added so that cables run square to the walls. */
export function route(w: World, c: Cable, end?: Vec2): Vec2[] {
  const a = w.machines.find(m => m.id === c.a)!, b = c.b === null ? undefined : w.machines.find(m => m.id === c.b);
  const pa = portPos(a, c.kind, c.pa), stops: Vec2[] = [[pa.ox, pa.oz], ...c.pts];
  if (b && c.over) { const p = dropPos(a, c.kind, c.pa), q = dropPos(b, c.kind, c.pb); stops.splice(0, stops.length, [p.x, p.z], ...c.over, [q.x, q.z]); }
  else if (b) { const q = portPos(b, c.kind, c.pb); stops.push([q.ox, q.oz]); } else if (end) stops.push(end);
  const out: Vec2[] = [stops[0]];
  for (const s of stops.slice(1)) {
    const l = out.at(-1)!;
    if (Math.abs(l[0] - s[0]) > 0.02 && Math.abs(l[1] - s[1]) > 0.02) out.push(a.r % 2 ? [s[0], l[1]] : [l[0], s[1]]);
    out.push(s);
  }
  return out;
}
export const cableLength = (pts: Vec2[]) => pts.slice(1).reduce((s, q, i) => s + Math.hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0);

/** Every product name in use. */
export const names = (w: World) => [...w.products, ...w.projects].map(p => p.name);
/** `input` picks a side of a combiner. Without it, an outlet comes first. */
export function freePort(w: World, m: Machine, kind: CableKind, input?: boolean): number {
  const d = DEF[m.kind];
  if (d.role !== 'rack' && d.feeds !== kind) return -1;
  const used = new Set(w.cables.filter(c => c.kind === kind).flatMap(c => [c.a === m.id ? c.pa : -1, c.b === m.id ? c.pb : -1]));
  const ins = d.ins ?? 0, free = (from: number, to: number) => { for (let i = from; i < to; i++) if (!used.has(i)) return i; return -1; };
  if (!ins) return free(0, d.ports);
  const out = input ? -1 : free(ins, d.ports);
  return out < 0 && input !== false ? free(0, ins) : out;
}

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : no('Bad number.'));
const int = (v: unknown, lo: number, hi: number) => { const n = num(v); return Number.isInteger(n) && n >= lo && n <= hi ? n : no('Bad value.'); };
const snap = (v: unknown) => Math.round(num(v) * 8) / 8;

function pay(w: World, n: number) { if (w.money < n) no(`You need ${money(n)}.`); w.money -= n; }
function unlock(w: World, level: number) { if (w.level < level) no(`Unlocks at level ${level}.`); }
const partsValue = (m: Machine) => (m.slots ?? []).reduce((s, q) => s + (q ? PART[q].price : 0), 0);
/** What a machine or part costs this company. */
export const costOf = (w: World, kind: string) => Math.round(DEF[kind].price * fx(w, 'penny', 0.92));
export const partCost = (w: World, price: number) => Math.round(price * fx(w, 'tinker', 0.92));
export const reach = (w: World) => MAX_CABLE * fx(w, 'clips', 1.5);
/** The same cable over the trays, or null if they don't join its machines or the way is too long. */
export function overhead(w: World, c: Cable): Cable | null {
  const over = trayWay(w, c), up = over && { ...c, over }; return up && cableLength(route(w, up)) <= reach(w) * TRAY.reach ? up : null;
}
/** How a cable will run: over the trays where they lead there, unless the player laid it over the floor by hand. */
export const lead = (w: World, c: Cable): Cable => (c.pts.length ? null : overhead(w, c)) ?? c;
export const cablePrice = (w: World, c: Cable) => cableLength(route(w, c)) * CABLE[c.kind].price * fx(w, 'clips', 0.5);
/** Cables on the floor that could go over the trays. */
export const liftable = (w: World) => w.cables.flatMap(c => (c.b !== null && !c.over && overhead(w, c)) || []);
export const upgradeCost = (w: World, m: Machine) => Math.max(0, costOf(w, nextUp(m.kind)!.id) - Math.floor(DEF[m.kind].price * RESALE));
export const saleValue = (m: Machine) => Math.floor((DEF[m.kind].price + partsValue(m)) * RESALE);

/** Work for the racks that is not a product. */
const special = (w: World, name: string, work: number, type: 'core' | 'sat' | 'mind', target?: number): Project => ({ id: w.nextId++, kind: 'app', genre: 'weather', audience: 0, price: 0, scope: 0, mix: [4, 3, 3], name, work, done: 0, type, hot: false, ...(target && { target }) });
/** Carries out one request from a player. Throws Refused with a readable reason. */
export function apply(w: World, me: Player, c: Command, emit: Emit, players: Player[] = [me]) {
  const find = (id: unknown) => w.machines.find(m => m.id === id) ?? no('That machine is gone.');
  const mine = () => w.cables.find(q => q.holder === me.id) ?? no('You are not holding a cable.');
  const rack = (id: unknown) => { const m = find(id); return m.slots ? m : no('That is not a rack.'); };
  const unplug = (id: number) => { w.cables = w.cables.filter(q => q.a !== id && q.b !== id); };
  switch (c.c) {
    case 'place': {
      const d = Object.hasOwn(DEF, c.kind) ? DEF[c.kind] : no('Unknown machine.'), x = snap(c.x), z = snap(c.z), r = int(c.r, 0, 3);
      unlock(w, d.level);
      if (['core', 'pad'].includes(d.role) && w.machines.some(m => m.kind === d.id)) no('One is enough.');
      const why = placeProblem(w, c.kind, x, z, r); if (why) no(why);
      pay(w, costOf(w, c.kind));
      w.machines.push(newMachine(w, c.kind, x, z, r)); emit({ type: 'toast', text: '', sound: 'place' });
      return;
    }
    case 'copy': {
      // The same rack again: frame, parts, job and cables, all in one go.
      const m = rack(c.id), x = snap(c.x), z = snap(c.z), r = int(c.r, 0, 3), plan = planCopy(w, m, x, z, r);
      if (plan.why) no(plan.why);
      pay(w, plan.price);
      const q = newMachine(w, m.kind, x, z, r); q.slots = [...m.slots!]; q.mode = m.mode; w.machines.push(q);
      for (const wire of plan.wires) w.cables.push({ ...wire, id: w.nextId++, b: q.id });
      emit({ type: 'toast', text: plan.open.length ? `The copy still needs ${andList(plan.open.map(k => ({ power: 'power', coolant: 'cooling', network: 'network' })[k]))}: no free socket is close enough. Add a splitter.` : '', sound: 'place' });
      return;
    }
    case 'jobs': {
      // Moves racks between Products and another job. Broken racks go last.
      const mode = MODES.find(q => q.id === c.mode && q.id !== 'build') ?? no('Unknown job.'), n = int(c.n, -100, 100), from = n > 0 ? 'build' : mode.id;
      unlock(w, mode.level);
      const list = w.machines.filter(m => m.slots && (m.mode ?? 'build') === from).reverse().sort((a, b) => Number(!!a.fault) - Number(!!b.fault));
      if (!list.length) no(n > 0 ? 'No rack is set to Products.' : `No rack is set to ${mode.name}.`);
      for (const m of list.slice(0, Math.abs(n))) m.mode = n > 0 ? mode.id : 'build';
      return;
    }
    case 'auto': w.auto.updates = c.updates === true; return;
    case 'manual': { const t = w.products.find(q => q.id === c.id) ?? no('That product is gone.'); if (c.on === true) t.manual = true; else delete t.manual; return; }
    case 'sign': { const why = signRegular(w, c.id, c.terms, me.name); if (why) no(why); emit({ type: 'good', text: `${me.name} signed ${w.regulars.find(q => q.id === c.id)!.name}. Set enough racks to Rental for them.`, sound: 'cash' }); return; }
    case 'grow': { const why = growRegular(w, c.id); if (why) no(why); emit({ type: 'good', text: `${w.regulars.find(q => q.id === c.id)!.name} now uses more computing power, and pays for it.`, sound: 'cash' }); return; }
    case 'endRegular': { const why = endRegular(w, c.id); if (why) no(why); return; }
    case 'order': {
      // Cheaper than having it delivered, but the players carry the crate to its place themselves.
      const d = Object.hasOwn(DEF, c.kind) ? DEF[c.kind] : no('Unknown machine.'), x = snap(c.x), z = snap(c.z), r = int(c.r, 0, 3);
      unlock(w, d.level);
      if (d.role !== 'rack' && d.role !== 'source') no('Only racks and big machines come in a crate.');
      if (w.crates.length >= 6) no('Carry in the other crates first.');
      const why = placeProblem(w, c.kind, x, z, r); if (why) no(why);
      const price = Math.round(costOf(w, c.kind) * (1 - CARRY_DISCOUNT)); pay(w, price);
      w.crates.push({ id: w.nextId++, kind: c.kind, ...doorSpot(w), tx: x, tz: z, r, price, holders: [], by: [] });
      emit({ type: 'toast', text: `A crate with a ${d.name.toLowerCase()} is waiting by the door.`, sound: 'cash' });
      return;
    }
    case 'lift': {
      const q = w.crates.find(x => x.id === c.id) ?? no('That crate is gone.');
      if (q.holders.includes(me.id)) { q.holders = q.holders.filter(x => x !== me.id); return; }
      if (w.crates.some(x => x.holders.includes(me.id)) || w.cables.some(x => x.holder === me.id)) no('Your hands are full.');
      if (Math.hypot(me.x - q.x, me.z - q.z) > 3) no('Come closer.');
      q.holders.push(me.id); emit({ type: 'toast', text: '', sound: 'plug' });
      return;
    }
    case 'crateBack': { const q = w.crates.find(x => x.id === c.id) ?? no('That crate is gone.'); w.crates = w.crates.filter(x => x !== q); w.money += q.price; emit({ type: 'toast', text: `Sent back for ${money(q.price)}.`, sound: 'cash' }); return; }
    case 'accept': { const why = acceptDeal(w, c.id); if (why) no(why); emit({ type: 'toast', text: '', sound: 'cash' }); return; }
    case 'refuse': w.deals = w.deals.filter(q => q.id !== c.id); return;
    case 'study': { const why = study(w, String(c.id)); if (why) no(why); emit({ type: 'good', text: 'A bright idea! Research complete.', sound: 'level' }); return; }
    case 'perk': { const why = choosePerk(w, String(c.id)); if (why) no(why); emit({ type: 'good', text: 'This is who you are now.', sound: 'level' }); return; }
    case 'hat': {
      if (c.id && !w.hats.includes(String(c.id))) { const q = HATS.find(x => x.id === c.id) ?? no('Unknown hat.'); if (q.gift) no(q.gift); pay(w, q.price); w.hats.push(q.id); emit({ type: 'toast', text: `New in the wardrobe: ${q.name}.`, sound: 'cash' }); }
      me.hat = c.id ? String(c.id) : undefined; stat(w, me.name).hat = me.hat;
      return;
    }
    case 'play': {
      const m = find(c.id); if (m.kind !== 'arcade' && m.kind !== 'pong') no('You can\'t play this.');
      const mates = players.filter(p => Math.hypot(p.x - m.x, p.z - m.z) < 3).map(p => p.name); if (!mates.includes(me.name)) no('Come closer.');
      if (w.fiveIn > 0) { emit({ type: 'toast', text: 'Good game!', sound: 'game', to: me.id }); return; }
      w.fiveIn = 60; together(w, mates, mates.length > 1 ? 5 : 2); emit({ type: 'good', text: `${mates.length > 1 ? `${mates.slice(0, -1).join(', ')} and ${mates.at(-1)} play` : `${me.name} plays`} a round. Team spirit goes up.`, sound: 'game' });
      return;
    }
    case 'knock': { const why = knock(w, me, emit); if (why) no(why); return; }
    case 'host': { const why = host(w, c.on === true, emit); if (why) no(why); return; }
    case 'battle': { const why = startBattle(w, me, emit); if (why) no(why); return; }
    case 'bass': { const why = bass(w, me, c.q); if (why) no(why); return; }
    case 'ask': { const why = ask(w, c.v); if (why) no(why); return; }
    case 'fix': { const why = fixSpot(w, me, int(c.id, 1, 99), emit); if (why) no(why); return; }
    case 'five': {
      const near = players.filter(p => p.id !== me.id).sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0];
      if (!near || Math.hypot(near.x - me.x, near.z - me.z) > 2.2) no('Stand next to a friend for a high five.');
      if (w.fiveIn > 0) { emit({ type: 'five', text: '', sound: 'five' }); return; }
      w.fiveIn = 60; together(w, [me.name, near.name], 5); emit({ type: 'five', text: `${me.name} and ${near.name}: high five! Team spirit goes up.`, sound: 'five' });
      return;
    }
    case 'move': {
      const m = find(c.id), x = snap(c.x), z = snap(c.z), r = int(c.r, 0, 3), why = placeProblem(w, m.kind, x, z, r, m.id);
      if (why) no(why);
      unplug(m.id); m.x = x; m.z = z; m.r = r; emit({ type: 'toast', text: '', sound: 'place' });
      return;
    }
    case 'sell': {
      const m = find(c.id);
      if (m.kind === 'core') no('Nobody can afford this one.');
      unplug(m.id); w.machines.splice(w.machines.indexOf(m), 1); w.money += saleValue(m); emit({ type: 'toast', text: `Sold for ${money(saleValue(m))}.`, sound: 'cash' });
      return;
    }
    case 'part': {
      const m = rack(c.id), slot = int(c.slot, 0, BAYS.length - 1), old = m.slots![slot], part = c.part === null ? null : Object.hasOwn(PART, c.part) ? PART[c.part] : no('Unknown part.');
      if (part?.id === old) return;
      if (part) { if (part.type !== BAYS[slot]) no('That part does not fit in this bay.'); unlock(w, part.level); }
      const back = old ? Math.floor(PART[old].price * RESALE) : 0;
      if (part) pay(w, partCost(w, part.price) - back); else w.money += back;
      m.slots![slot] = part?.id ?? null; emit({ type: 'toast', text: '', sound: 'part' });
      return;
    }
    case 'fill': {
      // Fits the best parts the company can afford in all empty bays, needed parts first.
      const m = rack(c.id); let fitted = 0;
      const empty = [4, 5, 7, 0, 1, 2, 3, 6].filter(i => !m.slots![i]), need = Math.max(1, empty.length);
      empty.forEach((slot, n) => {
        const best = PARTS.filter(q => q.type === BAYS[slot] && q.level <= w.level && q.price <= Math.max(w.money / Math.max(1, Math.min(need, 5) - n), n > 3 ? w.money * 0.5 : 0)).at(-1) ?? PARTS.find(q => q.type === BAYS[slot] && q.price <= w.money);
        if (best) { w.money -= partCost(w, best.price); m.slots![slot] = best.id; fitted++; }
      });
      const watts = m.slots!.reduce((s, q) => s + (q ? PART[q].watts : 0), 0), psu = m.slots![7];
      if (psu && PART[psu].supply! < watts) {
        const big = PARTS.find(q => q.type === 'psu' && q.supply! >= watts && q.level <= w.level);
        if (big && w.money + PART[psu].price * RESALE >= partCost(w, big.price)) { w.money += PART[psu].price * RESALE - partCost(w, big.price); m.slots![7] = big.id; }
      }
      if (!fitted) no('No empty bay you can afford to fill.');
      emit({ type: 'toast', text: '', sound: 'part' });
      return;
    }
    case 'mode': case 'modeAll': {
      const mode = MODES.find(q => q.id === c.mode) ?? no('Unknown job.');
      unlock(w, mode.level);
      if (c.c === 'mode') rack(c.id).mode = mode.id; else for (const m of w.machines) if (m.slots) m.mode = mode.id;
      return;
    }
    case 'cstart': {
      if (w.cables.some(q => q.holder === me.id)) no('Finish or drop your cable first.');
      if (w.crates.some(q => q.holders.includes(me.id))) no('Your hands are full.');
      if (!Object.hasOwn(CABLE, c.kind)) no('Unknown cable.');
      const m = find(c.id), port = freePort(w, m, c.kind);
      if (port < 0) no(DEF[m.kind].role !== 'rack' && DEF[m.kind].feeds !== c.kind ? `The ${DEF[m.kind].name.toLowerCase()} has no socket for a ${CABLE[c.kind].name.toLowerCase()}.` : 'No free socket for this cable.');
      w.cables.push({ id: w.nextId++, kind: c.kind, a: m.id, pa: port, b: null, pb: 0, pts: [], holder: me.id, from: me.name }); emit({ type: 'toast', text: '', sound: 'plug' });
      return;
    }
    case 'cpoint': {
      const q = mine(), room = PLACES[w.location], pt: Vec2 = [snap(c.x), snap(c.z)];
      if (Math.abs(pt[0]) > room.w / 2 || Math.abs(pt[1]) > room.d / 2) no('Outside the room.');
      if (q.pts.length >= 40 || cableLength(route(w, q, pt)) > reach(w)) no('The cable is not long enough.');
      q.pts.push(pt);
      return;
    }
    case 'cundo': { const q = mine(); if (q.pts.length) q.pts.pop(); else w.cables.splice(w.cables.indexOf(q), 1); return; }
    case 'cdrop': { const q = mine(); if (!q.pts.length) w.cables.splice(w.cables.indexOf(q), 1); else q.holder = null; return; }
    case 'cgrab': {
      const q = w.cables.find(x => x.id === c.id && x.b === null) ?? no('That cable is not loose.');
      if (q.holder) no('Someone else is holding it.');
      if (w.cables.some(x => x.holder === me.id)) no('You already hold a cable.');
      q.holder = me.id;
      return;
    }
    case 'cplug': {
      const q = mine(), m = find(c.id), a = find(q.a), feeder = (d: Machine) => ['source', 'mix'].includes(DEF[d.kind].role);
      if (m.id === q.a) no('That is where the cable starts.');
      // Sources go into the back of a combiner. Everything else is fed from its front.
      let pa = q.pa; const ins = DEF[a.kind].ins, mix = !!DEF[m.kind].ins, start = !!ins && DEF[m.kind].role === 'source';
      if (ins && start !== q.pa < ins) { pa = freePort(w, a, q.kind, start); if (pa < 0) no(start ? 'Every input of the combiner is in use.' : 'Every outlet of the combiner is in use.'); }
      const port = freePort(w, m, q.kind, mix ? feeder(a) : undefined);
      if (port < 0) no(mix ? `Every ${feeder(a) ? 'input' : 'outlet'} of the combiner is in use.` : 'No free socket for this cable.');
      const done = lead(w, { ...q, pa, b: m.id, pb: port, holder: null });
      if (!done.over && cableLength(route(w, done)) > reach(w)) no('The cable is not long enough.');
      pay(w, cablePrice(w, done));
      stat(w, me.name).cables++;
      if (q.from && q.from !== me.name) { together(w, [q.from, me.name], 6); emit({ type: 'good', text: `${q.from} and ${me.name} laid a cable together.` }); }
      delete (done as Partial<Cable>).from; delete q.from; Object.assign(q, done); emit({ type: 'toast', text: '', sound: 'plug' });
      return;
    }
    case 'upgrade': {
      const m = find(c.id), old = DEF[m.kind], d = nextUp(m.kind) ?? no('This is the best one.');
      unlock(w, d.level); if (m.fault) no('Repair it first.');
      const why = placeProblem(w, d.id, m.x, m.z, m.r, m.id); if (why) no(`The ${d.name.toLowerCase()} is bigger. ${why}`);
      pay(w, upgradeCost(w, m));
      // The outlets of a bigger combiner come after its extra inputs.
      const shift = (d.ins ?? 0) - (old.ins ?? 0); if (shift) for (const q of w.cables) { if (q.a === m.id && q.pa >= old.ins!) q.pa += shift; if (q.b === m.id && q.pb >= old.ins!) q.pb += shift; }
      m.kind = d.id; emit({ type: 'good', text: `${me.name} upgraded to a ${d.name.toLowerCase()}.`, sound: 'place' });
      return;
    }
    case 'improve': {
      // One rack, or all of them, gets the best frame and parts that the company can afford.
      const list = c.id === undefined ? w.machines.filter(m => m.slots) : [rack(c.id)], plan = planUpgrades(w, list);
      if (!plan.changes.length) no(c.id !== undefined && list[0].fault ? 'Repair it first.' : c.id !== undefined && rackSpec(list[0]).missing ? 'First fit all parts that the rack needs.' : 'There is no better upgrade you can afford now.');
      pay(w, plan.cost); for (const q of plan.changes) Object.assign(find(q.id), { kind: q.kind, slots: q.slots });
      emit({ type: 'good', text: `${me.name} upgraded ${plan.changes.length > 1 ? `${plan.changes.length} racks` : 'a rack'}: ${Math.round(plan.gain).toLocaleString('en-US')} more compute.`, sound: 'place' });
      return;
    }
    case 'ccut': { const i = w.cables.findIndex(x => x.id === c.id); if (i < 0) no('That cable is gone.'); w.cables.splice(i, 1); emit({ type: 'toast', text: '', sound: 'plug' }); return; }
    case 'tray': {
      const plan = planTray(w, num(c.x), num(c.z), num(c.x2), num(c.z2));
      unlock(w, TRAY.level); if (plan.why) no(plan.why);
      pay(w, plan.price); for (const t of plan.fresh) w.trays.push({ id: w.nextId++, ...t }); emit({ type: 'toast', text: '', sound: 'place' });
      return;
    }
    case 'untray': {
      const t = w.trays.find(q => q.id === c.id) ?? no('That tray is gone.'); w.trays.splice(w.trays.indexOf(t), 1); w.money += Math.floor(trayLength(t) * TRAY.price * RESALE);
      // Cables that lay in it take another way, or go back to the floor. They stay connected.
      let down = 0;
      for (const q of w.cables) if (q.over && usesTray(route(w, q), t)) { const up = overhead(w, q); if (up) q.over = up.over; else { delete q.over; down++; } }
      emit({ type: 'toast', text: down ? `${down === 1 ? 'One cable is' : `${down} cables are`} back on the floor, and still connected.` : '', sound: 'place' });
      return;
    }
    case 'over': {
      const list = c.id === undefined ? w.cables.filter(q => q.b !== null) : [w.cables.find(q => q.id === c.id && q.b !== null) ?? no('That cable is gone.')]; let n = 0;
      if (c.on !== true) { for (const q of list) if (q.over) { delete q.over; n++; } if (!n) no('It is already on the floor.'); }
      else { for (const q of list) if (!q.over) { const up = overhead(w, q); if (up) { q.over = up.over; n++; } } if (!n) no(`No tray leads from one machine to the other. Trays must hang within ${TRAY.side} meters of both.`); }
      emit({ type: 'toast', text: n > 1 ? `${n} cables now run ${c.on === true ? 'over the trays' : 'on the floor'}.` : '', sound: 'plug' });
      return;
    }
    case 'develop': {
      const q = c.plan;
      if (!q || typeof q !== 'object' || !Object.hasOwn(KINDS, q.kind) || !Object.hasOwn(GENRE, q.genre) || GENRE[q.genre].kind !== q.kind) no('Choose a kind and a genre.');
      const scope = int(q.scope, 0, SCOPES.length - 1);
      unlock(w, SCOPES[scope].level);
      if (!Array.isArray(q.mix) || q.mix.length !== 3) no('Divide ten points.');
      const mix = [0, 1, 2].map(i => int(q.mix[i], 0, 10)) as [number, number, number];
      if (mix[0] + mix[1] + mix[2] !== 10) no('Divide exactly ten points.');
      if (w.projects.length >= projectSlots(w.level)) no('All development slots are in use.');
      if (w.products.length + w.projects.filter(x => x.type === 'new').length >= productSlots(w.level)) no('Too many live products. Retire one first.');
      const name = String(q.name ?? '').replace(/\s+/g, ' ').trim().slice(0, 24) || productName(q.genre, names(w), () => (w.nextId * 0.6180339887) % 1);
      w.projects.push({ id: w.nextId++, kind: q.kind, genre: q.genre, audience: int(q.audience, 0, 2), price: int(q.price, 0, 2), scope, mix, name, logo: Math.abs(Math.trunc(Number(q.logo) || 0)) % 1000, work: SCOPES[scope].work * (scope > 2 ? fx(w, 'giant', 0.85) : 1), done: 0, type: 'new', hot: w.trend.genre === q.genre });
      return;
    }
    case 'update': {
      const t = w.products.find(q => q.id === c.id) ?? no('That product is gone.');
      if (w.projects.some(q => q.target === t.id)) no('An update is already in development.');
      if (w.projects.length >= projectSlots(w.level)) no('All development slots are in use.');
      startUpdate(w, t);
      return;
    }
    case 'cancel': { const i = w.projects.findIndex(q => q.id === c.id && !['core', 'sat', 'mind'].includes(q.type)); if (i < 0) no('That project cannot be stopped.');
      // Developers do not start again what a player has stopped.
      const t = w.projects[i].type === 'update' && w.auto.updates && w.products.find(q => q.id === w.projects[i].target); if (t) t.manual = true;
      w.projects.splice(i, 1); return; }
    case 'retire': { const i = w.products.findIndex(q => q.id === c.id); if (i < 0) no('That product is gone.'); w.products.splice(i, 1); w.projects = w.projects.filter(q => q.target !== c.id); return; }
    case 'hire': {
      const m = find(c.id);
      if (DEF[m.kind].role !== 'desk') no('You need a desk.');
      if (m.worker) no('This desk is taken.');
      if (c.role !== 'technician' && c.role !== 'developer' && c.role !== 'marketer') no('Unknown job.');
      pay(w, ROLES[c.role].fee);
      const free = STAFF_NAMES.filter(n => !w.machines.some(q => q.worker?.name === n)), name = (free.length ? free : STAFF_NAMES)[Math.floor(random(w) * (free.length || STAFF_NAMES.length))];
      m.worker = { role: c.role, name }; emit({ type: 'good', text: `${name} joins as ${ROLES[c.role].name.toLowerCase()}.`, sound: 'cash' });
      return;
    }
    case 'labStart': { const why = labStart(w, c.type, c.size, c.data, me.name, c.name); if (why) no(why); emit({ type: 'toast', text: `${me.name} started training ${w.lab.run!.name}.`, sound: 'part' }); return; }
    case 'labName': { const why = labName(w, c.id, c.name); if (why) no(why); return; }
    case 'labShare': w.lab.share = SHARES.find(q => q.v === c.share)?.v ?? no('Bad value.'); return;
    case 'labPick': { const why = labPick(w, c.card, c.pick, me.name, emit); if (why) no(why); return; }
    case 'labStop': { const why = labStop(w, emit); if (why) no(why); return; }
    case 'labSell': { const why = labSell(w, c.id, emit); if (why) no(why); return; }
    case 'labUse': { const why = labUse(w, c.id, c.product, emit); if (why) no(why); return; }
    case 'fire': { const m = find(c.id); if (DEF[m.kind].role !== 'desk') no('Nobody works here.'); delete m.worker; return; }
    case 'expand': {
      const next = PLACES[w.location + 1] ?? no('This is the biggest location.');
      unlock(w, next.level); pay(w, next.price); w.location++;
      emit({ type: 'level', text: `Welcome to the ${next.name.toLowerCase()}.`, sound: 'level' });
      return;
    }
    case 'sellCoins': { if (w.coins < 0.01) no('No coins to sell.'); const v = w.coins * w.coinPrice; w.money += v; w.earned += v; w.coins = 0; emit({ type: 'good', text: `Sold GigaCoin for ${money(v)}.`, sound: 'cash' }); return; }
    case 'openAi': { unlock(w, 9); if (!w.model.gen) no('Train a model first.'); w.ai.open = true; return; }
    case 'core': {
      if (!w.machines.some(m => m.kind === 'core')) no('Place the Gigawatt Core first.');
      if (w.projects.some(q => q.type === 'core')) no('This stage is already being built.');
      const s = CORE[w.core.stage] ?? no('The core is complete.');
      pay(w, s.price);
      w.projects.push(special(w, `Core: ${s.name}`, s.work, 'core'));
      return;
    }
    case 'rocket': {
      const size = int(c.size, 1, ROCKETS.length), r = ROCKETS[size - 1]; unlock(w, r.level);
      if (!w.machines.some(m => m.kind === 'pad')) no('Place the launch pad first.');
      if (w.swarm.ready || w.projects.some(q => q.type === 'sat')) no('There is already a rocket on the way.');
      if (w.swarm.sats >= SWARM) no('Every orbit is full.');
      pay(w, r.price); w.projects.push(special(w, `Rocket: ${r.name}`, r.work, 'sat', size)); return;
    }
    case 'liftoff': {
      if (!w.swarm.ready) no('There is no rocket on the pad.'); if (w.swarm.count > 0) no('The countdown is running.');
      w.swarm.count = COUNTDOWN; emit({ type: 'toast', text: `${me.name} started the countdown.`, sound: 'alarm' }); return;
    }
    case 'awaken': {
      if (w.swarm.sats < SWARM) no('The swarm is not complete yet.'); if (w.swarm.awake || w.projects.some(q => q.type === 'mind')) no('That is already happening.');
      pay(w, MIND.price); w.projects.push(special(w, MIND.name, MIND.work, 'mind')); return;
    }
    case 'coffee': { const m = find(c.id); if (DEF[m.kind].role !== 'coffee') no('No coffee here.'); me.coffee = 90; emit({ type: 'toast', text: 'Coffee! You walk faster for 90 seconds.', sound: 'coffee', to: me.id }); return; }
    case 'repair': {
      const m = find(c.id);
      if (!m.fault) no('Nothing to repair.');
      const [sx, sz] = size(DEF[m.kind], m.r);
      if (Math.hypot(Math.max(0, Math.abs(me.x - m.x) - sx / 2), Math.max(0, Math.abs(me.z - m.z) - sz / 2)) > 3) no('Come closer.');
      repairStep(w, m, emit, me.name);
      return;
    }
    default: no('Unknown request.');
  }
}
