import * as THREE from 'three';
import { glow, M, std } from './materials';
import { box, cyl, decal, mesh, screen, type V3 } from './shapes';

/** Everything that turns or blinks registers here and is updated once a frame. */
export const animated: ((t: number, dt: number) => void)[] = [];

export type Accent = 'cyan' | 'amber' | 'violet';
export type Slot = 'gpu' | 'ram' | 'cpu' | 'disk' | 'psu' | 'empty';
export interface RackSpec { id: number; name: string; accent: Accent; slots: Slot[]; output: string; watts: string }

const W = 0.72, D = 0.95, H = 2.0, SLOT = 0.215;
const accentHex: Record<Accent, string> = { cyan: '#3fd8ff', amber: '#ff9d2e', violet: '#a87bff' };
const bladeGeo = new THREE.BoxGeometry(0.018, 0.062, 0.004);
const bladeMat = std('#59636e', 0.4, 0.3);

function fan(r: number, mat: THREE.Material, speed: number) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.TorusGeometry(r, 0.006, 8, 28), mat, [0, 0, 0], false));
  const rotor = new THREE.Group();
  const s = r / 0.075;
  for (let i = 0; i < 7; i++) {
    const b = mesh(bladeGeo, bladeMat, [0, 0, 0], false);
    const a = i / 7 * Math.PI * 2;
    b.position.set(Math.cos(a) * 0.036 * s, Math.sin(a) * 0.036 * s, 0);
    b.rotation.z = a - Math.PI / 2 + 0.35; b.scale.setScalar(s);
    rotor.add(b);
  }
  const hub = cyl(0.016 * s, 0.014, M.steel, [0, 0, 0], undefined, 14); hub.rotation.x = Math.PI / 2;
  rotor.add(hub); g.add(rotor);
  animated.push((_, dt) => { rotor.rotation.z -= dt * speed; });
  return g;
}

function slotUnit(kind: Slot, light: THREE.Material) {
  const g = new THREE.Group(), w = W - 0.13, h = SLOT - 0.025;
  if (kind === 'empty') {
    g.add(box(w, 0.012, 0.6, M.steel, [0, -h / 2 + 0.01, -0.3], 0.004));
    return g;
  }
  g.add(box(w, h, 0.72, kind === 'psu' ? M.black : std('#2a313a', 0.4, 0.5), [0, 0, -0.38], 0.014));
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
      const led = glow('#42f08a', 3);
      g.add(box(0.012, 0.012, 0.008, led, [px + 0.045, py + 0.02, -0.005], 0.003));
      const phase = x * 2.3 + y * 5.1;
      animated.push(t => { led.emissiveIntensity = Math.sin(t * 7 + phase) + Math.sin(t * 11.3 + phase * 2) > -0.4 ? 3 : 0.25; });
    }
  } else {
    for (let i = 0; i < 6; i++) g.add(box(0.26, 0.009, 0.01, M.steel, [-0.13, -0.065 + i * 0.026, -0.018], 0.003));
    const f = fan(0.062, M.steel, 12); f.position.set(0.12, 0, -0.012); g.add(f);
    g.add(box(0.025, 0.025, 0.01, M.green, [0.25, 0.055, -0.015], 0.005));
  }
  return g;
}

