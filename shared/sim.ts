import { tickAwards } from './awards.ts';
import { tickRegulars } from './regulars.ts';
import { aiDemand, BAYS, CORE, DEF, FAULTS, GENRE, GENRES, HALF_LIFE, KINDS, minSeconds, modelWork, PART, projectSlots, RATE, ROLES, SCOPES } from './catalog.ts';
import { goalsDone, LEVELS } from './campaign.ts';
import { andList, CRISES, slowdown, spiritBoost, stat, tickCrew, together } from './crew.ts';
import { fx, knows } from './research.ts';
import { boost, HEAT, onLaunch, onUpdate, tickMarket } from './market.ts';
import { houseName, labNeed, newLab, tickLab } from './lab.ts';
import { HOST, newFeud, radio, tickFeud } from './feud.ts';
import { newSwarm, ROCKETS, SAT, tickSwarm } from './orbit.ts';
import { standAt, walkers } from './walk.ts';
import type { Player, Product, CableKind, GameEvent, Machine, Plan, Project, World } from './types.ts';

export type Emit = (e: GameEvent) => void;

/** Repeatable randomness that is stored in the save file. */
export function random(w: World) {
  w.seed = (w.seed + 0x6d2b79f5) | 0;
  let t = Math.imul(w.seed ^ (w.seed >>> 15), 1 | w.seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

export function newWorld(name: string, seed = 1): World {
  return {
    v: 1, name, seed, clock: 0, nextId: 1, money: 5500, earned: 0, income: 0, costs: 0, compute: 0, level: 1, location: 0, finished: false,
    machines: [], cables: [], trays: [], projects: [], products: [], helpers: [],
    trend: { kind: 'game', genre: 'farm', left: 420 }, known: {},
    counts: { launches: { app: 0, game: 0, saas: 0 }, biggest: -1, best: 0, updates: 0, repairs: 0, streak: 0 },
    coins: 0, coinPrice: 100, coinHistory: [100], model: { gen: 0, done: 0 }, ai: { open: false, users: 0 }, core: { stage: 0 }, swarm: newSwarm(), nextFault: 60,
    crates: [], crisis: null, nextCrisis: 240, spirit: 0, fiveIn: 0, crew: [],
    rivals: [], deals: [], dealsDone: 0, heat: null, nextSurprise: 60, news: [],
    research: { points: 0, done: [] }, perks: [], hats: [], lab: newLab(),
    auto: { updates: false }, regulars: [], nextRegular: 45, awards: [], feud: newFeud(),
  };
}

/** What a rack can do by itself, before power, cooling and network. */
export function rackSpec(m: Machine) {
  const parts = (m.slots ?? []).map(s => (s ? PART[s] : null));
  const one = (t: string) => parts[BAYS.indexOf(t as never)];
  const cards = parts.slice(0, 4).filter(Boolean), cpu = one('cpu'), ram = one('ram'), disk = one('disk'), psu = one('psu');
  const watts = parts.reduce((s, q) => s + (q?.watts ?? 0), 0);
  const out = cards.reduce((s, q) => s + q!.cu!, 0) * (cpu?.mult ?? 0) * (ram?.mult ?? 0) * (disk?.mult ?? 1) * (DEF[m.kind].boost ?? 1);
  const missing = !cards.length ? 'a compute card' : !cpu ? 'a processor' : !ram ? 'memory' : !psu ? 'a power supply' : watts > psu.supply! ? 'a bigger power supply' : '';
  return { watts, out: missing ? 0 : out, missing };
}

/** Finds groups of machines joined by one kind of cable. */
function groups(w: World, kind: CableKind) {
  const root = new Map<number, number>();
  const find = (a: number): number => { let r = a; while (root.has(r) && root.get(r) !== r) r = root.get(r)!; root.set(a, r); return r; };
  for (const c of w.cables) if (c.kind === kind && c.b !== null) root.set(find(c.a), find(c.b));
  return (id: number) => find(id);
}

export const staff = (w: World, role: string) => w.machines.filter(m => m.worker?.role === role).length;
export const halfLife = (w: World) => HALF_LIFE * (1 + 0.12 * Math.min(6, staff(w, 'marketer'))) * fx(w, 'fans', 1.15);
/** How close a product is to the best moment for an update: when half its income has faded. `v` goes from 0 to 1. */
export function updateDue(w: World, p: Product) { const hl = halfLife(w); return { v: Math.min(1, p.age / hl), left: Math.max(0, hl - p.age) }; }
const r2 = (n: number) => Math.round(n * 100) / 100;

function utilities(w: World, dt: number, emit: Emit) {
  const racks = w.machines.filter(m => DEF[m.kind].role === 'rack');
  const byId = new Map(w.machines.map(m => [m.id, m]));
  const specs = new Map(racks.map(m => [m.id, rackSpec(m)]));
  const share: Record<CableKind, Map<number, number>> = { power: new Map(), coolant: new Map(), network: new Map() };
  for (const kind of ['power', 'coolant', 'network'] as const) {
    const find = groups(w, kind), cap = new Map<number, number>(), use = new Map<number, number>();
    const joined = new Map<number, number>();
    for (const c of w.cables) if (c.kind === kind && c.b !== null) for (const [box, src] of [[c.a, c.b], [c.b, c.a]]) { const b = DEF[byId.get(box)?.kind ?? '']?.bonus; if (b) joined.set(src, Math.max(joined.get(src) ?? 0, b)); }
    const add = (map: Map<number, number>, k: number, v: number) => map.set(k, (map.get(k) ?? 0) + v);
    for (const m of w.machines) { const d = DEF[m.kind]; if (d.role === 'source' && d.feeds === kind && !m.fault) add(cap, find(m.id), d.capacity! * (1 + (joined.get(m.id) ?? 0)) * (kind === 'coolant' && w.heat && w.heat.wait <= 0 ? (knows(w, 'calm') ? 1 - (1 - HEAT) / 2 : HEAT) : 1) * (kind === 'coolant' ? fx(w, 'airflow', 1.15) : kind === 'power' ? fx(w, 'fuses', 1.15) : 1)); }
    for (const m of racks) { const s = specs.get(m.id)!; if (!s.missing && !m.fault) add(use, find(m.id), kind === 'network' ? 1 : s.watts / 1000); }
    for (const m of racks) { const g = find(m.id), c = cap.get(g) ?? 0, u = use.get(g) ?? 0; share[kind].set(m.id, c <= 0 ? 0 : u <= c ? 1 : c / u); }
    for (const m of w.machines) {
      const d = DEF[m.kind];
      if (d.feeds !== kind) continue;
      const g = find(m.id), c = cap.get(g) ?? 0, u = use.get(g) ?? 0, load = m.fault || !c ? 0 : u / c;
      m.s = { on: !m.fault && c > 0, out: 0, kw: 0, p: 0, c: 0, n: 0, load: r2(load), cap: r2(c) };
      if (kind === 'power' && d.role === 'source' && !m.fault) {
        m.heat = load > 1.05 ? (m.heat ?? 0) + dt : 0;
        if (m.heat > 30) { m.heat = 0; breakIt(w, m, emit, `${d.name} was overloaded and blew a fuse.`); }
      }
    }
  }
  if (w.crisis && CRISES[w.crisis.type].hits !== 'money') { const map = share[({ p: 'power', c: 'coolant', n: 'network' } as const)[CRISES[w.crisis.type].hits as 'p']]; for (const [id, v] of map) map.set(id, v * slowdown(w)); }
  let total = 0, kw = 0;
  const pool = { build: 0, rent: 0, mine: 0, train: 0, ai: 0 };
  for (const m of racks) {
    const s = specs.get(m.id)!, p = share.power.get(m.id)!, c = share.coolant.get(m.id)!, n = share.network.get(m.id)!;
    const out = m.fault || s.missing ? 0 : s.out * p * c * n * fx(w, 'clock', 1.08) * fx(w, 'liquid', 1.1) * fx(w, 'think', 1.08), on = out > 0;
    m.s = { on, out: Math.round(out * 10) / 10, kw: r2(p && !m.fault && !s.missing ? s.watts / 1000 : 0), p: r2(p), c: r2(c), n: r2(n), load: 0, cap: 0 };
    total += out; kw += m.s.kw; pool[m.mode ?? 'build'] += out;
  }
  w.compute = Math.round(total * 10) / 10;
  return { pool, kw, running: racks.filter(m => m.s!.on).length };
}

export function breakIt(w: World, m: Machine, emit: Emit, text?: string) {
  const type = DEF[m.kind].fault!;
  m.fault = { type, step: 0, age: 0 };
  emit({ type: 'bad', text: text ?? `${DEF[m.kind].name}: ${FAULTS[type].name.toLowerCase()}. Look at it and hold E.`, sound: 'alarm' });
}

export const repairSteps = (w: World, m: Machine) => FAULTS[m.fault!.type].steps.length - (knows(w, 'tools') ? 1 : 0);
export function repairStep(w: World, m: Machine, emit: Emit, who: string) {
  if (!m.fault) return;
  m.fault.step++; const by = m.fault.by ??= []; if (!by.includes(who)) by.push(who);
  if (m.fault.step >= repairSteps(w, m)) {
    delete m.fault; w.counts.repairs++;
    const people = by.filter(n => !w.machines.some(q => q.worker?.name === n)); for (const n of people) stat(w, n).repairs++;
    // Keeping the racks running is half of the work in the AI lab.
    const run = w.lab.run; if (run) for (const n of people) if (!run.by.includes(n)) run.by.push(n);
    if (people.length) together(w, people, people.length > 1 ? 9 : 3);
    emit({ type: 'good', text: `${andList(by)} repaired the ${DEF[m.kind].name.toLowerCase()}.`, sound: 'fixed' });
  }
}

export function scoreOf(w: World, pl: Plan) {
  const g = GENRE[pl.genre], off = pl.mix.reduce((s, v, i) => s + Math.abs(v - g.mix[i]), 0) / 2;
  const aud = [1, 0.85, 0.7][Math.abs(pl.audience - g.audience)], price = [1, 0.92, 0.78][Math.abs(pl.price - g.audience)];
  const team = 0.92 + 0.025 * w.model.gen + 0.01 * Math.min(6, staff(w, 'developer'));
  return Math.max(5, Math.min(100, 100 * Math.max(0, 1 - off / 10) ** 1.2 * aud * price * team + (knows(w, 'testers') ? 3 : 0) + (knows(w, 'quality') ? 3 : 0)));
}

function launch(w: World, p: Project, emit: Emit) {
  if (p.type === 'sat') { w.swarm.ready = p.target!; emit({ type: 'good', text: `The ${ROCKETS[p.target! - 1].name} stands on the launch pad, loaded with satellites.`, sound: 'level' }); return; }
  if (p.type === 'mind') { w.swarm.awake = true; emit({ type: 'good', text: 'The swarm thinks as one.', sound: 'level' }); return; }
  if (p.type === 'core') {
    w.core.stage++;
    emit({ type: 'good', text: `Gigawatt Core: ${CORE[w.core.stage - 1].name} is complete.`, sound: 'level' });
    return;
  }
  if (p.type === 'update') {
    const t = w.products.find(x => x.id === p.target);
    if (!t) return;
    t.version++; t.age = 0; t.peak *= 0.78; w.counts.updates++; onUpdate(w, t, emit);
    emit({ type: 'good', text: `${t.name} version ${t.version} is out.`, sound: 'launch' });
    return;
  }
  const g = GENRE[p.genre], k = KINDS[p.kind], same = w.products.filter(x => x.genre === p.genre).length;
  const score = Math.round(Math.max(5, Math.min(100, scoreOf(w, p) + random(w) * 6 - 3)));
  const worst = p.mix.map((v, i) => g.mix[i] - v).reduce((a, v, i) => (Math.abs(v) > Math.abs(a.v) ? { v, i } : a), { v: 0, i: 0 });
  const notes = (w.known[p.genre] ??= { mix: false, audience: false });
  let review = 'A perfect match. Reviewers love it.';
  if (Math.abs(worst.v) >= 1) review = `Reviewers want ${worst.v > 0 ? 'more' : 'less'} ${k.sliders[worst.i].toLowerCase()}.`;
  else { notes.mix = true; if (p.audience !== g.audience) review = 'Great product, but made for the wrong audience.'; else if (p.price !== g.audience) review = `The price feels too ${p.price > g.audience ? 'high' : 'low'}.`; }
  if (p.audience === g.audience) notes.audience = true;
  const peak = SCOPES[p.scope].total / (HALF_LIFE / Math.LN2 / 60) * (score / 70) ** 1.6 * (p.hot ? 1.5 : 1) * 0.65 ** same;
  const { work: _w, done: _d, type: _t, target: _g, hot: _h, ...plan } = p;
  w.products.push({ ...plan, score, review, peak, age: 0, version: 1, income: 0 });
  w.counts.launches[p.kind]++; w.counts.best = Math.max(w.counts.best, score); w.counts.biggest = Math.max(w.counts.biggest, p.scope);
  emit({ type: 'good', text: `${p.name} launched and scores ${score}. ${review}`, sound: 'launch' });
  onLaunch(w, w.products.at(-1)!, emit);
}

export function startUpdate(w: World, t: Product) {
  const { score: _s, review: _r, peak: _p, age: _a, version: _v, income: _i, viral: _w, copy: _c, model: _m, manual: _n, ...plan } = t;
  w.projects.push({ ...plan, id: w.nextId++, work: SCOPES[t.scope].work * 0.35 * fx(w, 'patch', 0.6), done: 0, type: 'update', target: t.id, hot: false });
}
/** Developers update the product that loses the most, and always leave one slot free for the players. */
function autoUpdate(w: World) {
  if (!w.auto.updates || !staff(w, 'developer') || w.projects.length >= projectSlots(w.level) - 1) return;
  const t = w.products.filter(p => !p.manual && !w.projects.some(q => q.target === p.id) && updateDue(w, p).v >= 1).sort((a, b) => b.peak - a.peak)[0];
  if (t) startUpdate(w, t);
}

export const projectSpeed = (w: World) => (1 + 0.06 * Math.min(8, staff(w, 'developer'))) * spiritBoost(w) * fx(w, 'reuse', 1.1) * fx(w, 'owls', 1.08);

function helpers(w: World, dt: number, emit: Emit) {
  const homes = w.machines.filter(m => m.worker?.role === 'technician' || m.worker?.role === 'drone');
  w.helpers = w.helpers.filter(h => homes.some(m => m.id === h.id));
  for (const m of homes) if (!w.helpers.some(h => h.id === m.id)) { const [x, z] = m.worker!.role === 'drone' ? [m.x, m.z] : standAt(w, m); w.helpers.push({ id: m.id, x, z, job: null, wait: 0 }); }
  if (!w.helpers.length) return;
  const team = w.helpers.map(h => { const home = homes.find(m => m.id === h.id)!; return { h, home, drone: home.worker!.role === 'drone' }; }), walk = walkers(w);
  for (const { h } of team) if (h.job !== null && !w.machines.some(m => m.id === h.job && m.fault)) { h.job = null; h.wait = 0; }
  // Whoever is closest takes the job, now that everybody has to walk there.
  for (const m of w.machines) if (m.fault && !w.helpers.some(h => h.job === m.id)) {
    const free = team.filter(q => q.h.job === null && m.fault!.age > (q.drone ? 4 : 10) * fx(w, 'shift', 0)), far = (q: typeof free[0]) => Math.hypot(q.h.x - m.x, q.h.z - m.z) / (q.drone ? 4.5 : 1.9);
    if (free.length) free.reduce((a, b) => (far(b) < far(a) ? b : a)).h.job = m.id;
  }
  for (const { h, home, drone } of team) {
    const job = h.job === null ? undefined : w.machines.find(m => m.id === h.job && m.fault);
    if (!walk(h, job ?? home, drone && !job, drone, (drone ? 4.5 : 1.9) * fx(w, 'robots', 2) * dt) || !job) continue;
    h.wait += dt; if (h.wait >= (drone ? 2 : 4) * fx(w, 'shift', 0.5)) { h.wait = 0; repairStep(w, job, emit, home.worker!.name); }
  }
}

/** The campaign grew after some companies had already finished it. They simply go on with the next level. */
export const carryOn = (w: World) => {
  if (w.finished && w.level < LEVELS.length) w.finished = false;
  // An older version lost count of the money from level 13 on. Such companies get a fair amount back.
  const good = (n: unknown) => typeof n === 'number' && Number.isFinite(n);
  w.deals = w.deals.filter(d => good(d.reward)); if (w.rivals.some(r => !good(r.income))) w.rivals = [];
  if (!good(w.earned)) w.earned = 1e8;
  // Nobody is at the wall or the speaker when a company opens again.
  w.feud = { ...newFeud(), ...w.feud, answer: null, duel: null };
  if (!good(w.money)) w.money = Math.max(2e7, 15 * (good(w.income) ? w.income : 0));
  return w;
};

/** Moves the whole company forward by dt seconds. */
export function tick(w: World, dt: number, emit: Emit, players: Player[] = []) {
  w.clock += dt;
  const { pool, kw, running } = utilities(w, dt, emit);

  // Satellites work along with the racks that are set to build.
  const orbit = w.swarm.sats * SAT.cu; w.compute = r2(w.compute + orbit); pool.build += orbit;

  // The radio of the neighbours runs on all racks that are not rented out.
  if (w.feud.host) for (const k of ['build', 'mine', 'train', 'ai'] as const) pool[k] *= 1 - HOST;

  // The AI lab gets its share of these racks, all racks set to training, and whatever the products leave.
  const need = labNeed(w, dt), trained = Math.min(need, pool.train * dt), held = Math.min(need - trained, pool.build * w.lab.share * dt), speed = projectSpeed(w);

  // Products in development share the racks that are set to build.
  let left = (pool.build * dt - held) * speed, waiting = w.projects.slice().sort((a, b) => (a.work - a.done) - (b.work - b.done));
  while (waiting.length && left > 1e-9) {
    const p = waiting.shift()!, cap = ['core', 'sat', 'mind'].includes(p.type) ? Infinity : p.work / minSeconds(p.type === 'update' ? 0 : p.scope) * dt;
    const give = Math.min(left / (waiting.length + 1), cap, p.work - p.done);
    p.done += give; left -= give;
  }
  if (w.lab.run) tickLab(w, dt, trained + held + Math.min(need - trained - held, left / speed), emit);
  for (const p of w.projects.filter(x => x.done >= x.work - 1e-6)) { w.projects.splice(w.projects.indexOf(p), 1); launch(w, p, emit); }
  autoUpdate(w);

  // Money
  const hl = halfLife(w);
  let income = 0;
  for (const p of w.products) { p.age += dt; p.income = r2(p.peak * 0.5 ** (p.age / hl) * boost(p) * fx(w, 'legend', 1.1) * radio(w)); income += p.income; }
  income += w.swarm.sats * SAT.income;
  income += tickRegulars(w, dt, pool.rent, emit);
  if (w.ai.open) {
    const demand = aiDemand(w.model.gen) * (1 + 0.15 * Math.min(6, staff(w, 'marketer'))), target = Math.min(demand, pool.ai) * 25;
    w.ai.users += (target - w.ai.users) * Math.min(1, dt / 40);
    income += w.ai.users / 25 * RATE.ai * 60;
  }
  if (w.crisis?.type === 'hack') income *= slowdown(w);
  w.coins += pool.mine * RATE.coin * dt;
  const wages = w.machines.reduce((s, m) => s + (m.worker ? ROLES[m.worker.role].wage * (1 + w.location * 1.5) : 0), 0) * fx(w, 'wages', 0.7);
  w.costs = r2(kw * RATE.power * 60 * fx(w, 'green', 0.5) + wages); w.income = r2(income);
  w.earned += income * dt / 60;
  w.money = Math.max(0, w.money + (income - w.costs) * dt / 60);

  // The coin price wanders and is pulled back towards 100.
  if (Math.floor(w.clock / 5) !== Math.floor((w.clock - dt) / 5)) {
    w.coinPrice = r2(Math.max(35, Math.min(260, w.coinPrice * (1 + (random(w) - 0.5) * 0.16) + (100 - w.coinPrice) * 0.03)));
    w.coinHistory = [...w.coinHistory.slice(-47), w.coinPrice];
  }
  if (pool.train > 0 && w.level >= 8) {
    w.model.done += pool.train * dt - trained;
    if (w.model.done >= modelWork(w.model.gen)) { w.model.done = 0; w.model.gen++; emit({ type: 'good', text: `${houseName(w)}: generation ${w.model.gen} is trained. Products now score higher.`, sound: 'level' }); }
  }

  w.trend.left -= dt;
  if (w.trend.left <= 0) {
    const g = GENRES[Math.floor(random(w) * GENRES.length)];
    w.trend = { kind: g.kind, genre: g.id, left: 420 };
    emit({ type: 'toast', text: `New trend: ${g.name}. Products of this type earn 50% more.` });
  }

  // Faults
  const broken = w.machines.filter(m => m.fault);
  for (const m of broken) m.fault!.age += dt;
  if (broken.some(m => m.fault!.age > 60)) w.counts.streak = 0; else if (running >= 4) w.counts.streak += dt;
  if (w.level >= 3) {
    w.nextFault -= dt;
    if (w.nextFault <= 0) {
      w.nextFault = (150 + random(w) * 170) / (1 + w.location * 0.35);
      const ok = w.machines.filter(m => DEF[m.kind].fault && !m.fault && m.s?.on && (DEF[m.kind].role === 'rack' || m.s.load > 0));
      if (ok.length && broken.length < 1 + w.location) breakIt(w, ok[Math.floor(random(w) * ok.length)], emit);
    }
  }
  helpers(w, dt, emit); tickSwarm(w, dt, emit);
  tickCrew(w, dt, players, emit); tickMarket(w, dt, pool.rent, emit); tickFeud(w, dt, emit); tickAwards(w, dt, emit);

  if (!w.finished && goalsDone(w)) {
    const l = LEVELS[w.level - 1];
    w.money += l.reward;
    if (w.level === LEVELS.length) { w.finished = true; emit({ type: 'win', text: 'A thousand small minds circle the Earth, and they all started in your garage.', sound: 'level' }); }
    else { w.level++; emit({ type: 'level', text: `Level ${w.level}: ${LEVELS[w.level - 1].name}`, sound: 'level' }); }
  }
}
