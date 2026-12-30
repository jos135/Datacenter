import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { BAYS, DEF, PART, RACK_TOP } from '../../../shared/catalog.ts';
import type { Machine } from '../../../shared/types.ts';
import { decor, isDecor } from './decor';
import { device } from './devices';
import { led, M, rotor, std } from './materials';
import { box, cyl, decal, mesh, screen, type Draw, type V3 } from './shapes';

type Slot = 'gpu' | 'ram' | 'cpu' | 'disk' | 'psu' | 'empty';
const D = 0.95, W = 0.72, H = RACK_TOP, SLOT = 0.215;
const slotArt: Record<string, Slot> = { card: 'gpu', cpu: 'cpu', ram: 'ram', disk: 'disk', psu: 'psu' };
export const modeColor: Record<string, string> = { build: '#3fd8ff', rent: '#ffb02e', mine: '#a87bff', train: '#42f08a', ai: '#ff5fae', off: '#74818d' };
const modeGlow: Record<string, THREE.Material> = { build: M.cyan, rent: M.amber, mine: M.violet, train: M.green, ai: M.pink, off: M.off };

const blades = (() => {
  const list: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, g = new THREE.BoxGeometry(0.018, 0.062, 0.004); g.rotateZ(a - Math.PI / 2 + 0.35); g.translate(Math.cos(a) * 0.036, Math.sin(a) * 0.036, 0); list.push(g); }
  const hub = new THREE.CylinderGeometry(0.016, 0.016, 0.014, 12); hub.rotateX(Math.PI / 2); list.push(hub);
  return mergeGeometries(list)!;
})();
function fan(r: number, mat: THREE.Material, speed: number) {
  const g = new THREE.Group(), b = mesh(blades, rotor, [0, 0, 0], false);
  b.scale.setScalar(r / 0.075); b.userData.speed = -speed;
  g.add(mesh(new THREE.TorusGeometry(r, r * 0.08, 6, 24), mat, [0, 0, 0], false), b);
  return g;
}

const tierPaint = ['#2a313a', '#2a313a', '#26404d', '#3d3157', '#4d3a22', '#d5dbe0'].map(c => std(c, 0.4, 0.4));
function slotUnit(kind: Slot, light: THREE.Material, level = 0) {
  const tier = tierPaint[Math.min(5, level)], g = new THREE.Group(), w = W - 0.13, h = SLOT - 0.025;
  if (kind === 'empty') {
    g.add(box(w, 0.012, 0.6, M.steel, [0, -h / 2 + 0.01, -0.3], 0.004));
    return g;
  }
  g.add(box(w, h, 0.72, kind === 'psu' ? M.black : tier, [0, 0, -0.38], 0.014));
  if (kind === 'gpu') {
    for (let i = -1; i <= 1; i++) { const f = fan(0.075, light, 9); f.position.set(i * 0.18, 0, -0.008); g.add(f); }
  } else if (kind === 'ram') {
    for (let i = 0; i < 14; i++) {
      const x = -0.25 + i * 0.0385;
      g.add(box(0.02, 0.135, 0.03, M.dark, [x, 0, -0.012], 0.003));
      g.add(box(0.022, 0.03, 0.032, light, [x, 0.05, -0.011], 0.004));
    }
  } else if (kind === 'cpu') {
    for (let i = 0; i < 11; i++) g.add(box(0.012, 0.14, 0.03, M.steel, [-0.24 + i * 0.026, 0, -0.01], 0.003));
    const f = fan(0.07, light, 6); f.position.set(0.16, 0, -0.008); g.add(f);
  } else if (kind === 'disk') {
    for (let y = 0; y < 2; y++) for (let x = 0; x < 4; x++) {
      const px = -0.21 + x * 0.14, py = -0.045 + y * 0.09;
      g.add(box(0.128, 0.078, 0.02, std('#3b444f', 0.35, 0.6), [px, py, -0.018], 0.006));
      const l = box(0.012, 0.012, 0.008, led, [px + 0.045, py + 0.02, -0.005], 0.003); l.userData.speed = x * 2.3 + y * 5.1; g.add(l);
    }
  } else {
    for (let i = 0; i < 6; i++) g.add(box(0.26, 0.009, 0.01, M.steel, [-0.13, -0.065 + i * 0.026, -0.018], 0.003));
    const f = fan(0.062, M.steel, 12); f.position.set(0.12, 0, -0.012); g.add(f);
    g.add(box(0.025, 0.025, 0.01, M.green, [0.25, 0.055, -0.015], 0.005));
  }
  return g;
}

