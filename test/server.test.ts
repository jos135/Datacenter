import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import WebSocket from 'ws';
import { LIMITS, start } from '../server/app.ts';
import { applyPatch } from '../shared/diff.ts';
import { tick } from '../shared/sim.ts';
import type { World } from '../shared/types.ts';

const look = (name: string) => ({ name, color: '#2f9be8', face: 0 });
function setup(dir = mkdtempSync(join(tmpdir(), 'g2g-'))) {
  const page = join(dir, 'page.html'); writeFileSync(page, '<!DOCTYPE html>hi');
  const saves = join(dir, 'saves'), app = start(0, '127.0.0.1', { page, saves, code: 'SECRET22' });
  return new Promise<{ app: typeof app; url: string; saves: string; dir: string }>(r => app.http.on('listening', () => r({ app, saves, dir, url: `127.0.0.1:${(app.http.address() as AddressInfo).port}` })));
}
class Client {
  ws: WebSocket; log: any[] = []; world!: World; you = ''; private waiting: (() => void)[] = [];
  constructor(url: string) {
    this.ws = new WebSocket(`ws://${url}/ws`);
    this.ws.on('message', d => { const m = JSON.parse(String(d)); this.log.push(m); if (m.t === 'welcome') { this.world = m.world; this.you = m.you; } if (m.t === 'patch') applyPatch(this.world, m.p); this.waiting.splice(0).forEach(f => f()); });
  }
  async open() { if (this.ws.readyState !== WebSocket.OPEN) await new Promise(r => this.ws.on('open', r)); }
  send(m: unknown) { this.ws.send(JSON.stringify(m)); }
  async until(test: () => unknown, what = 'message') { const end = Date.now() + 5000; while (!test()) { if (Date.now() > end) throw new Error(`Timed out waiting for ${what}`); await new Promise<void>(r => { this.waiting.push(r); setTimeout(r, 100); }); } }
  async got(t: string) { await this.until(() => this.log.some(m => m.t === t), t); return this.log.findLast(m => m.t === t); }
  async enter(join: object) { await this.open(); this.send({ t: 'hello', code: ' secret22 ' }); await this.got('lobby'); this.send({ t: 'join', ...join }); await this.got('welcome'); }
}

test('friends share one company, see each other, and it survives a restart', async () => {
  const s = await setup(), a = new Client(s.url), b = new Client(s.url);
  await a.enter({ create: 'Rack & Roll', look: look('Ann') }); await b.enter({ id: 'rack-roll', look: look('Bob') });
  a.send({ t: 'cmd', cmd: { c: 'place', kind: 'rack1', x: 0, z: 0, r: 0 } });
  await b.until(() => b.world.machines.length === 1, 'the rack'); assert.equal(b.world.machines[0].kind, 'rack1');
  b.send({ t: 'move', x: 1.5, z: 1, yaw: 0.4, pitch: 0 });
  await a.until(() => a.log.findLast(m => m.t === 'players')?.list.some((p: any) => p.name === 'Bob' && p.x === 1.5), 'Bob walking');
  // Both spend at the same moment: the money can only be spent once.
  for (let i = 0; i < 6; i++) for (const c of [a, b]) c.send({ t: 'cmd', cmd: { c: 'place', kind: 'gen1', x: -3 + i * 1.75 * 0.75, z: c === a ? -2.5 : 1.25, r: 0 } });
  await new Promise(r => setTimeout(r, 400));
  const w = s.app.rooms.get('rack-roll')!.world; assert.ok(w.money >= 0); assert.equal(5500 - 600 - 800 * w.machines.filter(m => m.kind === 'gen1').length, Math.round(w.money));
  const n = w.machines.length; await s.app.stop();
  const t = await setup(s.dir), c = new Client(t.url); await c.enter({ id: 'rack-roll', look: look('Ann') });
  assert.equal(c.world.machines.length, n); assert.equal(c.world.name, 'Rack & Roll'); assert.ok(readdirSync(join(t.saves, 'backups')).length >= 1);
  await t.app.stop();
});

