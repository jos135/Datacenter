import * as THREE from 'three';
import { canvasTexture, glow, M, std } from './materials';
import { box, cyl, mesh } from './shapes';
import { animated } from './machines';

export type Mood = 'happy' | 'focus' | 'wow';

function faceTexture(mood: Mood, color: string) {
  return canvasTexture(256, 176, g => {
    g.fillStyle = '#04090d'; g.fillRect(0, 0, 256, 176);
    g.fillStyle = g.strokeStyle = color; g.lineWidth = 13; g.lineCap = 'round';
    for (const x of [78, 178]) {
      g.beginPath();
      if (mood === 'happy') { g.arc(x, 82, 23, Math.PI * 1.08, Math.PI * 1.92); g.stroke(); }
      else if (mood === 'focus') { g.roundRect(x - 25, 60, 50, 24, 12); g.fill(); }
      else { g.arc(x, 72, 24, 0, 7); g.fill(); }
    }
    g.beginPath();
    if (mood === 'wow') g.arc(128, 128, 11, 0, 7); else g.arc(128, 108, 24, 0.35, Math.PI - 0.35);
    g.stroke();
  });
}

/** A worker robot with a screen for a face. Each player picks a colour and a face. */
export function bot(color: string, mood: Mood, pose: { left?: number; right?: number } = {}) {
  const g = new THREE.Group();
  const paint = std(color, 0.38, 0.05), pale = std('#eef0ec', 0.5), face = '#bff6ff';
  const body = new THREE.Group(); g.add(body);
  for (const s of [-1, 1]) {
    g.add(cyl(0.065, 0.26, M.rubber, [s * 0.115, 0.23, 0], 0.06));
    g.add(box(0.17, 0.13, 0.27, paint, [s * 0.115, 0.07, 0.03], 0.06));
  }
  body.add(box(0.46, 0.5, 0.35, paint, [0, 0.57, 0], 0.13), box(0.3, 0.2, 0.03, pale, [0, 0.62, 0.17], 0.014));
  body.add(box(0.475, 0.07, 0.365, std('#4b3524', 0.8), [0, 0.42, 0], 0.03), box(0.1, 0.11, 0.06, std('#5f4630', 0.8), [0.15, 0.4, 0.18], 0.02), box(0.06, 0.05, 0.02, M.steel, [0, 0.42, 0.19]));
  body.add(box(0.3, 0.34, 0.14, M.black, [0, 0.62, -0.22], 0.04), box(0.18, 0.02, 0.01, M.cyan, [0, 0.7, -0.292], 0.004), cyl(0.09, 0.07, M.rubber, [0, 0.84, 0]));
  const head = new THREE.Group(); head.position.y = 1.07; body.add(head);
  head.add(box(0.56, 0.42, 0.38, paint, [0, 0, 0], 0.12), box(0.47, 0.32, 0.04, M.dark, [0, 0, 0.178], 0.019));
  const f = mesh(new THREE.PlaneGeometry(0.41, 0.27), new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: faceTexture(mood, face), emissiveIntensity: 1.7, roughness: 0.2 }), [0, 0, 0.2], false);
  head.add(f);
  for (const s of [-1, 1]) { const e = cyl(0.075, 0.06, pale, [s * 0.295, 0, 0]); e.rotation.z = Math.PI / 2; head.add(e); }
  head.add(cyl(0.011, 0.15, M.steel, [0.13, 0.27, 0]), mesh(new THREE.SphereGeometry(0.034, 16, 12), glow('#ffb13d', 2.5), [0.13, 0.36, 0], false));
  const arm = (s: number, raise: number) => {
    const a = new THREE.Group(); a.position.set(s * 0.255, 0.73, 0);
    a.add(mesh(new THREE.SphereGeometry(0.075, 18, 14), paint), mesh(new THREE.CapsuleGeometry(0.046, 0.23, 6, 14), M.rubber, [0, -0.17, 0]), mesh(new THREE.SphereGeometry(0.08, 18, 14), pale, [0, -0.35, 0]));
    a.rotation.x = -raise; a.rotation.z = s * 0.16; body.add(a); return a;
  };
  arm(-1, pose.left ?? 0.1); const right = arm(1, pose.right ?? 0.1);
  const phase = color.charCodeAt(2);
  animated.push(t => {
    body.position.y = Math.sin(t * 2.2 + phase) * 0.012;
    head.rotation.y = Math.sin(t * 0.6 + phase) * 0.16; head.rotation.z = Math.sin(t * 0.9 + phase) * 0.03;
    if ((pose.right ?? 0) > 2) right.rotation.z = 0.25 + Math.sin(t * 6) * 0.2;
  });
  return g;
}
