// Two friends and the neighbours: the hatch, knocking, the radio and a bass battle. Run "npm run build" first.
import assert from 'node:assert/strict';
import { finish, look, step, together, until, world } from './play.mjs';

const { a, b, room } = await together(), w = room.world;
for (const p of [a, b]) await p.setViewportSize({ width: 1366, height: 768 });
Object.assign(w, { level: 3, money: 9e5, nextCrisis: 9999, nextFault: 9999, nextSurprise: 9999, clock: 20 }); w.feud.met = true;
// Bob has their volume at 0 and has to be able to follow everything.
await b.keyboard.press('Escape'); await b.click('[data-do=menuTab][data-a=settings]'); await b.locator('#panel [data-pref=neighbours]').fill('0'); await b.keyboard.press('Escape');
await until(a, () => window.g2g.game.world.level === 3); await a.waitForTimeout(6500);
await look(a, 0, 0.3, 4.5, 1.7, 0.3); assert.equal(await a.evaluate(() => window.g2g.view.hatch), 0); await a.screenshot({ path: 'shots/feud-closed.png' });
await look(b, 2.2, 1.2, 4.5, 1.7, 0.3); await until(a, () => window.g2g.view.hatch === 1); step('the hatch opens for a friend, on every screen');
await look(a, 2.4, 0.1, 4.5, 1.75, 0.3); await a.waitForTimeout(900); await a.screenshot({ path: 'shots/feud-party.png' });
// Knocking: count what Vadim knocks and give it back, one part from each friend.
await a.keyboard.press('e'); await until(b, () => window.g2g.game.world.feud.answer); await b.waitForTimeout(700); await b.screenshot({ path: 'shots/feud-listen.png' });
await until(b, () => window.g2g.game.world.feud.answer?.wait === 0); await a.screenshot({ path: 'shots/feud-turn.png' }); const n = w.feud.answer.n;
for (let i = 0; i < n; i++) { await [a, b][i % 2].keyboard.press('e'); await a.waitForTimeout(150); }
await until(a, () => window.g2g.game.world.feud.calmed === 1); await until(a, () => window.g2g.view.hatch === 0); assert.equal(w.feud.volume, 0); step('knocking together calms the neighbours');
// The page, the radio and friendship.
await a.keyboard.press('n'); await a.waitForSelector('text=Vadim, Kolya and Gena'); await a.click('text=Put it on the air'); await until(b, () => window.g2g.game.world.feud.host); await a.waitForTimeout(300); await a.screenshot({ path: 'shots/feud-page.png' }); step('the radio is on the air');
await a.click('text=Buy a speaker'); await a.click('[data-do=place][data-a=speak1]'); await look(a, 2, 1, 2, 0, -1.5); await a.mouse.click(683, 384); await until(b, () => window.g2g.game.world.machines.some(m => m.kind === 'speak1'));
const s = w.machines.find(m => m.kind === 'speak1'); await look(a, s.x, s.z + 1.9, s.x, 0.8, s.z); await a.keyboard.press('e'); await a.waitForSelector('text=Challenge the neighbours'); await a.click('text=Challenge the neighbours'); await until(b, () => !document.querySelector('#duel').hidden);
await look(b, s.x + 1, s.z + 1.6, 4.5, 1.7, 0.3); await a.waitForTimeout(900);
// Both press when the marker passes the middle.
for (const p of [a, b]) await p.evaluate(() => { const c = window.g2g.controls; let done = false; window.bot = setInterval(() => { const m = document.querySelector('#duel em'), v = m ? parseFloat(m.style.left) : 0, on = v > 42 && v < 64; if (on && !done && c.onStage) c.use(); done = on; }, 8); });
await a.waitForTimeout(3000); await a.screenshot({ path: 'shots/feud-battle.png' }); await b.screenshot({ path: 'shots/feud-battle-hatch.png' });
w.feud.duel.push = 85; await a.waitForFunction(() => !window.g2g.game.world.feud.duel, null, { timeout: 45000 }); assert.equal(w.feud.wins, 1, JSON.stringify(w.feud)); assert.equal((await world(b)).feud.duel, null); step('two friends win a bass battle'); await a.screenshot({ path: 'shots/feud-won.png' });
// Friends: their hat is a present, and they stay loud until somebody asks. Then a look at a hall.
Object.assign(w, { location: 2, clock: 320 }); Object.assign(w.feud, { friends: true, mood: 100, volume: 1, rest: 0, say: '' }); w.hats.push('fur'); await until(a, () => window.g2g.view.hatch === 1); await look(a, 10.8, 3.2, 14, 1.7, 4); await a.keyboard.press('n'); await a.waitForTimeout(300); await a.screenshot({ path: 'shots/feud-friends.png' }); await a.keyboard.press('Escape'); await a.waitForTimeout(500); await a.screenshot({ path: 'shots/feud-hall.png' }); await b.keyboard.press('n'); await b.click('#panel button:has-text("Off")'); await until(a, () => window.g2g.game.world.feud.volume === 0); step('friends can ask for quiet');
await finish();
