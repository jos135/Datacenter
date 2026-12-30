import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEF, DEFS, GENRES, PARTS, PLACES } from '../shared/catalog.ts';
import { LEVELS } from '../shared/campaign.ts';
import { apply, placeProblem, Refused } from '../shared/commands.ts';
import { applyPatch, Differ } from '../shared/diff.ts';
import { productName } from '../shared/names.ts';
import { cozy, CRISIS_SLOWDOWN, newMachine, startCrisis } from '../shared/crew.ts';
import { COPIED, onLaunch, onUpdate, rank, tickMarket, VIRAL } from '../shared/market.ts';
import { PERKS, perkChoice, TOPICS } from '../shared/research.ts';
import { newWorld, rackSpec, scoreOf, tick, updateDue } from '../shared/sim.ts';
import type { CableKind, Command, Player, World } from '../shared/types.ts';
import { guide, type Hint } from '../shared/guide.ts';
import { advise } from '../shared/advice.ts';
import { planUpgrades } from '../shared/upgrade.ts';
import { COUNTDOWN, SAT, SWARM } from '../shared/orbit.ts';
import { exampleFacts, exampleWorld } from '../shared/example.ts';
import { readWorld } from '../server/saves.ts';
import { DAY, daylight, hour } from '../shared/style.ts';
import { autoplay } from '../scripts/autoplay.ts';

const quiet = () => {};
const player = (id = 'a'): Player => ({ id, name: id, color: '#ffffff', face: 0, x: 0, z: 0, yaw: 0, pitch: 0, coffee: 0 });
const run = (w: World, s: number) => { for (let i = 0; i < s * 4; i++) tick(w, 0.25, quiet); };
function garage() {
  const w = newWorld('Test', 5), me = player(), go = (c: Command) => apply(w, me, c, quiet);
  go({ c: 'place', kind: 'rack1', x: 0, z: -2.5, r: 0 }); go({ c: 'place', kind: 'gen1', x: 3, z: -2.5, r: 0 }); go({ c: 'place', kind: 'cool1', x: 1.5, z: -2.5, r: 0 }); go({ c: 'place', kind: 'net1', x: -1.5, z: -2.5, r: 0 });
  const [rack, gen, cool, net] = w.machines;
  go({ c: 'fill', id: rack.id });
  const wire = (id: number, kind: CableKind) => { go({ c: 'cstart', id, kind }); go({ c: 'cplug', id: rack.id }); };
  return { w, me, go, rack, gen, cool, net, wire };
}

test('a rack only works with power, cooling and network', () => {
  const g = garage();
  run(g.w, 1); assert.equal(g.w.compute, 0);
  g.wire(g.gen.id, 'power'); g.wire(g.cool.id, 'coolant'); run(g.w, 1); assert.equal(g.w.compute, 0);
  g.wire(g.net.id, 'network'); run(g.w, 1); assert.ok(g.w.compute > 0); assert.equal(g.rack.s!.on, true);
  g.go({ c: 'ccut', id: g.w.cables[0].id }); run(g.w, 1); assert.equal(g.w.compute, 0);
});

test('an overloaded generator slows racks down, blows a fuse and can be repaired', () => {
  const g = garage(); for (const [m, k] of [[g.gen, 'power'], [g.cool, 'coolant'], [g.net, 'network']] as const) g.wire(m.id, k);
  g.w.level = 10; g.w.money = 1e7;
  for (let i = 0; i < 4; i++) g.go({ c: 'part', id: g.rack.id, slot: i, part: 'g6' });
  g.go({ c: 'part', id: g.rack.id, slot: 7, part: 'p4' });
  run(g.w, 2); assert.ok(g.rack.s!.p < 1 && g.rack.s!.p > 0);
  run(g.w, 32); assert.equal(g.gen.fault?.type, 'fuse'); run(g.w, 1); assert.equal(g.w.compute, 0);
  g.me.x = -4; g.me.z = 3; assert.throws(() => g.go({ c: 'repair', id: g.gen.id }), Refused);
  g.me.x = 3; g.me.z = -1.5; for (let i = 0; i < 4; i++) g.go({ c: 'repair', id: g.gen.id });
  assert.equal(g.gen.fault, undefined); assert.equal(g.w.counts.repairs, 1);
});