/** A rack with its parts. The lights show its job, and go out when it stands still. */
export function rack(m: Machine, number: number, on: boolean) {
  const g = new THREE.Group(), mode = on ? m.mode ?? 'build' : 'off', light = modeGlow[mode];
  const [color, rough, metal, edge] = ({ rack1: ['#1a1e24', 0.42, 0.55, '#2b323b'], rack4: ['#5a4632', 0.5, 0.35, '#2b323b'], rack2: ['#31475c', 0.35, 0.6, '#2b323b'], rack5: ['#1f5a55', 0.35, 0.55, '#a9b2ba'], rack3: ['#dfe4e6', 0.35, 0.2, '#a9b2ba'], rack6: ['#3a2a63', 0.3, 0.6, '#c87544'], rack7: ['#0b0d12', 0.12, 0.9, '#e8b64a'] } as Record<string, [string, number, number, string]>)[m.kind], shell = std(color, rough, metal), post = std(edge, 0.34, 0.75);
  g.add(box(W, 0.09, D, M.dark, [0, 0.05, 0], 0.02), box(W, 0.07, D, shell, [0, H - 0.035, 0], 0.02));
  for (const s of [-1, 1]) {
    g.add(box(0.03, H - 0.12, D - 0.02, shell, [s * (W / 2 - 0.015), H / 2, 0], 0.01), box(0.055, H - 0.14, 0.05, post, [s * (W / 2 - 0.03), H / 2, D / 2 - 0.02], 0.014), box(0.01, H - 0.3, 0.008, light, [s * (W / 2 - 0.022), H / 2, D / 2 + 0.007], 0.003));
    for (let i = 0; i < 5; i++) g.add(box(0.008, 0.02, D * 0.55, M.dark, [s * (W / 2 + 0.001), 0.5 + i * 0.06, -0.05], 0.003));
    const n = decal(0.26, 0.3, String(number), modeColor[mode]); n.position.set(s * (W / 2 + 0.004), 1.5, 0.2); n.rotation.y = s * Math.PI / 2; g.add(n);
  }
  g.add(box(W - 0.05, H - 0.14, 0.02, M.dark, [0, H / 2, -D / 2 + 0.02], 0.004));
  m.slots!.forEach((part, i) => { const u = slotUnit(part ? slotArt[BAYS[i]] : 'empty', light, part ? Number(part[1]) - 1 : 0); u.position.set(0, H - 0.2 - i * SLOT, D / 2 - 0.05); g.add(u); });
  const back = box(W - 0.04, 0.24, 0.06, M.black, [0, H + 0.125, D / 2 - 0.088], 0.02); back.rotation.x = -0.12; g.add(back);
  // The inlets on the roof, for cables that come down from a tray.
  g.add(box(W - 0.12, 0.024, 0.16, M.dark, [0, H + 0.01, -0.15], 0.004));
  for (const [x, c] of [[0.22, M.yellow], [0, M.steel], [-0.22, M.white]] as const) g.add(box(0.07, 0.07, 0.03, c, [x, 0.1, D / 2 - 0.005], 0.01));
  return g;
}
export function rackFace() { const s = screen(W - 0.08, 0.2, 560, () => {}); s.position.set(0, H + 0.13, D / 2 - 0.05); s.rotation.x = -0.12; return s; }
export const drawFace = (m: Machine, number: number, state: string): Draw => (c, w, h) => {
  const s = m.s, col = modeColor[s?.on ? m.mode ?? 'build' : 'off'], f = (n: number, t = 700) => { c.font = `${t} ${n}px "Segoe UI",Arial`; };
  c.fillStyle = m.fault ? '#3a0d0b' : '#081421'; c.fillRect(0, 0, w, h);
  c.fillStyle = '#d9e8f3'; f(25); c.fillText(`Rack ${String(number).padStart(2, '0')}`, 12, 32);
  c.fillStyle = col; f(36); c.fillText(`${(s?.out ?? 0).toLocaleString('en-US', { maximumFractionDigits: 1 })} cu`, 12, 80);
  c.fillStyle = m.fault ? '#ff7a6e' : state ? '#ffb13d' : '#8ba4b8'; f(18, 600); c.textAlign = 'right'; c.fillText(state || `${s?.kw ?? 0} kW`, w - 12, 30); c.textAlign = 'left';
  [s?.p ?? 0, s?.c ?? 0, s?.n ?? 0].forEach((v, i) => { c.fillStyle = '#20384a'; c.fillRect(w - 92, 48 + i * 15, 80, 9); c.fillStyle = ['#ffb13d', '#49d9e8', '#42f08a'][i]; c.fillRect(w - 92, 48 + i * 15, 80 * v, 9); });
};

