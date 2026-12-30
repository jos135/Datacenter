// Copies a rack, divides racks, signs a regular customer and looks at the achievements. Run "npm run build" first.
import assert from 'node:assert/strict';
import { finish, look, step, together, until, world } from './play.mjs';
import { exampleWorld } from '../shared/example.ts';

const { a, b, room } = await together(), w = room.world, full = exampleWorld();
Object.assign(w, { machines: full.machines, cables: full.cables, location: 3, level: 9, nextId: full.nextId, money: 9e7, products: full.products.slice(0, 5), nextCrisis: 9999, nextFault: 9999, nextSurprise: 9999, nextRegular: 9999 });
w.regulars = [{ id: 900001, name: 'City Zoo', need: 9000, terms: null, happy: 50, time: 0 }, { id: 900002, name: 'Big Sock', need: 20000, terms: 1, happy: 100, time: 900, by: 'Bob', more: true }];
await until(a, () => window.g2g.game.world.level === 9 && window.g2g.game.world.awards.length > 2);
for (const p of [a, b]) await p.setViewportSize({ width: 1366, height: 768 }); await a.waitForTimeout(6800);
const rack = w.machines.filter(m => m.slots).at(-1), n = w.machines.length;
await look(a, rack.x, rack.z + 2.6, rack.x, 1.2, rack.z); await until(a, id => window.g2g.controls.aim.machine?.id === id, rack.id); await a.waitForTimeout(200); await a.screenshot({ path: 'shots/copy-prompt.png' });
await a.keyboard.press('k'); await until(a, () => window.g2g.controls.placing?.copy); await look(a, rack.x + 1.25, rack.z + 3.4, rack.x + 1.25, 0, rack.z + 0.02); await a.screenshot({ path: 'shots/copy.png' });
console.log(await a.textContent('#prompt')); await a.mouse.click(683, 384); await until(b, n => window.g2g.game.world.machines.length > n, n);
const copy = (await world(b)).machines.at(-1); assert.deepEqual(copy.slots, rack.slots); await until(b, id => window.g2g.game.world.machines.find(m => m.id === id).s?.on, copy.id); await a.keyboard.press('x'); step('K copied a rack that runs at once, and the friend sees it');
const tab = (p, t) => p.click(`[data-do=tab][data-a="${t}"]`); await a.keyboard.press('Tab'); await tab(a, 'racks'); await a.waitForSelector('.jobs'); await a.screenshot({ path: 'shots/jobs.png' });
const rent = w.machines.filter(m => m.mode === 'rent').length; await a.click('.jobs .row:has-text("Rental") button:has-text("+5")'); await until(b, r => window.g2g.game.world.machines.filter(m => m.mode === 'rent').length === r + 5, rent); step('racks were divided');
await tab(a, 'market'); await a.waitForSelector('text=City Zoo'); await a.screenshot({ path: 'shots/regulars.png' }); await a.click('button:has-text("Business,")'); await until(b, () => window.g2g.game.world.regulars.every(q => q.terms !== null)); step('a regular customer signed');
await tab(a, 'products'); await a.click('.row:has-text("Developers release") button'); await until(b, () => window.g2g.game.world.auto.updates); await a.waitForTimeout(300); await a.screenshot({ path: 'shots/auto.png' }); step('developers release updates');
await tab(a, 'awards'); await a.waitForSelector('text=Better together'); await a.waitForTimeout(300); await a.screenshot({ path: 'shots/awards.png' }); step('achievements are shown');
await finish();
