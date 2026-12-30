import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEF, size } from '../shared/catalog.ts';
import { exampleWorld } from '../shared/example.ts';
import { tick } from '../shared/sim.ts';
import type { World } from '../shared/types.ts';

const quiet = (w: World) => { w.nextFault = w.nextCrisis = w.nextSurprise = w.nextRegular = 1e9; w.regulars = []; return w; };
const inMachine = (w: World, x: number, z: number, low = 0) => w.machines.find(m => { const d = DEF[m.kind], [sx, sz] = size(d, m.r); return d.solid && d.h > low && Math.abs(x - m.x) < sx / 2 && Math.abs(z - m.z) < sz / 2; });

for (const role of ['technician', 'drone'] as const) test(`a ${role} walks every metre to a far rack, around the machines, and back`, () => {
  const w = quiet(exampleWorld()); w.machines = w.machines.filter(m => !m.worker || m.worker.role === role); tick(w, 0.1, () => {});
  const homes = w.machines.filter(m => m.worker), far = w.machines.filter(m => m.slots).sort((a, b) => Math.hypot(b.x - homes[0].x, b.z - homes[0].z) - Math.hypot(a.x - homes[0].x, a.z - homes[0].z))[0];
  const start = w.helpers.map(h => [h.x, h.z]); far.fault = { type: 'card', step: 0, age: 0 };
  const top = (role === 'drone' ? 4.5 : 1.9) * (w.perks.includes('robots') ? 2 : 1) * 0.1 + 0.01; let walked = 0, slowest = 0;
  const go = () => { const was = w.helpers.map(h => [h.x, h.z]); tick(w, 0.1, () => {}); w.helpers.forEach((h, i) => {
    const d = Math.hypot(h.x - was[i][0], h.z - was[i][1]); slowest = Math.max(slowest, d); walked += d; assert.ok(d <= top, `jumped ${d} m`);
    const hit = inMachine(w, h.x, h.z, role === 'drone' ? 1.6 : 0); assert.ok(!hit, `went through a ${hit?.kind} at ${h.x}, ${h.z}`); }); };
  let s = 0; while (far.fault && s < 120) { go(); s += 0.1; } assert.ok(!far.fault, 'not repaired'); assert.ok(walked > 12, String(walked)); assert.ok(slowest > 0.1);
  for (let i = 0; i < 900; i++) go(); assert.deepEqual(w.helpers.map(h => [h.x, h.z]), start); assert.ok(w.helpers.every(h => h.job === null && !h.way?.length));
});

test('the closest technician goes, and a machine placed in the way does not stop the walk', () => {
  const w = quiet(exampleWorld()); w.machines = w.machines.filter(m => m.worker?.role !== 'drone'); w.perks = []; tick(w, 0.1, () => {});
  const rack = w.machines.filter(m => m.slots).at(-1)!; rack.fault = { type: 'card', step: 0, age: 60 }; tick(w, 0.1, () => {});
  const h = w.helpers.find(q => q.job === rack.id)!, d = (q: typeof h) => Math.hypot(q.x - rack.x, q.z - rack.z); assert.ok(w.helpers.every(q => d(q) >= d(h) - 0.3));
  for (let i = 0; i < 10; i++) tick(w, 0.1, () => {});
  // Boxed in on all sides: it squeezes out and still gets there.
  for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) w.machines.push({ id: w.nextId++, kind: 'rack1', x: h.x + x, z: h.z + z, r: 0, slots: Array(8).fill(null) });
  for (let i = 0; i < 900 && rack.fault; i++) tick(w, 0.1, () => {}); assert.ok(!rack.fault);
});