function cooler1() {
  const g = new THREE.Group();
  g.add(box(0.8, 1.35, 0.7, M.white, [0, 0.74, 0], 0.06), box(0.72, 0.1, 0.62, M.dark, [0, 0.06, 0]));
  g.add(box(0.82, 0.1, 0.72, M.teal, [0, 1.2, 0], 0.03));
  const tank = std('#36d3e0', 0.12, 0, { transparent: true, opacity: 0.75, emissive: '#1597a5', emissiveIntensity: 0.9 });
  g.add(box(0.27, 0.62, 0.03, M.dark, [-0.2, 0.72, 0.345], 0.02), cyl(0.075, 0.46, tank, [-0.2, 0.72, 0.37]));
  for (const y of [0.47, 0.97]) g.add(cyl(0.09, 0.05, M.steel, [-0.2, y, 0.37]));
  g.add(box(0.3, 0.34, 0.02, M.dark, [0.19, 0.83, 0.35], 0.02));
  const f = fan(0.13, M.cyan, 7); f.position.set(0.19, 0.83, 0.366); g.add(f);
  const s = screen(0.28, 0.12, 500, (c, w, h) => { c.fillStyle = '#071722'; c.fillRect(0, 0, w, h); c.fillStyle = '#55e0ee'; c.font = '700 38px "Segoe UI",Arial'; c.fillText('18 °C', 14, 43); });
  s.position.set(0.19, 0.55, 0.353); g.add(s);
  for (const x of [-0.18, 0.18]) g.add(cyl(0.05, 0.1, M.steel, [x, 1.46, 0]), cyl(0.065, 0.03, x < 0 ? M.orange : M.teal, [x, 1.51, 0]));
  return g;
}

