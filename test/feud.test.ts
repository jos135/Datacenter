import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readWorld } from '../server/saves.ts';
import { PLACES } from '../shared/catalog.ts';
import { apply, Refused } from '../shared/commands.ts';
import { Differ, applyPatch } from '../shared/diff.ts';
import { exampleWorld } from '../shared/example.ts';
import { BEAT, CYCLE, HATCH, HOST, loudness, newFeud, party, PARTY, pushBack, RADIO, START, THEIRS } from '../shared/feud.ts';
import { newWorld, tick } from '../shared/sim.ts';
import type { Command, Player, World } from '../shared/types.ts';

const who = (name: string, x = 4, z = 0): Player => ({ id: name, name, color: '#ffffff', face: 0, x, z, yaw: 0, pitch: 0, coffee: 0 }), ann = who('Ann'), bob = who('Bob');
const go = (w: World, c: Command, me = ann) => apply(w, me, c, () => {});
const run = (w: World, s: number) => { const said: string[] = []; for (let i = 0; i < s * 10; i++) tick(w, 0.1, e => said.push(e.text)); return said; };
/** A company at level 3, a few seconds into a party. */
function street() { const w = newWorld('T', 5); w.level = 3; w.money = 1e6; w.nextFault = w.nextCrisis = w.nextSurprise = w.nextRegular = 1e9; w.clock = START + 5; return w; }

