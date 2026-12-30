// Opens a rack in windows of many sizes and measures whether you have to scroll. Run "npm run build" first.
import assert from 'node:assert/strict';
import { app, finish, open, step, until } from './play.mjs';

const a = await open('Ann'); await a.fill('#cname', 'Rack Test'); await a.click('[data-s=create]'); await until(a, () => window.g2g.game.world);
const world = [...app.rooms.values()][0].world;
const measure = () => a.evaluate(() => {
  const s = document.querySelector('#panel .sheet'), m = s.querySelector('main'), r = s.getBoundingClientRect(), c = s.querySelector('[data-do=close]').getBoundingClientRect();
  return { hidden: m.scrollHeight - m.clientHeight, side: m.scrollWidth - m.clientWidth, scale: +(getComputedStyle(s).zoom || 1), w: Math.round(r.width), h: Math.round(r.height), inside: r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && c.right <= innerWidth };
});
// [width, height, may still scroll]
const sizes = [[2560, 1440], [1920, 1080], [1536, 730], [1366, 768], [1366, 650], [1024, 600], [720, 460, true]];
await a.evaluate(() => window.g2g.cmd({ c: 'place', kind: 'rack1', x: 0, z: -2.5, r: 0 })); await until(a, () => window.g2g.game.world.machines.length === 1);
const id = world.machines[0].id, bad = [];
for (const busy of [false, true]) {
  if (busy) { Object.assign(world, { level: 11, money: 1e6 }); Object.assign(world.machines[0], { kind: 'rack5', slots: ['g3', 'g3', 'g3', 'g3', 'c2', 'r2', 'd2', 'p3'], fault: { type: 'card', step: 0, age: 0 } }); await until(a, () => window.g2g.game.world.level === 11 && window.g2g.game.world.machines[0].fault); }
  for (const [width, height, scroll] of sizes) {
    await a.setViewportSize({ width, height }); await a.evaluate(id => window.g2g.ui.open('machine', id), id); await a.waitForTimeout(150);
    for (const bay of [0, 7]) {
      await a.locator('[data-do=bay]').nth(bay).click(); await a.waitForTimeout(80); const m = await measure();
      if (!m.inside || m.side > 0 || (m.hidden > 0 && !scroll)) bad.push(`${width}x${height} ${busy ? 'busy' : 'new'} bay ${bay}`);
      console.log(`${width}x${height} ${busy ? 'busy' : 'new '} bay ${bay}: ${m.hidden} px to scroll, scale ${m.scale.toFixed(2)}, panel ${m.w}x${m.h}`);
    }
    if (busy) await a.screenshot({ path: `shots/rack-${width}x${height}.png` });
  }
}
// A window that changes while the rack is open, there and back.
await a.setViewportSize({ width: 1366, height: 650 }); await a.waitForTimeout(150); const small = await measure();
await a.setViewportSize({ width: 1920, height: 1080 }); await a.waitForTimeout(150); const large = await measure();
if (!(large.scale > small.scale) || small.hidden > 0 || large.hidden > 0) bad.push('resizing an open rack');
assert.deepEqual(bad, []); step('a rack fits every normal window without scrolling');
await finish();
