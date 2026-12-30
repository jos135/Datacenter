// Shared by the browser tests: a game server, browsers and small helpers.
import { mkdirSync, mkdtempSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { start } from '../server/app.ts';
const { chromium } = createRequire(import.meta.url)('playwright');

mkdirSync('shots', { recursive: true });
export const app = start(0, '127.0.0.1', { page: 'dist/index.html', saves: mkdtempSync(join(tmpdir(), 'g2g-')), code: 'TESTCODE' });
await new Promise(r => app.http.on('listening', r));
const url = `http://127.0.0.1:${app.http.address().port}/`, browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }), problems = [];
export async function open(name) {
  const ctx = await browser.newContext({ viewport: { width: 720, height: 460 } }), p = await ctx.newPage(); p.setDefaultTimeout(15000);
  await p.addInitScript(() => { localStorage.setItem('g2g-quality', 'low'); localStorage.setItem('g2g-scale', '0.3'); });
  p.on('pageerror', e => problems.push(`${name}: ${e.message}`)); p.on('console', m => m.type() === 'error' && problems.push(`${name}: ${m.text()}`));
  await p.goto(url); await p.click('[data-s=page][data-a=friends]:has-text("Join or start")'); await p.fill('#who', name); await p.click('[data-s=named]'); await p.fill('#code', 'testcode'); await p.click('[data-s=enter]'); await p.waitForSelector('#cname');
  return p;
}
export const world = p => p.evaluate(() => window.g2g.game.world);
export const until = (p, f, a) => p.waitForFunction(f, a, { timeout: 9000, polling: 100 });
/** Stands at a spot and looks at a point, then waits until the game has seen it. */
export const look = async (p, x, z, tx, ty, tz) => { await p.evaluate(([x, z, tx, ty, tz]) => { const c = window.g2g.controls; c.pos.x = x; c.pos.z = z; c.yaw = Math.atan2(-(tx - x), -(tz - z)); c.pitch = Math.atan2(ty - 1.55, Math.hypot(tx - x, tz - z)); }, [x, z, tx, ty, tz]); await p.waitForTimeout(450); };
export const step = t => console.log('ok', t);
process.on('uncaughtException', async e => { console.log(e.message.slice(0, 900), e.stack.split('\n').filter(l => l.includes('browser')).slice(0, 3).join('\n'), problems.slice(0, 5)); process.exit(1); });
/** Two friends in one new company. */
export async function together() {
  const a = await open('Ann'); await a.fill('#cname', 'Browser Test'); await a.click('[data-s=create]'); await until(a, () => window.g2g.game.world);
  const b = await open('Bob'); await b.click('[data-s=join]'); await until(b, () => window.g2g.game.players.length === 2); step('two friends are in one company');
  return { a, b, room: [...app.rooms.values()][0] };
}
export async function finish() {
  console.log(problems.length ? `PROBLEMS\n${[...new Set(problems)].join('\n')}` : 'no browser errors');
  await browser.close(); await app.stop(); process.exit(problems.length ? 1 : 0);
}