test('parties start and stop with the clock, and the hatch fits in every wall', () => {
  assert.equal(party(0), -1); assert.equal(party(START), 0); assert.equal(party(START + PARTY + 1), -1); assert.equal(party(START + CYCLE), 0);
  HATCH.forEach((h, i) => assert.ok(h.z + h.w / 2 < PLACES[i].d / 2 - 0.3 && h.high < PLACES[i].h));
  const w = newWorld('T'); w.level = 2; const said = run(w, 10); assert.equal(said.filter(t => t.includes('Vadim')).length, 1); assert.equal(loudness(w), 1);
});
test('the right number of knocks ends the party, a wrong number makes it louder, and silence changes nothing', () => {
  const w = street(); go(w, { c: 'knock' }); const a = w.feud.answer!; assert.ok(a.n >= 2 && a.n <= 5); assert.equal(loudness(w), 0);
  go(w, { c: 'knock' }); assert.equal(w.feud.answer!.got, 0, 'they are still knocking'); run(w, 3); for (let i = 0; i < a.n; i++) go(w, { c: 'knock' }, i % 2 ? bob : ann); run(w, 2);
  assert.equal(w.feud.answer, null); assert.equal(loudness(w), 0); assert.equal(w.feud.calmed, 1); assert.ok(w.crew.every(q => q.helped === 1) && w.crew.length === 2);
  run(w, PARTY + 100); assert.equal(loudness(w), 1, 'the next party is normal again');
  go(w, { c: 'knock' }); run(w, 3); const n = w.feud.answer!.n; for (let i = 0; i <= n; i++) go(w, { c: 'knock' }); run(w, 0.2); assert.equal(loudness(w), 2);
  go(w, { c: 'knock' }); run(w, 12); assert.equal(w.feud.answer, null); assert.equal(loudness(w), 2);
  assert.throws(() => go(w, { c: 'knock' }, who('Far', -4)), Refused); w.level = 1; assert.throws(() => go(w, { c: 'knock' }), Refused);
});
test('hosting their radio takes a small part, never from rental, and leads to friends who bring customers', () => {
  const w = exampleWorld(); Object.assign(w, { nextFault: 1e9, nextCrisis: 1e9, nextSurprise: 1e9, nextRegular: 1e9 }); w.projects.length = 1; w.projects[0].work = 1e12; w.projects[0].done = 0; const twin = structuredClone(w); go(w, { c: 'host', on: true }); run(w, 5); run(twin, 5);
  const p = w.projects[0], q = twin.projects[0], ratio = p.done / q.done; assert.ok(ratio < 1 && ratio > 1 - HOST - 0.001, String(ratio));
  assert.equal(w.products[0].income, twin.products[0].income); w.feud.mood = 99.99; const said = run(w, 1); assert.ok(w.feud.friends); assert.ok(said.some(t => t.includes('Peace'))); assert.ok(w.hats.includes('fur')); run(twin, 1); run(w, 0.1); run(twin, 0.1);
  assert.ok(Math.abs(w.products[0].income / twin.products[0].income - 1 - RADIO) < 0.001); go(w, { c: 'ask', v: 0 }); assert.equal(w.feud.wish, 0); assert.throws(() => go(twin, { c: 'ask', v: 0 }), Refused); assert.throws(() => go(twin, { c: 'hat', id: 'fur' }), Refused);
});
/** Plays a whole battle. Every player hits each beat with this quality. */
function fight(w: World, team: Player[], q: number) { go(w, { c: 'battle' }); for (let t = 0; w.feud.duel && t < 100; t++) { for (const p of team) go(w, { c: 'bass', q }, p); run(w, BEAT); } assert.equal(w.feud.duel, null); }
test('a bass battle is won on the beat, pays once, and losing costs nothing', () => {
  const w = street(); assert.throws(() => go(w, { c: 'battle' }), Refused); go(w, { c: 'place', kind: 'speak1', x: 2, z: 0, r: 0 }); w.machines[0].x = 2;
  let cash = w.money; fight(w, [ann], 2); assert.equal(w.feud.wins, 1); assert.ok(w.money > cash); assert.throws(() => go(w, { c: 'battle' }), Refused);
  w.feud.next = 0; cash = w.money; fight(w, [ann], 0); assert.equal(w.feud.wins, 1); assert.ok(w.money >= cash); w.feud.next = 0; fight(w, [], 0); assert.equal(w.feud.wins, 1);
  // Pressing faster than the beat does not help, and a second player always does.
  w.feud.next = 0; go(w, { c: 'battle' }); for (let i = 0; i < 50; i++) go(w, { c: 'bass', q: 2 }); assert.ok(w.feud.duel!.push < 54); const one = w.feud.duel!.push; go(w, { c: 'bass', q: 2 }, bob); assert.ok(w.feud.duel!.push > one); assert.throws(() => go(w, { c: 'bass', q: 2 }, who('Far', -4)), Refused);
});
test('every set of the neighbours can be beaten by one player with the best speaker of that time', () => {
  const w = street(); go(w, { c: 'place', kind: 'speak1', x: 2, z: 0, r: 0 });
  THEIRS.forEach((_, i) => { w.machines[0].kind = i < 2 ? 'speak1' : i < 4 ? 'speak2' : 'speak3'; w.feud.next = 0; assert.ok(pushBack(w) < 3.2 / BEAT - 0.5, `round ${i}`); fight(w, [ann], 2); assert.equal(w.feud.wins, i + 1); }); assert.ok(w.hats.includes('gold'));
});
test('old saves get the neighbours, a save in the middle of a battle opens calmly, and friends see every change', () => {
  const old = JSON.parse(JSON.stringify(exampleWorld())); delete old.feud; const w = readWorld(JSON.stringify(old)); assert.deepEqual(w.feud, newFeud()); assert.equal(w.money, old.money); run(w, 5);
  const s = street(); go(s, { c: 'place', kind: 'speak1', x: 2, z: 0, r: 0 }); go(s, { c: 'battle' }); s.feud.wins = 2; const back = readWorld(JSON.stringify(s)); assert.equal(back.feud.duel, null); assert.equal(back.feud.wins, 2);
  const d = new Differ(); d.patch(s); const copy = structuredClone(s); go(s, { c: 'bass', q: 2 }); applyPatch(copy, d.patch(s)!); assert.deepEqual(copy.feud, s.feud);
});