test('the company stands still while nobody is online', async () => {
  const s = await setup(), a = new Client(s.url); await a.enter({ create: 'Pause', look: look('Ann') });
  await a.until(() => a.world.clock > 0.4, 'time'); a.ws.close(); await new Promise(r => setTimeout(r, 200));
  assert.equal(s.app.rooms.size, 0); const file = join(s.saves, 'pause.json'), t = JSON.parse(readFileSync(file, 'utf8')).clock;
  await new Promise(r => setTimeout(r, 500)); assert.equal(JSON.parse(readFileSync(file, 'utf8')).clock, t); await s.app.stop();
});

test('a fifth player, a wrong code and a strange company name are refused', async () => {
  const s = await setup(), all = Array.from({ length: 5 }, () => new Client(s.url));
  await all[0].enter({ create: 'Full', look: look('0') }); for (const c of all.slice(1, 4)) await c.enter({ id: 'full', look: look('x') });
  await all[4].open();
  all[4].send({ t: 'hello', code: 'SECRET22' }); await all[4].got('lobby'); all[4].send({ t: 'join', id: 'full', look: look('5') }); assert.match((await all[4].got('error')).text, /four players/);
  all[4].send({ t: 'join', id: '../../config', look: look('5') }); await all[4].until(() => all[4].log.at(-1).text?.includes('not found'), 'not found');
  const x = new Client(s.url); await x.open(); x.send({ t: 'join', id: 'full', look: look('x') });
  for (let i = 0; i < 9; i++) x.send({ t: 'hello', code: `NOPE${i}` }); await x.until(() => x.log.length === 9, 'answers'); assert.match(x.log.at(-1).text, /Too many/);
  x.send({ t: 'hello', code: 'SECRET22' }); await x.until(() => x.log.length === 10, 'answer'); assert.match(x.log.at(-1).text, /Too many/); await s.app.stop();
});

test('a damaged save falls back to its backup', async () => {
  const s = await setup(), a = new Client(s.url); await a.enter({ create: 'Oops', look: look('Ann') }); await s.app.stop();
  const t = await setup(s.dir), b = new Client(t.url); await b.enter({ id: 'oops', look: look('Ann') }); await t.app.stop();
  writeFileSync(join(s.saves, 'oops.json'), '{"v":1,"mach'); const u = await setup(s.dir), c = new Client(u.url); await c.enter({ id: 'oops', look: look('Ann') }); assert.equal(c.world.name, 'Oops'); await u.app.stop();
});

test('floods from one visitor are refused, while others can still play', async () => {
  const s = await setup(), from = (ip: string) => new WebSocket(`ws://${s.url}/ws`, { headers: { 'x-forwarded-for': `9.9.9.9, ${ip}` } }), result = (ws: WebSocket) => new Promise<string>(r => { ws.on('open', () => r('open')); ws.on('error', e => r(e.message)); });
  const all = await Promise.all(Array.from({ length: LIMITS.socketsEach + 5 }, () => result(from('5.5.5.5')))); assert.equal(all.filter(x => x === 'open').length, LIMITS.socketsEach); assert.match(all.find(x => x !== 'open')!, /429/);
  assert.equal(await result(from('6.6.6.6')), 'open');
  const get = (ip: string) => fetch(`http://${s.url}/`, { headers: { 'x-forwarded-for': ip } }).then(r => r.status); let last = 200; for (let i = 0; i <= LIMITS.pagesEach; i++) last = await get('7.7.7.7'); assert.equal(last, 429); assert.equal(await get('8.8.8.8'), 200); await s.app.stop();
});

test('a new company can start as a full campus', async () => {
  const s = await setup(), a = new Client(s.url); await a.enter({ create: 'Big One', example: true, look: look('Ann') }); assert.equal(a.world.name, 'Big One'); assert.equal(a.world.location, 3); assert.ok(a.world.machines.length > 100); await s.app.stop();
});

