import * as THREE from 'three';
import { DEF } from '../../../shared/catalog.ts';
import { led, M, std } from './materials';
import { box, cyl, decal, mesh, type V3 } from './shapes';

/** The shared building blocks from machines.ts. */
export interface Kit { fan: (r: number, mat: THREE.Material, speed: number) => THREE.Group; upFan: (r: number, at: V3, mat: THREE.Material, speed: number) => THREE.Object3D; feet: (w: number, d: number) => THREE.Mesh }
const text = (t: string, at: V3, color = '#ffffff', w = 0.7, h = 0.2) => { const d = decal(w, h, t, color); d.position.set(...at); return d; };
const lights = (g: THREE.Group, cols: number, rows: number, x: number, y: number, z: number, dx: number, dy: number) => { for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const l = box(0.03, 0.02, 0.02, led, [x + (c - (cols - 1) / 2) * dx, y + r * dy, z]); l.userData.speed = c * 2.3 + r * 5.1; g.add(l); } };
const lying = (r: number, len: number, mat: THREE.Material, at: V3, r2 = r) => { const c = cyl(r, len, mat, at, r2, 32); c.rotation.z = Math.PI / 2; return c; };
const ring = (r: number, t: number, mat: THREE.Material, at: V3) => { const m = mesh(new THREE.TorusGeometry(r, t, 8, 44), mat, at, false); m.rotation.x = Math.PI / 2; return m; };
const dome = (r: number, mat: THREE.Material, at: V3, flat = 0.75) => { const m = mesh(new THREE.SphereGeometry(r, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), mat, at); m.scale.y = flat; return m; };

