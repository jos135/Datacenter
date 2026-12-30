import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { CableKind } from '../../../shared/types.ts';
import { canvasTexture, led, M, rotor, std } from './materials';

export type V3 = [number, number, number];

export function mesh(geo: THREE.BufferGeometry, mat: THREE.Material, at: V3 = [0, 0, 0], shadow = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(...at);
  m.castShadow = shadow; m.receiveShadow = true;
  return m;
}

const boxes = new Map<string, THREE.BufferGeometry>();
export function box(w: number, h: number, d: number, mat: THREE.Material, at: V3 = [0, 0, 0], r = 0.012) {
  const key = [w, h, d, r].join();
  let g = boxes.get(key);
  if (!g) boxes.set(key, g = Math.min(w, h, d) <= 0.035 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, r > 0.05 ? 3 : 1, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
  return mesh(g, mat, at);
}

export const cyl = (r: number, h: number, mat: THREE.Material, at: V3 = [0, 0, 0], r2 = r, seg = 24) =>
  mesh(new THREE.CylinderGeometry(r2, r, h, seg), mat, at);

export interface Chunk { geo: THREE.BufferGeometry; mat: THREE.Material; shadow: boolean }
/** Merges everything in a group that shares a material, so that a machine takes few draw calls. */
export function bake(group: THREE.Object3D): Chunk[] {
  group.position.set(0, 0, 0); group.rotation.set(0, 0, 0); group.updateMatrixWorld(true);
  const by = new Map<string, { mat: THREE.Material; shadow: boolean; list: THREE.BufferGeometry[] }>();
  group.traverse(o => {
    if (!(o instanceof THREE.Mesh)) return;
    const mat = o.material as THREE.Material, src = o.geometry as THREE.BufferGeometry;
    const g = src.index ? src.toNonIndexed() : src.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.applyMatrix4(o.matrixWorld);
    if (mat === rotor || mat === led) {
      const n = g.attributes.position.count, c = new THREE.Vector3().setFromMatrixPosition(o.matrixWorld), a = new THREE.Vector3(0, 0, 1).transformDirection(o.matrixWorld);
      const spin = new Float32Array(n * 4), axis = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { spin.set([c.x, c.y, c.z, o.userData.speed ?? 0], i * 4); axis.set([a.x, a.y, a.z], i * 3); }
      g.setAttribute('spin', new THREE.BufferAttribute(spin, 4));
      if (mat === rotor) g.setAttribute('axis', new THREE.BufferAttribute(axis, 3));
    }
    const key = mat.uuid + o.castShadow, e = by.get(key) ?? { mat, shadow: o.castShadow, list: [] };
    e.list.push(g); by.set(key, e);
  });
  return [...by.values()].map(e => ({ geo: mergeGeometries(e.list)!, mat: e.mat, shadow: e.shadow }));
}
export function fromChunks(chunks: Chunk[], over?: THREE.Material) {
  const g = new THREE.Group();
  for (const c of chunks) g.add(mesh(c.geo, over ?? c.mat, [0, 0, 0], !over && c.shadow));
  return g;
}

const RIBS = 38;
const ribs = canvasTexture(32, 8, g => {
  const l = g.createLinearGradient(0, 0, 32, 0);
  l.addColorStop(0, '#000'); l.addColorStop(0.5, '#fff'); l.addColorStop(1, '#000');
  g.fillStyle = l; g.fillRect(0, 0, 32, 8);
}, false);
ribs.wrapS = ribs.wrapT = THREE.RepeatWrapping; ribs.repeat.set(RIBS, 1);
const cableMats: Record<CableKind, THREE.Material> = {
  power: std('#33373d', 0.6), network: std('#25b872', 0.5), coolant: std('#4cc7cf', 0.45, 0, { bumpMap: ribs, bumpScale: 2 }),
};
const cableRadius: Record<CableKind, number> = { power: 0.022, network: 0.012, coolant: 0.034 };
export const plugMats: Record<CableKind, THREE.Material> = { power: M.yellow, network: M.white, coolant: M.steel };

/** Follows a list of points exactly, so that straight runs cost almost nothing. */
class Path extends THREE.Curve<THREE.Vector3> {
  pts: THREE.Vector3[];
  constructor(pts: THREE.Vector3[]) { super(); this.pts = pts; }
  getPointAt(u: number, t = new THREE.Vector3()) { return t.copy(this.pts[Math.round(u * (this.pts.length - 1))]); }
  getTangentAt(u: number, t = new THREE.Vector3()) {
    const i = Math.round(u * (this.pts.length - 1)), a = this.pts[Math.max(0, i - 1)], b = this.pts[Math.min(this.pts.length - 1, i + 1)];
    return t.copy(b).sub(a).normalize();
  }
}

/** A cable through points, with rounded corners and a plug at each end. */
export function cable(kind: CableKind, pts: V3[], plugs: [boolean, boolean] = [true, true]) {
  const p = pts.map(q => new THREE.Vector3(...q)).filter((q, i, a) => !i || q.distanceTo(a[i - 1]) > 0.012);
  const group = new THREE.Group(); if (p.length < 2) return group;
  const line = [p[0]], put = (v: THREE.Vector3) => { if (v.distanceTo(line.at(-1)!) > 0.004) line.push(v); };
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1], bend = Math.min(0.13, a.distanceTo(b) / 2.1, b.distanceTo(c) / 2.1);
    const s = b.clone().add(a.clone().sub(b).setLength(bend)), e = b.clone().add(c.clone().sub(b).setLength(bend));
    const q = new THREE.QuadraticBezierCurve3(s, b, e);
    for (let k = 0; k <= 5; k++) put(q.getPoint(k / 5));
  }
  put(p.at(-1)!);
  const r = cableRadius[kind], n = line.length - 1, geo = new THREE.TubeGeometry(new Path(line), n, r, 8), uv = geo.attributes.uv;
  let len = 0;
  for (let i = 0; i <= n; i++) { if (i) len += line[i].distanceTo(line[i - 1]); for (let j = 0; j <= 8; j++) uv.setX(i * 9 + j, len); }
  group.add(mesh(geo, cableMats[kind]));
  [[p[0], p[1]], [p.at(-1)!, p.at(-2)!]].forEach(([end, next], i) => {
    if (!plugs[i]) return;
    const plug = cyl(r * 1.75, r * 4.2, plugMats[kind], [end.x, end.y, end.z], r * 1.5, 12);
    plug.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), next.clone().sub(end).normalize());
    group.add(plug);
  });
  return group;
}

