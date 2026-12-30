// Cable trays under the ceiling. Trays run square to the walls on a half metre grid, and join wherever they meet.
import { DEF, PLACES, portPos, RACK_TOP } from './catalog.ts';
import { fx } from './research.ts';
import type { Cable, CableKind, Machine, Tray, Vec2, World } from './types.ts';

export const TRAY = { price: 25, level: 2, /** How far from a tray a cable may hang. */ side: 1.5, /** Cables in trays reach this much further. */ reach: 1.5, most: 400 };
/** How high the trays hang in each place, above nearly every machine. */
export const TRAY_Y = [2.75, 3.3, 3.5, 3.5];
const EPS = 0.01, node = (x: number, z: number) => (Math.round(x * 2) + 500) * 1000 + Math.round(z * 2) + 500;
const grid = (n: number) => Math.round(n * 2) / 2;
export const trayLength = (t: Pick<Tray, 'a' | 'b'>) => Math.abs(t.b[0] - t.a[0]) + Math.abs(t.b[1] - t.a[1]);

/** Where a cable leaves a machine on its way up. Racks take it in at the top. At splitters and combiners the cables first gather at one end (`via` is the bend in front of the socket), so that they don't hang in front of the racks. */
export function dropPos(m: Pick<Machine, 'kind' | 'x' | 'z' | 'r'>, kind: CableKind, port: number): { x: number; y: number; z: number; via: Vec2 } {
  const p = portPos(m, kind, port), d = DEF[m.kind], a = m.r * Math.PI / 2, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a));
  if (d.role === 'rack') { const back = d.d / 2 + 0.12, x = p.x - s * back, z = p.z - c * back; return { x, y: RACK_TOP + 0.05, z, via: [x, z] }; }
  if (d.role !== 'hub' && d.role !== 'mix') return { x: p.ox, y: p.y, z: p.oz, via: [p.ox, p.oz] };
  const back = d.ins ?? d.ports / 2, i = port < back ? port : port - back, out = (i % 5) * 0.045, up = Math.floor(i / 5) * 0.045, dx = Math.sign(p.ox - p.x), dz = Math.sign(p.oz - p.z);
  // Along the machine to its end, in lanes next to each other.
  const lane: Vec2 = [Math.abs(p.ox - p.x) < EPS ? p.x : p.x + dx * (0.12 + out), Math.abs(p.oz - p.z) < EPS ? p.z : p.z + dz * (0.12 + out)], end = d.w / 2 + 0.12 + up;
  return { x: c ? m.x + c * end : lane[0], y: p.y + up, z: c ? lane[1] : m.z - s * end, via: lane };
}

/** Every grid point on the trays, with the pieces of tray that leave it: 1 to the right, 2 to the front. */
function net(trays: Pick<Tray, 'a' | 'b'>[]) {
  const all = new Map<number, number>();
  for (const { a, b } of trays) {
    const n = Math.round(trayLength({ a, b }) * 2), along = a[1] === b[1], x = Math.min(a[0], b[0]), z = Math.min(a[1], b[1]);
    for (let i = 0; i <= n; i++) { const k = along ? node(x + i / 2, z) : node(x, z + i / 2); all.set(k, (all.get(k) ?? 0) | (i < n ? along ? 1 : 2 : 0)); }
  }
  return all;
}
export const onTray = (t: Pick<Tray, 'a' | 'b'>, x: number, z: number, wide = EPS) =>
  x > Math.min(t.a[0], t.b[0]) - wide && x < Math.max(t.a[0], t.b[0]) + wide && z > Math.min(t.a[1], t.b[1]) - wide && z < Math.max(t.a[1], t.b[1]) + wide;

/** True if a cable with these corners lies in the tray, or touches it. */
export function usesTray(path: Vec2[], t: Tray) {
  const lo = [0, 1].map(k => Math.min(t.a[k], t.b[k]) - EPS), hi = [0, 1].map(k => Math.max(t.a[k], t.b[k]) + EPS);
  return path.some((p, i) => { const q = path[i - 1] ?? p; return [0, 1].every(k => Math.max(p[k], q[k]) > lo[k] && Math.min(p[k], q[k]) < hi[k]); });
}