test('a friend can finish a cable that someone else dropped', () => {
  const g = garage(), friend = player('b');
  g.go({ c: 'cstart', id: g.gen.id, kind: 'power' }); g.go({ c: 'cpoint', x: 2, z: 0 }); g.go({ c: 'cdrop' });
  const c = g.w.cables[0];
  apply(g.w, friend, { c: 'cgrab', id: c.id }, quiet); assert.throws(() => g.go({ c: 'cgrab', id: c.id }), Refused);
  apply(g.w, friend, { c: 'cplug', id: g.rack.id }, quiet); assert.equal(c.b, g.rack.id); assert.equal(c.holder, null);
});

test('two friends carry a crate to its place, for less money', () => {
  const w = newWorld('T', 2), a = player('Ann'), b = player('Bob'), cash = w.money;
  apply(w, a, { c: 'order', kind: 'gen1', x: 2, z: -2.5, r: 0 }, quiet); const c = w.crates[0]; assert.equal(cash - w.money, 680);
  assert.throws(() => apply(w, b, { c: 'place', kind: 'rack1', x: 2, z: -2.5, r: 0 }, quiet), Refused);
  a.x = c.x; a.z = c.z + 1; b.x = c.x; b.z = c.z + 1; apply(w, a, { c: 'lift', id: c.id }, quiet); apply(w, b, { c: 'lift', id: c.id }, quiet);
  for (const p of [a, b]) { p.x = 2; p.z = -1.2; }
  tick(w, 0.1, quiet, [a, b]); assert.equal(w.crates.length, 0); assert.deepEqual([w.machines[0].kind, w.machines[0].x, w.machines[0].z], ['gen1', 2, -2.5]); assert.ok(w.spirit > 8);
  assert.deepEqual(w.crew.map(s => [s.name, s.carried, s.helped]), [['Ann', 1, 1], ['Bob', 1, 1]]);
});
test('a crisis is mild: a small slowdown, nothing breaks, and solving it together pays more', () => {
  const g = garage(); for (const [m, k] of [[g.gen, 'power'], [g.cool, 'coolant'], [g.net, 'network']] as const) g.wire(m.id, k); run(g.w, 1);
  const full = g.w.compute, before = JSON.stringify([g.w.cables, g.w.products, g.w.machines.map(m => [m.kind, m.x, m.fault])]);
  startCrisis(g.w, 'blackout', 2, quiet); assert.equal(g.w.crisis!.spots.length, 3); run(g.w, 1); assert.ok(g.w.compute >= full * CRISIS_SLOWDOWN - 0.1 && g.w.compute < full);
  run(g.w, 125); assert.equal(g.w.crisis, null); assert.equal(g.w.compute, full); assert.equal(JSON.stringify([g.w.cables, g.w.products, g.w.machines.map(m => [m.kind, m.x, m.fault])]), before);
  const solve = (names: string[]) => { const m = g.w.money; startCrisis(g.w, 'flood', 1, quiet); for (const [i, s] of [...g.w.crisis!.spots].entries()) { const p = { ...player(names[i % names.length]), x: s.x, z: s.z }; for (let k = 0; k < 2; k++) apply(g.w, p, { c: 'fix', id: s.id }, quiet); } assert.equal(g.w.crisis, null); return g.w.money - m; };
  assert.ok(solve(['Ann', 'Bob']) > solve(['Ann']) * 1.4);
});

test('customers pay for a job, and a missed job costs nothing', () => {
  const w = newWorld('T', 3), me = player(), deal = { id: 5, client: 'X', type: 'launch' as const, target: 70, kind: 'app' as const, reward: 900, left: 100, done: 0, on: false };
  const p = { id: 9, kind: 'app' as const, genre: 'weather', audience: 1, price: 1, scope: 0, mix: [4, 5, 1] as [number, number, number], name: 'X', score: 80, review: '', peak: 100, age: 0, version: 1, income: 0 };
  w.deals.push({ ...deal }); onLaunch(w, p, quiet); assert.equal(w.money, 5500); apply(w, me, { c: 'accept', id: 5 }, quiet); onLaunch(w, { ...p, score: 60 }, quiet); assert.equal(w.deals.length, 1); onLaunch(w, p, quiet); assert.equal(w.money, 6400); assert.equal(w.deals.length, 0);
  w.deals.push({ ...deal, on: true, left: 1 }); tickMarket(w, 2, 0, quiet); assert.equal(w.deals.length, 0); assert.equal(w.money, 6400);
});
test('viral products earn more, and an update beats a copycat', () => {
  const w = newWorld('T', 3); w.products.push({ id: 9, kind: 'app', genre: 'weather', audience: 1, price: 1, scope: 0, mix: [4, 5, 1], name: 'X', score: 80, review: '', peak: 100, age: 0, version: 1, income: 0 });
  const p = w.products[0]; tick(w, 0.25, quiet); const base = p.income; p.viral = 5; tick(w, 0.25, quiet); assert.ok(Math.abs(p.income / base - VIRAL) < 0.01); run(w, 6); assert.equal(p.viral, undefined);
  p.copy = { by: 0, left: 99 }; tick(w, 0.25, quiet); assert.ok(p.income / base < COPIED + 0.01); onUpdate(w, p, quiet); assert.equal(p.copy, undefined); assert.ok(p.peak > 100);
  assert.ok(rank(w) >= 1 && rank(w) <= 4);
});

