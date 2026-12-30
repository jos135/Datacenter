import { randomInt, randomUUID, timingSafeEqual, createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage } from 'node:http';
import { gzipSync } from 'node:zlib';
import { WebSocketServer, type WebSocket } from 'ws';
import { newWorld } from '../shared/sim.ts';
import { Room, type ToClient, type ToServer } from '../shared/room.ts';
import { Saves, slug } from './saves.ts';

export interface Options { page: string; saves: string; code: string; saveEvery?: number; backupEvery?: number }
type Lobby = { t: 'lobby'; companies: { id: string; name: string; level: number; hours: number; players: number }[] } | { t: 'error'; text: string };
type Hello = { t: 'hello'; code: string } | { t: 'join'; id?: string; create?: string; look: { name: string; color: string; face: number } };

const hash = (s: string) => createHash('sha256').update(s).digest();
const MAX_COMPANIES = 50;

export function start(port: number, host: string, o: Options) {
  const saves = new Saves(o.saves), rooms = new Map<string, Room>(), wanted = hash(o.code.trim().toUpperCase());
  const page = readFileSync(o.page), zipped = gzipSync(page);

  const http = createServer((req, res) => {
    const path = (req.url ?? '/').split('?')[0];
    if (path === '/health') { res.end('ok'); return; }
    if ((req.method !== 'GET' && req.method !== 'HEAD') || (path !== '/' && path !== '/index.html')) { res.writeHead(404).end('Not found'); return; }
    const gz = /\bgzip\b/.test(String(req.headers['accept-encoding']));
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'no-referrer', ...(gz && { 'content-encoding': 'gzip' }) });
    res.end(gz ? zipped : page);
  });
  const wss = new WebSocketServer({ server: http, path: '/ws', maxPayload: 16 * 1024, perMessageDeflate: { threshold: 1024 } });

  // Wrong invite codes are counted per visitor. Caddy adds the visitor's address as the last one.
  const wrong = new Map<string, { n: number; until: number }>();
  const visitor = (req: IncomingMessage) => String(req.headers['x-forwarded-for'] ?? '').split(',').at(-1)!.trim() || req.socket.remoteAddress || '?';

  const lobby = (): Lobby => {
    const list = saves.list().map(c => ({ ...c, level: rooms.get(c.id)?.world.level ?? c.level, players: rooms.get(c.id)?.seats.size ?? 0 }));
    return { t: 'lobby', companies: list };
  };
  const store = (id: string, r: Room) => {
    try { saves.save(id, r.world); r.dirty = false; } catch (e) { console.error(`Could not save "${r.world.name}":`, e); }
  };

  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    const id = randomUUID(), who = visitor(req);
    let known = false, room: Room | null = null, roomId = '', budget = 80, alive = true;
    const say = (m: ToClient | Lobby) => { if (ws.readyState === ws.OPEN) { if (ws.bufferedAmount > 4e6) ws.terminate(); else ws.send(JSON.stringify(m)); } };
    const refill = setInterval(() => { budget = Math.min(80, budget + 40); }, 500);
    const beat = setInterval(() => { if (!alive) ws.terminate(); alive = false; ws.ping(); }, 20000);
    const hurry = setTimeout(() => { if (!known) ws.close(); }, 60000);
    ws.on('pong', () => { alive = true; });
    ws.on('error', () => ws.terminate());
    ws.on('close', () => {
      clearInterval(refill); clearInterval(beat); clearTimeout(hurry);
      if (!room) return;
      room.leave(id);
      if (!room.seats.size) { store(roomId, room); rooms.delete(roomId); }
    });
    ws.on('message', data => {
      if (--budget < 0) { ws.close(1008, 'Too many messages'); return; }
      let m: Hello | ToServer;
      try { m = JSON.parse(String(data)); if (!m || typeof m !== 'object') return; } catch { return; }
      try {
        if (!known) {
          if (m.t !== 'hello') return;
          const w = wrong.get(who), now = Date.now();
          if (w && w.n >= 8 && w.until > now) { say({ t: 'error', text: 'Too many wrong codes. Try again in five minutes.' }); return; }
          if (!timingSafeEqual(hash(String(m.code).trim().toUpperCase()), wanted)) {
            if (wrong.size > 5000) wrong.clear();
            wrong.set(who, { n: w && w.until > now ? w.n + 1 : 1, until: now + 300000 });
            say({ t: 'error', text: 'That invite code is not right.' }); return;
          }
          known = true; wrong.delete(who); say(lobby()); return;
        }
        if (!room) {
          if (m.t === 'hello') { say(lobby()); return; }
          if (m.t !== 'join') return;
          let r: Room | undefined;
          if (m.create !== undefined) {
            const name = String(m.create).replace(/\s+/g, ' ').trim().slice(0, 30); roomId = slug(name);
            if (!roomId) { say({ t: 'error', text: 'Give the company a name with letters or numbers.' }); return; }
            if (saves.exists(roomId) || rooms.has(roomId)) { say({ t: 'error', text: 'A company with that name already exists.' }); return; }
            if (saves.list().length >= MAX_COMPANIES) { say({ t: 'error', text: 'There are too many companies on this server.' }); return; }
            r = new Room(newWorld(name, randomInt(1, 2 ** 31))); rooms.set(roomId, r); store(roomId, r);
          } else {
            roomId = String(m.id); r = rooms.get(roomId);
            if (!r) {
              const w = slug(roomId) === roomId ? saves.load(roomId) : null;
              if (!w) { say({ t: 'error', text: 'That company was not found.' }); return; }
              saves.backup(roomId); r = new Room(w); rooms.set(roomId, r);
            }
          }
          if (r.full) { say({ t: 'error', text: 'This company already has four players.' }); return; }
          room = r; r.join(id, m.look ?? {}, say); return;
        }
        room.receive(id, m as ToServer);
      } catch (e) { console.error('Request failed:', e); say({ t: 'error', text: 'Something went wrong on the server.' }); }
    });
  });

  let last = performance.now();
  const loop = setInterval(() => {
    const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now;
    for (const [id, r] of rooms) try { r.step(dt); } catch (e) { console.error(`Company "${id}" had an error:`, e); }
  }, 100);
  const saver = setInterval(() => { for (const [id, r] of rooms) if (r.dirty) store(id, r); }, o.saveEvery ?? 20000);
  const backer = setInterval(() => { for (const id of rooms.keys()) saves.backup(id); }, o.backupEvery ?? 15 * 60000);
  http.listen(port, host);
  return {
    http, rooms,
    async stop() {
      clearInterval(loop); clearInterval(saver); clearInterval(backer);
      for (const [id, r] of rooms) store(id, r);
      for (const c of wss.clients) c.terminate();
      wss.close(); await new Promise(r => http.close(r));
    },
  };
}