const art: Record<string, (k: Kit) => THREE.Group> = {
  gen5(k) {
    const g = new THREE.Group(), green = std('#3f6b4f', 0.5, 0.15); g.add(k.feet(1.64, 0.84), box(1.6, 1.05, 0.8, green, [0, 0.66, 0], 0.09), box(1.62, 0.08, 0.82, M.dark, [0, 1.12, 0], 0.03));
    for (let i = 0; i < 9; i++) g.add(box(0.04, 0.6, 0.03, M.dark, [-0.68 + i * 0.09, 0.72, 0.4], 0.01));
    const f = k.fan(0.2, M.amber, 6); f.position.set(0.45, 0.78, 0.415); g.add(box(0.5, 0.5, 0.02, M.dark, [0.45, 0.78, 0.4], 0.02), f, text('12 kW', [0.45, 0.42, 0.408], '#ffffff', 0.4, 0.12), cyl(0.09, 0.22, M.steel, [-0.55, 1.26, 0])); return g;
  },
  gen6(k) {
    const g = new THREE.Group(); g.add(k.feet(2.54, 1.14), lying(0.46, 1.3, M.steel, [0.1, 0.95, 0]), lying(0.56, 0.45, M.orange, [-0.85, 0.95, 0], 0.46), lying(0.3, 0.5, M.dark, [1, 0.95, 0], 0.42));
    for (const x of [-0.3, 0.1, 0.5]) { const r = mesh(new THREE.TorusGeometry(0.47, 0.035, 8, 40), x === 0.1 ? M.amber : M.dark, [x, 0.95, 0], false); r.rotation.y = Math.PI / 2; g.add(r); }
    const f = k.fan(0.42, M.amber, 14); f.rotation.y = -Math.PI / 2; f.position.set(-1.09, 0.95, 0); g.add(f); for (const x of [-0.75, 0.75]) g.add(box(0.2, 0.55, 0.9, M.yellow, [x, 0.36, 0], 0.03));
    g.add(cyl(0.14, 0.5, M.steel, [0.95, 1.5, 0]), box(0.7, 0.3, 0.04, M.black, [0.1, 0.42, 0.52], 0.02), text('60 kW', [0.1, 0.42, 0.545], '#ffb13d', 0.55, 0.17)); return g;
  },
  gen7(k) {
    const g = new THREE.Group(), grey = std('#8c979f', 0.45, 0.4); g.add(k.feet(2.74, 1.74));
    for (const x of [-0.85, 0, 0.85]) { g.add(box(0.62, 1.2, 1, grey, [x, 0.75, 0], 0.04)); for (let i = 0; i < 5; i++) for (const s of [-1, 1]) g.add(box(0.05, 1, 0.14, grey, [x - 0.22 + i * 0.11, 0.75, s * 0.56], 0.01)); for (let i = 0; i < 5; i++) g.add(cyl(0.11 - i * 0.012, 0.05, M.copper, [x, 1.4 + i * 0.1, 0]), cyl(0.05, 0.08, M.white, [x, 1.45 + i * 0.1, 0])); }
    for (const x of [-1.28, 1.28]) g.add(box(0.1, 2.4, 0.1, M.yellow, [x, 1.3, -0.6], 0.02)); g.add(box(2.66, 0.1, 0.1, M.yellow, [0, 2.45, -0.6], 0.02));
    for (const x of [-0.85, 0, 0.85]) { const w = cyl(0.015, 0.78, M.copper, [x, 2.14, -0.3], 0.015, 8); w.rotation.x = -0.88; g.add(w); }
    g.add(box(0.9, 0.4, 0.05, M.yellow, [0, 0.9, 0.68], 0.02), text('350 kW', [0, 0.9, 0.71], '#17191c', 0.75, 0.22)); return g;
  },
  gen8() {
    const g = new THREE.Group(); g.add(box(4.34, 0.24, 2.54, M.dark, [0, 0.12, 0], 0.05));
    for (const x of [-1.12, 1.12]) { g.add(cyl(0.9, 1.9, std('#2f3946', 0.35, 0.6), [x, 1.18, 0], undefined, 40), dome(0.9, M.white, [x, 2.13, 0])); for (const y of [0.6, 1.2, 1.8]) g.add(ring(0.915, 0.04, M.violet, [x, y, 0])); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(box(0.12, 2, 0.12, M.yellow, [x + Math.cos(a) * 0.97, 1.15, Math.sin(a) * 0.97], 0.03)); } }
    g.add(lying(0.2, 0.7, M.steel, [0, 1.8, 0]), lying(0.2, 0.7, M.steel, [0, 0.9, 0]), box(0.5, 1.1, 0.5, M.black, [0, 0.75, 0.9], 0.04), box(0.36, 0.24, 0.02, M.violet, [0, 1.05, 1.155], 0.02), text('2.5 MW', [-1.12, 1.5, 0.94], '#ffffff', 0.8, 0.24)); return g;
  },
  cool5(k) {
    const g = new THREE.Group(); g.add(k.feet(0.84, 0.84), box(0.84, 1.95, 0.84, M.white, [0, 1.05, 0], 0.08), box(0.86, 0.08, 0.86, M.teal, [0, 1.9, 0], 0.03));
    for (const y of [0.85, 1.48]) { g.add(box(0.56, 0.56, 0.02, M.dark, [0, y, 0.42], 0.02)); const f = k.fan(0.23, M.cyan, 8); f.position.set(0, y, 0.44); g.add(f); } g.add(text('12 kW', [0, 0.46, 0.425], '#157d85', 0.42, 0.13)); return g;
  },
  cool6(k) {
    const g = new THREE.Group(); g.add(k.feet(2.54, 1.04), box(2.5, 1.35, 1.02, std('#cfd8dc', 0.45, 0.2), [0, 0.82, 0], 0.05), box(2.52, 0.12, 1.04, M.teal, [0, 1.35, 0], 0.03));
    for (const x of [-0.8, 0, 0.8]) g.add(cyl(0.36, 0.14, M.dark, [x, 1.55, 0], undefined, 36), k.upFan(0.32, [x, 1.64, 0], M.cyan, 7)); for (let i = 0; i < 16; i++) g.add(box(0.08, 0.7, 0.02, std('#8fa3ab', 0.4, 0.5), [-1.1 + i * 0.147, 0.85, 0.515], 0.005));
    g.add(box(0.7, 0.26, 0.03, M.teal, [0, 0.42, 0.52], 0.02), text('60 kW', [0, 0.42, 0.54], '#ffffff', 0.5, 0.15)); return g;
  },
  cool7(k) {
    const g = new THREE.Group(), ice = std('#d9f4fb', 0.2, 0.05); g.add(k.feet(2.74, 1.74));
    for (const x of [-0.72, 0.72]) { g.add(mesh(new THREE.SphereGeometry(0.62, 32, 22), ice, [x, 1.55, -0.1]), ring(0.63, 0.04, M.cyan, [x, 1.55, -0.1])); for (const a of [0.7, 2.4, 3.9, 5.5]) g.add(box(0.08, 1.2, 0.08, M.teal, [x + Math.cos(a) * 0.45, 0.65, -0.1 + Math.sin(a) * 0.45], 0.01)); g.add(cyl(0.08, 0.3, M.steel, [x, 2.28, -0.1])); }
    g.add(lying(0.08, 1.44, M.steel, [0, 2.42, -0.1]), box(2, 0.6, 0.4, M.white, [0, 0.45, 0.62], 0.05), text('350 kW', [0, 0.45, 0.83], '#157d85', 0.8, 0.22)); return g;
  },
  cool8(k) {
    const g = new THREE.Group(), glass = std('#7fe3f5', 0.08, 0, { transparent: true, opacity: 0.4 }), water = std('#1597c5', 0.15, 0.1, { emissive: '#0b5f86', emissiveIntensity: 0.6 }); g.add(box(4.34, 0.24, 2.54, M.dark, [0, 0.12, 0], 0.05));
    for (const x of [-1.15, 1.15]) g.add(cyl(0.84, 2, water, [x, 1.24, 0], undefined, 40), cyl(0.92, 2.4, glass, [x, 1.44, 0], undefined, 40), cyl(0.98, 0.16, M.teal, [x, 2.7, 0], undefined, 40), cyl(0.98, 0.16, M.teal, [x, 0.32, 0], undefined, 40), k.upFan(0.6, [x, 2.82, 0], M.cyan, 4));
    g.add(lying(0.17, 0.6, M.steel, [0, 2.2, 0]), lying(0.17, 0.6, M.steel, [0, 0.7, 0]), box(0.5, 1.1, 0.5, M.white, [0, 0.78, 0.9], 0.04), box(0.36, 0.24, 0.02, M.cyan, [0, 1.05, 1.155], 0.02), text('2.5 MW', [-1.15, 1.45, 0.96], '#ffffff', 0.8, 0.24)); return g;
  },
  net4(k) {
    const g = new THREE.Group(); g.add(k.feet(0.6, 0.42), box(0.62, 0.7, 0.42, M.oak, [0, 0.46, 0], 0.02), box(0.6, 0.16, 0.36, M.dark, [0, 0.9, 0], 0.03)); lights(g, 6, 1, 0, 0.9, 0.185, 0.08, 0.1);
    for (const x of [-0.24, -0.08, 0.08, 0.24]) g.add(cyl(0.012, 0.36, M.rubber, [x, 1.14, -0.12])); return g;
  },
  net5() {
    const g = new THREE.Group(); g.add(box(1.16, 1.86, 0.62, std('#28404f', 0.45, 0.3), [0, 0.95, 0], 0.03)); for (const x of [-0.28, 0.28]) { g.add(box(0.48, 1.35, 0.02, M.dark, [x, 1.05, 0.315], 0.01)); lights(g, 5, 9, x, 0.5, 0.33, 0.08, 0.135); } g.add(box(1.0, 0.04, 0.02, M.green, [0, 1.8, 0.315], 0.005)); return g;
  },
  net6() {
    const g = new THREE.Group(), white = std('#eef0ec', 0.45, 0.05, { side: THREE.DoubleSide }); g.add(box(1.94, 0.24, 1.94, M.dark, [0, 0.12, 0], 0.04), cyl(0.36, 1.2, M.steel, [0, 0.8, 0], 0.2), box(1.1, 0.7, 0.4, std('#2c3440', 0.4, 0.5), [0, 0.55, 0.72], 0.03)); lights(g, 9, 4, 0, 0.4, 0.925, 0.1, 0.1);
    const d = new THREE.Group(); d.add(mesh(new THREE.SphereGeometry(1.25, 36, 12, 0, Math.PI * 2, 0, 0.85), white, [0, -1.25, 0])); for (const c of d.children) (c as THREE.Mesh).scale.y = -1; d.add(cyl(0.02, 0.8, M.steel, [0, -1.9, 0]), cyl(0.09, 0.14, M.red, [0, -1.5, 0])); d.children[0].position.y = -1; d.children[1].position.y = -1.85; d.children[2].position.y = -1.42; d.rotation.x = 0.55; d.position.set(0, 3.5, 0.35); g.add(d); return g;
  },
};

