// Two friends train a model in the AI lab. Run "npm run build" first.
import assert from 'node:assert/strict';
import { finish, step, together, until, world } from './play.mjs';
import { exampleWorld } from '../shared/example.ts';

const { a, b, room } = await together(), w = room.world, full = exampleWorld();
Object.assign(w, { machines: full.machines, cables: full.cables, location: 3, level: 3, nextId: full.nextId, money: 5000, products: full.products.slice(0, 2), nextCrisis: 9999, nextFault: 9999, nextSurprise: 9999 });
await until(a, () => window.g2g.game.world.level === 3); await a.waitForTimeout(300);
for (const p of [a, b]) await p.setViewportSize({ width: 1366, height: 768 });
await a.waitForTimeout(6800); await a.keyboard.press('l'); await a.waitForSelector('.lab'); await a.click('[data-do=lab]:has-text("Image maker")'); await a.screenshot({ path: 'shots/lab-start.png' }); await a.fill('#lname', 'Bob & <b>Ross</b>'); await a.click('button:has-text("Start training")'); step('training started with L and a click');
await until(b, () => window.g2g.game.world.lab.run); w.lab.run.done = w.lab.run.work * 0.13; await until(b, () => window.g2g.game.world.lab.run.ask && document.querySelector('#work').textContent.includes('Press L')); await b.screenshot({ path: 'shots/lab-hud.png' });
// From here only the panels matter. Drawing 80 racks without a graphics card is too slow for the questions, which have a time limit.
for (const p of [a, b]) await p.evaluate(() => { window.g2g.view.render = () => {}; });
await b.keyboard.press('l'); await b.waitForSelector('.answers button'); await b.screenshot({ path: 'shots/lab-ask.png' }); await b.click('[data-do=naming]'); await b.keyboard.type('Van Code 2'); await b.waitForTimeout(1200); assert.equal(await b.inputValue('#mname'), 'Van Code 2'); await b.screenshot({ path: 'shots/lab-name.png' }); await b.keyboard.press('Enter'); await until(a, () => window.g2g.game.world.lab.run.name === 'Van Code 2' && document.querySelector('.named').textContent.includes('Van Code 2')); step('named at the start, renamed by a friend');
await b.keyboard.press('2'); await until(a, () => !window.g2g.game.world.lab.run.ask && window.g2g.game.world.lab.run.by.length === 2); step('a friend answered with a key');
w.lab.run.asked = 4; w.lab.run.done = w.lab.run.work; await until(a, () => window.g2g.game.world.lab.models.length === 1); await a.waitForTimeout(300); const cash = (await world(a)).money;
await a.click('[data-do=labFor]'); await a.waitForSelector('.use button'); await a.screenshot({ path: 'shots/lab-use.png' }); await a.click('.use button >> nth=0'); await until(b, () => window.g2g.game.world.products.some(p => p.model)); step('the model went into a product');
w.lab.models.push({ id: 99999, name: 'Test', type: 'chat', size: 1, score: 88 }); await a.click('button:has-text("Sell for")'); await until(a, c => !window.g2g.game.world.lab.models.length && window.g2g.game.world.money > c, cash); step('a model was sold');
assert.equal((await world(a)).lab.trained, 1); await finish();