export function rack(spec: RackSpec) {
  const g = new THREE.Group(), light = M[spec.accent];
  g.name = `Rack ${String(spec.id).padStart(2, '0')}`;
  g.userData.rack = spec;
  g.add(box(W, 0.09, D, M.dark, [0, 0.05, 0], 0.02));
  g.add(box(W, 0.07, D, M.black, [0, H - 0.035, 0], 0.02));
  for (const s of [-1, 1]) {
    g.add(box(0.03, H - 0.12, D - 0.02, M.black, [s * (W / 2 - 0.015), H / 2, 0], 0.01));
    g.add(box(0.055, H - 0.14, 0.05, std('#2b323b', 0.35, 0.6), [s * (W / 2 - 0.03), H / 2, D / 2 - 0.02], 0.014));
    g.add(box(0.01, H - 0.3, 0.008, light, [s * (W / 2 - 0.022), H / 2, D / 2 + 0.007], 0.003));
    for (let i = 0; i < 5; i++) g.add(box(0.008, 0.02, D * 0.55, M.dark, [s * (W / 2 + 0.001), 0.5 + i * 0.06, -0.05], 0.003));
    const n = decal(0.26, 0.3, String(spec.id), accentHex[spec.accent]);
    n.position.set(s * (W / 2 + 0.004), 1.5, 0.2); n.rotation.y = s * Math.PI / 2; g.add(n);
  }
  g.add(box(W - 0.05, H - 0.14, 0.02, M.dark, [0, H / 2, -D / 2 + 0.02], 0.004));
  spec.slots.forEach((k, i) => {
    const u = slotUnit(k, light);
    u.position.set(0, H - 0.2 - i * SLOT, D / 2 - 0.05); g.add(u);
  });
  const face = screen(W - 0.08, 0.2, 700, (c, w, h) => {
    c.fillStyle = '#081421'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#d9e8f3'; c.font = '700 34px "Segoe UI",Arial'; c.fillText(g.name, 16, 42);
    c.fillStyle = accentHex[spec.accent]; c.font = '700 44px "Segoe UI",Arial'; c.fillText(spec.output, 16, 96);
    c.fillStyle = '#8ba4b8'; c.font = '600 24px "Segoe UI",Arial'; c.fillText(spec.watts, 250, 94);
    for (let i = 0; i < 9; i++) { c.fillStyle = i < 7 ? '#42f08a' : '#20384a'; c.fillRect(250 + i * 20, 24, 14, 20); }
  });
  face.position.set(0, H + 0.13, D / 2 - 0.05); face.rotation.x = -0.12;
  g.add(face, box(W - 0.04, 0.24, 0.06, M.black, [0, H + 0.125, D / 2 - 0.088], 0.02));
  g.children.at(-1)!.rotation.x = -0.12;
  const l = new THREE.PointLight(accentHex[spec.accent], 0.9, 2.2, 2);
  l.position.set(0, 1.2, D / 2 + 0.35); g.add(l);
  return g;
}

export function cooler() {
  const g = new THREE.Group();
  g.add(box(0.8, 1.35, 0.7, M.white, [0, 0.74, 0], 0.06), box(0.72, 0.1, 0.62, M.dark, [0, 0.06, 0]));
  g.add(box(0.82, 0.1, 0.72, M.teal, [0, 1.2, 0], 0.03));
  const tank = std('#36d3e0', 0.12, 0, { transparent: true, opacity: 0.75, emissive: '#1597a5', emissiveIntensity: 0.9 });
  g.add(box(0.27, 0.62, 0.03, M.dark, [-0.2, 0.72, 0.345], 0.02), cyl(0.075, 0.46, tank, [-0.2, 0.72, 0.37]));
  for (const y of [0.47, 0.97]) g.add(cyl(0.09, 0.05, M.steel, [-0.2, y, 0.37]));
  g.add(box(0.3, 0.34, 0.02, M.dark, [0.19, 0.83, 0.35], 0.02));
  const f = fan(0.13, M.cyan, 7); f.position.set(0.19, 0.83, 0.366); g.add(f);
  const s = screen(0.28, 0.12, 900, (c, w, h) => { c.fillStyle = '#071722'; c.fillRect(0, 0, w, h); c.fillStyle = '#55e0ee'; c.font = '700 66px "Segoe UI",Arial'; c.fillText('18 °C', 26, 78); });
  s.position.set(0.19, 0.55, 0.353); g.add(s);
  for (const x of [-0.18, 0.18]) g.add(cyl(0.05, 0.1, M.steel, [x, 1.46, 0]), cyl(0.065, 0.03, x < 0 ? M.orange : M.teal, [x, 1.51, 0]));
  return g;
}

