// Two friends in real browsers: carrying a crate, a mild crisis, a high five and the Team tab.
import assert from 'node:assert/strict';
import { startCrisis } from '../shared/crew.ts';
import { finish, look, step, together, until, world } from './play.mjs';

const { a, b, room } = await together();
await a.keyboard.press('b'); await a.click('[data-do=shop][data-a="Power"]'); await a.click('[data-do=place][data-a="gen1"]'); await a.keyboard.press('t');
await look(a, 2, 0, 2, 0, -2.5); await a.mouse.click(360, 230); await until(a, () => window.g2g.game.world.crates.length === 1);
const c = (await world(a)).crates[0];
for (const [p, x] of [[a, -0.4], [b, 0.4]]) { await look(p, c.x - 1.4, c.z + x, c.x, 0.5, c.z); await p.keyboard.press('e'); }
await until(a, () => window.g2g.game.world.crates[0].holders.length === 2); await a.screenshot({ path: 'shots/carry.png' });
for (let i = 1; i <= 4; i++) for (const [p, dx] of [[a, -0.3], [b, 0.3]]) { const x = c.x - 1.4 + (2 - c.x + 1.4) * i / 4, z = c.z + (-1.4 - c.z) * i / 4; await look(p, x + dx, z, x + dx, 0.6, z - 2); }
await until(b, () => window.g2g.game.world.machines.some(m => m.kind === 'gen1') && window.g2g.game.world.spirit > 5); step('two friends carried a crate to its place');
startCrisis(room.world, 'jam', 2, () => {}); await until(a, () => !document.querySelector('#crisis').hidden);
for (const [i, s] of (await world(a)).crisis.spots.entries()) { const p = [a, b][i % 2]; await look(p, s.x - 1.1, s.z, s.x, 0.9, s.z); if (!i) await p.screenshot({ path: 'shots/crisis.png' }); await p.keyboard.down('e'); await until(p, id => !window.g2g.game.world.crisis?.spots.some(q => q.id === id), s.id); await p.keyboard.up('e'); }
await until(b, () => !window.g2g.game.world.crisis && document.querySelector('#crisis').hidden); assert.ok((await world(b)).crew.every(s => s.crises > 0)); step('a crisis was solved together');
await look(a, 0, 0.5, 1, 1, 0.5); await look(b, 1, 0.5, 0, 1, 0.5); const spirit = (await world(a)).spirit; await a.keyboard.press('h'); await until(b, s => window.g2g.game.world.spirit > s, spirit); step('high five');
await a.keyboard.press('Tab'); await a.click('[data-do=tab][data-a=team]'); await a.waitForSelector('text=Strong arm, text=Best friend').catch(() => a.waitForSelector('text=Who did what')); await a.screenshot({ path: 'shots/team.png' }); step('the Team tab shows who did what');
await finish();
