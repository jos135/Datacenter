import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readWorld } from '../server/saves.ts';
import { apply, cableLength, reach, Refused, route } from '../shared/commands.ts';
import { applyPatch, Differ } from '../shared/diff.ts';
import { exampleWorld } from '../shared/example.ts';
import { newWorld, tick } from '../shared/sim.ts';
import { DEFS, RACK_TOP } from '../shared/catalog.ts';
import { dropPos, TRAY, trayLength } from '../shared/trays.ts';
import type { CableKind, Command, Player, World } from '../shared/types.ts';

const me: Player = { id: 'a', name: 'Ann', color: '#ffffff', face: 0, x: 0, z: 0, yaw: 0, pitch: 0, coffee: 0 };
const go = (w: World, c: Command) => apply(w, me, c, () => {});
const tray = (w: World, x: number, z: number, x2: number, z2: number) => go(w, { c: 'tray', x, z, x2, z2 });
const put = (w: World, kind: string, x: number, z: number, r = 0) => { go(w, { c: 'place', kind, x, z, r }); return w.machines.at(-1)!; };
const wire = (w: World, a: number, b: number, kind: CableKind = 'power') => { go(w, { c: 'cstart', id: a, kind }); go(w, { c: 'cplug', id: b }); return w.cables.at(-1)!; };
const square = (w: World) => { for (const c of w.cables) { const r = route(w, c); for (let i = 1; i < r.length; i++) assert.ok(r[i].every(Number.isFinite) && [0, 1].some(k => Math.abs(r[i][k] - r[i - 1][k]) < 0.021)); } };
/** A generator on the left and a rack on the right, in a big room. */
function hall() { const w = newWorld('T', 5); w.level = 9; w.location = 2; w.money = 1e6; return { w, gen: put(w, 'gen1', -9, 0), rack: put(w, 'rack1', 9, 0) }; }

