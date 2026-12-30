import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readWorld } from '../server/saves.ts';
import { AWARDS } from '../shared/awards.ts';
import { DEF, projectSlots, RATE } from '../shared/catalog.ts';
import { apply, Refused } from '../shared/commands.ts';
import { planCopy } from '../shared/copy.ts';
import { exampleWorld } from '../shared/example.ts';
import { promised, regularPay, rentedNow, TERMS } from '../shared/regulars.ts';
import { newWorld, tick } from '../shared/sim.ts';
import type { CableKind, Command, Player, World } from '../shared/types.ts';

const me: Player = { id: 'a', name: 'Ann', color: '#ffffff', face: 0, x: 0, z: 0, yaw: 0, pitch: 0, coffee: 0 };
const go = (w: World, c: Command) => apply(w, me, c, () => {});
const quiet = (w: World) => { w.nextFault = w.nextCrisis = w.nextSurprise = w.nextRegular = 1e9; w.trend.left = 1e9; return w; };
const run = (w: World, s: number) => { const said: string[] = []; for (let i = 0; i < s * 4; i++) tick(w, 0.25, e => said.push(e.text)); return said; };
/** One working rack behind splitters, in the warehouse. */
function small() {
  const w = quiet(newWorld('T', 5)); w.level = 6; w.location = 1; w.money = 1e6;
  const put = (kind: string, x: number, z: number) => { go(w, { c: 'place', kind, x, z, r: 0 }); return w.machines.at(-1)!; };
  const wire = (a: number, b: number, kind: CableKind) => { go(w, { c: 'cstart', id: a, kind }); go(w, { c: 'cplug', id: b }); };
  const rack = put('rack1', 0, 0); ['g2', 'g1', null, null, 'c1', 'r1', null, 'p2'].forEach((part, slot) => part && go(w, { c: 'part', id: rack.id, slot, part }));
  for (const [kind, src, hub, x] of [['power', 'gen2', 'hubp', -3], ['coolant', 'cool2', 'hubc', 0], ['network', 'net2', 'hubn', 3]] as const) { const s = put(src, x, 4), h = put(hub, x, 2); wire(s.id, h.id, kind); wire(h.id, rack.id, kind); }
  tick(w, 0.1, () => {}); return { w, rack };
}

