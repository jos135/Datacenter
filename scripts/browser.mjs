// Plays the built game in real browsers: two friends on one server, using keys and clicks.
// Needs Playwright. Run "npm run build" first, then: node scripts/browser.mjs
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../server/app.ts';
const { chromium } = createRequire(import.meta.url)('playwright');

mkdirSync('shots', { recursive: true });
const app = start(0, '127.0.0.1', { page: 'dist/index.html', saves: mkdtempSync(join(tmpdir(), 'g2g-')), code: 'TESTCODE' });
await new Promise(r => app.http.on('listening', r));
const url = `http://127.0.0.1:${app.http.address().port}/`, browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), problems = [];
async function open(name) {
  const ctx = await browser.newContext({ viewport: { width: 720, height: 460 } }), p = await ctx.newPage(); p.setDefaultTimeout(15000);
  await p.addInitScript(() => { localStorage.setItem('g2g-quality', 'low'); localStorage.setItem('g2g-scale', '0.3'); });
  p.on('pageerror', e => problems.push(`${name}: ${e.message}`)); p.on('console', m => m.type() === 'error' && problems.push(`${name}: ${m.text()}`));
  await p.goto(url); await p.waitForSelector('#code'); await p.fill('#who', name); await p.fill('#code', 'testcode'); await p.click('[data-s=enter]'); await p.waitForSelector('#cname');
  return p;
}
const world = p => p.evaluate(() => window.g2g.game.world), until = (p, f, a) => p.waitForFunction(f, a, { timeout: 9000, polling: 100 });
/** Stands at a spot and looks at a point, then waits until the game has seen it. */
const look = async (p, x, z, tx, ty, tz) => { await p.evaluate(([x, z, tx, ty, tz]) => { const c = window.g2g.controls; c.pos.x = x; c.pos.z = z; c.yaw = Math.atan2(-(tx - x), -(tz - z)); c.pitch = Math.atan2(ty - 1.55, Math.hypot(tx - x, tz - z)); }, [x, z, tx, ty, tz]); await p.waitForTimeout(450); };
const step = t => console.log('ok', t);
process.on('uncaughtException', async e => { console.log(e.message.slice(0, 900), e.stack.split('\n').filter(l => l.includes('browser.mjs')).slice(0, 3).join('\n'), problems.slice(0, 5)); process.exit(1); });

const a = await open('Ann'); await a.fill('#cname', 'Browser Test'); await a.click('[data-s=create]'); await until(a, () => window.g2g.game.world);
const b = await open('Bob'); await b.click('[data-s=join]'); await until(b, () => window.g2g.game.players.length === 2); step('two friends are in one company');

