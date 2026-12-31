import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { N8AOPass } from 'n8ao';
import { DEF, FAULTS, GENRE, KINDS, PLACES, portPos, size } from '../../shared/catalog.ts';
import { LEVELS } from '../../shared/campaign.ts';
import { route } from '../../shared/commands.ts';
import { dropPos, trayLength, TRAY_Y, type TrayPlan } from '../../shared/trays.ts';
import { rackSpec, updateDue } from '../../shared/sim.ts';
import type { Helper, Cable, Machine, Player, Vec2, World } from '../../shared/types.ts';
import { big, cash, clock, game, held } from './game';
import { store } from './net';
import { bot, drone, type Bot } from './world/bot';
import { buildMachine, drawFace, looksLike, modeColor, rackFace, rocket } from './world/machines';
import { Orbit } from './world/orbit';
import { glow, time } from './world/materials';
import { Batches, type Placed } from './world/batches';
import { outside } from './world/sky';
import { HATCH, loudness, PEEK } from '../../shared/feud.ts';
import { songTime } from './neighbours';
import { daylight, hour } from '../../shared/style.ts';
import { crateArt, spotArt, targetArt } from './world/props';
import { buildPlace, type Room } from './world/places';
import { bake, cable, fromChunks, mesh, trayArt, type Chunk, type Screen, type V3 } from './world/shapes';

interface Shown { root: THREE.Group; parts: Placed; look: string; face?: Screen; said?: string; alarm: THREE.Mesh; person?: Bot; who?: string }
interface Walker { root: THREE.Object3D; bot?: Bot; x: number; z: number; yaw: number; target: { x: number; z: number; yaw: number; pitch: number; y?: number }; key: string; moving: number; emote?: string; until?: number; up?: number; trail?: Trail; hover?: number }
/** What a helper still has to walk on screen: news from the server comes twice a second, and in between it keeps walking. */
interface Trail { x: number; z: number; yaw: number; todo: Vec2[]; way: Vec2[]; hx: number; hz: number; speed: number }
const NEWS = 0.6;
const STAFF_COLOR: Record<string, string> = { technician: '#f2b01e', developer: '#8f6be8', marketer: '#e85c8a' };
export const EYE = 1.55;