test('trays cost money, only where none hangs yet, and refuse bad places', () => {
  const { w } = hall(); let was = w.money; tray(w, -5, 0, 5, 0); assert.equal(was - w.money, 10 * TRAY.price); assert.equal(w.trays.length, 1);
  was = w.money; tray(w, -7, 0, 7, 0); assert.equal(was - w.money, 4 * TRAY.price); assert.equal(w.trays.reduce((s, t) => s + trayLength(t), 0), 14);
  assert.throws(() => tray(w, -3, 0, 3, 0), Refused); assert.throws(() => tray(w, 0, 0, 2, 2), Refused); assert.throws(() => tray(w, 0, 0, 14, 0), Refused); assert.throws(() => tray(w, 1, 1, 1, 1), Refused); assert.throws(() => tray(w, NaN, 1, 1, 1), Refused);
  w.money = 10; assert.throws(() => tray(w, 0, 3, 5, 3), Refused); w.level = 1; w.money = 1e6; assert.throws(() => tray(w, 0, 3, 5, 3), Refused); assert.equal(w.money, 1e6);
  const back = w.money; for (const t of [...w.trays]) go(w, { c: 'untray', id: t.id }); assert.ok(w.money - back < 14 * TRAY.price); assert.throws(() => go(w, { c: 'untray', id: 1 }), Refused);
});
test('a new cable takes the trays when they lead there, also around corners, and stays on the floor when they do not', () => {
  const { w, gen, rack } = hall(); tray(w, -9, 1, -9, 4); tray(w, -9, 4, 9, 4); let c = wire(w, gen.id, rack.id); assert.equal(c.over, undefined); go(w, { c: 'ccut', id: c.id });
  tray(w, 9, 4, 9, 0); c = wire(w, gen.id, rack.id); assert.ok(c.over); const r = route(w, c); assert.ok(r.some(p => p[1] === 4)); square(w);
  go(w, { c: 'ccut', id: c.id }); go(w, { c: 'cstart', id: gen.id, kind: 'power' }); go(w, { c: 'cpoint', x: 0, z: 2 }); go(w, { c: 'cplug', id: rack.id }); assert.equal(w.cables.at(-1)!.over, undefined);
});
test('trays make cables reach further', () => {
  const w = newWorld('T', 5); w.level = 12; w.location = 3; w.money = 1e6; const a = put(w, 'gen1', -17, 0), b = put(w, 'rack1', 18, 0);
  assert.throws(() => wire(w, a.id, b.id), Refused); go(w, { c: 'cdrop' }); tray(w, -17, 0.5, 18, 0.5); const c = wire(w, a.id, b.id); assert.ok(c.over && cableLength(route(w, c)) > reach(w));
});
test('without its tray a cable takes another way or goes back to the floor, and keeps working', () => {
  const { w, gen, rack } = hall(); tray(w, -9, 0.5, 9, 0.5); const c = wire(w, gen.id, rack.id); assert.ok(c.over); const first = w.trays[0].id, plugs = [c.a, c.pa, c.b, c.pb];
  tray(w, -9, 0.5, -9, 3); tray(w, -9, 3, 9, 3); tray(w, 9, 3, 9, 0.5); go(w, { c: 'untray', id: first }); assert.ok(w.cables[0].over && route(w, w.cables[0]).some(p => p[1] === 3));
  go(w, { c: 'untray', id: w.trays[1].id }); assert.equal(w.cables[0].over, undefined); assert.deepEqual([c.a, c.pa, c.b, c.pb], plugs); tick(w, 0.1, () => {}); assert.ok(rack.s!.p > 0);
});
test('a full campus moves over the trays and back for free, without losing a cable', () => {
  const w = exampleWorld(), plain = JSON.stringify(w.cables), ran = w.machines.filter(m => m.s?.on).length; assert.throws(() => go(w, { c: 'over', on: true }), Refused);
  for (const z of [-9.5, -6, -3, 0.5]) tray(w, -18, z, 18, z); for (const x of [-15, 0, 15]) tray(w, x, -13, x, 0.5);
  const cash = w.money, t0 = performance.now(); go(w, { c: 'over', on: true }); assert.ok(performance.now() - t0 < 1500); assert.equal(w.money, cash);
  assert.ok(w.cables.filter(c => c.over).length > 240, String(w.cables.filter(c => c.over).length)); square(w); tick(w, 0.1, () => {}); assert.equal(w.machines.filter(m => m.s?.on).length, ran);
  const again = readWorld(JSON.stringify(w)); assert.deepEqual(again.trays, w.trays); assert.deepEqual(again.cables, w.cables);
  const rack = w.machines.filter(m => m.slots).at(-1)!; go(w, { c: 'copy', id: rack.id, x: rack.x + 1.25, z: rack.z, r: 0 }); assert.ok(w.cables.at(-1)!.over); go(w, { c: 'sell', id: w.machines.at(-1)!.id });
  go(w, { c: 'over', on: false }); assert.equal(JSON.stringify(w.cables), plain);
});
test('a save from before the trays loads with every cable in place, and broken trays are dropped', () => {
  const old = JSON.parse(JSON.stringify(exampleWorld())), cables = JSON.stringify(old.cables); delete old.trays; const w = readWorld(JSON.stringify(old)); assert.deepEqual(w.trays, []); assert.equal(JSON.stringify(w.cables), cables);
  const t = { id: 1, a: [0, 0], b: [2, 0] }; old.trays = [t, null, { id: 2, a: [0, 0], b: [2, 2] }, { id: 3, a: [0], b: [2, 0] }, { id: 4, a: [0.3, 0], b: [2, 0] }]; assert.deepEqual(readWorld(JSON.stringify(old)).trays, [t]);
});
test('friends see new and removed trays, and trays stay after moving to a bigger place', () => {
  const { w } = hall(), d = new Differ(), copy = newWorld('C'); applyPatch(copy, JSON.parse(JSON.stringify(d.patch(w)))); tray(w, -5, 0, 5, 0); tray(w, 0, 0, 0, 4); applyPatch(copy, JSON.parse(JSON.stringify(d.patch(w)))); assert.deepEqual(copy.trays, w.trays);
  go(w, { c: 'untray', id: w.trays[0].id }); applyPatch(copy, JSON.parse(JSON.stringify(d.patch(w)))); assert.deepEqual(copy.trays, w.trays); w.level = 10; w.money = 1e8; go(w, { c: 'expand' }); assert.equal(w.trays.length, 1);
});
test('the core does not fit under a tray, and no tray goes through it', () => {
  const w = newWorld('T'); w.level = 12; w.location = 3; w.money = 1e9; tray(w, -5, 0, 5, 0); assert.throws(() => put(w, 'core', 0, 1), Refused); put(w, 'core', 0, 8); assert.throws(() => tray(w, -5, 8, 5, 8), Refused); put(w, 'rack1', 0, 0);
});
test('cables from a tray end on the roof of every rack, whichever way it faces', () => {
  for (const { id } of DEFS.filter(d => d.role === 'rack')) for (const r of [0, 1, 2, 3]) for (const kind of ['power', 'coolant', 'network'] as const) {
    const p = dropPos({ kind: id, x: 3, z: 4, r }, kind, 0); assert.ok(p.y >= RACK_TOP && p.y < RACK_TOP + 0.06, id); assert.ok(Math.abs(p.x - 3) < 0.36 && Math.abs(p.z - 4) < 0.36);
  }
});