test('research and perks need ideas, level and order, and then work', () => {
  const g = garage(); for (const [m, k] of [[g.gen, 'power'], [g.cool, 'coolant'], [g.net, 'network']] as const) g.wire(m.id, k); run(g.w, 1); const before = g.w.compute;
  assert.throws(() => g.go({ c: 'study', id: 'airflow' }), /level/); g.w.level = 12; assert.throws(() => g.go({ c: 'study', id: 'airflow' }), /ideas/); g.w.research.points = 999; assert.throws(() => g.go({ c: 'study', id: 'clock' }), /First study/);
  for (const id of ['airflow', 'fuses', 'clock']) g.go({ c: 'study', id }); assert.equal(g.w.research.points, 999 - 43); run(g.w, 1); assert.ok(g.w.compute > before * 1.07);
  assert.equal(perkChoice(g.w), 0); g.go({ c: 'perk', id: 'penny' }); assert.throws(() => g.go({ c: 'perk', id: 'owls' }), Refused); const m = g.w.money = 5000; g.go({ c: 'place', kind: 'rack1', x: -3, z: 0, r: 0 }); assert.equal(m - g.w.money, 552);
  for (const q of TOPICS) assert.ok(!q.needs || TOPICS.find(x => x.id === q.needs)!.level <= q.level); for (const i of [0, 1, 2, 3]) assert.equal(PERKS.filter(q => q.place === i).length, 3);
});

test('moving to every bigger location keeps all progress in place', () => {
  const g = garage(); for (const [m, k] of [[g.gen, 'power'], [g.cool, 'coolant'], [g.net, 'network']] as const) g.wire(m.id, k);
  g.go({ c: 'develop', plan: { kind: 'game', genre: 'farm', audience: 1, price: 1, scope: 0, mix: [3, 5, 2], name: 'Farm' } }); run(g.w, 70);
  assert.equal(g.w.products.length, 1); g.w.level = 10;
  const keep = () => JSON.stringify([g.w.machines.map(m => [m.id, m.kind, m.x, m.z, m.r, m.slots]), g.w.cables, g.w.products, g.w.projects, g.w.model, g.w.coins, g.w.known, g.w.counts, g.w.earned, g.w.level]);
  for (let i = 1; i < PLACES.length; i++) {
    const before = keep(); g.w.money = PLACES[i].price + 123; g.go({ c: 'expand' });
    assert.equal(g.w.location, i); assert.equal(keep(), before); assert.equal(g.w.money, 123);
    for (const m of g.w.machines) assert.equal(placeProblem(g.w, m.kind, m.x, m.z, m.r, m.id), '');
    const c = g.w.compute; run(g.w, 1); assert.equal(g.w.compute, c);
  }
});

test('locations only grow, and anything that fits in one fits in the next', () => {
  PLACES.slice(1).forEach((p, i) => { assert.ok(p.w > PLACES[i].w && p.d > PLACES[i].d && p.h >= PLACES[i].h); assert.equal(p.blocked.length, 0); });
});