export class View {
  canvas: HTMLCanvasElement; renderer: THREE.WebGLRenderer; scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(68, 1, 0.05, 90);
  high = store.get('g2g-quality') !== 'low';
  private composer: EffectComposer; private ao: N8AOPass; private bloom: UnrealBloomPass;
  private room: Room | null = null; private place = -1; private sign = ''; private boardAt = -9;
  private machines = new Map<number, Shown>(); private cables = new Map<number, { root?: THREE.Group; parts?: Placed; key: string }>(); private trays = new Map<number, Placed>(); private batches = new Batches(); private walkers = new Map<string, Walker>();
  private chunks = new Map<string, Chunk[]>(); private ghost: { root: THREE.Group; kind: string } | null = null;
  /** How far the hatch of the neighbours is open, from 0 to 1. */
  get hatch() { return this.room?.hatch.open ?? 0; }
  /** Times at which the neighbours knock on the frame. */
  raps: number[] = [];
  private nextDoor(w: World, t: number, dt: number) {
    if (!this.room) return; const f = w.feud, loud = game.world ? loudness(w) : 0, q = HATCH[w.location], x = PLACES[w.location].w / 2, a = f.answer;
    const close = (px: number, pz: number) => Math.hypot(px - x, pz - q.z) < PEEK, open = !!game.world && (!!f.duel || !!a || loud > 0 && (f.friends || close(this.eye.x, this.eye.z) || game.players.some(p => p.id !== game.you && close(p.x, p.z))));
    const now = performance.now() / 1000, rap = Math.max(0, ...this.raps.map(r => 1 - Math.abs(now - r) / 0.14));
    this.room.hatch.update({ open, mode: a ? 'listen' : f.duel ? 'wild' : loud ? 'dance' : 'idle', beat: songTime() / 0.4, rap, look: THREE.MathUtils.clamp((this.eye.z - q.z) * 0.4, -0.9, 0.9) }, t, dt);
  }
  private lights: THREE.PointLight[] = []; private frame = 0; private shownWorld: World | null = null; private rev = -1;
  private props = new Map<string, { root: THREE.Object3D; x: number; z: number }>();
  numbers = new Map<number, number>();
  tint = { ok: new THREE.MeshBasicMaterial({ color: '#45f0a0', transparent: true, opacity: 0.4, depthWrite: false }), no: new THREE.MeshBasicMaterial({ color: '#ff5a4a', transparent: true, opacity: 0.4, depthWrite: false }) };
  private outline = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.7 }));

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 0.95;
    this.scene.background = new THREE.Color('#0b0f14');
    this.scene.environment = new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(), 0.04).texture; this.scene.environmentIntensity = 0.32;
    for (let i = 0; i < 4; i++) { const l = new THREE.PointLight('#fff', 0, 2.4, 2); this.lights.push(l); this.scene.add(l); }
    this.outline.visible = false; this.scene.add(this.outline, this.batches.root);
    this.composer = new EffectComposer(r);
    this.ao = new N8AOPass(this.scene, this.camera, 1, 1); Object.assign(this.ao.configuration, { aoRadius: 0.45, distanceFalloff: 0.6, intensity: 3.2, gammaCorrection: false });
    this.bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.45, 1.25);
    this.composer.addPass(this.ao); this.composer.addPass(this.bloom); this.composer.addPass(new OutputPass()); this.composer.addPass(new SMAAPass());
    addEventListener('resize', () => this.resize()); this.quality(this.high);
  }
  setFov(n: number) { this.camera.fov = n; this.camera.updateProjectionMatrix(); }
  quality(high: boolean) { this.high = high; store.set('g2g-quality', high ? 'high' : 'low'); this.resize(); }
  private resize() {
    const ratio = Math.min(devicePixelRatio, this.high ? 1.5 : 1) * (Number(store.get('g2g-scale')) || 1);
    this.renderer.setPixelRatio(ratio); this.composer.setPixelRatio(ratio);
    this.renderer.setSize(innerWidth, innerHeight, false); this.composer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight; this.camera.updateProjectionMatrix();
  }
  get boardBox() { return this.room?.boardBox; }

  private art(m: Machine, look: string, n: number, on: boolean, stage: number) {
    let c = this.chunks.get(look);
    if (!c) {
      if (this.chunks.size > 250) this.chunks.clear();
      this.chunks.set(look, c = bake(buildMachine(m, n, on, stage)));
    }
    return c;
  }
  static state(m: Machine) {
    if (m.fault) return FAULTS[m.fault.type].name;
    const miss = rackSpec(m).missing, s = m.s;
    return miss ? `Needs ${miss.replace(/^an? /, '')}` : !s ? '' : !s.p ? 'No power' : !s.c ? 'No cooling' : !s.n ? 'No network' : s.p < 1 ? 'Low power' : s.c < 1 ? 'Too hot' : s.n < 1 ? 'Slow network' : '';
  }

  /** Brings the 3D world in line with what the server says. */
  private sync(w: World) {
    if (w.location !== this.place || w.name !== this.sign) {
      if (this.room) { this.scene.remove(this.room.root); this.room.root.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); if (o instanceof THREE.Light) o.dispose(); }); }
      this.room = buildPlace(w.location, w.name); this.scene.add(this.room.root); this.place = w.location; this.sign = w.name; this.boardAt = -9;
      // Trays hang from the roof, so a new building needs new ones.
      for (const t of this.trays.values()) t.remove(); this.trays.clear();
    }
    const seen = new Set<number>(); let n = 0; this.numbers.clear();
    for (const m of w.machines) {
      seen.add(m.id);
      const num = m.slots ? ++n : 0, on = !!m.s?.on, stage = m.kind === 'pad' ? w.swarm.ready : w.core.stage, look = looksLike(m, num, on, stage); this.numbers.set(m.id, num);
      let s = this.machines.get(m.id);
      if (!s || s.look !== look) {
        if (s) { this.scene.remove(s.root); s.parts.remove(); }
        const art = this.art(m, look, num, on, stage), root = fromChunks(art.filter(c => c.mat.transparent)), d = DEF[m.kind], parts = this.batches.add(art.filter(c => !c.mat.transparent), root.matrix);
        const alarm = mesh(new THREE.SphereGeometry(0.09, 16, 12), glow('#ff4538', 4), [0, d.h + 0.28, 0], false); alarm.visible = false; root.add(alarm);
        s = { root, parts, look, alarm, face: s?.face, said: s?.said };
        if (m.slots) { s.face ??= rackFace(); root.add(s.face); }
        this.machines.set(m.id, s); this.scene.add(root);
      }
      s.root.position.set(m.x, 0, m.z); s.root.rotation.y = m.r * Math.PI / 2; const spot = [m.x, m.z, m.r].join(); if (s.root.userData.spot !== spot) { s.root.userData.spot = spot; s.root.updateMatrix(); s.parts.move(s.root.matrix); } s.alarm.visible = !!m.fault;
      if (s.face) { const state = View.state(m), said = [num, state, m.mode, m.s && [m.s.out, m.s.kw, m.s.p, m.s.c, m.s.n]].join(); if (s.said !== said) { s.said = said; s.face.redraw(drawFace(m, num, state)); } }
      const who = m.worker && m.worker.role !== 'drone' && m.worker.role !== 'technician' ? m.worker.role + m.worker.name : undefined;
      if (s.who !== who) { if (s.person) s.root.remove(s.person.root); s.person = undefined; s.who = who; }
      if (who && !s.person) { s.person = bot(STAFF_COLOR[m.worker!.role], 1); s.person.root.position.set(0, 0, -0.38); s.root.add(s.person.root); }
    }
    for (const [id, s] of this.machines) if (!seen.has(id)) { this.scene.remove(s.root); s.parts.remove(); this.machines.delete(id); }
    const keep = new Set<string>(), prop = (key: string, x: number, z: number, make: () => THREE.Object3D, r = 0) => { keep.add(key); let q = this.props.get(key); if (!q) { const root = make(); root.position.set(x, 0, z); root.rotation.y = r; this.scene.add(root); this.props.set(key, q = { root, x, z }); } q.x = x; q.z = z; };
    for (const c of w.crates) { prop(`crate${c.id}`, c.x, c.z, () => crateArt(c.kind)); prop(`to${c.id}`, c.tx, c.tz, () => targetArt(c)); }
    if (w.crisis) for (const s of w.crisis.spots) prop(`spot${w.crisis.type}${s.id}:${s.x}:${s.z}`, s.x, s.z, () => spotArt(w.crisis!.type));
    for (const [key, q] of this.props) if (!keep.has(key)) { this.scene.remove(q.root); this.props.delete(key); }
    const hung = new Set<number>();
    for (const t of w.trays) {
      hung.add(t.id); if (this.trays.has(t.id)) continue;
      const y = TRAY_Y[w.location], art = trayArt(trayLength(t), PLACES[w.location].h - y), at = new THREE.Matrix4().makeRotationY(t.a[1] === t.b[1] ? 0 : Math.PI / 2).setPosition((t.a[0] + t.b[0]) / 2, y, (t.a[1] + t.b[1]) / 2);
      this.trays.set(t.id, this.batches.add(bake(art), at));
    }
    for (const [id, t] of this.trays) if (!hung.has(id)) { t.remove(); this.trays.delete(id); }
    const have = new Set<number>();
    for (const c of w.cables) { have.add(c.id); if (c.holder === null || c.b !== null) this.lay(w, c); }
    for (const [id, c] of this.cables) if (!have.has(id)) this.unlay(id, c);
  }
  private unlay(id: number, c: { root?: THREE.Group; parts?: Placed }) { c.parts?.remove(); if (c.root) { this.scene.remove(c.root); c.root.traverse(o => { if (o instanceof THREE.Mesh) o.geometry.dispose(); }); } this.cables.delete(id); }
  /** Draws one cable. A held cable follows the hand of the player who holds it. */
  private lay(w: World, c: Cable, hand?: V3, plug?: Machine) {
    const a = w.machines.find(m => m.id === c.a), b = c.b === null ? undefined : w.machines.find(m => m.id === c.b); if (!a) return;
    const key = [a.x, a.z, a.r, b && [b.x, b.z, b.r], c.pts.join(';'), c.pa, c.pb, c.over && [a.kind, w.location, c.over.join(';')], hand?.map(v => v.toFixed(2)), plug?.id].join('|'), old = this.cables.get(c.id);
    if (old?.key === key) return;
    if (old) this.unlay(c.id, old);
    if (c.over && b) { this.cables.set(c.id, { parts: this.batches.add(bake(cable(c.kind, this.hang(w, c, a, b))), new THREE.Matrix4()), key }); return; }
    const y = { power: 0.024, coolant: 0.036, network: 0.014 }[c.kind], off = (c.id % 5 - 2) * (c.kind === 'network' ? 0.03 : 0.045), from = portPos(a, c.kind, c.pa);
    const lift = (id: number) => (id % 3) * 0.004, floor = route(w, c, hand && [hand[0], hand[2]]);
    const pts: V3[] = [[from.x, from.y, from.z], ...floor.map((q, i): V3 => { const inner = i > 0 && i < floor.length - 1; return [q[0] + (inner ? off : 0), y + lift(c.id), q[1] + (inner ? off : 0)]; })];
    // Keep runs straight after shifting the corners sideways.
    for (let i = 1; i < pts.length - 1; i++) { const p = pts[i], q = pts[i + 1], f = floor[i - 1], g = floor[i]; if (!f || !g) continue; if (i === 1 && f[0] === g[0]) q[0] = p[0]; else if (i === 1) q[2] = p[2]; }
    if (b) { const l = pts.at(-1)!, k = pts.at(-2)!, f = floor.at(-1)!, g = floor.at(-2)!; if (floor.length > 2) { if (f[0] === g[0]) k[0] = l[0]; else if (f[1] === g[1]) k[2] = l[2]; } const to = portPos(b, c.kind, c.pb); pts.push([to.x, to.y, to.z]); }
    if (hand) pts.push([hand[0], hand[1], hand[2]]);
    const root = cable(c.kind, pts);
    // A cable in the hand changes all the time. One that lies still joins the batches.
    if (hand) { this.scene.add(root); this.cables.set(c.id, { root, key }); } else this.cables.set(c.id, { parts: this.batches.add(bake(root), new THREE.Matrix4()), key });
  }

  /** The line of a cable that goes up, over the trays and down again. Cables lie side by side in the tray. */
  private hang(w: World, c: Cable, a: Machine, b: Machine): V3[] {
    const p = dropPos(a, c.kind, c.pa), q = dropPos(b, c.kind, c.pb), flat = route(w, c), same = (m: number, n: number) => Math.abs(m - n) < 0.01;
    const line = flat.filter((v, i) => !i || i === flat.length - 1 || ![0, 1].some(k => same(flat[i - 1][k], v[k]) && same(v[k], flat[i + 1][k])));
    const off = (c.id * 5 % 9 - 4) * 0.032, y = TRAY_Y[w.location] - 0.012 + { power: 0.012, coolant: 0.03, network: 0.055 }[c.kind] + c.id % 3 * 0.004, n = line.length - 1;
    // The corners shift sideways. The first and last piece stay straight above their machine.
    const up = line.map(([x, z], i): V3 => { if (!i || i === n) return [x, y, z]; const keep = (k: number) => (i === 1 && same(line[0][k], line[1][k])) || (i === n - 1 && same(line[n][k], line[n - 1][k])); return [x + (keep(0) ? 0 : off), y, z + (keep(1) ? 0 : off)]; });
    const s = portPos(a, c.kind, c.pa), e = portPos(b, c.kind, c.pb), foot = (m: Machine, o: typeof s, d: typeof p): V3[] => (m.slots ? [[d.x, d.y, d.z]] : [[o.x, o.y, o.z], [d.via[0], d.y, d.via[1]], [d.x, d.y, d.z]]);
    return [...foot(a, s, p), ...up, ...foot(b, e, q).reverse()];
  }

  private plan: THREE.Group | null = null;
  /** Shows where a new tray will hang, with its shadow on the floor to aim by. */
  showTray(t: Pick<TrayPlan, 'a' | 'b'> | null, ok = true) {
    if (!t) { if (this.plan) this.plan.visible = false; return; }
    if (!this.plan) { this.plan = new THREE.Group(); for (const h of [0.07, 0.01]) this.plan.add(new THREE.Mesh(new THREE.BoxGeometry(1, h, 0.34), this.tint.ok)); this.plan.add(new THREE.Mesh(new THREE.BoxGeometry(0.02, 1, 0.02), this.tint.ok)); this.scene.add(this.plan); }
    const y = TRAY_Y[Math.max(0, this.place)], [up, floor, rod] = this.plan.children as THREE.Mesh[], len = trayLength(t) + 0.32, along = t.a[1] === t.b[1];
    this.plan.visible = true; for (const o of [up, floor]) { o.scale.x = len; o.rotation.y = along ? 0 : Math.PI / 2; o.position.set((t.a[0] + t.b[0]) / 2, o === up ? y : 0.02, (t.a[1] + t.b[1]) / 2); }
    rod.scale.y = y; rod.position.set(t.b[0], y / 2, t.b[1]); for (const o of [up, floor, rod]) o.material = ok ? this.tint.ok : this.tint.no;
  }
  outlineTray(t: Pick<TrayPlan, 'a' | 'b'>) { const flat = t.a[1] === t.b[1], l = trayLength(t) + 0.34; this.outline.visible = true; this.outline.scale.set(flat ? l : 0.36, 0.1, flat ? 0.36 : l); this.outline.position.set((t.a[0] + t.b[0]) / 2, TRAY_Y[Math.max(0, this.place)], (t.a[1] + t.b[1]) / 2); }

  /** The end of a loose cable, so that a friend can pick it up. */
  static looseEnd(c: Cable): Vec2 | null { return c.b === null && !c.holder ? c.pts.at(-1) ?? null : null; }

  showGhost(kind: string | null, x = 0, z = 0, r = 0, ok = true) {
    if (this.ghost && this.ghost.kind !== kind) { this.scene.remove(this.ghost.root); this.ghost = null; }
    if (!kind) return;
    if (!this.ghost) { const m = { id: 0, kind, x: 0, z: 0, r: 0, ...(DEF[kind].role === 'rack' && { slots: Array(8).fill(null) }) } as Machine; const root = fromChunks(this.art(m, `ghost-${kind}`, 0, false, 0), this.tint.ok); this.scene.add(root); this.ghost = { root, kind }; }
    this.ghost.root.position.set(x, 0, z); this.ghost.root.rotation.y = r * Math.PI / 2;
    const mat = ok ? this.tint.ok : this.tint.no; this.ghost.root.traverse(o => { if (o instanceof THREE.Mesh) o.material = mat; });
  }
  highlight(m: Machine | null, at?: { x: number; z: number; w: number; h: number }) {
    this.outline.visible = !!m || !!at; if (at) { this.outline.scale.set(at.w, at.h, at.w); this.outline.position.set(at.x, at.h / 2, at.z); return; } if (!m) return;
    const d = DEF[m.kind], [sx, sz] = size(d, m.r); this.outline.scale.set(sx + 0.04, d.h + 0.03, sz + 0.04); this.outline.position.set(m.x, d.h / 2, m.z);
  }

  private people(w: World, t: number, dt: number) {
    const keep = new Set<string>();
    const step = (id: string, key: string, make: () => { root: THREE.Object3D; bot?: Bot }, to: Walker['target'], y: number, working = false) => {
      keep.add(id); let q = this.walkers.get(id);
      if (!q || q.key !== key) { if (q) this.scene.remove(q.root); const n = make(); q = { ...n, x: to.x, z: to.z, yaw: to.yaw, target: to, key, moving: 0 }; this.walkers.set(id, q); this.scene.add(n.root); }
      const k = 1 - Math.exp(-dt * 12), dx = to.x - q.x, dz = to.z - q.z; q.x += dx * k; q.z += dz * k;
      q.moving = Math.hypot(dx, dz) > 0.03 ? 0.2 : q.moving - dt;
      q.yaw += Math.atan2(Math.sin(to.yaw - q.yaw), Math.cos(to.yaw - q.yaw)) * k;
      const up = to.y ?? 0; q.up = (q.up ?? 0) + (up - (q.up ?? 0)) * Math.min(1, dt * 18); q.root.position.set(q.x, y + q.up, q.z); q.root.rotation.y = q.yaw; q.bot?.animate(t, q.moving > 0, working, to.pitch, t < (q.until ?? 0) ? q.emote : ''); this.now = t; q.target = to; return q;
    };
    for (const p of game.players) if (p.id !== game.you || this.third) { const holds = w.cables.some(c => c.holder === p.id) || w.crates.some(c => c.holders.includes(p.id)); step(p.id, p.color + p.face + (p.hat ?? ''), () => { const b = bot(p.color, p.face, false, p.hat); return { root: b.root, bot: b }; }, p.id === game.you ? { x: this.eye.x, z: this.eye.z, yaw: this.eyeYaw + Math.PI, pitch: 0, y: this.eye.y - EYE } : { x: p.x, z: p.z, yaw: p.yaw + Math.PI, pitch: p.pitch, y: p.y }, 0, holds); }
    for (const h of w.helpers) {
      const home = w.machines.find(m => m.id === h.id), job = w.machines.find(m => m.id === h.job); if (!home?.worker) continue;
      const fly = home.worker.role === 'drone', id = `h${h.id}`, at = job ?? home, q = this.stroll(this.walkers.get(id)?.trail, h, dt), walking = q.todo.length > 0, parked = fly && !job && !walking && !h.way?.length;
      if (!walking && !parked) q.yaw = Math.atan2(at.x - q.x, at.z - q.z);
      const s = step(id, home.worker.role, () => { if (fly) return { root: drone() }; const b = bot(STAFF_COLOR.technician, 0, true); return { root: b.root, bot: b }; }, { x: q.x, z: q.z, yaw: q.yaw, pitch: 0 }, 0, !!job && !walking && h.wait > 0);
      s.trail = q; if (fly) { const up = s.hover ?? 0.35, to = parked ? 0.35 : 1.9; s.hover = up + (to - up) * (1 - Math.exp(-dt * 4)); s.root.position.y = s.hover + (parked ? 0 : Math.sin(t * 3) * 0.06); }
    }
    for (const [id, q] of this.walkers) if (!keep.has(id)) { this.scene.remove(q.root); this.walkers.delete(id); }
    for (const s of this.machines.values()) s.person?.animate(t, false, true);
  }
  /** Lets a helper walk every metre of its way at an even speed, along the same corners as on the server. */
  private stroll(q: Trail | undefined, h: Helper, dt: number): Trail {
    const way = h.way ?? [];
    if (!q) return { x: h.x, z: h.z, yaw: 0, todo: [], way, hx: h.x, hz: h.z, speed: 0 };
    if (q.hx !== h.x || q.hz !== h.z) {
      // Corners that are gone from its way were passed since the last news.
      const n = q.way.length - way.length, passed = n > 0 && JSON.stringify(q.way.slice(n)) === JSON.stringify(way) ? q.way.slice(0, n) : [];
      if (q.todo.length > 40) q.todo = [];
      q.todo.push(...passed, [h.x, h.z]); q.hx = h.x; q.hz = h.z;
      let len = 0, x = q.x, z = q.z; for (const p of q.todo) { len += Math.hypot(p[0] - x, p[1] - z); [x, z] = p; } q.speed = len / NEWS;
    }
    q.way = way;
    for (let far = q.speed * dt; q.todo.length && far > 0;) {
      const [x, z] = q.todo[0], dist = Math.hypot(x - q.x, z - q.z); if (dist > 0.01) q.yaw = Math.atan2(x - q.x, z - q.z);
      if (dist > far) { q.x += (x - q.x) * far / dist; q.z += (z - q.z) * far / dist; break; }
      q.x = x; q.z = z; far -= dist; q.todo.shift();
    }
    return q;
  }
  private now = 0;
  /** Seen from behind, to look at your own robot. */
  third = false; eye = new THREE.Vector3(); eyeYaw = 0;
  emote(id: string, kind: string) { const q = this.walkers.get(id); if (q) { q.emote = kind; q.until = this.now + (kind === 'dance' ? 5 : 2.2); } }
  where(p: Player) { return this.walkers.get(p.id) ?? p; }

  private drawBoard(w: World) {
    const l = LEVELS[w.level - 1];
    this.room!.board.redraw((c, W, H) => {
      const f = (n: number, t = 700) => { c.font = `${t} ${n}px "Segoe UI",Arial`; }, card = (x: number, y: number, ww: number, h: number) => { c.fillStyle = '#10253a'; c.beginPath(); c.roundRect(x, y, ww, h, 12); c.fill(); };
      c.fillStyle = '#071320'; c.fillRect(0, 0, W, H); c.fillStyle = '#49d9e8'; c.beginPath(); c.roundRect(40, 34, 44, 44, 10); c.fill();
      c.fillStyle = '#eaf1f7'; f(38); c.fillText('Mission Board', 102, 71); c.fillStyle = '#8ba4b8'; f(24, 600); c.textAlign = 'right'; c.fillText(`Level ${w.level}: ${l.name}`, W - 40, 68); c.textAlign = 'left';
      const cw = (W - 80 - 32) / 3;
      [['Income a minute', `+${cash(w.income)}`, '#5fe08f'], ['Compute', `${big(w.compute)} cu`, '#49d9e8'], ['Bank', cash(w.money), '#ffb13d']].forEach(([a, b, col], i) => { const x = 40 + i * (cw + 16); card(x, 104, cw, 112); c.fillStyle = '#8ba4b8'; f(23, 600); c.fillText(a, x + 20, 142); c.fillStyle = col; f(42); c.fillText(b, x + 20, 194, cw - 40); });
      const col = { app: '#ffb13d', game: '#a87bff', saas: '#49d9e8' };
      const rows = w.projects.slice(0, 4).map(p => ({ name: p.name, tag: p.type === 'core' ? 'Core' : p.type === 'update' ? 'Update' : `${KINDS[p.kind].name}, ${GENRE[p.genre].name.toLowerCase()}`, v: p.done / p.work, col: p.type === 'core' ? '#ff5fae' : col[p.kind], right: `${Math.floor(p.done / p.work * 100)}%` }));
      if (rows.length < 4) for (const p of [...w.products].sort((a, b) => b.income - a.income).slice(0, 4 - rows.length)) { const d = updateDue(w, p); rows.push({ name: p.name, tag: d.v >= 1 ? 'Update now' : `Update in ${clock(d.left)}`, v: Math.max(0.01, d.v), col: d.v >= 1 ? '#ffb13d' : col[p.kind], right: `+${cash(p.income)}` }); }
      rows.forEach((r, i) => { const y = 238 + i * 84; card(40, y, W - 80, 70); c.fillStyle = r.col; c.beginPath(); c.roundRect(58, y + 17, 36, 36, 8); c.fill(); c.fillStyle = '#eaf1f7'; f(28); c.fillText(r.name, 114, y + 45, 300); c.fillStyle = '#8ba4b8'; f(21, 600); c.fillText(r.tag, 430, y + 44, 230); if (r.v) { c.fillStyle = '#20384a'; c.fillRect(680, y + 29, W - 880, 12); c.fillStyle = r.col; c.fillRect(680, y + 29, (W - 880) * r.v, 12); } c.fillStyle = '#eaf1f7'; f(26); c.textAlign = 'right'; c.fillText(r.right, W - 62, y + 45); c.textAlign = 'left'; });
      if (!rows.length) { c.fillStyle = '#8ba4b8'; f(28, 600); c.fillText('Nothing in development. Press Tab to plan a product.', 48, 290); }
    });
  }

  /** The view of the Earth, made when somebody opens it for the first time. */
  orbit: Orbit | null = null; orbiting = false; touched = 0;
  showOrbit(on: boolean) { this.orbiting = on; if (on) this.orbit ??= new Orbit(); }
  /** A rocket on its way up through the roof. */
  private flight: { root: THREE.Object3D; flame: THREE.Mesh; at: number; last: number } | null = null; private flew = -1; private stood = 0;
  private fly(w: World, t: number) {
    const s = w.swarm, pad = w.machines.find(m => m.kind === 'pad');
    if (this.flew >= 0 && s.flights > this.flew && pad && this.stood) {
      const root = new THREE.Group(), flame = mesh(new THREE.ConeGeometry(0.3 + this.stood * 0.1, 2.2, 20, 1, true), new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.9, 0.5), transparent: true, opacity: 0.85, side: THREE.DoubleSide, depthWrite: false }), [0, -1, 0], false);
      flame.rotation.x = Math.PI; root.add(fromChunks(bake(rocket(this.stood))), flame); root.position.set(pad.x, 0.36, pad.z); this.scene.add(root); if (this.flight) this.scene.remove(this.flight.root); this.flight = { root, flame, at: t, last: pad.x };
    }
    this.flew = s.flights; if (s.ready) this.stood = s.ready;
    const f = this.flight; if (!f) return; const a = t - f.at, y = 0.36 + a * a * 0.55;
    f.root.position.set(f.last + (a < 2 ? Math.sin(t * 60) * 0.012 : 0), y, f.root.position.z); f.flame.scale.set(1, 0.8 + Math.random() * 0.4, 1); if (y > 8) { this.scene.remove(f.root); this.flight = null; }
  }

  /** Where the hand of the player is, so that a held cable can hang from it. */
  /** Shown behind the start screen. */
  demo: World | null = null;
  handAt: V3 | null = null; handPlug: Machine | null = null;
  render(t: number, dt: number) {
    const w = game.world ?? this.demo; time.value = t; this.frame++;
    if (w) {
      if (this.rev !== game.rev || this.shownWorld !== w || w.location !== this.place) { this.rev = game.rev; if (this.shownWorld !== w) this.boardAt = -9; this.shownWorld = w; this.sync(w); }
      const mine = held(); if (mine && this.handAt) this.lay(w, mine, this.handAt, this.handPlug ?? undefined);
      for (const c of w.cables) if (c.holder && c.holder !== game.you) { const p = game.players.find(q => q.id === c.holder); if (p) { const q = this.where(p); this.lay(w, c, [q.x - Math.sin(p.yaw) * 0.45, 0.45, q.z - Math.cos(p.yaw) * 0.45]); } }
      const h = hour(w), light = daylight(h); outside.uniforms.day.value = light; outside.uniforms.hour.value = h; this.room?.day(light); this.scene.environmentIntensity = 0.22 + 0.12 * light;
      this.people(w, t, dt); this.fly(w, t); this.nextDoor(w, t, dt);
      for (const c of w.crates) {
        const q = this.props.get(`crate${c.id}`); if (!q) continue;
        const mine = c.holders.includes(game.you), k = 1 - Math.exp(-dt * (mine ? 9 : 7)); let x = q.x, z = q.z;
        // The own hand is known at once. Friends are averaged in, as on the server.
        if (mine) { const all = c.holders.map(id => { if (id === game.you) return { x: this.eye.x, z: this.eye.z, yaw: this.eyeYaw }; const p = game.players.find(o => o.id === id); return p ?? { x: q.x, z: q.z, yaw: 0 }; }); x = all.reduce((s, p) => s + p.x - Math.sin(p.yaw) * 0.85, 0) / all.length; z = all.reduce((s, p) => s + p.z - Math.cos(p.yaw) * 0.85, 0) / all.length; }
        q.root.position.x += (x - q.root.position.x) * k; q.root.position.z += (z - q.root.position.z) * k; const up = c.holders.length ? 0.28 + Math.sin(t * 7) * 0.02 : 0; q.root.position.y += (up - q.root.position.y) * k;
      }
      if (t - this.boardAt > 1) { this.boardAt = t; this.drawBoard(w); }
      for (const s of this.machines.values()) if (s.alarm.visible) s.alarm.scale.setScalar(0.8 + Math.abs(Math.sin(t * 5)) * 0.6);
      if (this.frame % 10 === 1) {
        // Numbers and small screens are too small to read from far away, so they are only drawn nearby.
        for (const s of this.machines.values()) if (s.face) { const far = Math.hypot(s.root.position.x - this.camera.position.x, s.root.position.z - this.camera.position.z) > 13; for (const c of s.root.children) if (c !== s.alarm) c.visible = !far; }
        const near = w.machines.filter(m => m.slots && m.s?.on).map(m => ({ m, d: Math.hypot(m.x - this.camera.position.x, m.z - this.camera.position.z) })).sort((a, b) => a.d - b.d);
        this.lights.forEach((l, i) => { const n = near[i]; l.intensity = n && n.d < 9 ? 0.9 : 0; if (n) { const a = n.m.r * Math.PI / 2; l.position.set(n.m.x + Math.sin(a) * 0.82, 1.2, n.m.z + Math.cos(a) * 0.82); l.color.set(modeColor[n.m.mode ?? 'build']); } });
      }
    }
    if (this.orbiting && this.orbit && w) { this.orbit.update(w.swarm, t, dt, innerWidth / innerHeight, t - this.touched > 4); this.renderer.render(this.orbit.scene, this.orbit.camera); return; }
    this.renderer.shadowMap.needsUpdate = this.frame % (this.high ? 2 : 6) === 1;
    // Low quality skips the extra passes, for computers without a real graphics card.
    if (this.high) this.composer.render(dt); else this.renderer.render(this.scene, this.camera);
  }
  size() { return PLACES[Math.max(0, this.place)]; }
}