test('a copied rack has the same parts, job and cables, runs at once and costs what the plan said', () => {
  const { w, rack } = small(); go(w, { c: 'mode', id: rack.id, mode: 'rent' }); assert.ok(rack.s!.on);
  const plan = planCopy(w, rack, 1, 0, 0), before = w.money; assert.equal(plan.wires.length, 3); assert.deepEqual(plan.open, []);
  go(w, { c: 'copy', id: rack.id, x: 1, z: 0, r: 0 }); const copy = w.machines.at(-1)!;
  assert.equal(before - w.money, plan.price); assert.ok(plan.price > DEF.rack1.price);
  assert.deepEqual(copy.slots, rack.slots); assert.notEqual(copy.slots, rack.slots); assert.equal(copy.mode, 'rent');
  tick(w, 0.1, () => {}); assert.ok(copy.s!.on); assert.equal(new Set(w.cables.map(c => c.id)).size, w.cables.length);
});
test('a copy is refused without money or room, and says which cable finds no socket', () => {
  const { w, rack } = small(); w.money = 700; const n = w.machines.length;
  assert.throws(() => go(w, { c: 'copy', id: rack.id, x: 1, z: 0, r: 0 }), Refused); assert.equal(w.money, 700); assert.equal(w.machines.length, n);
  w.money = 1e6; assert.throws(() => go(w, { c: 'copy', id: rack.id, x: 0, z: 0, r: 0 }), Refused); assert.throws(() => go(w, { c: 'copy', id: w.machines[1].id, x: 5, z: 0, r: 0 }), Refused);
  // Six sockets on a splitter: one goes to the source, five to racks. The source itself still has free ones.
  for (let i = 1; i < 12; i++) go(w, { c: 'copy', id: rack.id, x: i < 7 ? i : -(i - 6), z: 0, r: 0 });
  const used = new Set<string>(); for (const c of w.cables) for (const k of [`${c.kind} ${c.a} ${c.pa}`, `${c.kind} ${c.b} ${c.pb}`]) { assert.ok(!used.has(k), `socket used twice: ${k}`); used.add(k); }
  assert.ok(planCopy(w, rack, -7, -3, 0).open.length > 0);
});
test('a copy never plugs into the input side of a combiner', () => {
  const w = exampleWorld(), rack = w.machines.find(m => m.slots)!; w.location = 3;
  for (const c of planCopy(w, rack, 0, 3, 0).wires) { const d = DEF[w.machines.find(m => m.id === c.a)!.kind]; assert.ok(!d.ins || c.pa >= d.ins); }
});
test('racks are divided over jobs and come back to Products', () => {
  const w = exampleWorld(), count = (m: string) => w.machines.filter(q => q.slots && q.mode === m).length, all = count('build'), rent = count('rent');
  go(w, { c: 'jobs', mode: 'rent', n: 5 }); assert.equal(count('rent'), rent + 5); assert.equal(count('build'), all - 5);
  go(w, { c: 'jobs', mode: 'rent', n: -100 }); assert.equal(count('rent'), 0);
  assert.throws(() => go(w, { c: 'jobs', mode: 'rent', n: -1 }), Refused); assert.throws(() => go(w, { c: 'jobs', mode: 'build', n: 1 }), Refused);
  w.level = 2; assert.throws(() => go(w, { c: 'jobs', mode: 'rent', n: 1 }), Refused);
});
test('developers start updates only when asked, leave a slot free and respect a stop', () => {
  const w = quiet(exampleWorld()); w.projects = []; for (const p of w.products) p.age = 5000;
  run(w, 1); assert.equal(w.projects.length, 0);
  go(w, { c: 'auto', updates: true }); run(w, 2); assert.equal(w.projects.length, projectSlots(w.level) - 1); assert.ok(w.projects.every(p => p.type === 'update'));
  const first = w.projects[0], id = first.target!; go(w, { c: 'cancel', id: first.id }); run(w, 2);
  assert.ok(w.products.find(p => p.id === id)!.manual); assert.ok(!w.projects.some(p => p.target === id)); assert.ok(!('manual' in w.projects[0]));
  go(w, { c: 'manual', id, on: false }); assert.equal(w.products.find(p => p.id === id)!.manual, undefined);
  w.projects = []; for (const m of w.machines) if (m.worker?.role === 'developer') delete m.worker; run(w, 2); assert.equal(w.projects.length, 0);
});
test('a regular customer pays, gets happy, grows, and leaves without a bill when neglected', () => {
  const { w, rack } = small(); w.nextRegular = 0; run(w, 1); const q = w.regulars[0]; assert.equal(q.terms, null); assert.equal(promised(w), 0);
  go(w, { c: 'mode', id: rack.id, mode: 'rent' }); run(w, 1); q.need = 5; const plain = w.income, have = rentedNow(w); assert.ok(have > 5);
  assert.throws(() => go(w, { c: 'sign', id: q.id, terms: 7 }), Refused); assert.throws(() => go(w, { c: 'grow', id: q.id }), Refused);
  go(w, { c: 'sign', id: q.id, terms: 2 }); assert.throws(() => go(w, { c: 'sign', id: q.id, terms: 0 }), Refused); run(w, 1);
  assert.ok(Math.abs(w.income - plain - 5 * RATE.rent * 60 * (TERMS[2].pay - 1)) < 0.1);
  run(w, 300); assert.ok(q.more); assert.equal(q.happy, 100);
  w.compute = 10; assert.throws(() => go(w, { c: 'grow', id: q.id }), Refused); w.compute = 1000; go(w, { c: 'grow', id: q.id }); assert.equal(q.need, 7);
  go(w, { c: 'mode', id: rack.id, mode: 'build' }); run(w, 1); assert.equal(regularPay(q, 0.5), 0);
  const cash = w.money, costs = w.costs; run(w, 120); assert.ok(!w.regulars.includes(q)); assert.equal(promised(w), 0); assert.ok(w.money >= cash - costs * 2.1);
});
test('achievements come once, give ideas, and an old company gets them in one message', () => {
  assert.equal(new Set(AWARDS.map(a => a.id)).size, AWARDS.length);
  const w = quiet(exampleWorld()); w.awards = []; const ideas = w.research.points, said = run(w, 3).filter(t => t.includes('achievement')); assert.equal(said.length, 1);
  const n = w.awards.length; assert.ok(n > 2); assert.equal(w.research.points, ideas + 2 * n); run(w, 3); assert.equal(w.awards.length, n);
  const fresh = newWorld('F'); run(fresh, 5); assert.equal(fresh.awards.length, 0); for (const a of AWARDS) assert.ok(Number.isFinite(a.value(fresh)), a.id);
});
test('a save from before these additions still loads and keeps everything', () => {
  const old = JSON.parse(JSON.stringify(exampleWorld())); for (const k of ['auto', 'regulars', 'nextRegular', 'awards']) delete old[k];
  const w = readWorld(JSON.stringify(old)); assert.equal(w.machines.length, old.machines.length); assert.equal(w.money, old.money); assert.deepEqual(w.auto, { updates: false });
  run(w, 60); assert.ok(Number.isFinite(w.money)); assert.ok(w.regulars.length > 0);
});
