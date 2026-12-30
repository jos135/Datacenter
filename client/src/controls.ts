import * as THREE from 'three';
import { CABLE, DEF, FAULTS, PLACES, size } from '../../shared/catalog.ts';
import { cableLength, costOf, freePort, placeProblem, route } from '../../shared/commands.ts';
import { planCopy, type CopyPlan } from '../../shared/copy.ts';
import { repairSteps } from '../../shared/sim.ts';
import { fx } from '../../shared/research.ts';
import { planUpgrades } from '../../shared/upgrade.ts';
import { prefs } from './prefs';
import { EMOTES } from '../../shared/style.ts';
import { CARRY_DISCOUNT, CRISES } from '../../shared/crew.ts';
import { LAB_LEVEL } from '../../shared/lab.ts';
import { choice } from './ui/panels';
import type { Cable, CableKind, Crate, Machine } from '../../shared/types.ts';
import { cash, cmd, game, held, me } from './game';
import { play, wake } from './sound';
import { EYE, View } from './view';

export interface Ui { open: (panel: string, id?: number) => void; close: () => void; isOpen: () => boolean; chat: () => void; toast: (text: string, type?: string) => void }
const R = 0.27, REACH = 4.2, REPAIR = 0.9;
export type Aim = { machine?: Machine; board?: boolean; floor?: THREE.Vector3; loose?: Cable; cut?: Cable; crate?: Crate; spot?: { id: number; x: number; z: number; step: number } };
/** The crate this player is carrying. */
const carried = () => game.world?.crates.find(c => c.holders.includes(game.you));

