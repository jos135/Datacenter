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

export const std = (color: THREE.ColorRepresentation, roughness = 0.6, metalness = 0, extra: THREE.MeshStandardMaterialParameters = {}) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });

export const glow = (color: THREE.ColorRepresentation, intensity = 2.5) =>
  new THREE.MeshStandardMaterial({ color: '#05080a', emissive: color, emissiveIntensity: intensity, roughness: 0.4 });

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
  lamp: glow('#ffd9a0', 6),
};
