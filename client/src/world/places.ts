import * as THREE from 'three';
import { PLACES } from '../../../shared/catalog.ts';
import { pendant, shelf, workbench } from './machines';
import { brickWall, floorMat, glow, M, std, tileMat } from './materials';
import { poster } from './decor';
import { outside } from './sky';
import { HATCH } from '../../../shared/feud.ts';
import { neighbourhood, type Hatch } from './hooligans';
import { bake, box, cyl, fromChunks, mesh, screen, type Screen, type V3 } from './shapes';

export interface Room { root: THREE.Group; board: Screen; boardBox: THREE.Box3; /** Follows the light outside, from 0 at night to 1 by day. */ day: (light: number) => void; hatch: Hatch }

function garage(g: THREE.Group, fixed: THREE.Group, w: number, d: number, h: number) {
  const floor = mesh(new THREE.PlaneGeometry(w, d), floorMat(w, d), [0, 0, 0], false); floor.rotation.x = -Math.PI / 2; g.add(floor);
  walls(g, fixed, w, d, h, (len) => brickWall(len, h), HATCH[0]);
  const roof = mesh(new THREE.PlaneGeometry(w, d), std('#4a3322', 0.95), [0, h, 0], false); roof.rotation.x = Math.PI / 2; g.add(roof);
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.3) fixed.add(box(0.12, 0.24, d, M.beam, [x, h - 0.12, 0], 0.01));
  fixed.add(box(w, 0.2, 0.16, M.beam, [0, h - 0.32, 0.4], 0.01));
  const door = new THREE.Group(); door.position.set(-w / 2 + 0.05, 0, 0.7); door.rotation.y = Math.PI / 2;
  door.add(box(3.3, 2.7, 0.06, M.dark, [0, 1.35, -0.02], 0.02));
  for (let i = 0; i < 5; i++) {
    door.add(box(3.1, 0.49, 0.07, std('#d6d3c8', 0.55), [0, 0.28 + i * 0.51, 0.03], 0.02));
    if (i === 3) for (const x of [-1.1, -0.37, 0.37, 1.1]) door.add(box(0.6, 0.32, 0.02, M.dark, [x, 0.28 + i * 0.51, 0.065], 0.01), mesh(new THREE.PlaneGeometry(0.54, 0.26), outside, [x, 0.28 + i * 0.51, 0.077], false));
  }
  const bench = workbench(); bench.position.set(-1.9, 0, 3.05); bench.rotation.y = Math.PI;
  const sh = shelf(); sh.position.set(0.6, 0, 3.18); sh.rotation.y = Math.PI;
  fixed.add(door, bench, sh);
  g.add(new THREE.HemisphereLight('#ffe9cf', '#5b5148', 0.7));
  ([[-1.7, 2.45, -0.3], [1.7, 2.45, -0.3], [-0.4, 2.45, 2]] as V3[]).forEach((p, i) => {
    fixed.add(pendant(p));
    const s = new THREE.SpotLight('#ffd3a0', i === 2 ? 13 : 19, 9, 1.22, 0.75, 1.8);
    s.position.set(p[0], p[1] - 0.05, p[2]); s.target.position.set(p[0], 0, p[2] - 0.5);
    s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = 5; s.shadow.camera.near = 0.2; s.shadow.camera.far = 9;
    const bulb = new THREE.PointLight('#ffcf96', 1.5, 6, 2); bulb.position.set(p[0], p[1] - 0.12, p[2]);
    g.add(s, s.target, bulb);
  });
  const l = new THREE.PointLight('#ff9a62', 2, 4, 2); l.position.set(-w / 2 + 0.9, 1.8, 0.7); g.add(l);
}

/** A wall with an opening. Its texture lies the same way as on a whole wall. */
function holed(len: number, h: number, q: typeof HATCH[0]) {
  const s = new THREE.Shape([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => new THREE.Vector2(x * len / 2, y * h / 2))), l = q.z - q.w / 2, r = q.z + q.w / 2, b = q.low - h / 2, t = q.high - h / 2;
  s.holes.push(new THREE.Path([[l, b], [l, t], [r, t], [r, b]].map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ShapeGeometry(s), p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) / len + 0.5, p.getY(i) / h + 0.5); return g;
}
function walls(g: THREE.Group, fixed: THREE.Group, w: number, d: number, h: number, mat: (len: number) => THREE.Material, hole: typeof HATCH[0], foot: THREE.Material = M.dark, footH = 0.16) {
  for (const [len, x, z, ry] of [[w, 0, -d / 2, 0], [w, 0, d / 2, Math.PI], [d, -w / 2, 0, Math.PI / 2], [d, w / 2, 0, -Math.PI / 2]]) {
    const q = mesh(x > 0 ? holed(len, h, hole) : new THREE.PlaneGeometry(len, h), mat(len), [x, h / 2, z], false); q.rotation.y = ry; g.add(q);
    const b = box(len, footH, 0.06, foot, [x, footH / 2, z], 0.01); b.rotation.y = ry; fixed.add(b);
  }
}

