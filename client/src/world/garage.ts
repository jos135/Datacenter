import * as THREE from 'three';
import { bot } from './bot';
import { brickWall, canvasTexture, floorMat, M, std } from './materials';
import { cooler, generator, hub, opsScreen, pendant, rack, shelf, workbench, type RackSpec } from './machines';
import { box, cable, mesh, type V3 } from './shapes';

export const ROOM = { w: 9, d: 7, h: 3.3 };

/** The room is data, so that larger locations can reuse the same machines. */
const RACKS: (RackSpec & { x: number; z: number })[] = [
  { id: 1, name: 'Rack 01', x: -0.6, z: -2.35, accent: 'cyan', slots: ['gpu', 'gpu', 'cpu', 'ram', 'ram', 'disk', 'empty', 'psu'], output: '18 cu', watts: '1.2 kW' },
  { id: 2, name: 'Rack 02', x: 0.4, z: -2.35, accent: 'violet', slots: ['gpu', 'gpu', 'gpu', 'cpu', 'ram', 'disk', 'disk', 'psu'], output: '24 cu', watts: '1.6 kW' },
  { id: 3, name: 'Rack 03', x: 1.4, z: -2.35, accent: 'amber', slots: ['gpu', 'empty', 'cpu', 'ram', 'disk', 'empty', 'empty', 'psu'], output: '0 cu', watts: '0.3 kW' },
];

export interface Blocker { x0: number; x1: number; z0: number; z1: number }

