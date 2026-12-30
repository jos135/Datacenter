import { DEF, PLACES, size } from './catalog.ts';
import type { Helper, Machine, Vec2, World } from './types.ts';

/** Room for a robot around its middle, and the size of the squares it plans with. */
const R = 0.24, CELL = 0.25;
/** Squeezing past a machine is allowed, but only when a helper is boxed in. */
const SQUEEZE = 60;
/** Drones fly at about this height, so they pass over anything lower. */
const FLY = 1.6;

interface Floor { cols: number; rows: number; cost: Uint8Array }
const tall = (m: Machine, fly: boolean) => { const d = DEF[m.kind]; return d.solid && (!fly || d.h > FLY); };
const inside = (x: number, z: number, [ox, oz, w, d]: number[], gap: number) => Math.abs(x - ox) < w / 2 + gap && Math.abs(z - oz) < d / 2 + gap;
const boxes = (w: World, fly: boolean) => [...PLACES[w.location].blocked, ...w.machines.filter(m => tall(m, fly)).map(m => [m.x, m.z, ...size(DEF[m.kind], m.r)])];

function floorPlan(w: World, fly: boolean): Floor {
  const room = PLACES[w.location], cols = Math.round(room.w / CELL) + 1, rows = Math.round(room.d / CELL) + 1, cost = new Uint8Array(cols * rows).fill(1);
  const mark = ([x, z, bw, bd]: number[]) => {
    const x0 = Math.max(0, Math.ceil((x - bw / 2 - R + room.w / 2) / CELL)), x1 = Math.min(cols - 1, Math.floor((x + bw / 2 + R + room.w / 2) / CELL));
    const z0 = Math.max(0, Math.ceil((z - bd / 2 - R + room.d / 2) / CELL)), z1 = Math.min(rows - 1, Math.floor((z + bd / 2 + R + room.d / 2) / CELL));
    for (let r = z0; r <= z1; r++) cost.fill(SQUEEZE, r * cols + x0, r * cols + x1 + 1);
  };
  boxes(w, fly).forEach(mark);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) if (!r || !c || r === rows - 1 || c === cols - 1) cost[r * cols + c] = 0;
  return { cols, rows, cost };
}

/** Where a helper stands to work on a machine: in front of it, or at another side when the front is not free. */
export function standAt(w: World, m: Machine, fly = false): Vec2 {
  const d = DEF[m.kind], room = PLACES[w.location], all = boxes(w, fly);
  const spots = [0, 2, 1, 3].map((side): Vec2 => { const a = (m.r + side) * Math.PI / 2, far = (side % 2 ? d.w : d.d) / 2 + 0.5; return [m.x + Math.sin(a) * far, m.z + Math.cos(a) * far]; })
    .filter(([x, z]) => Math.abs(x) < room.w / 2 - R && Math.abs(z) < room.d / 2 - R);
  return spots.find(([x, z]) => !all.some(b => inside(x, z, b, R - 0.02))) ?? spots[0] ?? [m.x, m.z];
}

/** The corners of a walk around the machines, ending exactly at the goal. */
function findWay(w: World, f: Floor, from: Vec2, to: Vec2): Vec2[] {
  const room = PLACES[w.location], { cols, rows, cost } = f;
  const cell = ([x, z]: Vec2) => { const c = Math.min(cols - 2, Math.max(1, Math.round((x + room.w / 2) / CELL))), r = Math.min(rows - 2, Math.max(1, Math.round((z + room.d / 2) / CELL))); return r * cols + c; };
  const at = (i: number): Vec2 => [i % cols * CELL - room.w / 2, Math.floor(i / cols) * CELL - room.d / 2];
  const clear = (a: Vec2, b: Vec2) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.1); for (let i = 0; i <= n; i++) if (cost[cell([a[0] + (b[0] - a[0]) * i / n || a[0], a[1] + (b[1] - a[1]) * i / n || a[1]])] !== 1) return false; return true; };
  if (clear(from, to)) return [to];

  const start = cell(from), end = cell(to), best = new Float64Array(cols * rows).fill(Infinity), back = new Int32Array(cols * rows).fill(-1);
  const guess = (i: number) => Math.hypot(i % cols - end % cols, Math.floor(i / cols) - Math.floor(end / cols));
  // A small heap keeps the most promising square on top.
  const heap: [number, number][] = [], push = (v: [number, number]) => { let i = heap.push(v) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= v[0]) break; heap[i] = heap[p]; i = p; } heap[i] = v; };
  const pop = () => { const top = heap[0], v = heap.pop()!; if (heap.length) { let i = 0; for (;;) { let k = 2 * i + 1; if (k >= heap.length) break; if (k + 1 < heap.length && heap[k + 1][0] < heap[k][0]) k++; if (heap[k][0] >= v[0]) break; heap[i] = heap[k]; i = k; } heap[i] = v; } return top; };
  best[start] = 0; push([guess(start), start]);
  while (heap.length) {
    const [score, i] = pop(); if (i === end) break; if (score > best[i] + guess(i) + 1e-9) continue;
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const n = i + dr * cols + dc; if (n === i || !cost[n]) continue;
      // Never cut the corner of a machine.
      const c = dr && dc ? Math.SQRT2 * Math.max(cost[n], cost[i + dc], cost[i + dr * cols]) : cost[n], g = best[i] + c;
      if (g < best[n]) { best[n] = g; back[n] = i; push([g + guess(n), n]); }
    }
  }
  const line: Vec2[] = [to]; for (let i = back[end]; i >= 0 && i !== start; i = back[i]) line.push(at(i));
  line.push(from); line.reverse();
  // Leave out every point that the helper can walk past in a straight line.
  const way: Vec2[] = [];
  for (let i = 0; i < line.length - 1;) { let k = i + 1; while (k + 1 < line.length && clear(line[i], line[k + 1])) k++; way.push(line[k]); i = k; }
  return way;
}

const planned = new WeakMap<Helper, string>();
/** Moves helpers on foot, and plans a new way when the goal or the machines change. */
export function walkers(w: World) {
  const layout = `${w.location}|${w.machines.map(m => `${m.kind},${m.x},${m.z},${m.r}`).join(';')}`, floors: Floor[] = [];
  /** Walks `far` metres towards a machine. True once the helper stands there. */
  return (h: Helper, goal: Machine, dock: boolean, fly: boolean, far: number) => {
    const key = `${goal.id}|${layout}`;
    if (!h.way || planned.get(h) !== key) {
      planned.set(h, key); const to: Vec2 = dock ? [goal.x, goal.z] : standAt(w, goal, fly);
      h.way = Math.hypot(to[0] - h.x, to[1] - h.z) < 0.02 ? [] : findWay(w, floors[+fly] ??= floorPlan(w, fly), [h.x, h.z], to);
    }
    while (h.way.length && far > 0) {
      const [x, z] = h.way[0], dist = Math.hypot(x - h.x, z - h.z);
      if (dist > far) { h.x = Math.round((h.x + (x - h.x) * far / dist) * 1000) / 1000; h.z = Math.round((h.z + (z - h.z) * far / dist) * 1000) / 1000; return false; }
      h.x = x; h.z = z; far -= dist; h.way = h.way.slice(1);
    }
    return !h.way.length;
  };
}