/** The shortest way over the trays between two points, without those points themselves. Null if no tray joins them. */
function way(trays: Tray[], from: Vec2, to: Vec2): Vec2[] | null {
  const all = net(trays), at = (k: number): Vec2 => [(Math.floor(k / 1000) - 500) / 2, (k % 1000 - 500) / 2];
  const near = (p: Vec2) => { const out = new Map<number, number>(); for (let x = grid(p[0] - TRAY.side); x <= p[0] + TRAY.side; x += 0.5) for (let z = grid(p[1] - TRAY.side); z <= p[1] + TRAY.side; z += 0.5) if (all.has(node(x, z)) && Math.abs(x - p[0]) <= TRAY.side && Math.abs(z - p[1]) <= TRAY.side) out.set(node(x, z), Math.round((Math.abs(x - p[0]) + Math.abs(z - p[1])) * 8)); return out; };
  const start = near(from), end = near(to); if (!start.size || !end.size) return null;
  // Costs are whole eighths of a metre, so the open points wait in one list per cost.
  const cost = new Map(start), prev = new Map<number, number>(), open: number[][] = []; for (const [k, c] of start) (open[c] ??= []).push(k);
  let best = Infinity, last = -1;
  for (let c = 0; c < open.length && c < best; c++) for (const k of open[c] ?? []) {
    if (cost.get(k) !== c) continue;
    const e = end.get(k); if (e !== undefined && c + e < best) { best = c + e; last = k; }
    const mask = all.get(k)!;
    for (const [q, ok] of [[k + 1000, mask & 1], [k + 1, mask & 2], [k - 1000, (all.get(k - 1000) ?? 0) & 1], [k - 1, (all.get(k - 1) ?? 0) & 2]]) if (ok && c + 4 < (cost.get(q) ?? Infinity)) { cost.set(q, c + 4); prev.set(q, k); (open[c + 4] ??= []).push(q); }
  }
  if (last < 0) return null;
  const mid: Vec2[] = []; for (let k: number | undefined = last; k !== undefined; k = prev.get(k)) mid.unshift(at(k));
  // From the machine square to the tray, and the last bit inside it.
  const corner = (p: Vec2, n: Vec2): Vec2 => { const a: Vec2 = [p[0], n[1]], b: Vec2 = [n[0], p[1]]; return trays.some(t => onTray(t, ...a)) || !trays.some(t => onTray(t, ...b)) ? a : b; };
  const full = [from, corner(from, mid[0]), ...mid, corner(to, mid.at(-1)!), to], out: Vec2[] = [];
  for (const p of full) {
    if (out.length && Math.hypot(p[0] - out.at(-1)![0], p[1] - out.at(-1)![1]) < EPS) continue;
    const a = out.at(-2), b = out.at(-1); if (a && b && [0, 1].some(i => Math.abs(a[i] - b[i]) < EPS && Math.abs(b[i] - p[i]) < EPS)) out.pop();
    out.push(p);
  }
  return out.slice(1, -1);
}

/** The corners of a cable that goes over the trays, or null if the trays don't lead from one machine to the other. */
export function trayWay(w: World, c: Cable): Vec2[] | null {
  if (!w.trays.length) return null;
  const a = w.machines.find(m => m.id === c.a), b = w.machines.find(m => m.id === c.b); if (!a || !b) return null;
  const p = dropPos(a, c.kind, c.pa), q = dropPos(b, c.kind, c.pb); return way(w.trays, [p.x, p.z], [q.x, q.z]);
}

export interface TrayPlan { a: Vec2; b: Vec2; price: number; why: string; /** The parts without a tray yet. */ fresh: Pick<Tray, 'a' | 'b'>[] }
/** What a straight tray between two points costs. Only the parts where no tray hangs yet are built and paid. */
export function planTray(w: World, x: number, z: number, x2: number, z2: number): TrayPlan {
  const room = PLACES[w.location], a: Vec2 = [grid(x), grid(z)], b: Vec2 = [grid(x2), grid(z2)], plan: TrayPlan = { a, b, price: 0, why: '', fresh: [] }, stop = (why: string) => ({ ...plan, why });
  if (a[0] !== b[0] && a[1] !== b[1]) return stop('A tray runs square to the walls.');
  if ([a, b].some(p => Math.abs(p[0]) > room.w / 2 - 0.25 || Math.abs(p[1]) > room.d / 2 - 0.25)) return stop('Too close to the wall.');
  const n = Math.round(trayLength(plan) * 2); if (!n) return stop('Choose where the tray ends.');
  const have = net(w.trays), dx = Math.sign(b[0] - a[0]) / 2, dz = Math.sign(b[1] - a[1]) / 2, bit = dx ? 1 : 2, at = (i: number): Vec2 => [a[0] + dx * i, a[1] + dz * i];
  for (let i = 0, open = false; i < n; i++) {
    const p = at(i), q = at(i + 1), old = (have.get(node(Math.min(p[0], q[0]), Math.min(p[1], q[1]))) ?? 0) & bit;
    if (old) open = false; else if (open) plan.fresh.at(-1)!.b = q; else { plan.fresh.push({ a: p, b: q }); open = true; }
  }
  if (!plan.fresh.length) return stop('There is already a tray here.');
  if (w.trays.length + plan.fresh.length > TRAY.most) return stop('That is enough trays. Remove one first.');
  const tall = w.machines.find(m => DEF[m.kind].h > TRAY_Y[w.location] && plan.fresh.some(t => under(t, m.kind, m.x, m.z, m.r))); if (tall) return stop(`The ${DEF[tall.kind].name} is too tall for a tray here.`);
  plan.price = Math.ceil(plan.fresh.reduce((s, t) => s + trayLength(t), 0) * TRAY.price * fx(w, 'penny', 0.92));
  return plan;
}
/** True if a machine at this spot would stand under the tray. */
function under(t: Pick<Tray, 'a' | 'b'>, kind: string, x: number, z: number, r: number) {
  const d = DEF[kind], [sx, sz] = r % 2 ? [d.d, d.w] : [d.w, d.d], half = 0.17;
  return Math.min(t.a[0], t.b[0]) - half < x + sx / 2 && Math.max(t.a[0], t.b[0]) + half > x - sx / 2 && Math.min(t.a[1], t.b[1]) - half < z + sz / 2 && Math.max(t.a[1], t.b[1]) + half > z - sz / 2;
}
export const trayInWay = (w: World, kind: string, x: number, z: number, r: number) => DEF[kind].h > TRAY_Y[w.location] && w.trays.some(t => under(t, kind, x, z, r));

/** Keeps only trays that the game can use, for save files. */
export const goodTrays = (list: unknown): Tray[] => (Array.isArray(list) ? list as Tray[] : []).filter(t => t && Number.isInteger(t.id) && [t.a, t.b].every(p => Array.isArray(p) && p.length === 2 && p.every(n => Number.isFinite(n) && Math.abs(n) < 100 && n === grid(n))) && (t.a[0] === t.b[0]) !== (t.a[1] === t.b[1])).slice(0, TRAY.most);
