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
await a.keyboard.press('Escape');
// A customer, a viral hit and a copycat.
Object.assign(room.world, { level: 5, crisis: null, nextSurprise: 999, nextCrisis: 999, deals: [{ id: 7001, client: 'Pickle Airlines', type: 'update', target: 1, reward: 1234, left: 90, done: 0, on: false }], products: [['Cloudy Buddy', { viral: 60 }], ['Puddle Radar', { copy: { by: 2, left: 90 } }]].map(([name, x], i) => ({ id: 7100 + i, kind: 'app', genre: 'weather', audience: 1, price: 1, scope: 0, mix: [4, 5, 1], name, score: 88, review: 'Nice.', peak: 900, age: 60, version: 1, income: 0, ...x })) });
await until(a, () => window.g2g.game.world.level === 5); await a.keyboard.press('Tab'); await a.click('[data-do=tab][data-a=market]'); await a.click('button:has-text("Accept")'); await until(b, () => document.querySelector('#goals').textContent.includes('Pickle Airlines')); await a.screenshot({ path: 'shots/market.png' });
assert.match(await b.textContent('#work'), /Viral.*Copied, update!/s); const shown = await a.textContent('#panel'); assert.match(shown, /You are number/); step('customer accepted, viral and copied products are shown');
startCrisis(room.world, 'hack', 2, () => {}); await until(b, () => window.g2g.game.world.crisis); const s = (await world(b)).crisis.spots[0]; await look(b, s.x - 1.1, s.z + 0.9, s.x, 0.7, s.z); await b.screenshot({ path: 'shots/hack.png' });
room.world.research.points = 30; await until(a, () => window.g2g.game.world.research.points === 30); await a.click('[data-do=tab][data-a=ideas]'); await a.click('.perks button >> nth=0'); await a.click('.tree button >> nth=0'); await until(b, () => window.g2g.game.world.perks.length === 1 && window.g2g.game.world.research.done.length === 1); step('a perk and a research topic were chosen');
await a.click('[data-do=tab][data-a=products]'); await a.click('button.plain >> nth=0'); await a.waitForSelector('text=The Daily Byte'); step('the store page opens from a logo');
await a.keyboard.press('Escape'); room.world.money = 9e5; room.world.crisis = null; room.world.clock = 720 * 0.75; await until(a, () => window.g2g.game.world.money > 8e5);
await a.keyboard.press('Tab'); await a.click('[data-do=tab][data-a=team]'); await a.click('text=Open the wardrobe'); await a.click('.item:has-text("Wizard hat") button'); await until(b, () => window.g2g.game.players.some(p => p.hat === 'wizard')); await a.screenshot({ path: 'shots/wardrobe.png' }); await a.keyboard.press('Escape'); step('a hat is bought and the friend sees it');
await look(a, 0, 1.2, 0, 1, -2); await look(b, 0.9, 1.2, 0, 1.1, 1.2); await a.keyboard.press('v'); await a.keyboard.press('Digit5'); await until(b, () => [...window.g2g.view.walkers.values()].some(q => q.emote === 'dance')); await b.waitForTimeout(400); await b.screenshot({ path: 'shots/dance.png' }); await a.screenshot({ path: 'shots/self.png' }); await a.keyboard.press('v'); step('dancing shows on the other screen');
// Jumping: Bob sees Ann go up, and she comes down again. Then a rocket launch, seen from orbit.
await look(a, 0, 1.2, 0, 1, -2); await a.keyboard.press('Space', { delay: 120 }); await until(b, () => window.g2g.game.players.some(p => p.name === 'Ann' && p.y > 0.3)); await until(a, () => window.g2g.controls.height === 0); await a.evaluate(() => { window.g2g.controls.keys.clear(); }); step('jumping shows on the other screen');
Object.assign(room.world, { level: 14, crisis: null, nextCrisis: 999 }); Object.assign(room.world.swarm, { sats: 200, flights: 4, ready: 2, count: 0 }); await until(a, () => window.g2g.game.world.swarm.sats === 200); await a.keyboard.press('o'); await a.click('text=Start the countdown'); await until(b, () => window.g2g.game.world.swarm.count > 0); room.world.swarm.count = 0.5;
await until(a, () => window.g2g.game.world.swarm.sats === 260); await a.waitForTimeout(1500); await a.screenshot({ path: 'shots/orbit.png' }); await a.keyboard.press('o'); await until(a, () => !window.g2g.view.orbiting); step('satellites launched and seen from orbit');
// The start screen opens the example without touching the own company.
const solo = await a.context().browser().newContext({ viewport: { width: 1100, height: 700 } }), e = await solo.newPage(); await e.addInitScript(() => localStorage.setItem('g2g-scale', '0.25')); await e.goto(a.url()); await e.waitForSelector('[data-s=example]'); await e.screenshot({ path: 'shots/start.png' }); 
// A new player: settings are kept, a name comes first, and Escape opens the menu while playing.
await e.click('[data-s=page][data-a=settings]'); await e.locator('[data-pref=mouse]').fill('150'); await e.locator('[data-pref=fov]').fill('80'); await e.click('[data-set=fps][data-v=""]'); await e.screenshot({ path: 'shots/settings.png' }); await e.keyboard.press('Escape');
await e.click('[data-s=page][data-a=controls]'); await e.screenshot({ path: 'shots/controls.png' }); await e.click('text=Back'); await e.click('[data-s=example]'); await e.fill('#who', 'Eve'); await e.click('[data-s=named]');
await e.waitForFunction(() => window.g2g.game.world?.machines.filter(m => m.slots && m.s?.on).length === 80, null, { timeout: 20000 }); assert.deepEqual(await e.evaluate(() => [window.g2g.view.camera.fov, document.querySelector('#fps').hidden, JSON.parse(localStorage.getItem('g2g-prefs')).mouse]), [80, true, 150]);
await e.evaluate(() => document.exitPointerLock()); await e.waitForTimeout(500); if (!(await e.locator('[data-do=menuTab]').count())) await e.keyboard.press('Escape'); await e.click('[data-do=menuTab][data-a=settings]'); await e.locator('[data-pref=sound]').fill('40'); await e.screenshot({ path: 'shots/menu.png' }); await e.keyboard.press('Escape'); await e.waitForFunction(() => document.querySelector('#panel').hidden); step('the menu and settings work, also while playing');
assert.equal(await e.evaluate(() => localStorage.getItem('g2g-solo')), null); await solo.close(); step('the example campus opens');
await finish();