function generator1() {
  const g = new THREE.Group();
  g.add(box(1.5, 0.12, 0.85, M.dark, [0, 0.07, 0], 0.02), box(1.44, 0.98, 0.78, M.yellow, [0, 0.62, 0], 0.06));
  g.add(box(1.46, 0.06, 0.8, std('#c98a10', 0.5), [0, 1.0, 0], 0.02));
  for (let i = 0; i < 7; i++) g.add(box(0.5, 0.03, 0.02, M.dark, [-0.36, 0.42 + i * 0.066, 0.392], 0.008));
  g.add(box(0.5, 0.62, 0.025, std('#d99a16', 0.5), [0.36, 0.6, 0.392], 0.02), box(0.03, 0.14, 0.05, M.rubber, [0.55, 0.6, 0.42], 0.01));
  const s = screen(0.28, 0.14, 800, (c, w, h) => { c.fillStyle = '#1a1206'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb13d'; c.font = '700 60px "Segoe UI",Arial'; c.fillText('5 kW', 40, 76); });
  s.position.set(0.32, 0.77, 0.407); g.add(s);
  g.add(cyl(0.035, 0.03, M.green, [0.25, 0.55, 0.41]), cyl(0.035, 0.03, M.red, [0.36, 0.55, 0.41]));
  for (const c of g.children.slice(-2)) c.rotation.x = Math.PI / 2;
  const pipe = cyl(0.055, 0.42, M.steel, [-0.5, 1.28, -0.15]); g.add(pipe, cyl(0.075, 0.05, M.dark, [-0.5, 1.5, -0.15]));
  const stripes = decal(1.3, 0.09, '////////////////', '#17191c'); stripes.position.set(0, 0.19, 0.396); g.add(stripes);
  g.add(box(0.13, 0.13, 0.03, M.rubber, [0.62, 0.28, 0.395], 0.02));
  return g;
}

/** Flat floor boxes that split one line into several. */
function hub(kind: 'power' | 'network' | 'coolant') {
  const g = new THREE.Group();
  const mat = kind === 'power' ? M.yellow : kind === 'network' ? M.white : M.teal, light = kind === 'power' ? M.amber : kind === 'network' ? M.green : M.cyan;
  g.add(box(0.78, 0.13, 0.27, mat, [0, 0.075, 0], 0.03), box(0.6, 0.02, 0.15, M.dark, [0, 0.143, 0], 0.01));
  for (let i = 0; i < 5; i++) g.add(box(0.05, 0.012, 0.07, light, [-0.2 + i * 0.1, 0.155, 0], 0.005));
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.add(box(0.075, 0.075, 0.03, M.rubber, [-0.26 + i * 0.26, 0.075, s * 0.135], 0.012));
  return g;
}

export function workbench() {
  const g = new THREE.Group();
  g.add(box(2, 0.07, 0.75, M.oak, [0, 0.9, 0], 0.02), box(1.85, 0.05, 0.6, M.teal, [0, 0.25, 0]));
  for (const x of [-0.92, 0.92]) for (const z of [-0.3, 0.3]) g.add(box(0.07, 0.88, 0.07, M.teal, [x, 0.44, z]));
  g.add(box(0.55, 0.32, 0.6, M.teal, [0.6, 0.7, 0], 0.02));
  for (const y of [0.62, 0.78]) g.add(box(0.2, 0.02, 0.03, M.steel, [0.6, y, 0.31]));
  const board = box(2, 0.85, 0.03, std('#d8c7a4', 0.9), [0, 1.52, -0.36]); g.add(board);
  const tool = (x: number, y: number, len: number, m: THREE.Material) => { g.add(box(0.045, 0.16, 0.035, m, [x, y - len / 2, -0.32], 0.015), box(0.016, len, 0.016, M.steel, [x, y + 0.06, -0.32], 0.005)); };
  tool(-0.8, 1.6, 0.2, M.orange); tool(-0.66, 1.6, 0.16, M.yellow); tool(-0.52, 1.6, 0.24, M.orange);
  const ring = mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 28), std('#25b872', 0.6), [0.75, 1.6, -0.32]); g.add(ring);
  // An open server being built.
  g.add(box(0.6, 0.06, 0.45, M.steel, [-0.35, 0.965, 0.02], 0.01), box(0.52, 0.02, 0.37, std('#176b4a', 0.5), [-0.35, 1.0, 0.02], 0.004));
  for (let i = 0; i < 4; i++) g.add(box(0.018, 0.075, 0.24, M.dark, [-0.52 + i * 0.04, 1.045, 0.02], 0.003));
  const f = fan(0.065, M.amber, 5); f.rotation.x = -Math.PI / 2; f.position.set(-0.22, 1.05, 0.02); g.add(f, box(0.16, 0.05, 0.16, M.black, [-0.22, 1.02, 0.02]));
  // Mug
  const mug = cyl(0.045, 0.1, M.orange, [0.2, 0.99, 0.18]); const h = mesh(new THREE.TorusGeometry(0.03, 0.009, 8, 16), M.orange, [0.25, 0.99, 0.18]);
  g.add(mug, h, cyl(0.038, 0.005, std('#2b1408', 0.3), [0.2, 1.038, 0.18]));
  return g;
}

export function shelf() {
  const g = new THREE.Group();
  for (const x of [-0.75, 0.75]) for (const z of [-0.22, 0.22]) g.add(box(0.045, 2, 0.045, M.orange, [x, 1, z], 0.006));
  for (const y of [0.2, 0.85, 1.5]) g.add(box(1.55, 0.04, 0.5, M.steel, [0, y, 0], 0.006));
  const crate = (w: number, h: number, x: number, y: number, m: THREE.Material, r = 0) => { const b = box(w, h, 0.36, m, [x, y + h / 2 + 0.02, 0], 0.012); b.rotation.y = r; g.add(b); if (m === M.card) { const t = box(0.06, h + 0.004, 0.364, std('#d9c3a0', 0.6), [x, y + h / 2 + 0.02, 0], 0.004); t.rotation.y = r; g.add(t); } };
  crate(0.45, 0.34, -0.45, 0.2, M.card, 0.06); crate(0.5, 0.42, 0.2, 0.2, M.card, -0.04);
  crate(0.4, 0.3, -0.5, 0.85, M.teal); crate(0.34, 0.24, -0.05, 0.85, M.card, 0.1); crate(0.42, 0.34, 0.45, 0.85, M.black);
  crate(0.5, 0.3, 0.3, 1.5, M.card, 0.05); crate(0.36, 0.26, -0.4, 1.5, M.yellow, -0.08);
  return g;
}