/** The larger halls share one builder. Each has its own colours and details. */
function hall(g: THREE.Group, fixed: THREE.Group, index: number, w: number, d: number, h: number) {
  const s = [
    { wall: '#d9c9a8', foot: '#2a7f7a', beam: '#b5532e', strip: '#ffd7a0', floor: floorMat(w, d), sky: '#fff0d8', ground: '#6b5d4c', sun: '#ffdfb0', power: 1.9, hemi: 1.15 },
    { wall: '#dfe5e8', foot: '#20303c', beam: '#e8a92a', strip: '#7fe6ff', floor: tileMat(w, d), sky: '#eaf6ff', ground: '#4b5560', sun: '#ffffff', power: 1.8, hemi: 1.2 },
    { wall: '#cfd6e4', foot: '#1d2438', beam: '#37456b', strip: '#ff9ed1', floor: tileMat(w, d), sky: '#eef0ff', ground: '#4a4b63', sun: '#ffe6d2', power: 2, hemi: 1.2 },
  ][index - 1];
  const floor = mesh(new THREE.PlaneGeometry(w, d), s.floor, [0, 0, 0], false); floor.rotation.x = -Math.PI / 2; g.add(floor);
  walls(g, fixed, w, d, h, () => std(s.wall, 0.85), HATCH[index], std(s.foot, 0.7), index === 1 ? 1.1 : 0.4);
  const roof = mesh(new THREE.PlaneGeometry(w, d), std('#23282f', 0.95), [0, h, 0], false); roof.rotation.x = Math.PI / 2; g.add(roof);
  const beam = std(s.beam, 0.55, 0.2), strip = glow(s.strip, 2.4), lamp = glow('#ffffff', 3.2);
  const quiet = (o: THREE.Mesh) => { o.castShadow = false; fixed.add(o); };
  for (let x = -w / 2 + 2; x < w / 2 - 1; x += 4) {
    quiet(box(0.16, 0.34, d, beam, [x, h - 0.2, 0]));
    for (const z of [-1, 1]) { quiet(box(0.26, h, 0.2, beam, [x, h / 2, z * (d / 2 - 0.08)])); if (index > 1) quiet(box(0.05, h - 1.4, 0.03, strip, [x + 2, h / 2 + 0.3, z * (d / 2 - 0.02)])); }
  }
  for (let z = -d / 2 + 2.5; z < d / 2 - 1; z += 4.5) for (let x = -w / 2 + 4; x < w / 2 - 2; x += 4) { quiet(box(2, 0.05, 0.16, lamp, [x, h - 0.5, z])); quiet(box(2.1, 0.08, 0.26, M.dark, [x, h - 0.45, z])); }
  // Windows with evening light on the left, a loading door on the right
  for (let z = -d / 2 + 2.2; z < d / 2 - 1.5; z += 3) { quiet(box(0.08, 1.3, 2.2, M.dark, [-w / 2 + 0.03, h - 1.6, z])); const q = mesh(new THREE.PlaneGeometry(2, 1.1), outside, [-w / 2 + 0.08, h - 1.6, z], false); q.rotation.y = Math.PI / 2; fixed.add(q); }
  for (let i = 0; i < 6; i++) quiet(box(0.06, 0.48, 3.6, std('#aeb8bd', 0.5, 0.4), [w / 2 - 0.05, 0.28 + i * 0.5, 0], 0.02));
  for (const z of [-2, 2]) quiet(box(0.12, 3.2, 0.2, M.yellow, [w / 2 - 0.06, 1.6, z]));
  if (index >= 2) for (const z of [-d / 2 + 1.2, d / 2 - 1.2]) { const pipe = cyl(0.14, w - 0.6, M.teal, [0, h - 0.95, z]); pipe.rotation.z = Math.PI / 2; quiet(pipe); }
  g.add(new THREE.HemisphereLight(s.sky, s.ground, s.hemi));
  const sun = new THREE.DirectionalLight(s.sun, s.power), r = Math.hypot(w, d) / 2;
  sun.position.set(-w * 0.18, h + 9, d * 0.3); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: h + 30 });
  g.add(sun, sun.target);
}

