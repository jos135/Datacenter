// Draws cable trays, leads cables over them and removes them again. Run "npm run build" first.
import assert from 'node:assert/strict';
import { finish, look, step, together, until } from './play.mjs';
import { exampleWorld } from '../shared/example.ts';

const { a, b, room } = await together(), w = room.world, full = exampleWorld(), here = (p, x, z) => p.evaluate(([x, z]) => { const t = window.g2g.controls.tray; return t && t.plan.b[0] === x && t.plan.b[1] === z; }, [x, z]);
Object.assign(w, { machines: full.machines, cables: full.cables, location: 3, level: 9, nextId: full.nextId, money: 9e7, nextCrisis: 9999, nextFault: 9999, nextSurprise: 9999, nextRegular: 9999 });
await until(a, () => window.g2g.game.world.level === 9 && window.g2g.game.world.machines.length > 80); await a.waitForTimeout(1500);
const middle = p => p.mouse.click(360, 230), count = n => until(b, n => window.g2g.game.world.trays.length === n, n);
await a.keyboard.press('b'); await a.click('[data-do=shop][data-a=Trays]'); await a.waitForTimeout(200); await a.screenshot({ path: 'shots/tray-shop.png' }); await a.click('[data-do=tray]'); await until(a, () => window.g2g.controls.tray);
await look(a, 3, 3, 1, 0, 0.5); assert.ok(await here(a, 1, 0.5)); await middle(a); await until(a, () => window.g2g.controls.tray.from);
await look(a, 7, 3, 10, 0, 0.5); await a.screenshot({ path: 'shots/tray-draw.png' }); console.log(await a.textContent('#prompt')); await middle(a); await count(1); step('a tray was drawn from the floor, and the friend sees it');
await look(a, 10, 3, 10, 3.5, -1.5); assert.ok(await here(a, 10, -1.5)); await middle(a); await count(2); step('the next piece was drawn at the ceiling');
await a.keyboard.press('x'); await until(a, () => !window.g2g.controls.tray);
const rack = w.machines.filter(m => m.slots).at(-1), floor = w.cables.find(c => c.b === rack.id && c.kind === 'coolant'); assert.ok(!floor.over);
await a.keyboard.press('b'); await a.click('button:has-text("Move all up")'); await until(b, id => window.g2g.game.world.cables.find(c => c.id === id).over, floor.id); await a.waitForTimeout(200); await a.screenshot({ path: 'shots/tray-shop-used.png' }); await a.keyboard.press('b'); step('cables on the floor moved up');
await look(a, rack.x, rack.z + 3, rack.x, 2.9, rack.z - 0.35); await until(a, () => window.g2g.controls.aim.cut?.over); const up = w.cables.filter(c => c.over).length; await a.keyboard.press('y'); await until(b, n => window.g2g.game.world.cables.filter(c => c.over).length === n - 1, up); step('Y laid one cable on the floor');
await look(a, 3, 3, 3, 3.5, 0.5); await until(a, () => window.g2g.controls.aim.tray); await a.screenshot({ path: 'shots/tray-aim.png' }); const n = w.cables.length; await a.keyboard.press('x'); await count(1); assert.equal(w.cables.length, n); assert.ok(w.machines.find(m => m.id === rack.id).s.on); step('X removed a tray and every cable still works');
await finish();
