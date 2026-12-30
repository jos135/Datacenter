import { carryOn, newWorld } from '../../shared/sim.ts';
import { Room, type ToClient, type ToServer } from '../../shared/room.ts';
import { exampleWorld } from '../../shared/example.ts';
import type { World } from '../../shared/types.ts';

export interface Look { name: string; color: string; face: number }
export interface Company { id: string; name: string; level: number; hours: number; players: number }
export interface Link { send: (m: ToServer) => void; close: () => void; solo: boolean; example?: boolean }
const SOLO = 'g2g-solo';
export const store = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* storage may be blocked */ } },
  del(k: string) { try { localStorage.removeItem(k); } catch { /* storage may be blocked */ } },
};

/** True when this page comes from the game server, so that friends can join. */
export async function hasServer() {
  if (!location.protocol.startsWith('http')) return false;
  try { const r = await fetch('/health', { signal: AbortSignal.timeout(20000) }); return r.ok && (await r.text()) === 'ok'; } catch { return false; }
}

export const soloSave = (): World | null => { try { const w = JSON.parse(store.get(SOLO) ?? 'null') as World | null; return w?.v === 1 ? carryOn({ ...newWorld('Solo'), ...w }) : null; } catch { return null; } };
/** The same company rules, but run inside this browser. */
export function playSolo(look: Look, start: 'saved' | 'fresh' | 'example', on: (m: ToClient) => void): Link {
  const example = start === 'example', room = new Room(example ? exampleWorld() : (start === 'saved' && soloSave()) || newWorld('Solo company', Math.floor(Math.random() * 2 ** 31)));
  // The example never touches the company of the player.
  const save = () => { if (!example) store.set(SOLO, JSON.stringify(room.world)); };
  const copy = (m: ToClient) => { const text = JSON.stringify(m); queueMicrotask(() => on(JSON.parse(text))); };
  room.join('me', look, copy);
  let last = performance.now();
  const loop = setInterval(() => { const now = performance.now(), dt = Math.min(0.5, (now - last) / 1000); last = now; if (!document.hidden) room.step(dt); }, 100), saver = setInterval(save, 8000);
  addEventListener('pagehide', save);
  return { solo: true, example, send: m => room.receive('me', JSON.parse(JSON.stringify(m))), close() { clearInterval(loop); clearInterval(saver); save(); removeEventListener('pagehide', save); } };
}

type FromServer = ToClient | { t: 'lobby'; companies: Company[] } | { t: 'error'; text: string };
export interface Handlers { lobby: (c: Company[]) => void; error: (text: string) => void; message: (m: ToClient) => void; state: (s: 'lost' | 'back' | 'gone') => void }
/** Talks to the game server, and joins again by itself when the connection drops. */
export class Online implements Link {
  solo = false;
  private ws!: WebSocket; private closed = false; private tries = 0; private in = false;
  /** Lets the server recognise this player after a lost connection, so that the old seat is free again. */
  private key = Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
  private joinAs: object | null = null; private code: string; private on: Handlers;
  constructor(code: string, on: Handlers) { this.code = code; this.on = on; this.open(); }
  private open() {
    const ws = this.ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
    ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', code: this.code }));
    ws.onmessage = e => {
      const m = JSON.parse(e.data) as FromServer;
      if (m.t === 'lobby') { if (this.in && this.joinAs) ws.send(JSON.stringify(this.joinAs)); else this.on.lobby(m.companies); }
      else if (m.t === 'error') { this.on.error(m.text); if (this.in && this.tries) ws.close(); }
      else {
        if (m.t === 'welcome') { if (this.tries) this.on.state('back'); this.in = true; this.tries = 0; const j = this.joinAs as { create?: string; id?: string } | null; if (j?.create !== undefined) { j.id = slug(j.create); delete j.create; } }
        this.on.message(m);
      }
    };
    ws.onclose = () => {
      if (this.closed) return;
      if (!this.in) { this.on.error('The game server does not answer.'); return; }
      if (++this.tries > 400) { this.on.state('gone'); return; }
      this.on.state('lost'); setTimeout(() => { if (!this.closed) this.open(); }, Math.min(5000, 500 * this.tries));
    };
  }
  join(what: { id: string } | { create: string; example?: boolean }, look: Look) { this.joinAs = { t: 'join', ...what, look, key: this.key }; this.ws.send(JSON.stringify(this.joinAs)); }
  send(m: ToServer) { if (this.ws.readyState === WebSocket.OPEN && this.in) this.ws.send(JSON.stringify(m)); }
  close() { this.closed = true; this.ws.close(); }
}
/** Same rule as on the server. */
const slug = (name: string) => name.trim().toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
