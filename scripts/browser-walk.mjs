// Watches a technician and a drone walk to a broken rack on screen. Run "npm run build" first.
import assert from 'node:assert/strict';
import { finish, look, step, together, until } from './play.mjs';
import { exampleWorld } from '../shared/example.ts';

const { a, room } = await together(), w = room.world, full = exampleWorld();
const calm = { nextCrisis: 9999, nextFault: 9999, nextSurprise: 9999, nextRegular: 9999 };
Object.assign(w, { machines: full.machines, cables: full.cables, location: 3, level: 9, nextId: full.nextId, money: 9e7, ...calm });
await until(a, () => window.g2g.game.world.level === 9 && window.g2g.game.world.helpers.length > 2); await a.waitForTimeout(1500);
/** Breaks the far rack and follows everything the browser draws until it is repaired. */
async function watch(role) {
  const home = w.machines.find(m => m.worker?.role === role), rack = w.machines.filter(m => m.slots).sort((p, q) => Math.hypot(q.x - home.x, q.z - home.z) - Math.hypot(p.x - home.x, p.z - home.z))[0];
  for (const m of w.machines) if (m.worker && m.worker.role !== role) delete m.worker;
  rack.fault = { type: 'card', step: 0, age: 60 }; await until(a, id => window.g2g.game.world.helpers.some(h => h.job === id), rack.id);
  const id = w.helpers.find(h => h.job === rack.id).id, h0 = w.helpers.find(h => h.id === id); await look(a, h0.x + 1, h0.z + 4, h0.x + 2, 0.8, h0.z);
  const shot = a.screenshot({ path: `shots/walk-${role}.png` });
  const seen = await a.evaluate(([id, rack]) => new Promise(done => {
    const view = window.g2g.view, out = { far: 0, fastest: 0, frames: 0, still: 0 }; let last, at = performance.now(); const t0 = at;
    const frame = () => {
      const q = view.walkers.get(`h${id}`), now = performance.now();
      if (last) { const d = Math.hypot(q.root.position.x - last[0], q.root.position.z - last[1]), dt = (now - at) / 1000; out.far += d; out.frames++; if (dt > 0.02) out.fastest = Math.max(out.fastest, d / dt); if (d < 1e-4) out.still++; }
      last = [q.root.position.x, q.root.position.z]; at = now;
      if (!window.g2g.game.world.machines.find(m => m.id === rack).fault || now - t0 > 45000) done(out); else requestAnimationFrame(frame);
    }; frame();
  }), [id, rack.id]); await shot;
  console.log(role, seen); assert.ok(!rack.fault, 'repaired'); assert.ok(seen.far > 8, `only ${seen.far} m were seen`); return seen;
}
const tech = await watch('technician'); assert.ok(tech.fastest < 8, `${tech.fastest} m/s`); step('a technician walked to the rack');
for (const m of full.machines) if (m.kind === 'dock') m.worker = { role: 'drone', name: 'Buzz' };
await a.waitForTimeout(1200); const fly = await watch('drone'); assert.ok(fly.fastest < 18, `${fly.fastest} m/s`); step('a drone flew to the rack');
await finish();