/** A wire tray along x, with rods up to the ceiling. */
export function trayArt(len: number, up: number) {
  const g = new THREE.Group(), long = len + 0.32;
  for (const z of [-0.16, 0.16]) g.add(box(long, 0.07, 0.014, M.steel, [0, 0, z], 0.004));
  for (const z of [-0.08, 0, 0.08]) g.add(box(long, 0.008, 0.01, M.steel, [0, -0.032, z]));
  const n = Math.max(1, Math.round(len / 0.25)); for (let i = 0; i <= n; i++) g.add(box(0.012, 0.008, 0.32, M.steel, [(i / n - 0.5) * len, -0.034, 0]));
  const rods = Math.max(1, Math.round(len / 2)); for (let i = 0; i <= rods; i++) for (const z of [-0.172, 0.172]) g.add(box(0.012, up, 0.012, M.dark, [(i / rods - 0.5) * (len - 0.1), up / 2, z]));
  return g;
}

export type Draw = (g: CanvasRenderingContext2D, W: number, H: number) => void;
export type Screen = THREE.Mesh & { redraw: (d: Draw) => void };
/** Text or a small drawing on a lit screen. */
export function screen(w: number, h: number, px: number, draw: Draw, power = 1.15): Screen {
  const W = Math.round(w * px), H = Math.round(h * px);
  const map = canvasTexture(W, H, g => draw(g, W, H));
  const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: map, emissiveIntensity: power, roughness: 0.75, envMapIntensity: 0.4 }), [0, 0, 0], false) as unknown as Screen;
  m.redraw = d => { d((map.image as HTMLCanvasElement).getContext('2d')!, W, H); map.needsUpdate = true; };
  return m;
}

const decals = new Map<string, THREE.Material>();
export function decal(w: number, h: number, text: string, color = '#fff') {
  const key = [w, h, text, color].join();
  let mat = decals.get(key);
  if (!mat) {
    const map = canvasTexture(256, Math.round(256 * h / w), g => {
      g.fillStyle = color; g.font = `800 ${g.canvas.height * 0.86}px "Segoe UI",Arial,sans-serif`;
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, g.canvas.height * 0.54, 256);
    });
    decals.set(key, mat = new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }));
  }
  return mesh(new THREE.PlaneGeometry(w, h), mat, [0, 0, 0], false);
}