export function buildGarage(scene: THREE.Scene) {
  const { w, d, h } = ROOM, blockers: Blocker[] = [], racks: THREE.Group[] = [], tags: { at: THREE.Object3D; text: string; color: string }[] = [];
  const put = (o: THREE.Object3D, x: number, z: number, ry = 0, fw = 0, fd = 0) => {
    o.position.set(x, 0, z); o.rotation.y = ry; scene.add(o);
    if (fw) blockers.push({ x0: x - fw / 2, x1: x + fw / 2, z0: z - fd / 2, z1: z + fd / 2 });
    return o;
  };

  // Shell
  const floor = mesh(new THREE.PlaneGeometry(w, d), floorMat(w, d), [0, 0, 0], false); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const wall = (len: number, x: number, z: number, ry: number) => {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry;
    g.add(mesh(new THREE.PlaneGeometry(len, h), brickWall(len, h), [0, h / 2, 0], false), box(len, 0.16, 0.04, M.dark, [0, 0.08, 0.02]));
    scene.add(g);
  };
  wall(w, 0, -d / 2, 0); wall(w, 0, d / 2, Math.PI); wall(d, -w / 2, 0, Math.PI / 2); wall(d, w / 2, 0, -Math.PI / 2);
  const roof = mesh(new THREE.PlaneGeometry(w, d), std('#4a3322', 0.95), [0, h, 0], false); roof.rotation.x = Math.PI / 2; scene.add(roof);
  for (let x = -w / 2 + 0.6; x < w / 2; x += 1.3) scene.add(box(0.12, 0.24, d, M.beam, [x, h - 0.12, 0], 0.01));
  scene.add(box(w, 0.2, 0.16, M.beam, [0, h - 0.32, 0.4], 0.01));

  // Roller door with evening light in its windows
  const door = new THREE.Group(); door.position.set(-w / 2 + 0.05, 0, 0.7); door.rotation.y = Math.PI / 2;
  door.add(box(3.3, 2.7, 0.06, M.dark, [0, 1.35, -0.02], 0.02));
  const dusk = canvasTexture(256, 64, g => { const l = g.createLinearGradient(0, 0, 0, 64); l.addColorStop(0, '#4b6fb0'); l.addColorStop(1, '#ffb27a'); g.fillStyle = l; g.fillRect(0, 0, 256, 64); });
  const sky = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: dusk, emissiveIntensity: 1.6, roughness: 0.1 });
  for (let i = 0; i < 5; i++) {
    door.add(box(3.1, 0.49, 0.07, std('#d6d3c8', 0.55), [0, 0.28 + i * 0.51, 0.03], 0.02));
    if (i === 3) for (const x of [-1.1, -0.37, 0.37, 1.1]) door.add(box(0.6, 0.32, 0.02, M.dark, [x, 0.28 + i * 0.51, 0.065], 0.01), mesh(new THREE.PlaneGeometry(0.54, 0.26), sky, [x, 0.28 + i * 0.51, 0.077], false));
  }
  scene.add(door);

  // Machines
  for (const r of RACKS) { racks.push(put(rack(r), r.x, r.z, 0, 0.8, 1.05) as THREE.Group); }
  put(cooler(), 2.75, -2.75, 0, 0.9, 0.8);
  put(generator(), 3.75, -0.75, -Math.PI / 2, 0.95, 1.6);
  put(hub('power'), 2.35, -1.05); put(hub('coolant'), 1.6, -1.45); put(hub('network'), -1.7, -1.75, Math.PI / 2);
  put(workbench(), -1.9, 3.05, Math.PI, 2.1, 0.85); put(shelf(), 0.6, 3.18, Math.PI, 1.6, 0.6);
  const ops = opsScreen(2.25, 1.27); ops.position.set(-3.1, 1.75, -d / 2 + 0.1); scene.add(ops);

  const c = (k: Parameters<typeof cable>[0], ...p: V3[]) => scene.add(cable(k, p));
  // Power: generator to hub, hub to each rack
  c('power', [3.36, 0.28, -0.13], [3.1, 0.28, -0.13], [3.1, 0.025, -0.13], [2.35, 0.025, -0.13], [2.35, 0.025, -0.78], [2.35, 0.08, -0.88]);
  RACKS.forEach((r, i) => {
    const z = -1.18 - i * 0.07, hx = 2.07 + i * 0.14;
    c('power', [hx, 0.075, -1.22], [hx, 0.025, -1.3 - (2 - i) * 0.02], [hx, 0.025, z - 0.1], [r.x + 0.22, 0.025, z - 0.1], [r.x + 0.22, 0.025, -1.72], [r.x + 0.22, 0.1, -1.86]);
  });
  // Coolant: chiller to hub and racks
  c('coolant', [2.57, 1.52, -2.75], [2.57, 1.75, -2.75], [2.2, 1.75, -2.75], [2.2, 0.04, -2.75], [2.2, 0.04, -1.45], [2.0, 0.08, -1.45]);
  RACKS.forEach((r, i) => {
    const hx = 1.32 + i * 0.14, z = -1.66 - (i % 2) * 0.085;
    if (i === 2) c('coolant', [hx, 0.08, -1.62], [hx, 0.04, -1.72], [r.x, 0.04, -1.76], [r.x, 0.12, -1.87]);
    else c('coolant', [hx, 0.08, -1.62], [hx, 0.04, z], [r.x, 0.04, z], [r.x, 0.12, -1.87]);
  });
  // Network
  RACKS.forEach((r, i) => c('network', [-1.86, 0.075, -1.95 + i * 0.14], [-2.02 - i * 0.05, 0.014, -1.95 + i * 0.14], [-2.02 - i * 0.05, 0.014, -1.05 + i * 0.05], [r.x - 0.22, 0.014, -1.05 + i * 0.05], [r.x - 0.22, 0.014, -1.72], [r.x - 0.22, 0.1, -1.87]));
  c('network', [-1.7, 0.08, -2.15], [-1.7, 0.014, -2.35], [-1.7, 0.014, -3.4], [-3.1, 0.014, -3.4], [-3.1, 1.05, -3.42]);

  // Workers
  const team: [string, string, Parameters<typeof bot>[1], number, number, number, { left?: number; right?: number }][] = [
    ['Volt', '#f4672f', 'focus', 1.4, -0.72, Math.PI * 0.92, { left: 1.5, right: 1.25 }],
    ['Patch', '#2f9be8', 'happy', -2.35, -0.6, 0.55, { right: 2.6 }],
    ['Fuse', '#9ad13c', 'wow', 2.72, 0.35, 1.9, { left: 0.9, right: 0.6 }],
  ];
  for (const [text, color, mood, x, z, ry, pose] of team) { const b = put(bot(color, mood, pose), x, z, ry, 0.5, 0.45); tags.push({ at: b, text, color }); }

  // Lights
  scene.add(new THREE.HemisphereLight('#ffe9cf', '#5b5148', 0.7));
  const lamps: V3[] = [[-1.7, 2.45, -0.3], [1.7, 2.45, -0.3], [-0.4, 2.45, 2.0]];
  lamps.forEach((p, i) => {
    scene.add(pendant(p));
    const s = new THREE.SpotLight('#ffd3a0', i === 2 ? 13 : 19, 9, 1.22, 0.75, 1.8);
    s.position.set(p[0], p[1] - 0.05, p[2]); s.target.position.set(p[0], 0, p[2] - 0.5);
    s.castShadow = true; s.shadow.mapSize.set(2048, 2048); s.shadow.bias = -0.0004; s.shadow.normalBias = 0.02; s.shadow.radius = 5;
    s.shadow.camera.near = 0.2; s.shadow.camera.far = 9;
    const bulb = new THREE.PointLight('#ffcf96', 1.5, 6, 2); bulb.position.set(p[0], p[1] - 0.12, p[2]);
    scene.add(s, s.target, bulb);
  });
  const duskLight = new THREE.PointLight('#ff9a62', 2, 4, 2); duskLight.position.set(-3.6, 1.8, 0.7); scene.add(duskLight);
  return { racks, blockers, tags };
}
