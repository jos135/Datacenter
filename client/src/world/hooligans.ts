import * as THREE from 'three';
import { canvasTexture, glow, M, std } from './materials';
import { bake, box, cyl, decal, fromChunks, mesh, type V3 } from './shapes';

/** What the neighbours are doing now. `beat` counts beats, and `rap` is 1 at the moment that a fist hits the frame. */
export interface Scene { open: boolean; mode: 'dance' | 'listen' | 'wild' | 'idle'; beat: number; rap: number; look: number }
interface Guy { root: THREE.Group; move: (s: Scene, dt: number) => void }

const ball = (r: number, m: THREE.Material, at: V3, s: V3 = [1, 1, 1]) => { const b = mesh(new THREE.SphereGeometry(r, 20, 14), m, at, false); b.scale.set(...s); return b; };
const pill = (r: number, l: number, m: THREE.Material, at: V3) => mesh(new THREE.CapsuleGeometry(r, l, 4, 14), m, at, false);
const solid = (parts: THREE.Object3D[]) => { const g = new THREE.Group(); g.add(...parts); return fromChunks(bake(g)); };
const gold = std('#f1b52b', 0.25, 0.85), white = std('#f4f1ea', 0.5), ink = std('#17181c', 0.6);

interface Looks { skin: string; hair: string; pants: string; stripe: string; size: number; belly: number; wide: number; tattoo: string; hat: 'flat' | 'fur' | 'none'; face: 'moustache' | 'stubble' | 'shades'; style: 0 | 1 | 2 }
/** Three grown men without shirts. The chains are not real gold, but do not tell them. */
const GANG: Looks[] = [
  { skin: '#e2a688', hair: '#4a3021', pants: '#1c3f8f', stripe: '#f4f1ea', size: 1, belly: 1, wide: 1.12, tattoo: 'БАСС', hat: 'flat', face: 'moustache', style: 0 },
  { skin: '#eebfa2', hair: '#d9b36a', pants: '#a32626', stripe: '#f4f1ea', size: 1.09, belly: 0.1, wide: 0.86, tattoo: '150', hat: 'fur', face: 'stubble', style: 1 },
  { skin: '#c98d68', hair: '#241a16', pants: '#23262b', stripe: '#58d08c', size: 1.03, belly: 0.25, wide: 1.22, tattoo: 'МАМА', hat: 'none', face: 'shades', style: 2 },
];

