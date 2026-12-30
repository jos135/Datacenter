import * as THREE from 'three';
import { canvasTexture, M, rotor, std } from './materials';
import { hat as hatArt } from './decor';
import { bake, box, cyl, fromChunks, mesh } from './shapes';

export const FACES = ['Happy', 'Focused', 'Surprised'];
const faces = [0, 1, 2].map(mood => {
  let m: THREE.MeshStandardMaterial | null = null;
  return () => m ??= new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveIntensity: 1.7, roughness: 0.2, emissiveMap: canvasTexture(256, 176, g => {
    g.fillStyle = '#04090d'; g.fillRect(0, 0, 256, 176);
    g.fillStyle = g.strokeStyle = '#bff6ff'; g.lineWidth = 13; g.lineCap = 'round';
    for (const x of [78, 178]) {
      g.beginPath();
      if (mood === 0) { g.arc(x, 82, 23, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
      else if (mood === 1) { g.roundRect(x - 25, 60, 50, 24, 12); g.fill(); }
      else { g.arc(x, 72, 24, 0, 7); g.fill(); }
    }
    g.beginPath();
    if (mood === 2) g.arc(128, 128, 11, 0, 7); else g.arc(128, 108, 24, 0.35, Math.PI - 0.35);
    g.stroke();
  }) });
});

export interface Bot { root: THREE.Group; animate: (t: number, walking: boolean, working?: boolean, look?: number, emote?: string) => void }
/** A worker robot with a screen for a face. */
export function bot(color: string, mood: number, hat = false, wears = ''): Bot {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), paint = std(color, 0.38, 0.05), pale = std('#eef0ec', 0.5);
  const solid = (parts: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...parts); return fromChunks(bake(g)); };
  const joint = (x: number, y: number, parts: THREE.Object3D[], to: THREE.Object3D) => { const g = new THREE.Group(); g.position.set(x, y, 0); g.add(solid(parts)); to.add(g); return g; };
  root.add(body);
  const legs = [-1, 1].map(s => joint(s * 0.115, 0.36, [cyl(0.065, 0.26, M.rubber, [0, -0.13, 0], 0.06), box(0.17, 0.13, 0.27, paint, [0, -0.29, 0.03], 0.06)], root));
  body.add(solid([
    box(0.46, 0.5, 0.35, paint, [0, 0.57, 0], 0.13), box(0.3, 0.2, 0.03, pale, [0, 0.62, 0.17], 0.014),
    box(0.475, 0.07, 0.365, std('#4b3524', 0.8), [0, 0.42, 0], 0.03), box(0.1, 0.11, 0.06, std('#5f4630', 0.8), [0.15, 0.4, 0.18], 0.02), box(0.06, 0.05, 0.02, M.steel, [0, 0.42, 0.19]),
    box(0.3, 0.34, 0.14, M.black, [0, 0.62, -0.22], 0.04), box(0.18, 0.02, 0.01, M.cyan, [0, 0.7, -0.292], 0.004), cyl(0.09, 0.07, M.rubber, [0, 0.84, 0]),
  ]));
  head.position.y = 1.07; body.add(head);
  const ear = (s: number) => { const e = cyl(0.075, 0.06, pale, [s * 0.295, 0, 0]); e.rotation.z = Math.PI / 2; return e; };
  head.add(solid([
    box(0.56, 0.42, 0.38, paint, [0, 0, 0], 0.12), box(0.47, 0.32, 0.04, M.dark, [0, 0, 0.178], 0.019), mesh(new THREE.PlaneGeometry(0.41, 0.27), faces[mood](), [0, 0, 0.2], false), ear(-1), ear(1),
    ...(wears ? hatArt(wears) : hat ? [mesh(new THREE.SphereGeometry(0.24, 20, 10, 0, 7, 0, Math.PI / 2), M.yellow, [0, 0.17, 0]), box(0.5, 0.03, 0.5, M.yellow, [0, 0.185, 0.03])] : [cyl(0.011, 0.15, M.steel, [0.13, 0.27, 0]), mesh(new THREE.SphereGeometry(0.034, 16, 12), M.amber, [0.13, 0.36, 0], false)]),
  ]));
  const arms = [-1, 1].map(s => joint(s * 0.255, 0.73, [mesh(new THREE.SphereGeometry(0.075, 16, 12), paint), mesh(new THREE.CapsuleGeometry(0.046, 0.23, 4, 12), M.rubber, [0, -0.17, 0]), mesh(new THREE.SphereGeometry(0.08, 16, 12), pale, [0, -0.35, 0])], body));
  const phase = color.charCodeAt(2) + color.charCodeAt(4);
  return { root, animate(t, walking, working = false, look = 0, emote = '') {
    const s = walking ? Math.sin(t * 9) * 0.6 : 0;
    legs[0].rotation.x = s; legs[1].rotation.x = -s;
    arms.forEach((a, i) => { a.rotation.x = working ? -1.25 + Math.sin(t * 10 + i * 2) * 0.12 : (i ? s : -s) * 0.8 - 0.1; a.rotation.z = (i ? 1 : -1) * (working ? 0.02 : 0.16); });
    body.position.y = walking ? Math.abs(Math.sin(t * 9)) * 0.03 : Math.sin(t * 2.2 + phase) * 0.012;
    head.rotation.y = Math.sin(t * 0.6 + phase) * 0.12; head.rotation.x = -look * 0.6; body.rotation.set(0, 0, 0);
    if (emote === 'wave') { arms[1].rotation.set(0, 0, 2.6 + Math.sin(t * 11) * 0.35); body.rotation.z = -0.06; }
    else if (emote === 'cheer') { arms.forEach((a, i) => a.rotation.set(0, 0, (i ? 1 : -1) * (2.75 + Math.sin(t * 13) * 0.2))); body.position.y = Math.abs(Math.sin(t * 8)) * 0.14; }
    else if (emote === 'dance') { const b = Math.sin(t * 7.5); body.rotation.y = b * 0.5; body.rotation.z = Math.sin(t * 3.75) * 0.14; body.position.y = Math.abs(b) * 0.07; arms.forEach((a, i) => a.rotation.set(-1.2 + (i ? b : -b) * 0.9, 0, (i ? 1 : -1) * 0.5)); legs[0].rotation.x = b * 0.35; legs[1].rotation.x = -b * 0.35; head.rotation.y = -b * 0.35; }
  } };
}

export function drone() {
  const g = new THREE.Group(); g.add(box(0.34, 0.14, 0.34, M.white, [0, 0, 0], 0.05), box(0.2, 0.06, 0.02, M.cyan, [0, 0, 0.17]), cyl(0.05, 0.1, M.steel, [0, -0.11, 0]));
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    g.add(box(0.05, 0.03, 0.05, M.dark, [x * 0.2, 0.05, z * 0.2]), cyl(0.012, 0.08, M.steel, [x * 0.24, 0.07, z * 0.24]));
    const b = mesh(new THREE.BoxGeometry(0.28, 0.025, 0.006), rotor, [x * 0.24, 0.115, z * 0.24], false); b.rotation.x = Math.PI / 2; b.userData.speed = 38 * x * z; g.add(b);
  }
  return fromChunks(bake(g));
}