test('bad requests are refused and change nothing', () => {
  const g = garage(); run(g.w, 1);
  const before = JSON.stringify(g.w);
  const bad = [
    { c: 'place', kind: 'gen4', x: 0, z: 0, r: 0 }, { c: 'place', kind: '__proto__', x: 0, z: 0, r: 0 }, { c: 'place', kind: 'rack1', x: NaN, z: 0, r: 0 }, { c: 'place', kind: 'rack1', x: 0, z: -2.5, r: 0 }, { c: 'place', kind: 'rack1', x: 99, z: 0, r: 0 },
    { c: 'part', id: g.rack.id, slot: 0, part: 'c1' }, { c: 'part', id: g.rack.id, slot: 9, part: 'g1' }, { c: 'part', id: g.rack.id, slot: 0, part: 'g6' }, { c: 'sell', id: 999 }, { c: 'expand' }, { c: 'mode', id: g.rack.id, mode: 'ai' }, { c: 'nope' }, { c: 'cplug', id: 1 },
    { c: 'develop', plan: null }, { c: 'develop', plan: { kind: 'game', genre: 'weather', mix: [3, 3, 4], scope: 0, audience: 0, price: 0 } }, { c: 'develop', plan: { kind: 'game', genre: 'farm', mix: [30, -10, -10], scope: 0, audience: 0, price: 0 } },
  ] as unknown as Command[];
  for (const c of bad) assert.throws(() => g.go(c), Refused, JSON.stringify(c));
  assert.equal(JSON.stringify(g.w), before);
});

test('the best plan for every genre scores at least 90', () => {
  const w = newWorld('x');
  for (const g of GENRES) { assert.equal(g.mix.reduce((a, b) => a + b), 10); assert.ok(scoreOf(w, { kind: g.kind, genre: g.id, audience: g.audience, price: g.audience, scope: 0, mix: g.mix, name: '' }) >= 90, g.id); }
});

test('every genre has plenty of fitting names, and none repeats', () => {
  for (const g of GENRES) { const taken: string[] = []; for (let i = 0; i < 60; i++) { const n = productName(g.id, taken, Math.random); assert.ok(n.length <= 24 && !taken.includes(n) && !/undefined|\d/.test(n), n); taken.push(n); } }
});
test('the update bar fills while income fades to half', () => {
  const w = newWorld('T', 1); w.products.push({ id: 9, kind: 'app', genre: 'weather', audience: 1, price: 1, scope: 0, mix: [4, 5, 1], name: 'X', score: 90, review: '', peak: 100, age: 0, version: 1, income: 0 });
  assert.equal(updateDue(w, w.products[0]).v, 0); while (updateDue(w, w.products[0]).v < 1) tick(w, 0.5, () => {}); assert.ok(Math.abs(w.products[0].income - 50) < 1);
});

test('hats are bought once for everybody, and decorations keep the spirit up', () => {
  const g = garage(); g.w.money = 5000; g.go({ c: 'hat', id: 'cap' }); assert.deepEqual(g.w.hats, ['cap']); const left = g.w.money; g.go({ c: 'hat', id: '' }); g.go({ c: 'hat', id: 'cap' }); assert.equal(g.w.money, left);
  assert.throws(() => g.go({ c: 'hat', id: 'crown' })); assert.deepEqual(g.w.hats, ['cap']);
  const plain = cozy(g.w); g.w.machines.push(newMachine(g.w, 'plant', 2, 2, 0)); assert.notEqual(cozy(g.w), plain); const once = cozy(g.w); g.w.machines.push(newMachine(g.w, 'plant', 2, 1, 0)); assert.equal(cozy(g.w), once);
  for (let c = 0; c < DAY; c += 10) { const l = daylight(hour({ ...g.w, clock: c })); assert.ok(l >= 0 && l <= 1); }
});

test('the guide leads a new company to two running racks and two products', () => {
  const w = newWorld('G', 3), me = player(), go = (c: Command) => apply(w, me, c, quiet), seen: number[] = []; let h: Hint | null;
  for (let i = 0; i < 4000 && (h = guide(w, me.id)); i++) {
    if (h.step !== seen.at(-1)) seen.push(h.step);
    const held = w.cables.find(c => c.holder === me.id);
    if (h.item) { if (w.money >= DEF[h.item].price) go({ c: 'place', kind: h.item, x: [-3, -1.6, 0, 1.1, 2.2][w.machines.length], z: -2.5, r: 0 }); }
    else if (h.tab) { const g = GENRES[seen.length % 3]; go({ c: 'develop', plan: { kind: g.kind, genre: g.id, audience: g.audience, price: g.audience, scope: 0, mix: g.mix, name: `P${i}` } }); }
    else if (h.at && held) go({ c: 'cplug', id: h.at });
    else if (h.at && h.title.startsWith('Fill')) go({ c: 'fill', id: h.at });
    else if (h.at) go({ c: 'cstart', id: h.at, kind: DEF[w.machines.find(m => m.id === h!.at)!.kind].feeds! });
    tick(w, 1, quiet);
  }
  assert.ok(!guide(w, me.id), `stuck at step ${seen.at(-1)}`); assert.deepEqual(seen.slice(0, 9), [1, 2, 3, 4, 5, 6, 7, 8, 9]); assert.ok(w.machines.filter(m => m.slots && m.s?.on).length >= 2 || w.level > 2); assert.ok(w.clock < 900, `took ${w.clock} s`);
});

