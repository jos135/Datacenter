import { apply, Refused } from './commands.ts';
import { Differ, type Patch } from './diff.ts';
import { tick } from './sim.ts';
import { EMOTES } from './style.ts';
import type { Command, GameEvent, Player, World } from './types.ts';

export const MAX_PLAYERS = 4;
export const PING_SECONDS = 6;
export type ToServer =
  | { t: 'move'; x: number; z: number; yaw: number; pitch: number; y?: number }
  | { t: 'cmd'; cmd: Command }
  | { t: 'mark'; x: number; y: number; z: number; text: string }
  | { t: 'chat'; text: string }
  | { t: 'emote'; kind: string };
export type ToClient =
  | { t: 'welcome'; you: string; world: World; players: Player[] }
  | { t: 'patch'; p: Patch }
  | { t: 'players'; list: Player[] }
  | { t: 'event'; e: GameEvent }
  | { t: 'mark'; from: string; color: string; x: number; y: number; z: number; text: string }
  | { t: 'chat'; from: string; color: string; text: string }
  | { t: 'emote'; id: string; kind: string }
  | { t: 'refused'; text: string };

interface Seat { player: Player; send: (m: ToClient) => void }
const ok = (n: unknown, max: number): n is number => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) <= max;
const clean = (s: unknown, max: number) => String(s ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, max);

/** One company and the people in it. Runs on the server, or in the browser for solo play. */
export class Room {
  seats = new Map<string, Seat>();
  dirty = false;
  world: World;
  private differ = new Differ();
  private patchIn = 0;
  private playersIn = 0;
  constructor(world: World) {
    this.world = world;
    for (const c of world.cables) c.holder = null;
    for (const c of world.crates) c.holders = [];
    this.differ.patch(world);
  }
  get full() { return this.seats.size >= MAX_PLAYERS; }

  join(id: string, look: { name: unknown; color: unknown; face: unknown }, send: Seat['send']) {
    const color = /^#[0-9a-f]{6}$/i.test(String(look.color)) ? String(look.color) : '#2f9be8', n = this.seats.size;
    const player: Player = { id, name: clean(look.name, 16) || 'Player', color, face: [0, 1, 2].includes(look.face as number) ? (look.face as number) : 0, x: -1 + n * 0.7, z: 1.6, yaw: 0, pitch: 0, coffee: 0 };
    const old = this.world.crew.find(s => s.name === player.name)?.hat; if (old) player.hat = old;
    this.flush();
    this.seats.set(id, { player, send });
    send({ t: 'welcome', you: id, world: this.world, players: this.players() });
    this.all({ t: 'event', e: { type: 'toast', text: `${player.name} joined.` } }, id);
    this.all({ t: 'players', list: this.players() });
  }
  leave(id: string) {
    const s = this.seats.get(id); if (!s) return;
    this.seats.delete(id);
    for (const c of this.world.cables) if (c.holder === id) c.holder = null;
    for (const c of this.world.crates) c.holders = c.holders.filter(q => q !== id);
    this.world.cables = this.world.cables.filter(c => c.b !== null || c.pts.length);
    this.all({ t: 'event', e: { type: 'toast', text: `${s.player.name} left.` } });
    this.all({ t: 'players', list: this.players() });
    this.dirty = true;
  }
  players() { return [...this.seats.values()].map(s => s.player); }

  receive(id: string, m: ToServer) {
    const seat = this.seats.get(id); if (!seat || !m || typeof m !== 'object') return;
    const me = seat.player;
    if (m.t === 'move') {
      if (ok(m.x, 60) && ok(m.z, 60) && ok(m.yaw, 1e6) && ok(m.pitch, 2)) { me.x = m.x; me.z = m.z; me.yaw = m.yaw; me.pitch = m.pitch; me.y = ok(m.y, 9) && m.y! > 0 ? m.y : 0; }
    } else if (m.t === 'cmd') {
      if (!m.cmd || typeof m.cmd !== 'object') return;
      try { apply(this.world, me, m.cmd, e => this.emit(e), this.players()); this.dirty = true; this.flush(); if (m.cmd.c === 'hat') this.all({ t: 'players', list: this.players() }); }
      catch (err) { if (!(err instanceof Refused)) throw err; seat.send({ t: 'refused', text: err.message }); }
    } else if (m.t === 'mark') {
      if (ok(m.x, 60) && ok(m.y, 20) && ok(m.z, 60)) this.all({ t: 'mark', from: me.name, color: me.color, x: m.x, y: m.y, z: m.z, text: clean(m.text, 40) });
    } else if (m.t === 'emote') {
      if ((EMOTES as readonly string[]).includes(m.kind)) this.all({ t: 'emote', id, kind: m.kind });
    } else if (m.t === 'chat') {
      const text = clean(m.text, 200); if (text) this.all({ t: 'chat', from: me.name, color: me.color, text });
    }
  }

  /** The company stands still while nobody is in the room. */
  step(dt: number) {
    if (!this.seats.size) return;
    tick(this.world, dt, e => this.emit(e), this.players());
    this.dirty = true;
    for (const { player } of this.seats.values()) player.coffee = Math.max(0, player.coffee - dt);
    if ((this.patchIn -= dt) <= 0) { this.patchIn = 0.5; this.flush(); }
    if ((this.playersIn -= dt) <= 0) { this.playersIn = 0.09; if (this.seats.size > 1) this.all({ t: 'players', list: this.players() }); }
  }
  private flush() { const p = this.differ.patch(this.world); if (p) this.all({ t: 'patch', p }); }
  private emit(e: GameEvent) { if (e.to) this.seats.get(e.to)?.send({ t: 'event', e }); else this.all({ t: 'event', e }); }
  private all(m: ToClient, except?: string) { for (const [id, s] of this.seats) if (id !== except) s.send(m); }
}
