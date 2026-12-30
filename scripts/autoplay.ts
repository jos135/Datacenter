// Plays the whole campaign with ordinary commands, to check balance.
// Every action costs time, roughly what a person needs for it.
import { aiDemand, CORE, DEF, GENRE, GENRES, MODES, PART, PARTS, PLACES, productSlots, projectSlots, SCOPES, type PartType } from '../shared/catalog.ts';
import { goalsDone, LEVELS } from '../shared/campaign.ts';
import { apply, freePort, placeProblem, Refused } from '../shared/commands.ts';
import { promised, rentedNow } from '../shared/regulars.ts';
import { CARD, SIZES, TYPES, wanted } from '../shared/lab.ts';
import { ROCKETS, SWARM } from '../shared/orbit.ts';
import { PERKS, perkChoice, TOPICS } from '../shared/research.ts';
import { newWorld, rackSpec, tick } from '../shared/sim.ts';
import type { CableKind, Command, Kind, Machine, Mode, Player, World } from '../shared/types.ts';

export function autoplay(seed = 1, maxHours = 14, log = false, useLab = true, useRegulars = false) {
  const w = newWorld('Auto', seed), me: Player = { id: 'a', name: 'Auto', color: '#ffffff', face: 0, x: 0, z: 0, yaw: 0, pitch: 0, coffee: 0 };
  const times: number[] = [], goals: { level: number; text: string; at: number }[] = [], reached = new Set<string>(); let level = 1, win = false; const refused = new Map<string, number>();
  const wait = (s: number) => {
    for (let t = 0; t < s && !win; t += 0.25) {
      tick(w, 0.25, e => { if (e.type === 'win') win = true; });
      LEVELS[level - 1].goals.forEach((g, i) => { const k = `${level}.${i}`; if (!reached.has(k) && (w.level !== level || win || g.value(w) >= g.target)) { reached.add(k); goals.push({ level, text: g.text, at: w.clock }); } });
      if (w.level !== level || win) { times.push(w.clock); if (log) console.log(`level ${level} ${LEVELS[level - 1].name.padEnd(20)} done at ${(w.clock / 60).toFixed(0).padStart(4)} min | cash ${Math.round(w.money)} income ${Math.round(w.income)} costs ${Math.round(w.costs)} compute ${w.compute} racks ${w.machines.filter(m => m.slots).length}`); level = w.level; if (win) return; }
    }
  };
  const act = (c: Command, secs: number) => { try { apply(w, me, c, () => {}); wait(secs); return true; } catch (e) { if (!(e instanceof Refused)) throw e; refused.set(e.message, (refused.get(e.message) ?? 0) + 1); return false; } };
  const best = (test: (id: string) => boolean) => Object.keys(DEF).filter(k => test(k) && DEF[k].level <= w.level).at(-1)!;

  function put(kind: string): Machine | null {
    const room = PLACES[w.location], lim = Math.max(room.w, room.d) / 2;
    for (let ring = 0; ring < lim; ring += 0.5) for (let x = -ring; x <= ring; x += 0.5) for (const z of Math.abs(x) === ring ? Array.from({ length: ring * 4 + 1 }, (_, i) => -ring + i / 2) : [-ring, ring]) {
      if (placeProblem(w, kind, x, z, 0)) continue;
      return act({ c: 'place', kind, x, z, r: 0 }, 4) ? w.machines.at(-1)! : null;
    }
    return null;
  }
  const hub: Record<CableKind, string> = { power: 'hubp', coolant: 'hubc', network: 'hubn' };
  function connect(m: Machine, kind: CableKind) {
    const net = netOf(kind), open = [...net].map(id => w.machines.find(q => q.id === id)!).filter(q => !['rack', 'mix'].includes(DEF[q.kind].role) && q.id !== m.id && freePort(w, q, kind) >= 0);
    if (!net.size || net.has(m.id)) return;
    const free = open.reduce((s, q) => s + DEF[q.kind].ports - w.cables.filter(c => c.kind === kind && (c.a === q.id || c.b === q.id)).length, 0);
    if (free <= 1 && DEF[m.kind].role !== 'hub') { const h = put(hub[kind]); if (h) { connect(h, kind); connect(m, kind); } return; }
    open.sort((a, b) => Math.hypot(a.x - m.x, a.z - m.z) - Math.hypot(b.x - m.x, b.z - m.z));
    for (const o of open) { if (!act({ c: 'cstart', id: m.id, kind }, 1)) return; if (act({ c: 'cplug', id: o.id }, 5)) return; act({ c: 'cdrop' }, 0); }
  }
  function netOf(kind: CableKind) {
    const src = w.machines.find(m => DEF[m.kind].role === 'source' && DEF[m.kind].feeds === kind), seen = new Set<number>();
    const go = (id: number) => { if (seen.has(id)) return; seen.add(id); for (const c of w.cables) if (c.kind === kind && c.b !== null) { if (c.a === id) go(c.b); if (c.b === id) go(c.a); } };
    if (src) go(src.id);
    return seen;
  }
  const racks = () => w.machines.filter(m => m.slots);
  const kw = () => racks().reduce((s, m) => s + rackSpec(m).watts / 1000, 0);
  const cap = (k: CableKind) => w.machines.filter(m => DEF[m.kind].role === 'source' && DEF[m.kind].feeds === k).reduce((s, m) => s + DEF[m.kind].capacity!, 0);

  /** Buys supply before it is short. Returns true if it is waiting for money. */
  function supply(extraKw: number, extraRacks: number) {
    for (const k of ['power', 'coolant', 'network'] as const) {
      const need = k === 'network' ? racks().length + extraRacks : (kw() + extraKw) * 1.03;
      if (cap(k) < need) {
        const id = best(q => DEF[q].role === 'source' && DEF[q].feeds === k);
        const cheap = Object.keys(DEF).find(q => DEF[q].role === 'source' && DEF[q].feeds === k && DEF[q].level <= w.level && DEF[q].capacity! >= need - cap(k)) ?? id;
        if (w.money < DEF[cheap].price * 1.05) return true;
        const m = put(cheap); if (m) connect(m, k); return true;
      }
    }
    return false;
  }
  const top = (t: PartType, budget: number) => PARTS.filter(p => p.type === t && p.level <= w.level && p.price <= budget).at(-1);
  function grow() {
    for (const m of racks()) if (rackSpec(m).missing) {
      const s = rackSpec(m);
      if (s.missing === 'a bigger power supply') { const p = PARTS.find(q => q.type === 'psu' && q.supply! >= s.watts && q.level <= w.level); if (p && act({ c: 'part', id: m.id, slot: 7, part: p.id }, 3)) continue; if (!p) { const i = [3, 2, 1].find(i => m.slots![i]); if (i) act({ c: 'part', id: m.id, slot: i, part: null }, 3); } return; }
      if (act({ c: 'fill', id: m.id }, 14)) continue; return;
    }
    // Best upgrade by compute per dollar: a better or extra part, or a new rack.
    let pick: { score: number; run: () => void; price: number; kw: number; racks: number } | null = null;
    const offer = (gain: number, price: number, k: number, r: number, run: () => void) => { const score = gain / price * (r && racks().length < racksWanted() ? 50 : 1); if (gain > 0.01 && (!pick || score > pick.score)) pick = { score, run, price, kw: k, racks: r }; };
    for (const m of racks()) {
      const now = rackSpec(m);
      m.slots!.forEach((old, slot) => {
        const t = (['card', 'card', 'card', 'card', 'cpu', 'ram', 'disk'] as PartType[])[slot]; if (!t) return;
        const p = top(t, w.money * 3 + 500); if (!p || p.id === old) return;
        const trial = { ...m, slots: m.slots!.map((q, i) => (i === slot ? p.id : q)) }; let psu = 0, big: string | null = null;
        let r = rackSpec(trial);
        if (r.missing) { const s = PARTS.find(q => q.type === 'psu' && q.supply! >= r.watts && q.level <= w.level); if (!s) return; psu = s.price - PART[m.slots![7]!].price * 0.6; big = s.id; trial.slots[7] = s.id; r = rackSpec(trial); }
        offer(r.out - now.out, p.price - (old ? PART[old].price * 0.6 : 0) + psu, (r.watts - now.watts) / 1000, 0, () => { if (big) act({ c: 'part', id: m.id, slot: 7, part: big }, 3); act({ c: 'part', id: m.id, slot, part: p.id }, 3); });
      });
    }
    const rk = best(q => DEF[q].role === 'rack'), ref = top('card', 1e12)!;
    const full = { kind: rk, slots: [ref.id, ref.id, null, null, top('cpu', 1e12)!.id, top('ram', 1e12)!.id, null, PARTS.find(q => q.type === 'psu' && q.supply! >= ref.watts * 2 + 600 && q.level <= w.level)?.id ?? 'p2'] } as unknown as Machine;
    const price = DEF[rk].price + full.slots!.reduce((s, q) => s + (q ? PART[q].price : 0), 0), spec = rackSpec(full);
    if (racks().length < [5, 14, 40, 90][w.location]) offer(spec.out, price * 1.15, spec.watts / 1000, 1, () => { const m = put(rk); if (m) { for (const k of ['power', 'coolant', 'network'] as const) connect(m, k); for (const i of [4, 5, 7, 0, 1]) if (full.slots![i]) act({ c: 'part', id: m.id, slot: i, part: full.slots![i] }, 3); } });
    const go = pick as { price: number; kw: number; racks: number; run: () => void } | null;
    if (!go) return;
    if (supply(go.kw, go.racks)) return;
    if (w.money > go.price * 1.02 + reserve()) go.run();
  }
  const racksWanted = () => Math.max(0, ...LEVELS[w.level - 1].goals.filter(g => / racks at once/.test(g.text)).map(g => g.target));
  const reserve = () => { const n = PLACES[w.location + 1]; return n && w.level >= n.level && w.location < 3 ? n.price * 0.9 : 0; };
  let turn = 0; const tried = new Set<string>();
  function products() {
    for (let n = 0; n < 3 && w.projects.length < projectSlots(w.level) - (w.level >= 5 && w.counts.updates < 3 ? 1 : 0); n++) {
      if (w.products.length + w.projects.filter(p => p.type === 'new').length >= productSlots(w.level)) { const worst = [...w.products].sort((a, b) => a.income - b.income)[0]; if (!worst) return; act({ c: 'retire', id: worst.id }, 2); }
      const kind = (['app', 'game', 'saas'] as Kind[])[turn++ % 3], list = GENRES.filter(q => q.kind === kind);
      const q = w.trend.kind === kind ? GENRE[w.trend.genre] : list[Math.floor(turn / 3) % list.length];
      let scope = 0; SCOPES.forEach((s, i) => { if (s.level <= w.level && s.work / Math.max(1, w.compute) < 240) scope = i; });
      if (w.compute <= 0) scope = 0;
      // A player learns by trying: the first tries miss by a few points.
      const mix = [...q.mix] as [number, number, number]; if (!tried.has(q.id)) { tried.add(q.id); const a = mix.indexOf(Math.max(...mix)), b = (a + 1) % 3; mix[a] -= 2; mix[b] += 2; }
      if (!act({ c: 'develop', plan: { kind, genre: q.id, audience: q.audience, price: q.audience, scope, mix, name: '' } }, 12)) return;
    }
    if (w.level >= 5 && w.projects.length < projectSlots(w.level)) { const t = w.products.filter(p => p.version < 4 && p.age > 200 && !w.projects.some(q => q.target === p.id)).sort((a, b) => b.peak - a.peak)[0]; if (t) act({ c: 'update', id: t.id }, 4); }
  }
  function jobs() {
    const r = racks(), want = (m: Machine): Mode => {
      const i = r.indexOf(m) % 10;
      if (w.level >= 9 && w.ai.open && i < 3) return r.slice(0, r.indexOf(m)).reduce((s, q) => s + (q.mode === 'ai' ? q.s?.out ?? 0 : 0), 0) < aiDemand(w.model.gen) ? 'ai' : 'build';
      if ((w.level === 8 || (w.level >= 9 && w.model.gen < 4)) && i >= 6) return 'train';
      return 'build';
    };
    for (const m of r) { if (useRegulars && m.mode === 'rent') continue; const k = want(m); if (m.mode !== k && MODES.find(q => q.id === k)!.level <= w.level) act({ c: 'mode', id: m.id, mode: k }, 0.5); }
  }
  /** A player who trains models while waiting, and who picks the best answer two out of three times. */
  let labMoney = 0, guess = 0;
  function lab() {
    if (!useLab || w.level < 2) return;
    const r = w.lab.run;
    if (r?.ask) { const o = CARD[r.ask.card].options, best = o.reduce((a, q, i) => (q.q > o[a].q ? i : a), 0); act({ c: 'labPick', card: r.ask.card, pick: guess++ % 3 < 2 ? best : (best + 1) % 3 }, 6); }
    if (w.lab.run) return;
    for (const m of [...w.lab.models]) { const was = w.money; act({ c: 'labSell', id: m.id }, 0); labMoney += w.money - was; }
    act({ c: 'labStart', type: guess % 2 ? wanted(w).type : TYPES[w.lab.trained % TYPES.length].id, size: SIZES.findLastIndex(q => q.level <= w.level && (q.work / Math.max(1, w.compute) < 240 || q.level === 2)), data: 'web' }, 6);
  }
  put('rack1'); act({ c: 'fill', id: w.machines[0].id }, 15);
  for (const [k, id] of [['power', 'gen1'], ['coolant', 'cool1'], ['network', 'net1']] as const) { const m = put(id)!; void m; connect(w.machines[0], k); }
  while (!win && w.clock < maxHours * 3600) {
    for (const m of w.machines.filter(q => q.fault)) { wait(6); me.x = m.x; me.z = m.z; while (m.fault) if (!act({ c: 'repair', id: m.id }, 1.4)) break; }
    for (const d of w.deals) if (!d.on && d.type !== 'rent') act({ c: 'accept', id: d.id }, 2);
    for (const s of [...w.crisis?.spots ?? []]) { wait(5); me.x = s.x; me.z = s.z; while (w.crisis?.spots.some(q => q.id === s.id)) if (!act({ c: 'fix', id: s.id }, 1)) break; }
    { const p = PERKS.filter(q => q.place === perkChoice(w)); if (p.length) act({ c: 'perk', id: p[seed % 3].id }, 5); const t = TOPICS.find(q => q.level <= w.level && q.cost <= w.research.points && !w.research.done.includes(q.id) && (!q.needs || w.research.done.includes(q.needs))); if (t) act({ c: 'study', id: t.id }, 3); }
    lab(); products();
    if (w.level >= 4 && w.location < 3 && PLACES[w.location + 1].level <= w.level) act({ c: 'expand' }, 5);
    const team = w.machines.filter(m => m.worker), want = [0, 0, 0, 0, 1, 2, 3, 4, 5, 6, 6, 6, 6][w.level] ?? 6;
    if (team.filter(m => m.worker!.role !== 'drone').length < want && w.money > 12000) { const d = put('desk'); if (d) act({ c: 'hire', id: d.id, role: (['technician', 'developer', 'marketer'] as const)[team.length % 3] }, 5); }
    if (w.level === 6 && !w.machines.some(m => DEF[m.kind].role === 'mix')) {
      const src: Machine[] = []; for (let i = 0; i < 2; i++) { const g = put('gen1'); if (g) src.push(g); }
      if (src.length >= 2) { const x = put('mixp1'); if (x) for (const g of src.slice(0, 2)) if (act({ c: 'cstart', id: g.id, kind: 'power' }, 1) && !act({ c: 'cplug', id: x.id }, 5)) act({ c: 'cdrop' }, 0); if (x) connect(x, 'power'); }
    }
    if (w.level >= 10 && !w.machines.some(m => m.kind === 'gen4') && w.location === 3 && w.money > 2.6e6) { const g = put('gen4'); if (g) connect(g, 'power'); }
    if (w.level === 11 && w.machines.filter(m => m.kind === 'dock').length < 2) put('dock');
    if (w.level >= 9 && !w.ai.open) act({ c: 'openAi' }, 2);
    if (w.level === 12) { if (!w.machines.some(m => m.kind === 'core')) put('core'); else if (CORE[w.core.stage] && !w.projects.some(p => p.type === 'core')) act({ c: 'core' }, 3); }
    if (w.level >= 13) {
      if (!w.machines.some(m => m.kind === 'pad')) put('pad');
      else if (w.swarm.ready) { if (!w.swarm.count) act({ c: 'liftoff' }, 2); }
      else if (w.swarm.sats >= SWARM) { if (!w.projects.some(p => p.type === 'mind')) act({ c: 'awaken' }, 3); }
      else if (!w.projects.some(p => p.type === 'sat')) act({ c: 'rocket', size: ROCKETS.findLastIndex(r => r.level <= w.level) + 1 }, 3);
    }
    if (useRegulars) {
      for (const q of [...w.regulars]) { if (q.terms === null) act({ c: 'sign', id: q.id, terms: 1 }, 5); else if (q.more ) act({ c: 'grow', id: q.id }, 3); }
      for (let i = 0; i < 6 && rentedNow(w) < promised(w); i++) if (!act({ c: 'jobs', mode: 'rent', n: 1 }, 2)) break;
    }
    if (w.level >= 8) jobs();
    if (w.level < 12 || w.projects.some(p => ['core', 'sat', 'mind'].includes(p.type))) grow();
    wait(3);
  }
  return { w: w as World, times, goals, win, refused, labMoney, done: goalsDone(w) };
}

if (process.argv[1]?.endsWith('autoplay.ts')) {
  const t = Date.now(), r = autoplay(Number(process.argv[2] ?? 1), 14, true, !process.argv.includes('nolab'), process.argv.includes('regulars'));
  console.log(r.win ? 'Campaign finished.' : `Stuck at level ${r.w.level}: ${LEVELS[r.w.level - 1].goals.map(g => `${g.text} ${Math.round(g.value(r.w))}/${g.target}`).join('; ')}`, `${Date.now() - t} ms`);
  console.log(`cash ${Math.round(r.w.money)} income ${r.w.income} compute ${r.w.compute} | ${r.w.lab.trained} models sold for ${Math.round(r.labMoney)}, best ${r.w.lab.best}`, Object.fromEntries(r.refused));
}