test('a combiner joins sources, adds a bonus and feeds from the front', () => {
  const g = garage(); g.w.level = 12; g.w.money = 1e9; g.w.location = 3;
  g.go({ c: 'place', kind: 'mixp1', x: 3, z: 1, r: 0 }); const mix = g.w.machines.at(-1)!; g.go({ c: 'place', kind: 'gen1', x: 6, z: -2.5, r: 0 }); const two = g.w.machines.at(-1)!;
  // Started from the combiner or from the generator: the generator always ends up in an input.
  g.go({ c: 'cstart', id: mix.id, kind: 'power' }); g.go({ c: 'cplug', id: g.gen.id }); g.go({ c: 'cstart', id: two.id, kind: 'power' }); g.go({ c: 'cplug', id: mix.id }); g.go({ c: 'cstart', id: mix.id, kind: 'power' }); g.go({ c: 'cplug', id: g.rack.id });
  const ins = DEF.mixp1.ins!, ends = g.w.cables.map(c => (c.a === mix.id ? c.pa : c.pb)); assert.ok(ends[0] < ins && ends[1] < ins && ends[2] >= ins); run(g.w, 1); assert.equal(mix.s!.cap, 10.5);
  // Upgrading keeps the cables on the right side.
  g.go({ c: 'upgrade', id: mix.id }); const more = g.w.cables.map(c => (c.a === mix.id ? c.pa : c.pb)), big = DEF[mix.kind].ins!; assert.ok(more[0] < big && more[1] < big && more[2] >= big && more[2] < DEF[mix.kind].ports); run(g.w, 1); assert.equal(mix.s!.cap, 11);
  const parts = [...g.rack.slots!]; g.go({ c: 'upgrade', id: g.rack.id }); assert.equal(g.rack.kind, 'rack4'); assert.deepEqual(g.rack.slots, parts);
});

test('the example campus runs at full strength and loads as a save', () => {
  const w = exampleWorld(), f = exampleFacts(w); assert.equal(f.racks, 80); assert.equal(f.running, 80); assert.ok(f.load < 1); const copy = readWorld(JSON.stringify(w)); run(copy, 60); assert.ok(copy.compute > 5e5 && copy.income > 0);
});

test('rockets fill the sky, and the swarm can wake up', () => {
  const w = newWorld('S', 2), me = player(), go = (c: Command) => apply(w, me, c, quiet); w.level = 13; w.location = 3; w.money = 1e9;
  assert.throws(() => go({ c: 'rocket', size: 1 }), /launch pad/); go({ c: 'place', kind: 'pad', x: 0, z: 0, r: 0 }); assert.throws(() => go({ c: 'rocket', size: 2 }), /level 14/); assert.throws(() => go({ c: 'liftoff' }));
  go({ c: 'rocket', size: 1 }); assert.throws(() => go({ c: 'rocket', size: 1 })); w.projects[0].done = w.projects[0].work; run(w, 0.5); assert.equal(w.swarm.ready, 1); go({ c: 'liftoff' }); assert.throws(() => go({ c: 'liftoff' })); run(w, COUNTDOWN - 1); assert.equal(w.swarm.sats, 0); run(w, 2); assert.equal(w.swarm.sats, 12); assert.equal(w.level, 14); assert.ok(w.compute >= 12 * SAT.cu && w.income >= 12 * SAT.income);
  assert.throws(() => go({ c: 'awaken' })); w.swarm.sats = SWARM - 5; w.swarm.ready = 3; go({ c: 'liftoff' }); run(w, COUNTDOWN + 1); assert.equal(w.swarm.sats, SWARM); assert.throws(() => go({ c: 'rocket', size: 1 }), /full/); go({ c: 'awaken' }); w.projects[0].done = w.projects[0].work; run(w, 2); assert.ok(w.swarm.awake && w.finished);
});