const paint = { power: M.yellow, coolant: M.teal, network: M.white }, glowOf = { power: M.amber, coolant: M.cyan, network: M.green };
/** Joins many lines into one. Lines come in at the back and leave at the front. */
function combiner(kind: string) {
  const g = new THREE.Group(), d = DEF[kind], f = d.feeds!, tier = Number(kind.at(-1)), ins = d.ins!, outs = d.ports - ins, light = glowOf[f];
  g.add(box(d.w - 0.04, 0.34, d.d - 0.04, M.dark, [0, 0.19, 0], 0.02), box(d.w - 0.04, d.h - 0.38, d.d - 0.16, paint[f], [0, d.h / 2 + 0.17, 0], 0.05), box(d.w, 0.05, d.d - 0.1, M.black, [0, d.h - 0.01, 0], 0.02));
  for (const [n, z, m] of [[ins, -1, M.steel], [outs, 1, M.rubber]] as const) for (let i = 0; i < n; i++) g.add(box(0.12, 0.12, 0.04, m, [(i - (n - 1) / 2) * Math.min(0.26, d.w / n), 0.2, z * (d.d / 2 - 0.02)], 0.015));
  // Many bright lines run into one, so that you can see what it does.
  const z = d.d / 2 - 0.075, w = d.w - 0.3, top = d.h - 0.22, mid = 0.38 + (top - 0.38) * 0.5, n = Math.min(ins, 2 + tier * 2);
  g.add(box(d.w - 0.16, d.h - 0.52, 0.02, M.black, [0, d.h / 2 + 0.17, z - 0.005], 0.01), box(w, 0.04, 0.02, light, [0, mid, z + 0.008], 0.006), box(0.07, mid - 0.42, 0.02, light, [0, (mid + 0.42) / 2, z + 0.008], 0.006));
  for (let i = 0; i < n; i++) g.add(box(0.03, top - mid, 0.02, light, [(i - (n - 1) / 2) * w / (n - 1) * 0.97, (top + mid) / 2, z + 0.008], 0.005));
  if (tier > 1) for (const s of [-1, 1]) g.add(box(0.05, d.h - 0.36, 0.05, M.steel, [s * (d.w / 2 - 0.03), d.h / 2 + 0.17, z], 0.01));
  if (tier > 2) for (const x of [-0.9, 0, 0.9]) g.add(cyl(0.05, 0.12, light, [x, d.h + 0.07, 0]));
  return g;
}
/** A floor box with one line in and many out. */
function splitter(kind: string) {
  const g = new THREE.Group(), d = DEF[kind], f = d.feeds!, half = d.ports / 2;
  g.add(box(d.w - 0.02, 0.13, 0.27, paint[f], [0, 0.075, 0], 0.03), box(d.w - 0.2, 0.02, 0.15, M.dark, [0, 0.143, 0], 0.01), box(d.w - 0.35, 0.012, 0.04, glowOf[f], [0, 0.155, 0], 0.005));
  for (let i = 0; i < half; i++) for (const s of [-1, 1]) g.add(box(0.075, 0.075, 0.03, M.rubber, [(i - (half - 1) / 2) * Math.min(0.26, d.w / half), 0.075, s * 0.135], 0.012));
  return g;
}
/** Machines that joined the shop later. Returns null for the first ones. */
export function device(kind: string, kit: Kit): { g: THREE.Group; sockets: boolean } | null {
  if (kind.startsWith('mix')) return { g: combiner(kind), sockets: false };
  if (/^hub.\d/.test(kind)) return { g: splitter(kind), sockets: false };
  return art[kind] ? { g: art[kind](kit), sockets: true } : null;
}