export class Controls {
  yaw = 0; pitch = -0.08; keys = new Set<string>(); aim: Aim = {}; repair = 0;
  /** A machine that is being placed, or moved if it has an id. */
  placing: { kind: string; id?: number; r: number; x: number; z: number; why: string; carry?: boolean; /** The rack that is being copied. */ copy?: number } | null = null;
  private carry = false;
  private view: View; private ui: Ui; private bob = 0; private sent = 0; private ray = new THREE.Raycaster(); private drag: { id: number; x: number; y: number; far: number } | null = null; private swallow = 0; private cableAt = 0;
  constructor(view: View, ui: Ui) {
    this.view = view; this.ui = ui; const c = view.canvas;
    addEventListener('keydown', e => this.key(e)); addEventListener('keyup', e => { this.keys.delete(e.code); if (e.code === 'KeyC') this.release(); }); addEventListener('blur', () => this.keys.clear());
    c.addEventListener('contextmenu', e => e.preventDefault());
    c.addEventListener('pointerdown', e => {
      wake(); c.focus();
      if (this.locked) { this.press(e.button); return; }
      this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0 }; c.setPointerCapture(e.pointerId);
    });
    c.addEventListener('pointermove', e => {
      if (this.locked) { if (performance.now() > this.swallow) this.turn(e.movementX, e.movementY, 0.0022); return; }
      const d = this.drag;
      // After Escape the browser may wait for a key or click before it holds the mouse. Until then moving it turns the view as well.
      if (!d && this.want && e.pointerType === 'mouse') { this.turn(e.movementX, e.movementY, 0.0022); return; }
      if (!d || d.id !== e.pointerId) return;
      const dx = e.clientX - d.x, dy = e.clientY - d.y; d.far += Math.abs(dx) + Math.abs(dy); d.x = e.clientX; d.y = e.clientY; this.turn(dx, dy, 0.0034);
    });
    const up = (e: PointerEvent) => { const d = this.drag; this.drag = null; if (d && d.far < 6 && e.type === 'pointerup') { if (!this.placing && !held() && e.button === 0) this.lock(); else this.press(e.button); } };
    c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => { if (this.placing && Math.abs(e.deltaY) > 2) this.rotate(Math.sign(e.deltaY)); }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.swallow = performance.now() + 60;
      // Escape lets go of the mouse. The browser keeps that key for itself, so the menu opens here.
      if (this.locked) { this.wasLocked = true; if (!this.want || this.ui.isOpen()) this.unlock(); }
      else if (this.wasLocked) { this.wasLocked = false; const freed = this.freed; this.freed = false; if (freed) this.grab(); else { this.want = false; if (game.world && !this.ui.isOpen()) { if (this.placing) this.placing = null; this.ui.open('menu'); } } }
    });
    // Capture, so that the chat box cannot hide these keys. A new key or click is also what a browser may want before it gives the mouse back.
    addEventListener('keydown', e => { if (e.code === 'Escape') this.escape = true; else this.again(); }, true);
    addEventListener('keyup', e => { if (e.code === 'Escape') { this.escape = false; this.again(); } }, true);
    addEventListener('blur', () => { this.escape = false; }); addEventListener('pointerup', () => this.again());
  }
  get locked() { return document.pointerLockElement === this.view.canvas; }
  /** Holds the mouse, so that it turns the view. Dragging works too if the browser refuses. */
  lock() { if (!game.world || this.ui.isOpen()) return; this.want = true; this.again(); }
  private wasLocked = false; private freed = false; private want = false; private escape = false; private until = 0; private timer = 0;
  unlock() { this.want = false; if (this.locked) { this.freed = true; document.exitPointerLock(); } }
  private again() { this.until = performance.now() + 2500; this.grab(); }
  /** Asks for the mouse and keeps trying for a moment: browsers refuse for over a second after Escape. While Escape is down it waits, because that same press would let go of the mouse again. */
  private grab() {
    clearTimeout(this.timer); if (!this.want || this.locked || this.escape || this.ui.isOpen()) return;
    try { const p = this.view.canvas.requestPointerLock() as unknown as Promise<void> | undefined; p?.catch?.(() => {}); } catch { /* dragging still works */ }
    if (performance.now() < this.until) this.timer = window.setTimeout(() => this.grab(), 200);
  }
  private turn(dx: number, dy: number, k: number) { if (this.ui.isOpen()) return; k *= prefs.mouse / 100; if (prefs.flip) dy = -dy; this.yaw -= dx * k; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * k, -1.45, 1.45); }
  private rotate(n: number) { if (this.placing) { this.placing.r = (this.placing.r + n + 4) % 4; play('turn'); } }

  start(kind: string, id?: number) { const m = id === undefined ? undefined : game.world?.machines.find(q => q.id === id); this.placing = { kind, id, r: m?.r ?? this.facing(), x: 0, z: 0, why: '', carry: this.carry && id === undefined && this.canCarry(kind) }; this.ui.close(); this.view.canvas.focus(); this.lock(); }
  /** Places the same machine again. A rack comes with its parts, job and cables. */
  copy(m: Machine) {
    if (['core', 'pad'].includes(DEF[m.kind].role)) { this.ui.toast('One is enough.'); return; }
    this.start(m.kind); if (m.slots) Object.assign(this.placing!, { copy: m.id, r: m.r, carry: false });
  }
  private plan: { key: string; is: CopyPlan } | null = null;
  /** What the copy will cost and connect to here. Only worked out again when something changed. */
  private copied(p: NonNullable<Controls['placing']>) {
    const w = game.world!, m = p.copy === undefined ? undefined : w.machines.find(q => q.id === p.copy); if (!m) return null;
    const key = `${p.copy} ${p.x} ${p.z} ${p.r} ${game.rev}`; if (this.plan?.key !== key) this.plan = { key, is: planCopy(w, m, p.x, p.z, p.r) };
    return this.plan!.is;
  }
  private canCarry(kind: string) { return ['rack', 'source'].includes(DEF[kind].role); }
  /** New machines turn their front to the player. */
  private facing() { return ((Math.round(this.yaw / (Math.PI / 2)) % 4) + 4) % 4; }

  private press(button: number) {
    const w = game.world; if (!w || this.ui.isOpen()) return;
    const p = this.placing, c = held(), a = this.aim;
    if (button === 2) { if (p) { this.placing = null; play('click'); } else if (c) cmd({ c: 'cdrop' }); return; }
    if (button !== 0) return;
    if (p) {
      if (p.why) { this.ui.toast(p.why, 'bad'); play('no'); return; }
      if (p.copy !== undefined) { cmd({ c: 'copy', id: p.copy, x: p.x, z: p.z, r: p.r }); return; }
      if (p.id !== undefined) { cmd({ c: 'move', id: p.id, x: p.x, z: p.z, r: p.r }); this.placing = null; } else { cmd({ c: p.carry ? 'order' : 'place', kind: p.kind, x: p.x, z: p.z, r: p.r }); if (p.carry || !['rack', 'hub', 'desk'].includes(DEF[p.kind].role)) this.placing = null; }
    } else if (c) { if (a.machine) cmd({ c: 'cplug', id: a.machine.id }); else if (a.floor) { cmd({ c: 'cpoint', x: a.floor.x, z: a.floor.z }); play('click'); } }
    else if (a.board || a.machine || a.loose || a.crate || carried()) this.use();
  }
  use() {
    const a = this.aim, m = a.machine, box = carried() ?? a.crate;
    if (box) { cmd({ c: 'lift', id: box.id }); return; }
    if (a.spot) return;
    if (held()) { if (m) cmd({ c: 'cplug', id: m.id }); return; }
    if (a.loose) { cmd({ c: 'cgrab', id: a.loose.id }); return; }
    if (a.board) { this.ui.open('board'); return; }
    if (!m || m.fault) return;
    if (m.kind === 'pad') { this.ui.open('orbit'); return; }
    if (m.kind === 'arcade' || m.kind === 'pong') { cmd({ c: 'play', id: m.id }); return; }
    if (DEF[m.kind].role === 'coffee') { cmd({ c: 'coffee', id: m.id }); return; }
    this.ui.open('machine', m.id);
  }
  /** The cables this machine still has a free socket for, in the order they are offered. */
  private wires(m: Machine): CableKind[] { return (Object.keys(CABLE) as CableKind[]).filter(k => freePort(game.world!, m, k) >= 0); }
  /** The single cable key: it starts the right cable, lays corners and connects the other end. */
  private cable() {
    const a = this.aim, m = a.machine, c = held(); this.cableAt = performance.now();
    if (!c) {
      if (a.loose) { cmd({ c: 'cgrab', id: a.loose.id }); return; }
      if (!m) { this.ui.toast('Look at a machine to start a cable.'); return; }
      const kind = this.wires(m)[0];
      if (!kind) { this.ui.toast(DEF[m.kind].ports ? 'Every socket is in use.' : 'This machine needs no cables.'); return; }
      this.placing = null; cmd({ c: 'cstart', id: m.id, kind });
    } else if (m && m.id === c.a) {
      // Back at the start with nothing laid yet: change to the next kind this machine still needs.
      const next = this.next(m, c); if (next) { cmd({ c: 'cdrop' }); cmd({ c: 'cstart', id: m.id, kind: next }); }
    } else this.press(0);
  }
  private next(m: Machine, c: Cable) { if (c.pts.length) return; const all = Object.keys(CABLE) as CableKind[], free = this.wires(m), i = all.indexOf(c.kind); return [...all.slice(i + 1), ...all.slice(0, i)].find(k => free.includes(k)); }
  /** Holding the key works like dragging: letting go on another machine connects the cable. */
  private release() { const c = held(), m = this.aim.machine; if (c && m && m.id !== c.a && !this.ui.isOpen() && performance.now() - this.cableAt > 350) cmd({ c: 'cplug', id: m.id }); }
  private key(e: KeyboardEvent) {
    const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement;
    if (!game.world) return;
    if (e.code === 'Escape') { if (this.ui.isOpen()) this.ui.close(); else if (this.placing) this.placing = null; else this.ui.open('menu'); return; }
    if (typing || e.ctrlKey || e.metaKey || e.altKey) return;
    wake();
    if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) { if (this.ui.isOpen()) this.ui.close(); else this.ui.open('board'); } return; }
    if (e.code === 'KeyO' && !e.repeat && game.world.level >= 13) { if (this.ui.isOpen()) this.ui.close(); else this.ui.open('orbit'); return; }
    if (e.code === 'KeyL' && !e.repeat && game.world.level >= LAB_LEVEL) { if (this.ui.isOpen()) this.ui.close(); else { choice.tab = 'ai'; this.ui.open('board'); } return; }
    if (e.code === 'KeyB' && !e.repeat) { if (this.ui.isOpen()) this.ui.close(); else this.ui.open('shop'); return; }
    if (this.ui.isOpen()) { if (e.code === 'KeyE' && !e.repeat) this.ui.close(); return; }
    this.keys.add(e.code);
    if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    if (e.repeat) return;
    const m = this.aim.machine, c = held();
    const kinds: Record<string, CableKind> = { Digit1: 'power', Digit2: 'coolant', Digit3: 'network' };
    if (kinds[e.code]) { if (m) { this.placing = null; cmd({ c: 'cstart', id: m.id, kind: kinds[e.code] }); } else this.ui.toast(`Look at a machine to start a ${CABLE[kinds[e.code]].name.toLowerCase()}.`); }
    else if (e.code === 'KeyC') this.cable();
    else if (e.code === 'KeyE') this.use();
    else if (e.code === 'KeyR') this.rotate(1);
    else if (e.code === 'KeyT' && this.placing && this.placing.id === undefined && this.placing.copy === undefined && this.canCarry(this.placing.kind)) { this.carry = this.placing.carry = !this.placing.carry; play('click'); }
    else if (e.code === 'KeyU' && m?.slots) cmd({ c: 'improve', id: m.id });
    else if (e.code === 'KeyK' && m && !c && !carried()) this.copy(m);
    else if (e.code === 'KeyV') this.view.third = !this.view.third;
    else if (/^Digit[456]$/.test(e.code)) { this.view.third ||= game.players.length < 2; game.link?.send({ t: 'emote', kind: EMOTES[Number(e.code.at(-1)) - 4] }); }
    else if (e.code === 'KeyH') cmd({ c: 'five' });
    else if (e.code === 'KeyQ' && c) cmd({ c: 'cundo' });
    else if (e.code === 'KeyG' && m && !c) this.start(m.kind, m.id);
    else if (e.code === 'KeyX') { if (this.placing) this.placing = null; else if (c) cmd({ c: 'cdrop' }); else if (this.aim.crate && !carried()) cmd({ c: 'crateBack', id: this.aim.crate.id }); else if (this.aim.cut) cmd({ c: 'ccut', id: this.aim.cut.id }); }
    else if (e.code === 'KeyF') { const f = m ? new THREE.Vector3(m.x, DEF[m.kind].h + 0.2, m.z) : this.aim.floor; if (f) game.link?.send({ t: 'mark', x: f.x, y: f.y + 0.15, z: f.z, text: m ? (m.fault ? `${DEF[m.kind].name} is broken` : DEF[m.kind].name) : 'Here' }); }
    else if (e.code === 'Enter') { e.preventDefault(); this.ui.chat(); }
  }

  /** How high the feet are, and how fast they go up. */
  height = 0; private rise = 0;
  /** The top of what is under the feet. Low things can be jumped on. */
  private ground() { let top = 0; for (const m of game.world!.machines) { const d = DEF[m.kind], [w, l] = size(d, m.r); if (d.solid && d.h <= this.height + 0.12 && Math.abs(this.pos.x - m.x) < w / 2 + 0.12 && Math.abs(this.pos.z - m.z) < l / 2 + 0.12) top = Math.max(top, d.h); } return top; }
  private solid(x: number, z: number) {
    const w = game.world!, room = PLACES[w.location];
    if (Math.abs(x) > room.w / 2 - R - 0.05 || Math.abs(z) > room.d / 2 - R - 0.05) return true;
    const hit = (ox: number, oz: number, ow: number, od: number) => Math.abs(x - ox) < ow / 2 + R && Math.abs(z - oz) < od / 2 + R;
    return room.blocked.some(b => hit(...b)) || w.machines.some(m => { const d = DEF[m.kind]; return d.solid && d.h > this.height + 0.12 && hit(m.x, m.z, ...size(d, m.r)); });
  }
  pos = new THREE.Vector3(0, EYE, 1.6);
  update(dt: number) {
    const w = game.world, cam = this.view.camera; if (!w) return;
    const on = (...c: string[]) => (c.some(k => this.keys.has(k)) ? 1 : 0), open = this.ui.isOpen();
    const f = open ? 0 : on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), s = open ? 0 : on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
    if (f || s) {
      const box = carried(), load = box ? [1, 0.55, 0.95][Math.min(2, box.holders.length)] : 1, run = on('ShiftLeft', 'ShiftRight') && !(box && box.holders.length < 2) ? 1.55 : 1, v = 2.9 * run * load * fx(w, 'shoes', 1.12) * ((me()?.coffee ?? 0) > 0 ? 1.4 : 1) * dt / Math.hypot(f, s), sin = Math.sin(this.yaw), cos = Math.cos(this.yaw), stuck = this.solid(this.pos.x, this.pos.z);
      const x = this.pos.x + (-sin * f + cos * s) * v, z = this.pos.z + (-cos * f - sin * s) * v, room = PLACES[w.location];
      if (stuck || !this.solid(x, this.pos.z)) this.pos.x = x;
      if (stuck || !this.solid(this.pos.x, z)) this.pos.z = z;
      this.pos.x = THREE.MathUtils.clamp(this.pos.x, -room.w / 2 + 0.35, room.w / 2 - 0.35); this.pos.z = THREE.MathUtils.clamp(this.pos.z, -room.d / 2 + 0.35, room.d / 2 - 0.35);
      const b = this.bob; this.bob += dt * 9 * run; if (Math.floor(b / Math.PI) !== Math.floor(this.bob / Math.PI) && !this.rise) play('step');
    }
    const top = this.ground(), roof = PLACES[w.location].h - EYE - 0.2;
    if (!open && this.keys.has('Space') && this.height <= top + 0.02 && !this.rise && !carried()) { this.rise = 5; play('jump'); }
    if (this.rise || this.height > top) { this.rise -= 12.5 * dt; this.height += this.rise * dt; if (this.height > roof) { this.height = roof; this.rise = Math.min(0, this.rise); } if (this.height <= top && this.rise <= 0) { if (this.rise < -2) play('step'); this.height = top; this.rise = 0; } }
    else if (this.height < top) this.height = top;
    cam.position.set(this.pos.x, EYE + this.height + Math.sin(this.bob) * 0.018, this.pos.z); cam.rotation.set(this.pitch, this.yaw, 0, 'YXZ'); cam.updateMatrixWorld();
    if ((this.sent -= dt) <= 0) { this.sent = 0.09; const r = (n: number) => Math.round(n * 100) / 100; game.link?.send({ t: 'move', x: r(this.pos.x), z: r(this.pos.z), yaw: r(this.yaw % (Math.PI * 2)), pitch: r(this.pitch), ...(this.height > 0.01 && { y: r(this.height) }) }); }
    this.view.eye.copy(cam.position); this.view.eyeYaw = this.yaw; this.look();
    if (this.view.third) { const room = PLACES[w.location], back = new THREE.Vector3(Math.sin(this.yaw) * Math.cos(this.pitch), 0.08 - Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(2.3); cam.position.add(back); cam.position.x = THREE.MathUtils.clamp(cam.position.x, -room.w / 2 + 0.2, room.w / 2 - 0.2); cam.position.z = THREE.MathUtils.clamp(cam.position.z, -room.d / 2 + 0.2, room.d / 2 - 0.2); cam.position.y = THREE.MathUtils.clamp(cam.position.y, 0.4, room.h - 0.3); cam.updateMatrixWorld(); }
    // Holding E repairs step by step.
    const m = this.aim.machine, spot = this.aim.spot;
    if ((m?.fault || spot) && !open && !held() && !carried() && this.keys.has('KeyE')) { this.repair += dt / REPAIR; if (this.repair >= 1) { this.repair = 0; cmd(spot ? { c: 'fix', id: spot.id } : { c: 'repair', id: m!.id }); play('turn'); } } else this.repair = 0;
  }
  private look() {
    const w = game.world!, cam = this.view.camera, a: Aim = {}, p = this.placing, mine = held(); this.ray.setFromCamera(new THREE.Vector2(), cam); const ray = this.ray.ray;
    const bx = new THREE.Box3(), hit = new THREE.Vector3(); let near = p || mine ? 7 : REACH;
    const floor = ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit)?.clone(), room = PLACES[w.location];
    if (!p) for (const m of w.machines) {
      const d = DEF[m.kind], [sx, sz] = size(d, m.r), pad = d.role === 'hub' ? 0.08 : 0; bx.min.set(m.x - sx / 2 - pad, 0, m.z - sz / 2 - pad); bx.max.set(m.x + sx / 2 + pad, d.h + pad, m.z + sz / 2 + pad);
      if (bx.containsPoint(ray.origin)) continue;
      const q = ray.intersectBox(bx, hit); if (q) { const l = q.distanceTo(ray.origin); if (l < near) { near = l; a.machine = m; } }
    }
    if (floor && floor.distanceTo(ray.origin) < near && Math.abs(floor.x) < room.w / 2 && Math.abs(floor.z) < room.d / 2) { a.floor = floor; a.machine = undefined; }
    if (!p && !mine) {
      const box = carried(), try1 = (x: number, z: number, w: number, h: number) => { bx.min.set(x - w / 2, 0, z - w / 2); bx.max.set(x + w / 2, h, z + w / 2); const q = ray.intersectBox(bx, hit), l = q ? q.distanceTo(ray.origin) : 99; if (l >= near) return false; near = l; a.machine = undefined; a.floor = undefined; return true; };
      if (!box) { for (const c of w.crates) if (try1(c.x, c.z, 1.1, 0.95)) { a.crate = c; a.spot = undefined; } for (const s of w.crisis?.spots ?? []) if (try1(s.x, s.z, 0.95, w.crisis!.type === 'flood' ? 0.35 : 1.35)) { a.spot = s; a.crate = undefined; } }
      const b = this.view.boardBox; if (b && !a.machine) { const q = ray.intersectBox(b, hit); if (q && q.distanceTo(ray.origin) < 9 && (!floor || q.distanceTo(ray.origin) < floor.distanceTo(ray.origin))) a.board = true; }
      if (a.floor) for (const c of w.cables) {
        const e = View.looseEnd(c); if (e && Math.hypot(e[0] - a.floor.x, e[1] - a.floor.z) < 0.35) { a.loose = c; break; }
        if (c.b === null) continue;
        const r = route(w, c); for (let i = 1; i < r.length; i++) { const [x0, z0] = r[i - 1], [x1, z1] = r[i], l = (x1 - x0) ** 2 + (z1 - z0) ** 2, k = l ? Math.max(0, Math.min(1, ((a.floor.x - x0) * (x1 - x0) + (a.floor.z - z0) * (z1 - z0)) / l)) : 0; if (Math.hypot(x0 + (x1 - x0) * k - a.floor.x, z0 + (z1 - z0) * k - a.floor.z) < 0.11) a.cut = c; }
      }
    }
    this.aim = a;
    if (p) {
      const at = floor && floor.distanceTo(ray.origin) < 7 ? floor : ray.origin.clone().add(ray.direction.clone().setY(0).normalize().multiplyScalar(3.5));
      p.x = Math.round(at.x * 4) / 4; p.z = Math.round(at.z * 4) / 4; if (p.copy !== undefined && !w.machines.some(q => q.id === p.copy)) p.copy = undefined;
      p.why = placeProblem(w, p.kind, p.x, p.z, p.r, p.id ?? -1); const price = this.price(p); if (!p.why && p.id === undefined && w.money < price) p.why = `You need ${cash(price)}.`;
      this.view.showGhost(p.kind, p.x, p.z, p.r, !p.why);
    } else this.view.showGhost(null);
    this.view.highlight(!p && a.machine ? a.machine : null, a.crate ? { x: a.crate.x, z: a.crate.z, w: 1.2, h: 1 } : a.spot ? { x: a.spot.x, z: a.spot.z, w: 0.95, h: w.crisis?.type === 'flood' ? 0.35 : 1.4 } : undefined);
    const dir = ray.direction; this.view.handAt = !mine ? null : a.machine ? [ray.origin.x + dir.x * near, Math.max(0.1, ray.origin.y + dir.y * near), ray.origin.z + dir.z * near] : a.floor ? [Math.round(a.floor.x * 8) / 8, 0.04, Math.round(a.floor.z * 8) / 8] : [ray.origin.x + dir.x * 1.3, Math.max(0.3, 1.1 + dir.y), ray.origin.z + dir.z * 1.3];
  }

  private price(p: NonNullable<Controls['placing']>) { return this.copied(p)?.price ?? Math.round(costOf(game.world!, p.kind) * (p.carry ? 1 - CARRY_DISCOUNT : 1)); }
  /** Short help for what the player looks at. Each entry is a key and what it does. */
  prompts(): { title: string; info?: string; keys: [string, string][] } | null {
    const w = game.world; if (!w || this.ui.isOpen()) return null;
    const p = this.placing, c = held(), a = this.aim, m = a.machine;
    if (p && p.copy !== undefined) {
      const q = this.copied(p), n = q?.wires.length ?? 0;
      return { title: `Copy of this rack, ${cash(this.price(p))}`, info: p.why || (q?.open.length ? `Connects ${n} of ${n + q.open.length} cables. Add a splitter near here for the rest.` : n ? `With the same parts and job. Cables that connect by themselves: ${n}.` : 'With the same parts and job. The original has no cables to copy.'), keys: [['Click', 'Place'], ['R', 'Turn'], ['X', 'Stop']] };
    }
    if (p) return { title: p.id === undefined ? `${DEF[p.kind].name}, ${cash(this.price(p))}` : `Move ${DEF[p.kind].name.toLowerCase()}`, info: p.why || (p.id === undefined ? p.carry ? 'Comes in a crate by the door. You carry it here.' : undefined : 'Its cables come off.'), keys: [['Click', p.carry ? 'Order it here' : 'Place'], ['R', 'Turn'], ...(p.id === undefined && this.canCarry(p.kind) ? [['T', p.carry ? 'Have it delivered' : 'Carry it yourself, 15% off'] as [string, string]] : []), ['X', 'Stop']] };
    const box = carried();
    if (box) return { title: `Carrying a ${DEF[box.kind].name.toLowerCase()}`, info: box.holders.length > 1 ? 'Together you walk at full speed.' : 'Alone you walk slowly. A friend can take the other side.', keys: [['E', 'Put it down']] };
    if (a.crate) return { title: `Crate: ${DEF[a.crate.kind].name.toLowerCase()}`, info: 'Bring it to the green frame.', keys: [['E', a.crate.holders.length ? 'Help carry' : 'Lift'], ...(a.crate.holders.length ? [] : [['X', `Send back for ${cash(a.crate.price)}`] as [string, string]])] };
    if (a.spot && w.crisis) { const q = CRISES[w.crisis.type]; return { title: q.spot, info: `Step ${a.spot.step + 1} of ${q.steps.length}`, keys: [['Hold E', q.steps[a.spot.step] ?? 'Finish']] }; }
    if (c) { const h = this.view.handAt, l = cableLength(route(w, c, h ? [h[0], h[2]] : undefined)); return { title: CABLE[c.kind].name, info: `${l.toFixed(1)} m, ${cash(l * CABLE[c.kind].price)}`, keys: m?.id === c.a ? [...(this.next(m, c) ? [['C', `Switch to ${CABLE[this.next(m, c)!].name.toLowerCase()}`] as [string, string]] : []), ['X', 'Put it back']] : m ? [['C', `Plug into ${DEF[m.kind].name.toLowerCase()}`], ['Q', 'Undo']] : [['C', 'Lay it here'], ['Q', 'Undo'], ['X', 'Put it down']] }; }
    if (a.loose) return { title: `Loose ${CABLE[a.loose.kind].name.toLowerCase()}`, keys: [['C', 'Pick up']] };
    if (a.board) return { title: 'Mission Board', keys: [['E', 'Open']] };
    if (m) {
      const d = DEF[m.kind], n = this.view.numbers.get(m.id), title = n ? `Rack ${String(n).padStart(2, '0')}` : m.worker ? `${m.worker.name}'s ${d.name.toLowerCase()}`.replace("A drone's drone dock", 'Drone dock') : d.name;
      if (m.fault) { const f = FAULTS[m.fault.type]; return { title: `${title}: ${f.name.toLowerCase()}`, info: `Step ${m.fault.step + 1} of ${repairSteps(w, m)}`, keys: [['Hold E', f.steps[m.fault.step]]] }; }
      const s = m.s, unit = d.feeds === 'network' ? 'racks' : 'kW', info = m.slots ? View.state(m) || `${(s?.out ?? 0).toLocaleString('en-US')} cu` : d.feeds && s ? (s.cap ? `${Math.round(s.load * s.cap * 10) / 10} of ${s.cap} ${unit}${s.load > 1 ? '. Overloaded!' : ''}` : `Not connected to a ${d.feeds === 'power' ? 'generator' : d.feeds === 'coolant' ? 'chiller' : 'modem'}`) : undefined;
      const wires: [string, string][] = this.wires(m).slice(0, 1).map(k => ['C', CABLE[k].name]);
      return { title, info, keys: [['E', m.kind === 'arcade' || m.kind === 'pong' ? 'Play' : d.role === 'pad' ? 'Orbit view' : d.role === 'coffee' ? 'Drink coffee' : 'Open'], ...wires, ...(m.slots && planUpgrades(w, [m]).changes.length ? [['U', 'Upgrade'] as [string, string]] : []), ...(['core', 'pad'].includes(d.role) ? [] : [['K', 'Copy'] as [string, string]]), ['G', 'Move']] };
    }
    if (a.cut) return { title: CABLE[a.cut.kind].name, keys: [['X', 'Remove']] };
    return null;
  }
}
