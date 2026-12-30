import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { canvasTexture, M, std } from './materials';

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
  if (!g) boxes.set(key, g = new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.01, h / 2.01, d / 2.01)));
  return mesh(g, mat, at);
}

export const cyl = (r: number, h: number, mat: THREE.Material, at: V3 = [0, 0, 0], r2 = r, seg = 24) =>
  mesh(new THREE.CylinderGeometry(r2, r, h, seg), mat, at);

const ribs = canvasTexture(8, 32, g => {
  const l = g.createLinearGradient(0, 0, 0, 32);
  l.addColorStop(0, '#000'); l.addColorStop(0.5, '#fff'); l.addColorStop(1, '#000');
  g.fillStyle = l; g.fillRect(0, 0, 8, 32);
}, false);

const cableMats = {
  power: std('#33373d', 0.6),
  network: std('#25b872', 0.5),
  coolant: std('#4cc7cf', 0.45),
};
export type CableKind = keyof typeof cableMats;
const cableRadius: Record<CableKind, number> = { power: 0.022, network: 0.012, coolant: 0.034 };

/** A cable through grid points with rounded corners and a plug at each end. */
export function cable(kind: CableKind, pts: V3[]) {
  const group = new THREE.Group();
  const p = pts.map(q => new THREE.Vector3(...q));
  const path = new THREE.CurvePath<THREE.Vector3>();
  let from = p[0];
  for (let i = 1; i < p.length - 1; i++) {
    const a = p[i - 1], b = p[i], c = p[i + 1];
    const bend = Math.min(0.13, a.distanceTo(b) / 2.1, b.distanceTo(c) / 2.1);
    const s = b.clone().add(a.clone().sub(b).setLength(bend));
    const e = b.clone().add(c.clone().sub(b).setLength(bend));
    path.add(new THREE.LineCurve3(from, s));
    path.add(new THREE.QuadraticBezierCurve3(s, b, e));
    from = e;
  }
  path.add(new THREE.LineCurve3(from, p.at(-1)!));
  const len = path.getLength(), r = cableRadius[kind];
  let mat: THREE.Material = cableMats[kind];
  if (kind === 'coolant') {
    const bump = ribs.clone();
    bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
    bump.rotation = Math.PI / 2; bump.repeat.set(1, len * 38); bump.needsUpdate = true;
    mat = (mat as THREE.MeshStandardMaterial).clone();
    (mat as THREE.MeshStandardMaterial).bumpMap = bump;
    (mat as THREE.MeshStandardMaterial).bumpScale = 2;
  }
  group.add(mesh(new THREE.TubeGeometry(path, Math.ceil(len * 26), r, 10), mat));
  const plugMat = kind === 'power' ? M.yellow : kind === 'network' ? M.white : M.steel;
  for (const [end, next] of [[p[0], p[1]], [p.at(-1)!, p.at(-2)!]]) {
    const plug = cyl(r * 1.75, r * 4.2, plugMat, [end.x, end.y, end.z], r * 1.5, 16);
    plug.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), next.clone().sub(end).normalize());
    group.add(plug);
  }
  return group;
}

/** Text or a small drawing on a lit screen. */
export function screen(w: number, h: number, px: number, draw: (g: CanvasRenderingContext2D, W: number, H: number) => void, power = 1.15) {
  const W = Math.round(w * px), H = Math.round(h * px);
  const map = canvasTexture(W, H, g => draw(g, W, H));
  const m = mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: map, emissiveIntensity: power, roughness: 0.75, envMapIntensity: 0.4 }), [0, 0, 0], false);
  return m;
}

export function decal(w: number, h: number, text: string, color = '#fff') {
  const map = canvasTexture(256, Math.round(256 * h / w), g => {
    g.fillStyle = color;
    g.font = `800 ${g.canvas.height * 0.86}px "Segoe UI",Arial,sans-serif`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 128, g.canvas.height * 0.54);
  });
  return mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), [0, 0, 0], false);
}