export function buildPlace(index: number, company = ''): Room {
  const { w, d, h } = PLACES[index], root = new THREE.Group(), fixed = new THREE.Group();
  if (index === 0) garage(root, fixed, w, d, h); else hall(root, fixed, index, w, d, h);
  const scale = [1, 1.5, 2, 2.8][index], bw = 2.25 * scale, bh = 1.27 * scale, y = [1.75, h / 2 + 0.55, h / 2 + 0.4, h / 2 + 0.55][index];
  // The board keeps clear of the columns, 4 metres apart: between two in the warehouse, and on the front of them in the larger halls, where it is wider than the gap.
  const x = [-3.1, -0.5, 0, -1][index], z = -d / 2 + (index > 1 ? 0.18 : 0);
  fixed.add(box(bw + 0.1, bh + 0.1, 0.07, M.dark, [x, y, z + 0.06], 0.03));
  // Posters and the name of the company hang above the machines, so that they never stand in the way.
  if (index === 0) ([[2.6, 2.05, d / 2 - 0.02, Math.PI, 0], [3.4, 2.05, d / 2 - 0.02, Math.PI, 1], [w / 2 - 0.02, 2.2, 1.4, -Math.PI / 2, 2], [-w / 2 + 0.02, 2.2, -2.2, Math.PI / 2, 3]] as const).forEach(([px, py, pz, ry, i]) => { const p = poster(i, 0.55); p.position.set(px, py, pz); p.rotation.y = ry; fixed.add(p); });
  else for (let i = 0; i < 2 + index * 2; i++) { const p = poster(i, 1.2); p.position.set(-w / 2 + 5 + i * 4, 2.3, d / 2 - 0.02); p.rotation.y = Math.PI; fixed.add(p); }
  if (company) { const sw = [2.6, 6, 9, 13][index], sign = screen(sw, sw * 0.16, 1200 / sw, (c, W, H) => { c.fillStyle = '#0a1420'; c.fillRect(0, 0, W, H); c.fillStyle = '#7ff0ff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `800 ${H * 0.62}px "Segoe UI",Arial`; c.fillText(company, W / 2, H * 0.54, W * 0.94); }, 1.5); sign.position.set(w / 2 - 0.09, index ? Math.min(h - 0.9, 4.3) : 2.75, index ? 0 : -0.9); sign.rotation.y = -Math.PI / 2; fixed.add(box(0.06, sw * 0.16 + 0.1, sw + 0.1, M.dark, [w / 2 - 0.05, sign.position.y, sign.position.z], 0.02)); root.add(sign); }
  // Painted lanes on the floor of the halls
  if (index) { const paint = std('#e8b22c', 0.8); for (const z of [-1, 1]) for (let x = -w / 2 + 1.5; x < w / 2 - 1.5; x += 1.4) { const l = box(0.9, 0.004, 0.09, paint, [x, 0.003, z * (d / 2 - 1.1)]); l.castShadow = false; fixed.add(l); } }
  root.add(fromChunks(bake(fixed)));
  const at = HATCH[index], hatch = neighbourhood(at.w, at.low, at.high); hatch.root.position.set(w / 2, 0, at.z); hatch.root.rotation.y = -Math.PI / 2; root.add(hatch.root);
  const sky: [THREE.Light, number][] = []; root.traverse(o => { if (o instanceof THREE.HemisphereLight || o instanceof THREE.DirectionalLight) sky.push([o, o.intensity]); });
  const board = screen(bw, bh, 1080 / bw, () => {}, 0.95); board.position.set(x, y, z + 0.11); root.add(board);
  return { root, hatch, day: k => { for (const [l, full] of sky) l.intensity = full * (0.62 + 0.38 * k); }, board, boardBox: new THREE.Box3(new THREE.Vector3(x - bw / 2, y - bh / 2, -d / 2), new THREE.Vector3(x + bw / 2, y + bh / 2, z + 0.15)) };
}
