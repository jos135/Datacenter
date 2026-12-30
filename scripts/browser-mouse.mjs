// Checks that the mouse is held again after closing menus. It uses a visible browser and real key presses
// (xdotool), because Escape and the mouse lock behave differently with simulated input.
// Needs Playwright, Xvfb and xdotool. Run "npm run build" first, then: xvfb-run -s "-screen 0 1280x800x24" node scripts/browser-mouse.mjs
// Add panels, quick or escape to run only that part. The parts can run at the same time, each with its own xvfb-run -a.
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../server/app.ts';
const { chromium } = createRequire(import.meta.url)('playwright');
const x = (...a) => execFileSync('xdotool', a.map(String), { encoding: 'utf8' }).trim(), key = k => x('key', k), wait = ms => new Promise(r => setTimeout(r, ms));
const app = start(0, '127.0.0.1', { page: 'dist/index.html', saves: mkdtempSync(join(tmpdir(), 'g2g-')), code: 'TESTCODE' });
await new Promise(r => app.http.on('listening', r));
const browser = await chromium.launch({ headless: false, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1000,700', '--window-position=0,0'] }), p = await (await browser.newContext({ viewport: null })).newPage(), problems = [];
p.on('pageerror', e => problems.push(e.message));
await p.addInitScript(() => { localStorage.setItem('g2g-quality', 'low'); localStorage.setItem('g2g-scale', '0.3'); localStorage.setItem('g2g-look', '{"name":"Ann"}'); });
await p.goto(`http://127.0.0.1:${app.http.address().port}/`);
const click = async sel => { const b = await p.locator(sel).first().boundingBox(), o = await p.evaluate(() => [screenX + (outerWidth - innerWidth) / 2, screenY + outerHeight - innerHeight]); x('mousemove', Math.round(o[0] + b.x + b.width / 2), Math.round(o[1] + b.y + b.height / 2)); await wait(80); x('click', 1); };
const state = () => p.evaluate(() => ({ held: !!document.pointerLockElement, open: window.g2g.ui.isOpen(), panel: !document.querySelector('#panel').hidden, yaw: window.g2g.controls.yaw }));
const part = process.argv[2], run = name => !part || part === name; let failed = 0;
const check = async (what, ok) => { const s = await state(), good = ok(s); if (!good) failed++; console.log(good ? 'ok  ' : 'FAIL', what, good ? '' : JSON.stringify(s)); };
const held = s => s.held && !s.open, menu = s => !s.held && s.panel;
/** Starts every check from a held mouse, long enough after the last Escape. */
const fresh = async () => { await wait(1600); if ((await state()).panel) await click('#panel [data-do=close]'); await wait(300); if (!(await state()).held) x('click', 1); await wait(500); if (!held(await state())) console.log('     (could not get a held mouse first)'); };

await click('[data-s=example]'); await p.waitForFunction(() => window.g2g.game.world); await wait(2500);
await check('held after starting the game', held);
if (run('panels')) for (const k of ['b', 'Tab']) for (const [how, shut] of [['the same key', () => key(k)], ['Escape', () => key('Escape')], ['the close button', () => click('#panel [data-do=close]')]]) {
  await fresh(); key(k); await wait(500); await check(`${k} opens a panel and frees the mouse`, menu); await shut(); await wait(700); await check(`held after closing it with ${how}`, held);
}
if (run('quick')) {
for (const n of [2, 3, 4, 5, 6]) { await fresh(); for (let i = 0; i < n; i++) key('b'); await wait(800); await check(`b pressed ${n} times quickly`, n % 2 ? menu : held); }
await fresh(); key('Return'); await wait(300); key('h'); key('Return'); await wait(700); await check('held after chatting', held);
await fresh(); key('Return'); await wait(300); key('Escape'); await wait(700); await check('held after leaving the chat with Escape', held);
}
if (run('escape')) {
await fresh(); key('Escape'); await wait(400); await check('Escape opens the menu', menu); await click('#panel [data-do=close]'); await wait(2200); await check('held after closing the menu quickly with a click', held);
await fresh(); key('Escape'); await wait(1800); await click('#panel [data-do=close]'); await wait(700); await check('held after closing the menu slowly with a click', held);
for (const pause of [300, 1800]) {
  await fresh(); key('Escape'); await wait(pause); key('Escape'); await wait(500); await check(`Escape, ${pause} ms, Escape closes the menu`, s => !s.open);
  const yaw = (await state()).yaw; for (let i = 0; i < 5; i++) { x('mousemove_relative', '--', 8, 0); await wait(60); } await wait(200); await check('the mouse turns the view right away', s => s.yaw !== yaw);
  key('w'); await wait(1800); await check('held after the next key', held);
}
await fresh(); key('Escape'); await wait(300); key('Escape'); await wait(200); key('b'); await wait(1800); await check('a panel opened meanwhile keeps the mouse free', menu);
}
console.log(problems.length ? problems : 'no browser errors', failed ? `${failed} checks failed` : 'all checks passed');
await browser.close(); await app.stop(); process.exit(failed || problems.length ? 1 : 0);