function guy(l: Looks): Guy {
  const root = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(), skin = std(l.skin, 0.62), hair = std(l.hair, 0.9), pants = std(l.pants, 0.7), stripe = std(l.stripe, 0.7), W = l.wide;
  const joint = (at: V3, parts: THREE.Object3D[], to: THREE.Object3D) => { const g = new THREE.Group(); g.position.set(...at); g.add(solid(parts)); to.add(g); return g; };
  root.add(body); root.scale.setScalar(l.size);
  const name = decal(0.2, 0.09, l.tattoo, '#2d4a63'); name.position.set(0.135 * W, 0.485, 0.122); name.rotation.set(-0.18, 0.3, 0);
  body.add(solid([
    // Hips and trousers with a white cord.
    box(0.34 * W, 0.2, 0.24, pants, [0, 0.02, 0], 0.08), box(0.35 * W, 0.045, 0.25, stripe, [0, 0.11, 0], 0.02), box(0.012, 0.12, 0.012, white, [-0.02, 0.04, 0.128]), box(0.012, 0.1, 0.012, white, [0.02, 0.05, 0.128]),
    // A bare chest, a belly and big shoulders.
    ball(0.19, skin, [0, 0.24, 0], [0.92 * W, 1, 0.62]), ball(0.215, skin, [0, 0.43, -0.01], [1.02 * W, 0.86, 0.6]), ball(0.18, skin, [0, 0.2, 0.045 + l.belly * 0.03], [0.8 + l.belly * 0.3, 0.9, 0.55 + l.belly * 0.5]),
    ...[-1, 1].map(s => ball(0.1, skin, [s * 0.09 * W, 0.45, 0.075], [1.05, 0.75, 0.5])), ball(0.012, std('#8a5a44', 0.9), [0, 0.17, 0.125 + l.belly * 0.108]),
    ...[-1, 1].map(s => ball(0.095, skin, [s * 0.215 * W, 0.52, 0])), cyl(0.07, 0.12, skin, [0, 0.62, 0]),
    name, ...(() => { const c = mesh(new THREE.TorusGeometry(0.105, 0.013, 8, 26), gold, [0, 0.55, 0.055], false); c.rotation.x = 1.05; return [c, box(0.05, 0.06, 0.014, gold, [0, 0.462, 0.142], 0.005)]; })(),
  ]));
  const cap = l.hat === 'flat' ? [ball(0.172, std('#4b4f45', 0.95), [0, 0.09, -0.01], [1.06, 0.5, 1.1]), box(0.22, 0.025, 0.12, std('#3d4139', 0.95), [0, 0.085, 0.17], 0.01)]
    : l.hat === 'fur' ? [cyl(0.185, 0.15, std('#6b4a32', 1), [0, 0.13, -0.01], 0.17), ball(0.16, std('#3a2a1f', 1), [0, 0.2, -0.01], [1, 0.4, 1]), box(0.24, 0.1, 0.05, std('#7d583c', 1), [0, 0.13, 0.155], 0.024), ...[-1, 1].map(s => box(0.05, 0.2, 0.13, std('#7d583c', 1), [s * 0.17, 0, -0.02], 0.024))]
    : [ball(0.16, hair, [0, 0.035, -0.012], [1.02, 0.93, 1.02]), box(0.07, 0.05, 0.27, hair, [0, 0.17, -0.02], 0.02)];
  head.position.y = 0.79; body.add(head);
  head.add(solid([
    ball(0.16, skin, [0, 0, 0], [0.95, 1.12, 0.98]), ball(0.034, skin, [0, -0.01, 0.16], [1, 0.9, 1.1]), ...[-1, 1].map(s => ball(0.036, skin, [s * 0.155, 0, 0], [0.6, 1, 0.9])), ...cap,
    ...(l.face === 'shades' ? [...[-1, 1].map(s => box(0.105, 0.065, 0.03, ink, [s * 0.062, 0.035, 0.145], 0.012)), box(0.3, 0.014, 0.02, ink, [0, 0.055, 0.135])]
      : [-1, 1].flatMap(s => [ball(0.031, white, [s * 0.058, 0.035, 0.13]), ball(0.014, ink, [s * 0.056, 0.032, 0.157]), (() => { const b = box(0.075, 0.018, 0.02, hair, [s * 0.06, 0.083, 0.146], 0.006); b.rotation.z = s * 0.2; return b; })()])),
    ...(l.face === 'moustache' ? [-1, 1].map(s => { const b = pill(0.02, 0.06, hair, [s * 0.038, -0.056, 0.155]); b.rotation.z = s * 1.2; return b; }) : [ball(0.158, std(l.face === 'shades' ? '#a5714f' : '#c49a80', 0.95), [0, -0.05, 0.008], [0.93, 0.85, 0.97])]),
    box(0.075, 0.02, 0.012, std('#5a1f1c', 0.6), [0, -0.09, 0.148], 0.004), box(0.02, 0.013, 0.014, gold, [0.014, -0.086, 0.15]),
  ]));
  const arms = [-1, 1].map(s => {
    const up = joint([s * 0.235 * W, 0.52, 0], [ball(0.075, skin, [0, -0.02, 0]), pill(0.052 * (0.8 + W * 0.25), 0.16, skin, [0, -0.13, 0])], body);
    const low = joint([0, -0.26, 0], [pill(0.043, 0.16, skin, [0, -0.1, 0]), ball(0.06, skin, [0, -0.23, 0], [1, 0.95, 1.1]), ...(s > 0 ? [cyl(0.05, 0.03, gold, [0, -0.17, 0])] : [])], up); return { up, low };
  });
  const legs = [-1, 1].map(s => { const up = joint([s * 0.095 * W, 0, 0], [pill(0.082, 0.28, pants, [0, -0.19, 0]), box(0.012, 0.36, 0.025, stripe, [s * 0.079, -0.2, 0.012]), box(0.012, 0.36, 0.025, stripe, [s * 0.079, -0.2, -0.026])], body), low = joint([0, -0.4, 0], [pill(0.066, 0.26, pants, [0, -0.17, 0]), box(0.012, 0.32, 0.025, stripe, [s * 0.063, -0.17, 0.01]), box(0.13, 0.09, 0.27, white, [0, -0.36, 0.045], 0.04)], up); return { up, low }; });
  let calm = 0;
  return { root, move(s, dt) {
    const p = s.beat * Math.PI, hit = Math.abs(Math.sin(p)), side = Math.floor(s.beat) % 2 ? 1 : -1, still = s.mode === 'listen' || s.mode === 'idle';
    calm += ((still ? 1 : 0) - calm) * Math.min(1, dt * 9); const k = 1 - calm, wild = s.mode === 'wild' ? 1.35 : 1;
    // Everybody bends the knees on the beat. The thin one squats all the way, with his heels on the floor.
    const low = l.style === 1 && Math.floor(s.beat / 8) % 2 === 0 ? 1 : 0, bend = (0.16 + 0.22 * hit * wild + low * 0.62) * k + 0.05;
    body.position.y = 0.8 * Math.cos(bend) + 0.03; body.rotation.set((0.1 + 0.1 * hit) * k + (l.style === 0 ? calm * 0.12 : 0), side * hit * 0.16 * k, side * hit * 0.05 * k);
    legs.forEach((q, i) => { q.up.rotation.set(-bend, 0, (i ? 1 : -1) * (0.08 + low * 0.35 * k)); q.low.rotation.x = bend * 2; });
    head.rotation.set(-0.1 + hit * 0.28 * k - (l.style === 0 ? calm * 0.1 : 0), s.look * (0.35 + calm * 0.4) - side * hit * 0.12 * k, calm * (l.style - 1) * 0.16);
    arms.forEach((a, i) => {
      const o = i ? 1 : -1, now = side === o ? hit : 0; let x = 0, z = 0, e = 0;
      if (l.style === 0) { x = -0.75 - now * 0.75 * wild; z = o * 0.5; e = -1.75 + now * 1.35; }
      else if (l.style === 1) { x = low ? -0.95 : -0.5 - hit * 0.5; z = o * (low ? 0.25 : 0.75); e = low ? -0.5 - now * 0.9 : -1.6; }
      else { x = -0.15; z = o * (2.5 + now * 0.35 * wild); e = -0.35 - hit * 0.5; }
      // Quiet: arms hang, or one hand goes to the ear. The boss knocks on the frame.
      let cx = -0.05, cz = o * 0.14, ce = -0.2; if (s.mode === 'listen' && l.style === 0 && i) { cx = -1.35 - s.rap * 0.25; cz = 0.12; ce = -0.5 + s.rap * 0.45; } else if (s.mode === 'listen' && l.style && i) { cx = -0.35; cz = 0.95; ce = -2.35; }
      a.up.rotation.set(x * k + cx * calm, 0, z * k + cz * calm); a.low.rotation.x = e * k + ce * calm;
    });
  } };
}