const sockets = (g: THREE.Group, m: string) => { const d = DEF[m]; for (let i = 0; i < d.ports; i++) g.add(box(0.12, 0.12, 0.04, d.feeds === 'power' ? M.rubber : d.feeds === 'network' ? M.green : M.steel, [(i - (d.ports - 1) / 2) * Math.min(0.32, (d.w - 0.3) / d.ports), 0.2, d.d / 2 - 0.02], 0.015)); return g; };
const feet = (w: number, d: number) => box(w, 0.12, d, M.dark, [0, 0.07, 0], 0.02);
const legend = (text: string, at: V3, color = '#17191c', w = 0.7, h = 0.2) => { const t = decal(w, h, text, color); t.position.set(...at); return t; };
const upFan = (r: number, at: V3, mat: THREE.Material, speed: number) => { const f = fan(r, mat, speed); f.rotation.x = -Math.PI / 2; f.position.set(...at); return f; };

function generator2() {
  const g = new THREE.Group(); g.add(feet(1.94, 0.94));
  for (const s of [-1, 1]) { g.add(box(0.88, 1.15, 0.84, M.orange, [s * 0.47, 0.72, 0], 0.06), cyl(0.06, 0.4, M.steel, [s * 0.5, 1.46, -0.2]), box(0.6, 0.42, 0.03, M.dark, [s * 0.47, 0.9, 0.42], 0.02)); const f = fan(0.17, M.amber, 10); f.position.set(s * 0.47, 0.9, 0.445); g.add(f); }
  g.add(legend('24 kW', [0, 0.52, 0.425], '#ffffff', 0.5, 0.16)); return g;
}
function generator3() {
  const g = new THREE.Group(), grey = std('#7f8b93', 0.45, 0.4); g.add(feet(1.94, 1.34), box(1.5, 1.45, 0.9, grey, [0, 0.86, 0], 0.05));
  for (let i = 0; i < 11; i++) for (const s of [-1, 1]) g.add(box(0.05, 1.2, 0.16, grey, [-0.65 + i * 0.13, 0.85, s * 0.53], 0.01));
  for (const x of [-0.45, 0, 0.45]) for (let k = 0; k < 4; k++) g.add(cyl(0.1 - k * 0.012, 0.05, M.copper, [x, 1.64 + k * 0.09, 0]), cyl(0.045, 0.09, M.white, [x, 1.68 + k * 0.09, 0]));
  g.add(box(0.7, 0.5, 0.05, M.yellow, [0, 1, 0.62], 0.02), legend('120 kW', [0, 1, 0.65], '#17191c', 0.6, 0.2)); return g;
}
function generator4() {
  const g = new THREE.Group(); g.add(cyl(1.27, 0.22, M.dark, [0, 0.11, 0], undefined, 40), cyl(0.95, 1.9, std('#39434e', 0.35, 0.6), [0, 1.15, 0], undefined, 40));
  const dome = mesh(new THREE.SphereGeometry(0.95, 36, 14, 0, Math.PI * 2, 0, Math.PI / 2), M.white, [0, 2.1, 0]); dome.scale.y = 0.75; g.add(dome);
  for (const y of [0.55, 1.15, 1.75]) { const t = mesh(new THREE.TorusGeometry(0.965, 0.035, 8, 48), M.cyan, [0, y, 0], false); t.rotation.x = Math.PI / 2; g.add(t); }
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2 + 0.39; g.add(box(0.14, 2, 0.14, M.yellow, [Math.cos(a) * 1.03, 1.1, Math.sin(a) * 1.03], 0.03)); }
  g.add(legend('900 kW', [0, 1.45, 0.99], '#ffffff', 0.8, 0.25)); return g;
}
function cooler2() {
  const g = new THREE.Group(); g.add(feet(1.44, 0.84), box(1.42, 1.6, 0.8, M.white, [0, 0.9, 0], 0.06), box(1.44, 0.1, 0.82, M.teal, [0, 1.5, 0], 0.03));
  for (const x of [-0.35, 0.35]) { g.add(box(0.58, 0.58, 0.03, M.dark, [x, 0.98, 0.4], 0.02)); const f = fan(0.25, M.cyan, 7); f.position.set(x, 0.98, 0.425); g.add(f); }
  g.add(legend('24 kW', [0, 0.5, 0.405], '#157d85', 0.5, 0.16)); return g;
}
function cooler3() {
  const g = new THREE.Group(); g.add(feet(1.74, 1.74), box(1.72, 1.55, 1.72, std('#2d6f8f', 0.45, 0.2), [0, 0.9, 0], 0.06), cyl(0.8, 0.2, M.white, [0, 1.78, 0], 0.84, 40), cyl(0.74, 0.02, M.dark, [0, 1.885, 0], undefined, 40), upFan(0.7, [0, 1.93, 0], M.cyan, 5));
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) g.add(box(1.4, 0.05, 0.03, M.dark, [0, 0.5 + i * 0.11, s * 0.87], 0.01));
  g.add(legend('120 kW', [0, 1.5, 0.89], '#ffffff', 0.7, 0.16)); return g;
}
function cooler4() {
  const g = new THREE.Group(), pts = [[1.2, 0], [1.02, 0.7], [0.88, 1.5], [0.86, 2.1], [0.98, 2.75], [0.9, 2.75], [0.78, 2.1]].map(([x, y]) => new THREE.Vector2(x, y));
  const t = mesh(new THREE.LatheGeometry(pts, 44), std('#e4e6e2', 0.8, 0, { side: THREE.DoubleSide }), [0, 0.15, 0]); g.add(cyl(1.27, 0.18, M.dark, [0, 0.09, 0], undefined, 40), t, upFan(0.72, [0, 2.3, 0], M.cyan, 3));
  const band = mesh(new THREE.TorusGeometry(0.88, 0.05, 8, 44), M.teal, [0, 1.75, 0]); band.rotation.x = Math.PI / 2; g.add(band, legend('900 kW', [0, 1.1, 1.0], '#157d85', 0.8, 0.25)); return g;
}
function modem(level: number) {
  const g = new THREE.Group();
  if (level === 1) {
    g.add(feet(0.42, 0.32), box(0.05, 0.8, 0.05, M.steel, [0, 0.45, 0]), box(0.46, 0.34, 0.2, M.white, [0, 0.98, 0], 0.05), box(0.34, 0.03, 0.02, M.dark, [0, 0.9, 0.1]));
    for (let i = 0; i < 4; i++) { const l = box(0.03, 0.03, 0.02, led, [-0.12 + i * 0.08, 1.0, 0.105]); l.userData.speed = i * 3; g.add(l); }
    for (const s of [-1, 1]) { const a = cyl(0.012, 0.34, M.rubber, [s * 0.17, 1.28, -0.05]); a.rotation.z = -s * 0.25; g.add(a); }
    return g;
  }
  const d = DEF[`net${level}`], w = d.w - 0.04, dp = d.d - 0.04, h = level === 2 ? 1.6 : 1.9; g.add(box(w, h, dp, level === 2 ? std('#3d5a4d', 0.5, 0.2) : std('#2c3440', 0.4, 0.5), [0, h / 2 + 0.03, 0], 0.03), box(w - 0.12, h - 0.55, 0.02, M.dark, [0, h / 2 + 0.2, dp / 2], 0.01));
  for (let y = 0; y < (level === 2 ? 6 : 9); y++) for (let x = 0; x < 6; x++) { const l = box(0.03, 0.02, 0.02, led, [(x - 2.5) * (w - 0.24) / 6, 0.62 + y * 0.14, dp / 2 + 0.012]); l.userData.speed = x * 2.3 + y * 5.1; g.add(l); }
  if (level === 3) { const dish = mesh(new THREE.SphereGeometry(0.3, 24, 10, 0, Math.PI * 2, 0, 0.9), std('#eef0ec', 0.5, 0, { side: THREE.DoubleSide }), [0, 2.28, 0]); dish.rotation.x = 2.3; g.add(dish, cyl(0.03, 0.25, M.steel, [0, 2.02, -0.05])); }
  return g;
}
function coffeeMachine() {
  const g = new THREE.Group(); g.add(box(0.56, 0.8, 0.46, M.oak, [0, 0.42, 0], 0.02), box(0.42, 0.5, 0.36, std('#b63a3a', 0.35, 0.2), [0, 1.08, -0.02], 0.05), box(0.32, 0.2, 0.05, M.dark, [0, 1.0, 0.17], 0.02), cyl(0.04, 0.08, M.white, [0, 0.87, 0.19]), box(0.2, 0.06, 0.02, M.amber, [0, 1.22, 0.165]));
  return g;
}
function desk() {
  const g = new THREE.Group(); g.add(box(1.36, 0.05, 0.62, M.oak, [0, 0.72, 0.06], 0.015));
  for (const x of [-0.62, 0.62]) g.add(box(0.05, 0.7, 0.55, M.teal, [x, 0.36, 0.06]));
  g.add(box(0.6, 0.36, 0.03, M.black, [0, 1.02, 0.2], 0.015), box(0.54, 0.3, 0.012, M.cyan, [0, 1.02, 0.18]), cyl(0.02, 0.12, M.steel, [0, 0.79, 0.22]), box(0.42, 0.02, 0.14, M.white, [0, 0.755, -0.05]), cyl(0.04, 0.09, M.orange, [0.45, 0.79, 0.05]));
  g.add(cyl(0.05, 0.1, std('#9c5a3c', 0.8), [-0.5, 0.8, 0.15]), mesh(new THREE.SphereGeometry(0.075, 12, 10), std('#4f9a4f', 0.8), [-0.5, 0.9, 0.15]));
  return g;
}
function dock() { const g = new THREE.Group(); g.add(box(0.94, 0.12, 0.94, M.dark, [0, 0.07, 0], 0.03), box(0.8, 0.02, 0.8, M.yellow, [0, 0.135, 0]), box(0.62, 0.024, 0.62, M.black, [0, 0.137, 0]), legend('D', [0, 0.155, 0], '#ffffff', 0.4, 0.4)); g.children.at(-1)!.rotation.x = -Math.PI / 2; return g; }
/** The last machine of the campaign grows with every stage. */
function core(stage: number) {
  const g = new THREE.Group(); g.add(cyl(2.45, 0.3, M.dark, [0, 0.15, 0], undefined, 56), cyl(2.2, 0.1, M.yellow, [0, 0.33, 0], undefined, 56), cyl(2.05, 0.12, M.dark, [0, 0.34, 0], undefined, 56));
  if (stage >= 1) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, p = box(0.3, 2.6, 0.42, M.steel, [Math.cos(a) * 2, 1.6, Math.sin(a) * 2], 0.05); p.rotation.y = -a; g.add(p); }
  if (stage >= 2) for (const y of [1, 2, 3]) { const t = mesh(new THREE.TorusGeometry(1.75, 0.16, 12, 64), M.copper, [0, y, 0]); t.rotation.x = Math.PI / 2; g.add(t); }
  if (stage >= 3) g.add(cyl(1.15, 3, std('#8fdcff', 0.1, 0, { transparent: true, opacity: 0.28 }), [0, 1.9, 0], undefined, 48), cyl(1.3, 0.25, M.black, [0, 3.45, 0], undefined, 48));
  if (stage >= 4) g.add(mesh(new THREE.SphereGeometry(0.8, 40, 28), M.lamp, [0, 2, 0], false), cyl(0.3, 3, M.cyan, [0, 1.9, 0]));
  return g;
}

