import * as THREE from 'three';

/** Draws once into a canvas and returns it as a texture. No image files are used. */
export function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, color = true) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Repeatable random numbers, so that the room looks the same on every load. */
export function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const memo = new Map<string, THREE.MeshStandardMaterial>();
/** Plain materials are shared, so that machines can be merged and drawn quickly. */
export function std(color: string, roughness = 0.6, metalness = 0, extra?: THREE.MeshStandardMaterialParameters) {
  if (extra) return new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
  const key = `${color}|${roughness}|${metalness}`;
  let m = memo.get(key); if (!m) memo.set(key, m = new THREE.MeshStandardMaterial({ color, roughness, metalness }));
  return m;
}
export function glow(color: string, intensity = 2.5) {
  const key = `glow${color}|${intensity}`;
  let m = memo.get(key); if (!m) memo.set(key, m = new THREE.MeshStandardMaterial({ color: '#05080a', emissive: color, emissiveIntensity: intensity, roughness: 0.4 }));
  return m;
}

/** Seconds since the start, read by the shaders that turn fans and blink lights. */
export const time = { value: 0 };
/** Fan blades turn on the graphics card. Every blade carries its own centre, axis and speed. */
export const rotor = new THREE.MeshStandardMaterial({ color: '#66717d', roughness: 0.4, metalness: 0.3 });
rotor.onBeforeCompile = sh => {
  sh.uniforms.uTime = time;
  sh.vertexShader = `uniform float uTime;\nattribute vec4 spin;\nattribute vec3 axis;\n${sh.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
    { vec3 q = transformed - spin.xyz; float a = uTime * spin.w, c = cos(a), s = sin(a);
      transformed = spin.xyz + q * c + cross(axis, q) * s + axis * dot(axis, q) * (1.0 - c); }`);
};
export const led = new THREE.MeshStandardMaterial({ color: '#04140a', emissive: '#42f08a', emissiveIntensity: 3 });
led.onBeforeCompile = sh => {
  sh.uniforms.uTime = time;
  sh.vertexShader = `attribute vec4 spin;\nvarying float vBlink;\nuniform float uTime;\n${sh.vertexShader}`.replace('#include <begin_vertex>', `#include <begin_vertex>
    vBlink = sin(uTime * 7.0 + spin.w) + sin(uTime * 11.3 + spin.w * 2.0) > -0.4 ? 1.0 : 0.08;`);
  sh.fragmentShader = `varying float vBlink;\n${sh.fragmentShader}`.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= vBlink;');
};

function bricks(bump: boolean) {
  const r = rng(7), W = 1024, H = 1024, rows = 16, cols = 8;
  return canvasTexture(W, H, g => {
    g.fillStyle = bump ? '#333' : '#8d7f73';
    g.fillRect(0, 0, W, H);
    const bh = H / rows, bw = W / cols;
    for (let y = 0; y < rows; y++) for (let x = -1; x <= cols; x++) {
      const v = r(), ox = (y % 2) * bw / 2;
      g.fillStyle = bump ? `hsl(0 0% ${70 + v * 25}%)` : `hsl(${13 + v * 7} ${40 + v * 12}% ${34 + v * 11}%)`;
      g.beginPath();
      g.roundRect(x * bw + ox + 4, y * bh + 4, bw - 8, bh - 8, 5);
      g.fill();
    }
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '255,230,210' : '30,15,10'},${r() * 0.1})`;
      g.fillRect(r() * W, r() * H, 2 + r() * 5, 1 + r() * 3);
    }
  }, !bump);
}

function concrete() {
  const r = rng(21);
  return canvasTexture(1024, 1024, g => {
    g.fillStyle = '#a7a49d';
    g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 160; i++) {
      const x = r() * 1024, y = r() * 1024, s = 60 + r() * 190;
      const grd = g.createRadialGradient(x, y, 0, x, y, s);
      const a = r() * 0.09;
      grd.addColorStop(0, r() > 0.5 ? `rgba(255,250,240,${a})` : `rgba(50,48,46,${a})`);
      grd.addColorStop(1, 'transparent');
      g.fillStyle = grd;
      g.fillRect(0, 0, 1024, 1024);
    }
    for (let i = 0; i < 12000; i++) {
      g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '20,20,20'},${r() * 0.09})`;
      g.fillRect(r() * 1024, r() * 1024, 2, 2);
    }
    g.strokeStyle = 'rgba(40,38,36,.55)';
    g.lineWidth = 5;
    g.strokeRect(0, 0, 1024, 1024);
  });
}

function wood(base: string) {
  const r = rng(3);
  return canvasTexture(512, 512, g => {
    g.fillStyle = base;
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 130; i++) {
      g.strokeStyle = `rgba(${r() > 0.6 ? '255,215,160' : '50,25,8'},${0.04 + r() * 0.13})`;
      g.lineWidth = 1 + r() * 4;
      const y = r() * 512, d = r() * 14;
      g.beginPath(); g.moveTo(0, y);
      g.bezierCurveTo(170, y + d, 340, y - d, 512, y);
      g.stroke();
    }
  });
}

const tile = (t: THREE.Texture, x: number, y: number) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(x, y);
  c.needsUpdate = true;
  return c;
};

const brickColor = bricks(false), brickBump = bricks(true), concreteMap = concrete();
const oak = wood('#b98a55'), beam = wood('#6d4a2e');

export const brickWall = (w: number, h: number) =>
  std('#ffffff', 0.92, 0, { map: tile(brickColor, w / 2, h / 2), bumpMap: tile(brickBump, w / 2, h / 2), bumpScale: 3 });
export const floorMat = (w: number, d: number) => std('#ffffff', 0.52, 0, { map: tile(concreteMap, w / 2.5, d / 2.5) });

export const M = {
  black: std('#1a1e24', 0.42, 0.55),
  dark: std('#0e1115', 0.6, 0.3),
  steel: std('#a9b2ba', 0.34, 0.85),
  white: std('#e9ebe8', 0.45, 0.05),
  yellow: std('#f2b01e', 0.46, 0.1),
  orange: std('#f26a2e', 0.5, 0.05),
  teal: std('#157d85', 0.5, 0.1),
  rubber: std('#23262a', 0.85),
  copper: std('#c87544', 0.35, 0.8),
  card: std('#b98d5e', 0.9),
  oak: std('#ffffff', 0.62, 0, { map: oak }),
  beam: std('#ffffff', 0.8, 0, { map: beam }),
  cyan: glow('#1fc4ff', 2.6), amber: glow('#ff8a14', 2.6), green: glow('#42f08a', 3), red: glow('#ff4538', 3), violet: glow('#8448ff', 3.4),
  pink: glow('#ff5fae', 2.6), off: std('#2c343d', 0.5), lamp: glow('#ffd9a0', 6),
};

function tiles() {
  return canvasTexture(512, 512, g => {
    g.fillStyle = '#4a505a'; g.fillRect(0, 0, 512, 512);
    const r = rng(11);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${r() * 0.06})`; g.fillRect(r() * 512, r() * 512, 2, 2); }
    g.strokeStyle = '#2f343c'; g.lineWidth = 6;
    for (const a of [0, 256, 512]) { g.beginPath(); g.moveTo(a, 0); g.lineTo(a, 512); g.moveTo(0, a); g.lineTo(512, a); g.stroke(); }
  });
}
export const tileMat = (w: number, d: number) => std('#ffffff', 0.42, 0.05, { map: tile(tiles(), w / 2, d / 2) });