export function generator() {
  const g = new THREE.Group();
  g.add(box(1.5, 0.12, 0.85, M.dark, [0, 0.07, 0], 0.02), box(1.44, 0.98, 0.78, M.yellow, [0, 0.62, 0], 0.06));
  g.add(box(1.46, 0.06, 0.8, std('#c98a10', 0.5), [0, 1.0, 0], 0.02));
  for (let i = 0; i < 7; i++) g.add(box(0.5, 0.03, 0.02, M.dark, [-0.36, 0.42 + i * 0.066, 0.392], 0.008));
  g.add(box(0.5, 0.62, 0.025, std('#d99a16', 0.5), [0.36, 0.6, 0.392], 0.02), box(0.03, 0.14, 0.05, M.rubber, [0.55, 0.6, 0.42], 0.01));
  const s = screen(0.28, 0.14, 800, (c, w, h) => { c.fillStyle = '#1a1206'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffb13d'; c.font = '700 60px "Segoe UI",Arial'; c.fillText('3.1 kW', 16, 76); });
  s.position.set(0.32, 0.77, 0.407); g.add(s);
  g.add(cyl(0.035, 0.03, M.green, [0.25, 0.55, 0.41]), cyl(0.035, 0.03, M.red, [0.36, 0.55, 0.41]));
  for (const c of g.children.slice(-2)) c.rotation.x = Math.PI / 2;
  const pipe = cyl(0.055, 0.42, M.steel, [-0.5, 1.28, -0.15]); g.add(pipe, cyl(0.075, 0.05, M.dark, [-0.5, 1.5, -0.15]));
  const stripes = decal(1.3, 0.09, '////////////////', '#17191c'); stripes.position.set(0, 0.19, 0.396); g.add(stripes);
  g.add(box(0.13, 0.13, 0.03, M.rubber, [0.62, 0.28, 0.395], 0.02));
  return g;
}

/** Flat floor boxes that split one line into several. */
export function hub(kind: 'power' | 'network' | 'coolant') {
  const g = new THREE.Group();
  const mat = kind === 'power' ? M.yellow : kind === 'network' ? M.white : M.teal, led = kind === 'power' ? M.amber : kind === 'network' ? M.green : M.cyan;
  g.add(box(0.78, 0.13, 0.3, mat, [0, 0.075, 0], 0.03), box(0.6, 0.02, 0.17, M.dark, [0, 0.143, 0], 0.01));
  for (let i = 0; i < 5; i++) g.add(box(0.05, 0.012, 0.07, led, [-0.2 + i * 0.1, 0.155, 0], 0.005), box(0.075, 0.075, 0.03, M.rubber, [-0.28 + i * 0.14, 0.075, -0.15], 0.012));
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

export function opsScreen(w: number, h: number) {
  const g = new THREE.Group();
  g.add(box(w + 0.1, h + 0.1, 0.07, M.dark, [0, 0, -0.04], 0.03));
  const s = screen(w, h, 480, (c, W2, H2) => {
    const f = (size: number, weight = 700) => { c.font = `${weight} ${size}px "Segoe UI",Arial`; };
    c.fillStyle = '#071320'; c.fillRect(0, 0, W2, H2);
    c.fillStyle = '#49d9e8'; c.beginPath(); c.roundRect(44, 40, 46, 46, 10); c.fill();
    c.fillStyle = '#eaf1f7'; f(44); c.fillText('Mission Board', 110, 79);
    const cards = [['Income', '+$214 /min', '#5fe08f'], ['Compute', '42 / 60', '#49d9e8'], ['Uptime', '99.2%', '#ffb13d']];
    cards.forEach(([a, b, col], i) => {
      const x = 44 + i * (W2 - 88) / 3, cw = (W2 - 88) / 3 - 18;
      c.fillStyle = '#10253a'; c.beginPath(); c.roundRect(x, 118, cw, 128, 14); c.fill();
      c.fillStyle = '#8ba4b8'; f(27, 600); c.fillText(a, x + 22, 164);
      c.fillStyle = col; f(44); c.fillText(b, x + 22, 218);
    });
    const rows: [string, string, number, string][] = [['Pocket Farm', 'Game', 0.46, '#a87bff'], ['Shiftly', 'SaaS', 0.82, '#49d9e8'], ['Snack Radar', 'App', 0.2, '#ffb13d']];
    rows.forEach(([n, k, v, col], i) => {
      const y = 282 + i * 92;
      c.fillStyle = '#10253a'; c.beginPath(); c.roundRect(44, y, W2 - 106, 76, 12); c.fill();
      c.fillStyle = col; c.beginPath(); c.roundRect(62, y + 18, 40, 40, 9); c.fill();
      c.fillStyle = '#eaf1f7'; f(32); c.fillText(n, 124, y + 49);
      c.fillStyle = '#8ba4b8'; f(25, 600); c.fillText(k, 345, y + 48);
      c.fillStyle = '#20384a'; c.beginPath(); c.roundRect(450, y + 31, W2 - 620, 14, 7); c.fill();
      c.fillStyle = col; c.beginPath(); c.roundRect(450, y + 31, (W2 - 620) * v, 14, 7); c.fill();
      c.fillStyle = '#eaf1f7'; f(27); c.fillText(`${Math.round(v * 100)}%`, W2 - 146, y + 48);
    });
  }, 0.95);
  g.add(s);
  return g;
}

export function pendant(at: V3) {
  const g = new THREE.Group(); g.position.set(...at);
  g.add(cyl(0.008, 0.7, M.rubber, [0, 0.42, 0]));
  const shade = mesh(new THREE.CylinderGeometry(0.06, 0.25, 0.17, 32, 1, true), std('#1f6d74', 0.45, 0.3, { side: THREE.DoubleSide }), [0, 0.04, 0]);
  shade.castShadow = false;
  g.add(shade, mesh(new THREE.SphereGeometry(0.062, 20, 14), M.lamp, [0, -0.03, 0], false));
  return g;
}