const hullOf = [0.32, 0.45, 0.62], tall = [3.2, 4.3, 5.6];
/** A rocket. Bigger ones carry more satellites. */
export function rocket(size: number) {
  const g = new THREE.Group(), r = hullOf[size - 1], h = tall[size - 1], white = std('#eceff0', 0.35, 0.1), band = [M.orange, M.teal, M.yellow][size - 1];
  g.add(cyl(r, h * 0.62, white, [0, h * 0.4, 0], undefined, 32), cyl(r * 1.01, h * 0.07, band, [0, h * 0.62, 0], undefined, 32), cyl(r * 1.01, h * 0.04, M.dark, [0, h * 0.2, 0], undefined, 32), cyl(r, h * 0.12, white, [0, h * 0.77, 0], r * 0.72, 32), cyl(r * 0.72, h * 0.15, band, [0, h * 0.905, 0], 0.03, 32));
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + 0.4, fin = box(0.05, h * 0.18, r * 0.9, band, [Math.sin(a) * r * 1.3, h * 0.13, Math.cos(a) * r * 1.3], 0.01); fin.rotation.y = a; g.add(fin); }
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2; g.add(cyl(r * 0.36, h * 0.09, M.dark, [Math.sin(a) * r * 0.45, h * 0.045, Math.cos(a) * r * 0.45], r * 0.2, 16)); }
  const eye = mesh(new THREE.SphereGeometry(r * 0.3, 20, 14), M.cyan, [0, h * 0.5, r * 0.88], false); eye.scale.z = 0.4; g.add(eye); return g;
}
/** The pad, with a shaft to the roof. A rocket stands on it when one is ready. */
function launchPad(ready: number) {
  const g = new THREE.Group(); g.add(box(3.94, 0.24, 3.94, M.dark, [0, 0.12, 0], 0.04), cyl(1.5, 0.12, M.steel, [0, 0.29, 0], undefined, 48), cyl(1.1, 0.02, M.black, [0, 0.355, 0], undefined, 48));
  const stripes = decal(3.4, 0.18, '/////////////////////', '#f2b01e'); stripes.position.set(0, 0.13, 1.975); g.add(stripes);
  for (const x of [-1.75, 1.75]) for (const z of [-1.75, 1.75]) { g.add(box(0.16, 7.5, 0.16, M.yellow, [x, 3.95, z], 0.02)); for (const y of [2.4, 4.8]) g.add(box(0.2, 0.08, 0.2, M.amber, [x, y, z], 0.01)); }
  for (const y of [2.5, 4.9, 7.5]) for (const s of [-1, 1]) g.add(box(3.4, 0.09, 0.09, M.steel, [0, y, s * 1.75], 0.01), box(0.09, 0.09, 3.4, M.steel, [s * 1.75, y, 0], 0.01));
  const ring = mesh(new THREE.TorusGeometry(1.5, 0.07, 8, 56), M.cyan, [0, 7.6, 0], false); ring.rotation.x = Math.PI / 2; const hole = mesh(new THREE.CircleGeometry(1.46, 48), std('#060d1d', 1), [0, 7.62, 0], false); hole.rotation.x = Math.PI / 2; g.add(ring, hole);
  if (ready) { const r = rocket(ready); r.position.y = 0.36; g.add(r); } return g;
}

