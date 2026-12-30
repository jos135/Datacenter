// Opens every menu in windows of many sizes and measures how much you have to scroll. Run "npm run build" first.
import assert from 'node:assert/strict';
import { app, finish, open, step, until } from './play.mjs';
import { exampleWorld } from '../shared/example.ts';

const sizes = [[2560, 1440], [1920, 1080], [1536, 730], [1366, 650], [1024, 600], [720, 460]], bad = [], rows = {};
const a = await open('Ann');
const note = (name, size, m, scroll) => {
  (rows[name] ??= []).push(`${m.hidden}px @${m.scale.toFixed(2)}`);
  if (!m.inside || m.side > 1 || (m.hidden > 1 && !scroll && size[0] > 1000)) bad.push(`${name} at ${size.join('x')}: ${JSON.stringify(m)}`);
};
const measure = sel => a.evaluate(sel => {
  const box = document.querySelector(sel), m = box.querySelector('main') ?? box, r = (box.id === 'start' ? box.firstElementChild : box).getBoundingClientRect();
  return { hidden: m.scrollHeight - m.clientHeight, side: m.scrollWidth - m.clientWidth, scale: m.firstElementChild ? m.firstElementChild.currentCSSZoom : 1, inside: r.left >= 0 && r.right <= innerWidth + 1 && (box.id === 'start' || (r.top >= 0 && r.bottom <= innerHeight + 1)) };
}, sel);
// The game picture is not part of this test, so it does not have to be drawn.
await a.evaluate(() => { for (const id of ['view', 'party']) document.getElementById(id).style.display = 'none'; window.g2g.view.render = () => {}; });

// The main menu, before and after it knows the companies.
const starts = ['friends', 'robot', 'settings', 'controls'];
await a.keyboard.press('Escape');
for (const size of sizes) {
  await a.setViewportSize({ width: size[0], height: size[1] }); await a.waitForTimeout(60); note('start', size, await measure('#start'));
  for (const p of starts) { await a.locator(`[data-s=page][data-a=${p}]`).first().click(); note(`start ${p}`, size, await measure('#start')); await a.click('#start header button'); }
}
await a.click('[data-s=page][data-a=friends]'); await a.fill('#cname', 'Menu Test'); await a.click('[data-s=create]'); await until(a, () => window.g2g.game.world);

// Every panel in a new company and in a full campus.
const world = [...app.rooms.values()][0].world;
await a.evaluate(() => window.g2g.cmd({ c: 'place', kind: 'rack1', x: 0, z: -2.5, r: 0 })); await until(a, () => window.g2g.game.world.machines.length === 1);
const pages = () => a.evaluate(() => {
  const { game: { world: w }, ui, choice } = window.g2g, list = [], tabs = () => [...document.querySelectorAll('#panel .tabs button')].map(b => b.dataset.a);
  ui.open('shop'); for (const t of tabs()) list.push(['shop', 0, 'shop', t]); ui.open('board'); for (const t of tabs()) list.push(['board', 0, 'tab', t]); ui.open('menu'); for (const t of tabs()) list.push(['menu', 0, 'menu', t]);
  for (const role of ['rack1', 'rack5', 'gen4', 'mixp3', 'hubp2', 'desk', 'dock', 'core', 'pad']) { const m = w.machines.find(q => q.kind.startsWith(role)); if (m) list.push(['machine', m.id, '', role]); }
  list.push(['wardrobe', 0, '', '']); if (w.products[0]) list.push(['product', w.products[0].id, '', '']); if (w.level >= 13) list.push(['orbit', 0, '', '']);
  return list;
});
// These lists grow with the company, so in a full campus they may scroll.
const grows = ['board racks', 'board team', 'board products', 'board ideas'];
for (const stage of ['new', 'full']) {
  if (stage === 'full') {
    const full = exampleWorld(); full.machines[20].fault = { type: 'card', step: 0, age: 0 }; Object.assign(full.machines.find(m => m.slots), { kind: 'rack5' }); full.money = 1e6;
    const one = { type: 'chat', size: 5, score: 88 }; Object.assign(full.lab, { models: [1, 2, 3, 4, 5].map(i => ({ ...one, id: 9000 + i, name: `Chatterbox ${i}` })), run: { type: 'image', size: 5, data: 'web', name: 'Palette 6', work: 6e9, done: 3e9, speed: 1, bonus: 9, good: 50, time: 50, asked: 4, seen: [], ask: { card: 'extra', left: 9999, turn: 1 }, last: null, by: ['Ann', 'Bob'] }, trained: 6, best: 88 }); await a.evaluate(() => { window.g2g.choice.labFor = 9001; });
    for (const k of Object.keys(full)) world[k] = full[k]; await until(a, n => window.g2g.game.world.machines.length === n, full.machines.length);
  }
  for (const size of sizes) {
    await a.setViewportSize({ width: size[0], height: size[1] });
    for (const [name, id, key, tab] of await pages()) {
      await a.evaluate(([name, id, key, tab]) => { if (key) window.g2g.choice[key] = tab; window.g2g.ui.open(name, id); }, [name, id, key, tab]);
      const full = `${name} ${tab}`.trim(); note(`${stage} ${full}`, size, await measure('#panel .sheet'), stage === 'full' && grows.includes(full));
      if (process.env.SHOTS && stage === 'full' && [1920, 1366].includes(size[0])) await a.screenshot({ path: `shots/fit-${size[0]}-${full.replace(/ /g, '-')}.png` });
    }
  }
}
console.log(['page'.padEnd(24), ...sizes.map(s => s.join('x').padStart(13))].join(' ')); for (const [k, v] of Object.entries(rows)) console.log([k.padEnd(24), ...v.map(t => t.padStart(13))].join(' '));

// A window that changes while a rack is open, there and back.
await a.evaluate(() => window.g2g.ui.open('machine', window.g2g.game.world.machines.find(m => m.slots).id));
await a.setViewportSize({ width: 1366, height: 650 }); await a.waitForTimeout(150); const small = await measure('#panel .sheet');
await a.setViewportSize({ width: 1920, height: 1080 }); await a.waitForTimeout(150); const large = await measure('#panel .sheet');
if (!(large.scale > small.scale) || small.hidden > 1 || large.hidden > 1) bad.push('resizing an open rack');
// The tabs stay where they are, whatever the page needs.
const spots = new Set(); await a.evaluate(() => window.g2g.ui.open('board')); for (const t of ['goals', 'racks', 'market']) { await a.click(`[data-do=tab][data-a=${t}]`); spots.add(await a.evaluate(() => { const r = document.querySelector('#panel .tabs button').getBoundingClientRect(); return `${r.x} ${r.y} ${r.height}`; })); }
if (spots.size > 1) bad.push(`the tabs move: ${[...spots].join(', ')}`);
assert.deepEqual(bad, []); step('every menu fits the window');
await finish();