test('after a lost connection a player gets the old seat back, even in a full company', async () => {
  const s = await setup(), key = (n: number) => String(n).repeat(32), all = [0, 1, 2, 3].map(() => new Client(s.url));
  await all[0].enter({ create: 'Drop', key: key(0), look: look('P0') }); for (const i of [1, 2, 3]) await all[i].enter({ id: 'drop', key: key(i), look: look(`P${i}`) });
  // The server has not noticed yet that the old connection is dead.
  const again = new Client(s.url); await again.enter({ id: 'drop', key: key(2), look: look('P2') }); const room = s.app.rooms.get('drop')!; assert.equal(room.seats.size, 4); assert.equal(room.players().filter(p => p.name === 'P2').length, 1); await s.app.stop();
});

test('a company that cannot be saved stays in memory until it can', async () => {
  const s = await setup(), a = new Client(s.url); await a.enter({ create: 'Stuck', look: look('Ann') }); await a.until(() => a.world.clock > 0.3, 'time'); mkdirSync(join(s.saves, 'stuck.json.tmp')); const log = console.error; console.error = () => {};
  a.ws.close(); await new Promise(r => setTimeout(r, 200)); console.error = log; assert.equal(s.app.rooms.size, 1); rmSync(join(s.saves, 'stuck.json.tmp'), { recursive: true }); await s.app.stop(); assert.ok(JSON.parse(readFileSync(join(s.saves, 'stuck.json'), 'utf8')).clock > 0);
});

test('four players in a long, busy session with dropped connections all see the same company', async () => {
  const s = await setup(), make = () => new Client(s.url), all: Client[] = [], key = (n: number) => String(n).repeat(32);
  for (let i = 0; i < 4; i++) { const c = make(); await c.enter(i ? { id: 'long', key: key(i), look: look(`P${i}`) } : { create: 'Long', example: true, key: key(i), look: look('P0') }); all.push(c); }
  const room = s.app.rooms.get('long')!, w = room.world; let n = 1; const rnd = (k: number) => (n = (n * 48271) % 2147483647) % k;
  for (let round = 0; round < 60; round++) {
    for (const c of all) {
      const m = w.machines[rnd(w.machines.length)];
      const cmds: object[] = [{ c: 'move', id: m.id, x: rnd(40) - 20, z: rnd(28) - 14, r: rnd(4) }, { c: 'place', kind: ['rack1', 'gen1', 'hubp', 'desk'][rnd(4)], x: rnd(40) - 20, z: rnd(28) - 14, r: 0 }, { c: 'cstart', id: m.id, kind: ['power', 'coolant', 'network'][rnd(3)] }, { c: 'cplug', id: m.id }, { c: 'sell', id: m.id }, { c: 'improve', id: m.id }, { c: 'mode', id: m.id, mode: 'rent' }, { c: 'repair', id: m.id }];
      c.send({ t: 'cmd', cmd: cmds[rnd(cmds.length)] }); c.send({ t: 'move', x: rnd(20) - 10, z: rnd(14) - 7, yaw: 0, pitch: 0 });
    }
    // Each round is also a minute of play for the company.
    await new Promise(r => setTimeout(r, 25)); for (let t = 0; t < 120; t++) tick(w, 0.5, () => {}, room.players()); room.step(0.6);
    if (round % 12 === 11) { const i = rnd(4); if (round % 24 === 11) all[i].ws.terminate(); const c = make(); await c.enter({ id: 'long', key: key(i), look: look(`P${i}`) }); all[i] = c; }
  }
  assert.equal(room.seats.size, 4); assert.ok(w.clock > 3600 && Number.isFinite(w.money)); room.step(0.6); room.step = () => {}; await new Promise(r => setTimeout(r, 300)); for (const c of all) assert.deepEqual(c.world, JSON.parse(JSON.stringify(w))); await s.app.stop();
});