/** The parts of a machine that do not depend on who looks at it. */
export function buildMachine(m: Machine, number = 1, on = false, stage = 0): THREE.Group {
  const n = Number(m.kind.at(-1));
  if (m.slots) return rack(m, number, on);
  const later = device(m.kind, { fan, upFan, feet }); if (later) return later.sockets ? sockets(later.g, m.kind) : later.g;
  if (m.kind.startsWith('gen')) return sockets([generator1, generator2, generator3, generator4][n - 1](), m.kind);
  if (m.kind.startsWith('cool')) return sockets([cooler1, cooler2, cooler3, cooler4][n - 1](), m.kind);
  if (m.kind.startsWith('net')) return sockets(modem(n), m.kind);
  if (m.kind.startsWith('hub')) return hub(m.kind === 'hubp' ? 'power' : m.kind === 'hubc' ? 'coolant' : 'network');
  if (m.kind === 'pad') return launchPad(stage);
  if (isDecor(m.kind)) return decor(m.kind);
  return m.kind === 'coffee' ? coffeeMachine() : m.kind === 'desk' ? desk() : m.kind === 'dock' ? dock() : core(stage);
}
/** Everything about a machine that changes its shape or colours. */
export const looksLike = (m: Machine, number: number, on: boolean, stage: number) => m.slots ? [m.kind, number, on && m.mode, ...m.slots.map(s => (s ? PART[s].id : '-'))].join() : m.kind === 'core' || m.kind === 'pad' ? `${m.kind}${stage}` : m.kind;

export function pendant(at: V3) {
  const g = new THREE.Group(); g.position.set(...at);
  g.add(cyl(0.008, 0.7, M.rubber, [0, 0.42, 0]));
  const shade = mesh(new THREE.CylinderGeometry(0.06, 0.25, 0.17, 32, 1, true), std('#1f6d74', 0.45, 0.3, { side: THREE.DoubleSide }), [0, 0.04, 0]);
  shade.castShadow = false;
  g.add(shade, mesh(new THREE.SphereGeometry(0.062, 20, 14), M.lamp, [0, -0.03, 0], false));
  return g;
}