async function place(p, group, item, x, z) {
  await p.keyboard.press('b'); await p.click(`[data-do=shop][data-a="${group}"]`); await p.click(`[data-do=place][data-a="${item}"]`);
  await look(p, x, z + 2.4, x, 0, z); const n = (await world(p)).machines.length; await p.evaluate(() => { window.g2g.controls.placing.r = 0; }); await p.waitForTimeout(300); await p.mouse.click(360, 230);
  await until(p, n => window.g2g.game.world.machines.length > n, n); await p.keyboard.press('x'); await p.waitForTimeout(150);
}
await place(a, 'Racks', 'rack1', 0, -2.5); await place(b, 'Power', 'gen1', 2.5, -2.5); await place(a, 'Cooling', 'cool1', 1.25, -2.5); await place(b, 'Network', 'net1', -1.25, -2.5); step('machines placed from the shop by both');
await look(a, 0, -0.6, 0, 1.2, -2.2); await a.keyboard.press('e'); await a.click('button:has-text("Fill empty bays")'); await until(a, () => window.g2g.game.world.machines[0].slots.filter(Boolean).length >= 7); await a.screenshot({ path: 'shots/rack-panel.png' }); await a.keyboard.press('Escape'); step('rack filled with parts');
const wire = async (p, key, from, to) => { const m = (await world(p)).machines, f = m.find(q => q.kind === from), t = m.find(q => q.kind === to), n = (await world(p)).cables.filter(c => c.b !== null).length; await look(p, f.x, f.z + 2, f.x, 0.7, f.z); await p.keyboard.down('c'); if (key === 'tap') await p.keyboard.up('c'); await until(p, () => window.g2g.game.world.cables.some(c => c.holder === window.g2g.game.you)); await look(p, t.x, t.z + 2, t.x, 0.9, t.z); if (key === 'tap') await p.keyboard.press('c'); else await p.keyboard.up('c'); await until(p, n => window.g2g.game.world.cables.filter(c => c.b !== null).length > n, n); };
const mine = kind => until(a, kind => window.g2g.game.world.cables.find(c => c.holder === window.g2g.game.you)?.kind === kind, kind);
await look(a, 0, -0.5, 0, 0.9, -2.5); for (const kind of ['power', 'coolant', 'network', 'power']) { await a.keyboard.press('c'); await mine(kind); } await a.keyboard.press('x'); await mine(undefined); step('C switches between the three cables of a rack');
await wire(a, 'tap', 'gen1', 'rack1'); await wire(b, 'hold', 'cool1', 'rack1');
// Ann lays half of the network cable, Bob picks it up and finishes it.
await look(a, -1.25, -0.5, -1.25, 0.7, -2.5); await a.keyboard.press('c'); await until(a, () => window.g2g.game.world.cables.some(c => c.holder)); await look(a, -1, 0.8, -1, 0, -1); await a.keyboard.press('c'); await until(a, () => window.g2g.game.world.cables.at(-1).pts.length === 1); await a.keyboard.press('x'); await until(b, () => window.g2g.game.world.cables.at(-1).holder === null);
const end = (await world(b)).cables.at(-1).pts[0]; await look(b, end[0], end[1] + 1.4, end[0], 0, end[1]); await b.keyboard.press('c'); await until(b, () => window.g2g.game.world.cables.at(-1).holder === window.g2g.game.you); await look(b, 0, -0.5, 0, 0.9, -2.5); await b.keyboard.press('c'); await until(b, () => window.g2g.game.world.compute > 0); step('cables laid together, the rack runs');
await a.keyboard.press('Tab'); await a.click('[data-do=tab][data-a=products]'); const mix = i => a.locator('[data-do=mix]').nth(i).click(); await mix(0); await mix(4); await mix(3); await mix(3);
const named = () => a.inputValue('#pname'), first = await named(); await a.click('[data-do=rename]'); const second = await named(); if (!first || !second || first === second) throw Error('no new name'); await a.click('[data-do=kind][data-a=saas]'); if ((await named()) === second) throw Error('the name did not follow the genre'); await a.click('[data-do=kind][data-a=game]'); step(`names suggested: ${first}, ${second}`); await a.fill('#pname', 'Turnip Tales'); await a.screenshot({ path: 'shots/products.png' }); await a.click('[data-do=develop]'); await until(b, () => window.g2g.game.world.projects[0]?.name === 'Turnip Tales'); await until(b, () => window.g2g.game.world.level === 2); await a.keyboard.press('Escape'); step('product started, level 2 reached');
await b.keyboard.press('Enter'); await b.fill('#chattext', 'hello <b>team</b>'); await b.keyboard.press('Enter'); await until(a, () => document.querySelector('#chatlog').textContent.includes('hello <b>team</b>')); await look(b, 0.5, 1, 0, 1, -2.5); await b.keyboard.press('f'); await until(a, () => document.querySelector('.tag.mark')); step('chat and pointing work');
await look(a, 2.2, 1.6, 0, 1, -1.4); await look(b, -0.6, -0.4, 0.2, 1, -2.5); await a.waitForTimeout(700); await a.screenshot({ path: 'shots/together.png' }); if (await a.evaluate(() => window.g2g.game.world.level === 2 && !document.querySelector('#party').hidden && !document.querySelector('#party').textContent.includes('Level 2'))) throw Error('wrong level announced');
// Break the generator and repair it by holding E.
const room = [...app.rooms.values()][0]; room.world.machines.find(m => m.kind === 'gen1').fault = { type: 'fuse', step: 0, age: 0 }; await until(b, () => window.g2g.game.world.compute === 0); await look(b, 2.5, -0.7, 2.5, 0.7, -2.5); await b.keyboard.down('e'); await until(b, () => window.g2g.game.world.compute > 0); await b.keyboard.up('e'); assert.equal((await world(a)).counts.repairs, 1); step('fault repaired by holding E');
// Moving to a new location keeps everything.
room.world.level = 4; room.world.money = 40000; const before = (await world(a)).machines.map(m => [m.id, m.x, m.z, m.slots]); await until(a, () => window.g2g.game.world.level === 4); await a.keyboard.press('Tab'); await a.click('[data-do=tab][data-a=places]'); await a.click('button:has-text("Move in")'); await until(b, () => window.g2g.game.world.location === 1); assert.deepEqual((await world(b)).machines.map(m => [m.id, m.x, m.z, m.slots]), before); step('moved to the warehouse with everything');
// A dropped connection repairs itself.
await b.evaluate(() => window.g2g.game.link.ws.close()); await until(b, () => window.g2g.game.link.ws.readyState === 1 && window.g2g.game.players.length === 2); step('joins again after a lost connection');
await a.keyboard.press('Escape'); await a.keyboard.press('Escape'); await a.waitForTimeout(300);
console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'no browser errors');
await browser.close(); await app.stop(); process.exit(problems.length ? 1 : 0);