let paper: THREE.Material | null = null, carpet: THREE.Material | null = null;
/** Next door: flowery wallpaper, a carpet on the wall, and far too many speakers. Local z points into the room of the player. */
export function neighbourhood(width: number, low: number, high: number) {
  const root = new THREE.Group(), inside = new THREE.Group(), shell = new THREE.Group(), W = width + 2.4, D = 2.7, H = 2.9;
  paper ??= new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide, map: canvasTexture(512, 512, g => { g.fillStyle = '#7d5a3a'; g.fillRect(0, 0, 512, 512); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const cx = x * 64 + 32 + (y % 2) * 32, cy = y * 64 + 32; g.fillStyle = '#c08a4a'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(cx % 512 + Math.cos(i * 1.257) * 11, cy + Math.sin(i * 1.257) * 11, 8, 0, 7); g.fill(); } g.fillStyle = '#e8cf8f'; g.beginPath(); g.arc(cx % 512, cy, 5, 0, 7); g.fill(); } }) });
  carpet ??= new THREE.MeshStandardMaterial({ roughness: 1, map: canvasTexture(512, 340, g => { g.fillStyle = '#7a1420'; g.fillRect(0, 0, 512, 340); ['#e8c98a', '#1d2c50', '#c8743a', '#e8c98a'].forEach((c, i) => { g.strokeStyle = c; g.lineWidth = 9; g.strokeRect(14 + i * 20, 14 + i * 20, 484 - i * 40, 312 - i * 40); }); for (let i = 0; i < 5; i++) { g.save(); g.translate(140 + i * 58, 170); g.rotate(Math.PI / 4); g.fillStyle = i % 2 ? '#e8c98a' : '#1d2c50'; g.fillRect(-24, -24, 48, 48); g.fillStyle = '#7a1420'; g.fillRect(-11, -11, 22, 22); g.restore(); } }) });
  const wall = (w: number, h: number, at: V3, ry: number, rx = 0, m: THREE.Material = paper!) => { const q = mesh(new THREE.PlaneGeometry(w, h), m, at, false); q.rotation.set(rx, ry, 0); return q; };
  shell.add(wall(W, H, [0, H / 2, -D], 0), wall(D, H, [-W / 2, H / 2, -D / 2], Math.PI / 2), wall(D, H, [W / 2, H / 2, -D / 2], -Math.PI / 2), wall(W, D, [0, 0.005, -D / 2], 0, -Math.PI / 2, std('#5b3a24', 0.8)), wall(W, D, [0, H, -D / 2], 0, Math.PI / 2, std('#d8d0c0', 0.9)), wall(1.9, 1.25, [0, 1.72, -D + 0.02], 0, 0, carpet));
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { const x = s * (W / 2 - 0.42), y = 0.4 + i * 0.8, z = -D + 0.42; shell.add(box(0.72, 0.76, 0.6, M.dark, [x, y, z], 0.03)); for (const [r, dy] of [[0.24, -0.08], [0.09, 0.26]]) { const c = cyl(r, 0.03, M.rubber, [x, y + dy, z + 0.305]), o = cyl(r * 0.4, 0.04, M.steel, [x, y + dy, z + 0.31]); c.rotation.x = o.rotation.x = Math.PI / 2; shell.add(c, o); } }
  shell.add(box(W - 1.8, 0.26, 1.5, M.oak, [0, 0.13, -0.95], 0.02));
  inside.add(fromChunks(bake(shell))); inside.traverse(o => { o.castShadow = false; });
  // Lights that change with the beat. They glow by themselves, so that opening the hatch costs no new lamp.
  const lamps = ['#ff3b6b', '#ffd23b', '#37d7ff', '#6bff5e'].map((c, i) => { const m = glow(c, 3).clone() as THREE.MeshStandardMaterial, b = ball(0.1, m, [(i - 1.5) * W / 4.4, H - 0.35, -D + 0.5]); inside.add(b); return m; });
  const guys = GANG.map((l, i) => { const g = guy(l); g.root.position.set([0, -0.62, 0.64][i] * Math.min(1.35, width / 1.5), 0.26, [-0.62, -1.05, -1.0][i]); inside.add(g.root); return g; });
  // A frame, a shelf and a roller shutter with a warm welcome on it.
  const tall = high - low, frame = new THREE.Group(); for (const s of [-1, 1]) frame.add(box(0.09, tall + 0.18, 0.14, M.dark, [s * (width / 2 + 0.04), low + tall / 2, 0], 0.01)); frame.add(box(width + 0.17, 0.16, 0.18, M.dark, [0, high + 0.07, 0], 0.02), box(width + 0.26, 0.05, 0.26, M.oak, [0, low - 0.02, 0.03], 0.01));
  root.add(fromChunks(bake(frame)));
  const slats = new THREE.Group(); for (let i = 0; i < 9; i++) slats.add(box(width, tall / 9 - 0.012, 0.035, std(i % 2 ? '#8b9198' : '#a0a6ad', 0.5, 0.4), [0, -tall * (i + 0.5) / 9, 0], 0.01));
  const shutter = fromChunks(bake(slats)); shutter.position.set(0, high, 0.01); const words = [decal(width * 0.8, 0.26, 'НЕ СТУЧАТЬ', '#c8281e'), decal(width * 0.55, 0.13, '(do not knock)', '#c8281e')]; words.forEach((q, i) => { q.position.set(0, -tall * (i ? 0.68 : 0.42), 0.02); q.rotation.z = -0.05; shutter.add(q); }); root.add(shutter, inside); inside.visible = false;
  let up = 0;
  return { root, get open() { return up; }, update(s: Scene, t: number, dt: number) {
    up = THREE.MathUtils.clamp(up + (s.open ? 1 : -1) * dt * 2.4, 0, 1); inside.visible = up > 0.01;
    shutter.scale.y = 1 - 0.93 * up * up * (3 - 2 * up); shutter.position.x = !s.open && s.mode === 'dance' ? Math.sin(t * 62) * 0.004 * Math.max(0, Math.cos(s.beat * Math.PI * 2)) : 0;
    if (!inside.visible) return;
    lamps.forEach((m, i) => { m.emissiveIntensity = s.mode === 'dance' || s.mode === 'wild' ? (Math.floor(s.beat * (s.mode === 'wild' ? 2 : 1)) % 4 === i ? 6 : 0.3) : 0.8; }); for (const g of guys) g.move(s, dt);
  } };
}
export type Hatch = ReturnType<typeof neighbourhood>;
