import * as THREE from 'three';
import { DEF, size } from '../../../shared/catalog.ts';
import type { Crate } from '../../../shared/types.ts';
import { glow, M, std } from './materials';
import { bake, box, cyl, decal, fromChunks, mesh } from './shapes';

/** A wooden crate that friends carry together. */
export function crateArt(kind: string) {
  const d = DEF[kind], big = d.w > 1.3, w = big ? 1.15 : 0.85, h = big ? 0.95 : 0.8, g = new THREE.Group(), plank = std('#b98652', 0.85), edge = std('#8a5e36', 0.85);
  g.add(box(w, h, w * 0.85, plank, [0, h / 2, 0], 0.02));
  for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.08, h + 0.02, 0.08, edge, [x * (w / 2 - 0.02), h / 2, z * (w * 0.425 - 0.02)], 0.01));
  for (const y of [0.06, h - 0.04]) for (const z of [-1, 1]) g.add(box(w, 0.08, 0.05, edge, [0, y, z * w * 0.425], 0.01));
  for (const x of [-1, 1]) g.add(box(0.05, 0.05, w * 0.5, M.rubber, [x * (w / 2 + 0.03), h * 0.62, 0]));
  const t = decal(w * 0.8, 0.2, d.name, '#3a2412'); t.position.set(0, h * 0.5, w * 0.425 + 0.006); g.add(t);
  return fromChunks(bake(g));
}
const spotMat = new THREE.MeshBasicMaterial({ color: '#45f0a0', transparent: true, opacity: 0.35, depthWrite: false });
/** A frame on the floor where the crate has to go. */
export function targetArt(c: Crate) {
  const [w, d] = size(DEF[c.kind], c.r), g = new THREE.Group();
  const floor = mesh(new THREE.PlaneGeometry(w, d), spotMat, [0, 0.012, 0], false); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = false; g.add(floor);
  for (const s of [-1, 1]) g.add(box(w, 0.02, 0.05, M.green, [0, 0.015, s * d / 2]), box(0.05, 0.02, d, M.green, [s * w / 2, 0.015, 0]));
  g.traverse(o => { o.castShadow = false; }); return g;
}
const water = new THREE.MeshStandardMaterial({ color: '#6fb9d6', roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.7, depthWrite: false });
/** Something small that needs a hand during a crisis. */
export function spotArt(type: string) {
  const g = new THREE.Group();
  if (type === 'flood') {
    for (const [x, z, r] of [[0, 0, 0.42], [0.34, 0.18, 0.24], [-0.3, 0.22, 0.2], [0.1, -0.34, 0.22]]) { const p = mesh(new THREE.CircleGeometry(r, 24), water, [x, 0.01 + r * 0.004, z], false); p.rotation.x = -Math.PI / 2; g.add(p); }
    g.add(cyl(0.13, 0.26, M.yellow, [0.05, 0.13, 0.05], 0.16));
  } else if (type === 'hack') {
    g.add(box(0.6, 0.04, 0.45, std('#8a5e36', 0.8), [0, 0.7, 0]), box(0.42, 0.025, 0.3, M.dark, [0, 0.735, 0.02])); for (const x of [-1, 1]) for (const z of [-1, 1]) g.add(box(0.04, 0.7, 0.04, M.steel, [x * 0.26, 0.35, z * 0.18]));
    const lid = box(0.42, 0.28, 0.02, M.dark, [0, 0.88, -0.14]), eye = decal(0.36, 0.2, '>:)', '#58ff9a'); lid.rotation.x = eye.rotation.x = -0.2; eye.position.set(0, 0.88, -0.126); g.add(lid, eye, box(0.36, 0.01, 0.2, M.green, [0, 0.75, 0.02]));
  } else {
    const net = type === 'jam';
    g.add(cyl(0.05, 0.9, M.steel, [0, 0.45, 0]), box(0.36, 0.04, 0.3, M.dark, [0, 0.02, 0]), box(0.44, 0.52, 0.18, net ? M.white : M.yellow, [0, 1.05, 0], 0.03), box(0.32, 0.34, 0.03, M.dark, [0, 1.07, 0.095]));
    for (let i = 0; i < 3; i++) g.add(box(0.06, 0.12, 0.05, i === 1 ? glow('#ff4538', 3) : glow('#42f08a', 1.4), [-0.1 + i * 0.1, 1.08, 0.115]));
  }
  return fromChunks(bake(g));
}