test('a company that finished the old campaign goes on with the satellites', () => {
  const w = newWorld('Old', 2); Object.assign(w, { level: 12, finished: true, location: 3 }); w.core.stage = 4; const old = JSON.parse(JSON.stringify(w)); delete old.swarm; const back = readWorld(JSON.stringify(old)); assert.equal(back.finished, false); back.money = 1e8; apply(back, player(), { c: 'place', kind: 'core', x: 0, z: 0, r: 0 }, quiet); run(back, 1); assert.equal(back.level, 13); assert.equal(back.swarm.sats, 0);
});

test('racks are upgraded in place, one or all, within the budget', () => {
  const g = garage(); g.wire(g.gen.id, 'power'); g.wire(g.cool.id, 'coolant'); g.wire(g.net.id, 'network'); const cables = JSON.stringify(g.w.cables), was = rackSpec(g.rack).out;
  g.w.level = 12; g.w.money = 5000; g.go({ c: 'improve', id: g.rack.id }); assert.ok(g.w.money >= 0 && rackSpec(g.rack).out > was && !rackSpec(g.rack).missing);
  g.w.money = 1e9; g.go({ c: 'improve' }); assert.equal(g.rack.kind, 'rack7'); assert.deepEqual(g.rack.slots!.slice(0, 7), ['g6', 'g6', 'g6', 'g6', 'c4', 'r4', 'd3']); assert.equal(JSON.stringify(g.w.cables), cables); assert.throws(() => g.go({ c: 'improve' }), /no better/);
  const w = exampleWorld(); for (const m of w.machines) if (m.slots) { m.kind = 'rack1'; m.slots = ['g1', null, null, null, 'c1', 'r1', null, 'p1']; } w.money = 1e9; const t = performance.now(); assert.equal(planUpgrades(w, w.machines.filter(m => m.slots)).changes.length, 80); assert.ok(performance.now() - t < 400, `took ${performance.now() - t} ms`);
});

test('money stays a number at every level, and a broken save gets repaired', () => {
  for (let level = 1; level <= LEVELS.length; level++) { const w = exampleWorld(); w.level = level; w.finished = true; w.rivals = []; w.deals = []; w.nextSurprise = 1; run(w, 400); assert.ok([w.money, w.income, w.earned, ...w.rivals.map(r => r.income), ...w.deals.map(d => d.reward)].every(Number.isFinite), `level ${level}`); }
  const bad = JSON.parse(JSON.stringify({ ...exampleWorld(), money: NaN, earned: NaN, rivals: [{ income: NaN, beaten: false }] })), w = readWorld(JSON.stringify(bad)); assert.ok(w.money >= 2e7); run(w, 5); assert.ok(Number.isFinite(w.money) && w.rivals.every(r => Number.isFinite(r.income)));
});

test('tips point at what holds the company back', () => {
  const g = garage(); run(g.w, 1); assert.match(advise(g.w)!.text, /power/); g.wire(g.gen.id, 'power'); g.wire(g.cool.id, 'coolant'); g.wire(g.net.id, 'network'); run(g.w, 1); assert.match(advise(g.w)!.text, /Nothing is being built/);
  g.rack.slots = ['g6', 'g6', 'g6', 'g6', 'c1', 'r1', null, 'p4']; run(g.w, 1); assert.match(advise(g.w)!.text, /% of the power.*Add a generator/);
});

test('patches bring a copy exactly up to date', () => {
  const g = garage(), copy = JSON.parse(JSON.stringify(g.w)) as World, d = new Differ(); d.patch(g.w);
  const sync = () => { const p = d.patch(g.w); if (p) applyPatch(copy, JSON.parse(JSON.stringify(p))); assert.deepEqual(copy, JSON.parse(JSON.stringify(g.w))); };
  g.wire(g.gen.id, 'power'); sync(); run(g.w, 3); sync(); g.go({ c: 'sell', id: g.cool.id }); sync(); g.go({ c: 'move', id: g.gen.id, x: 2, z: 0, r: 1 }); sync(); assert.equal(d.patch(g.w), null);
});

test('everything in the shop unlocks during the campaign', () => { for (const x of [...PARTS, ...DEFS]) assert.ok(x.level >= 1 && x.level <= LEVELS.length); assert.ok(DEF.core); });

test('the whole campaign can be finished in a sensible time', () => {
  const r = autoplay(4, 9); assert.ok(r.win, `stuck at level ${r.w.level}`);
  const h = r.w.clock / 3600; assert.ok(h > 3 && h < 8, `took ${h} hours`);
});
