import * as THREE from 'three';
import { PLACES } from '../../../shared/catalog.ts';
import { pendant, shelf, workbench } from './machines';
import { brickWall, canvasTexture, floorMat, glow, M, std, tileMat } from './materials';
import { bake, box, cyl, fromChunks, mesh, screen, type Screen, type V3 } from './shapes';

export interface Room { root: THREE.Group; board: Screen; boardBox: THREE.Box3 }

function garage(g: THREE.Group, fixed: THREE.Group, w: number, d: number, h: number) {
  const floor = mesh(new THREE.PlaneGeometry(w, d), floorMat(w, d), [0, 0, 0], false); floor.rotation.x = -Math.PI / 2; g.add(floor);
  walls(g, fixed, w, d, h, (len) => brickWall(len, h));
  const roof = mesh(new THREE.PlaneGeometry(w, d), std('#4a3322', 0.95), [0, h, 0], false); roof.rotation.x = Math.PI / 2; g.add(roof);
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.3) fixed.add(box(0.12, 0.24, d, M.beam, [x, h - 0.12, 0], 0.01));
  fixed.add(box(w, 0.2, 0.16, M.beam, [0, h - 0.32, 0.4], 0.01));
  const door = new THREE.Group(); door.position.set(-w / 2 + 0.05, 0, 0.7); door.rotation.y = Math.PI / 2;
  door.add(box(3.3, 2.7, 0.06, M.dark, [0, 1.35, -0.02], 0.02));
  for (let i = 0; i < 5; i++) {
    door.add(box(3.1, 0.49, 0.07, std('#d6d3c8', 0.55), [0, 0.28 + i * 0.51, 0.03], 0.02));
    if (i === 3) for (const x of [-1.1, -0.37, 0.37, 1.1]) door.add(box(0.6, 0.32, 0.02, M.dark, [x, 0.28 + i * 0.51, 0.065], 0.01), mesh(new THREE.PlaneGeometry(0.54, 0.26), dusk(), [x, 0.28 + i * 0.51, 0.077], false));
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
let duskMat: THREE.Material | null = null;
const dusk = () => duskMat ??= new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveIntensity: 1.6, roughness: 0.1, emissiveMap: canvasTexture(256, 64, g => { const l = g.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, '#4b6fb0'); l.addColorStop(1, '#ffb27a'); g.fillStyle = l; g.fillRect(0, 0, 256, 64); }) });

function walls(g: THREE.Group, fixed: THREE.Group, w: number, d: number, h: number, mat: (len: number) => THREE.Material, foot: THREE.Material = M.dark, footH = 0.16) {
  for (const [len, x, z, ry] of [[w, 0, -d / 2, 0], [w, 0, d / 2, Math.PI], [d, -w / 2, 0, Math.PI / 2], [d, w / 2, 0, -Math.PI / 2]]) {
    const q = mesh(new THREE.PlaneGeometry(len, h), mat(len), [x, h / 2, z], false); q.rotation.y = ry; g.add(q);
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
  walls(g, fixed, w, d, h, () => std(s.wall, 0.85), std(s.foot, 0.7), index === 1 ? 1.1 : 0.4);
  const roof = mesh(new THREE.PlaneGeometry(w, d), std('#23282f', 0.95), [0, h, 0], false); roof.rotation.x = Math.PI / 2; g.add(roof);
  const beam = std(s.beam, 0.55, 0.2), strip = glow(s.strip, 2.4), lamp = glow('#ffffff', 3.2);
  const quiet = (o: THREE.Mesh) => { o.castShadow = false; fixed.add(o); };
  for (let x = -w / 2 + 2; x < w / 2 - 1; x += 4) {
    quiet(box(0.16, 0.34, d, beam, [x, h - 0.2, 0]));
    for (const z of [-1, 1]) { quiet(box(0.26, h, 0.2, beam, [x, h / 2, z * (d / 2 - 0.08)])); if (index > 1) quiet(box(0.05, h - 1.4, 0.03, strip, [x + 2, h / 2 + 0.3, z * (d / 2 - 0.02)])); }
  }
  for (let z = -d / 2 + 2.5; z < d / 2 - 1; z += 4.5) for (let x = -w / 2 + 4; x < w / 2 - 2; x += 4) { quiet(box(2, 0.05, 0.16, lamp, [x, h - 0.5, z])); quiet(box(2.1, 0.08, 0.26, M.dark, [x, h - 0.45, z])); }
  // Windows with evening light on the left, a loading door on the right
  for (let z = -d / 2 + 2.2; z < d / 2 - 1.5; z += 3) { quiet(box(0.08, 1.3, 2.2, M.dark, [-w / 2 + 0.03, h - 1.6, z])); const q = mesh(new THREE.PlaneGeometry(2, 1.1), dusk(), [-w / 2 + 0.08, h - 1.6, z], false); q.rotation.y = Math.PI / 2; fixed.add(q); }
  for (let i = 0; i < 6; i++) quiet(box(0.06, 0.48, 3.6, std('#aeb8bd', 0.5, 0.4), [w / 2 - 0.05, 0.28 + i * 0.5, 0], 0.02));
  for (const z of [-2, 2]) quiet(box(0.12, 3.2, 0.2, M.yellow, [w / 2 - 0.06, 1.6, z]));
  if (index >= 2) for (const z of [-d / 2 + 1.2, d / 2 - 1.2]) { const pipe = cyl(0.14, w - 0.6, M.teal, [0, h - 0.95, z]); pipe.rotation.z = Math.PI / 2; quiet(pipe); }
  g.add(new THREE.HemisphereLight(s.sky, s.ground, s.hemi));
  const sun = new THREE.DirectionalLight(s.sun, s.power), r = Math.hypot(w, d) / 2;
  sun.position.set(-w * 0.18, h + 9, d * 0.3); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
  Object.assign(sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: 1, far: h + 30 });
  g.add(sun, sun.target);
}

export function buildPlace(index: number): Room {
  const { w, d, h } = PLACES[index], root = new THREE.Group(), fixed = new THREE.Group();
  if (index === 0) garage(root, fixed, w, d, h); else hall(root, fixed, index, w, d, h);
  const scale = [1, 1.5, 2, 2.8][index], bw = 2.25 * scale, bh = 1.27 * scale, x = index ? 0 : -3.1, y = index ? h / 2 + 0.55 : 1.75;
  fixed.add(box(bw + 0.1, bh + 0.1, 0.07, M.dark, [x, y, -d / 2 + 0.06], 0.03));
  root.add(fromChunks(bake(fixed)));
  const board = screen(bw, bh, 1080 / bw, () => {}, 0.95); board.position.set(x, y, -d / 2 + 0.11); root.add(board);
  return { root, board, boardBox: new THREE.Box3(new THREE.Vector3(x - bw / 2, y - bh / 2, -d / 2), new THREE.Vector3(x + bw / 2, y + bh / 2, -d / 2 + 0.15)) };
}
