import type { CableKind, Kind, Machine, Mode, Role } from './types.ts';

// ---------- Parts ----------
export type PartType = 'card' | 'cpu' | 'ram' | 'disk' | 'psu';
export interface Part { id: string; type: PartType; name: string; price: number; level: number; watts: number; cu?: number; mult?: number; supply?: number }
/** What fits in each of the eight bays of a rack, from top to bottom. */
export const BAYS: PartType[] = ['card', 'card', 'card', 'card', 'cpu', 'ram', 'disk', 'psu'];
export const PART_TYPE_NAME: Record<PartType, string> = { card: 'Compute card', cpu: 'Processor', ram: 'Memory', disk: 'Storage', psu: 'Power supply' };
const p = (id: string, type: PartType, name: string, price: number, level: number, watts: number, x: Partial<Part>): Part => ({ id, type, name, price, level, watts, ...x });
export const PARTS: Part[] = [
  p('g1', 'card', 'Kestrel G1', 300, 1, 200, { cu: 3 }), p('g2', 'card', 'Kestrel G2', 850, 2, 350, { cu: 7 }),
  p('g3', 'card', 'Falcon X', 3200, 4, 500, { cu: 18 }), p('g4', 'card', 'Condor Pro', 13000, 6, 800, { cu: 48 }),
  p('g5', 'card', 'Roc Ultra', 52000, 8, 1200, { cu: 130 }), p('g6', 'card', 'Phoenix One', 200000, 10, 1800, { cu: 340 }),
  p('c1', 'cpu', 'Anvil 8', 200, 1, 80, { mult: 1 }), p('c2', 'cpu', 'Anvil 16', 900, 3, 140, { mult: 1.15 }),
  p('c3', 'cpu', 'Anvil 64', 9000, 6, 260, { mult: 1.35 }), p('c4', 'cpu', 'Anvil 256', 90000, 9, 420, { mult: 1.6 }),
  p('r1', 'ram', 'Ribbon 32 GB', 120, 1, 20, { mult: 1 }), p('r2', 'ram', 'Ribbon 128 GB', 700, 3, 40, { mult: 1.1 }),
  p('r3', 'ram', 'Ribbon 1 TB', 8000, 6, 80, { mult: 1.25 }), p('r4', 'ram', 'Ribbon 8 TB', 80000, 9, 140, { mult: 1.45 }),
  p('d1', 'disk', 'Drawer 4', 180, 1, 30, { mult: 1.06 }), p('d2', 'disk', 'Drawer 24', 2500, 5, 60, { mult: 1.12 }),
  p('d3', 'disk', 'Drawer 96', 40000, 8, 120, { mult: 1.22 }),
  p('p1', 'psu', '1 kW supply', 100, 1, 0, { supply: 1000 }), p('p2', 'psu', '2 kW supply', 400, 2, 0, { supply: 2000 }),
  p('p3', 'psu', '4 kW supply', 3500, 5, 0, { supply: 4000 }), p('p4', 'psu', '9 kW supply', 25000, 8, 0, { supply: 9000 }),
];
export const PART = Object.fromEntries(PARTS.map(x => [x.id, x])) as Record<string, Part>;

// ---------- Machines ----------
export type Role3 = 'rack' | 'source' | 'hub' | 'desk' | 'dock' | 'coffee' | 'core' | 'decor';
export interface Def {
  id: string; name: string; group: string; role: Role3; price: number; level: number; w: number; d: number; h: number; about: string;
  feeds?: CableKind; capacity?: number; ports: number; boost?: number; solid: boolean; fault?: string;
}
const m = (id: string, name: string, group: string, role: Role3, price: number, level: number, w: number, d: number, h: number, about: string, x: Partial<Def> = {}): Def =>
  ({ id, name, group, role, price, level, w, d, h, about, ports: 0, solid: true, ...x });
export const DEFS: Def[] = [
  m('rack1', 'Starter rack', 'Racks', 'rack', 600, 1, 0.8, 1, 2.3, 'Holds eight parts.', { ports: 1, boost: 1, fault: 'card' }),
  m('rack2', 'Pro rack', 'Racks', 'rack', 7000, 5, 0.8, 1, 2.3, 'Same bays, 25% more output.', { ports: 1, boost: 1.25, fault: 'card' }),
  m('rack3', 'Titan rack', 'Racks', 'rack', 110000, 8, 0.8, 1, 2.3, 'Same bays, 60% more output.', { ports: 1, boost: 1.6, fault: 'card' }),
  m('gen1', 'Diesel generator', 'Power', 'source', 800, 1, 1.6, 0.9, 1.5, 'Gives 5 kW.', { feeds: 'power', capacity: 5, ports: 2, fault: 'fuse' }),
  m('gen2', 'Twin generator', 'Power', 'source', 7500, 4, 2, 1, 1.7, 'Gives 24 kW.', { feeds: 'power', capacity: 24, ports: 3, fault: 'fuse' }),
  m('gen3', 'Grid transformer', 'Power', 'source', 90000, 7, 2, 1.4, 2.2, 'Gives 120 kW.', { feeds: 'power', capacity: 120, ports: 4, fault: 'fuse' }),
  m('gen4', 'Pocket reactor', 'Power', 'source', 2500000, 10, 2.6, 2.6, 3, 'Gives 900 kW.', { feeds: 'power', capacity: 900, ports: 6, fault: 'fuse' }),
  m('hubp', 'Power strip', 'Power', 'hub', 80, 1, 0.8, 0.3, 0.2, 'Splits power over six sockets.', { feeds: 'power', ports: 6, solid: false }),
  m('cool1', 'Small chiller', 'Cooling', 'source', 700, 1, 0.9, 0.8, 1.6, 'Cools 5 kW.', { feeds: 'coolant', capacity: 5, ports: 2, fault: 'leak' }),
  m('cool2', 'Twin chiller', 'Cooling', 'source', 6500, 4, 1.5, 0.9, 1.8, 'Cools 24 kW.', { feeds: 'coolant', capacity: 24, ports: 3, fault: 'leak' }),
  m('cool3', 'Fan chiller', 'Cooling', 'source', 80000, 7, 1.8, 1.8, 2, 'Cools 120 kW.', { feeds: 'coolant', capacity: 120, ports: 4, fault: 'leak' }),
  m('cool4', 'Cooling tower', 'Cooling', 'source', 2200000, 10, 2.6, 2.6, 3, 'Cools 900 kW.', { feeds: 'coolant', capacity: 900, ports: 6, fault: 'leak' }),
  m('hubc', 'Coolant manifold', 'Cooling', 'hub', 120, 1, 0.8, 0.3, 0.2, 'Splits coolant over six couplings.', { feeds: 'coolant', ports: 6, solid: false }),
  m('net1', 'Wall modem', 'Network', 'source', 400, 1, 0.5, 0.4, 1.3, 'Connects 4 racks.', { feeds: 'network', capacity: 4, ports: 2, fault: 'drop' }),
  m('net2', 'Fiber cabinet', 'Network', 'source', 6000, 4, 0.7, 0.6, 1.7, 'Connects 16 racks.', { feeds: 'network', capacity: 16, ports: 3, fault: 'drop' }),
  m('net3', 'Backbone node', 'Network', 'source', 150000, 7, 1, 0.8, 2.1, 'Connects 80 racks.', { feeds: 'network', capacity: 80, ports: 6, fault: 'drop' }),
  m('hubn', 'Network switch', 'Network', 'hub', 100, 1, 0.8, 0.3, 0.2, 'Splits network over six ports.', { feeds: 'network', ports: 6, solid: false }),
  m('coffee', 'Coffee machine', 'Team', 'coffee', 250, 2, 0.6, 0.5, 1.4, 'A cup makes you walk faster for 90 seconds.'),
  m('desk', 'Desk', 'Team', 'desk', 500, 4, 1.4, 0.8, 1.2, 'A place for one employee.'),
  m('dock', 'Drone dock', 'Team', 'dock', 250000, 9, 1, 1, 0.4, 'A drone that repairs without wages.', { solid: false }),
  m('plant', 'Happy plant', 'Style', 'decor', 60, 1, 0.5, 0.5, 1.2, 'Green, quiet and never on call.'),
  m('rug', 'Woven rug', 'Style', 'decor', 120, 1, 2.4, 1.8, 0.02, 'It really ties the servers together.', { solid: false }),
  m('lamp', 'Warm lamp', 'Style', 'decor', 150, 2, 0.5, 0.5, 1.8, 'Soft light for late nights.'),
  m('sofa', 'Red sofa', 'Style', 'decor', 450, 2, 1.9, 0.85, 0.9, 'For very short meetings.'),
  m('arcade', 'Arcade machine', 'Style', 'decor', 1500, 3, 0.75, 0.75, 1.95, 'Press E to play. Good for team spirit.'),
  m('neon', 'Neon sign', 'Style', 'decor', 2500, 4, 1.1, 0.35, 1.7, 'Ones, zeros and love.'),
  m('tank', 'Fish tank', 'Style', 'decor', 6000, 5, 1.35, 0.55, 1.4, 'Liquid cooling, with fish.'),
  m('pong', 'Ping-pong table', 'Style', 'decor', 9000, 6, 2.45, 1.4, 0.95, 'Press E to play. Good for team spirit.'),
  m('trophy', 'Golden trophy', 'Style', 'decor', 500000, 9, 0.55, 0.55, 1.45, 'For winning at being you.'),
  m('core', 'Gigawatt Core', 'Endgame', 'core', 5000000, 12, 5, 5, 4.5, 'The last thing you will ever need to build.'),
];
export const DEF = Object.fromEntries(DEFS.map(x => [x.id, x])) as Record<string, Def>;
export const RESALE = 0.6;
export const CABLE = {
  power: { name: 'Power cable', price: 6 }, coolant: { name: 'Coolant hose', price: 9 }, network: { name: 'Network cable', price: 3 },
} satisfies Record<CableKind, { name: string; price: number }>;
export const MAX_CABLE = 30;

export const FAULTS: Record<string, { name: string; steps: string[] }> = {
  fuse: { name: 'Blown fuse', steps: ['Open the panel', 'Pull the burnt fuse', 'Push in a new fuse', 'Press start'] },
  leak: { name: 'Coolant leak', steps: ['Close the valve', 'Tighten the clamp', 'Top up the coolant'] },
  drop: { name: 'Connection lost', steps: ['Unplug it', 'Wait, then plug it in again'] },
  card: { name: 'Loose card', steps: ['Slide out the card', 'Clean the contacts', 'Push it back in'] },
};

// ---------- Rack jobs ----------
export const MODES: { id: Mode; name: string; level: number; about: string }[] = [
  { id: 'build', name: 'Products', level: 1, about: 'Works on everything in development.' },
  { id: 'rent', name: 'Rental', level: 5, about: 'Steady money for spare computing power.' },
  { id: 'mine', name: 'Mining', level: 7, about: 'Digs GigaCoin. Sell when the price is high.' },
  { id: 'train', name: 'Training', level: 8, about: 'Trains the next version of your AI model.' },
  { id: 'ai', name: 'AI platform', level: 9, about: 'Answers questions from your AI customers.' },
];
export const RATE = { rent: 0.11, ai: 0.3, coin: 0.0014, power: 3 / 60 };

// ---------- Staff ----------
export const ROLES: Record<Role, { name: string; wage: number; fee: number; about: string }> = {
  technician: { name: 'Technician', wage: 60, fee: 1500, about: 'Walks to faults and repairs them.' },
  developer: { name: 'Developer', wage: 90, fee: 2500, about: 'Products are made 6% faster and score a little higher.' },
  marketer: { name: 'Marketer', wage: 80, fee: 2000, about: 'Products and the AI platform keep customers longer.' },
  drone: { name: 'Repair drone', wage: 0, fee: 0, about: 'Flies to faults and repairs them.' },
};
export const STAFF_NAMES = ['Sprocket', 'Biscuit', 'Lumen', 'Pixel', 'Gasket', 'Waffle', 'Ohm', 'Tango', 'Widget', 'Noodle', 'Relay', 'Pepper', 'Cobalt', 'Mango', 'Rivet', 'Domino'];

// ---------- Places ----------
export interface Place { name: string; w: number; d: number; h: number; price: number; level: number; blocked: [number, number, number, number][] }
export const PLACES: Place[] = [
  { name: 'Spare garage', w: 9, d: 7, h: 3.3, price: 0, level: 1, blocked: [[-1.9, 3.05, 2.1, 0.85], [0.6, 3.18, 1.7, 0.6]] },
  { name: 'Old warehouse', w: 17, d: 13, h: 4.6, price: 25000, level: 4, blocked: [] },
  { name: 'Data hall', w: 28, d: 20, h: 5.5, price: 450000, level: 7, blocked: [] },
  { name: 'Gigawatt campus', w: 42, d: 30, h: 8, price: 12000000, level: 10, blocked: [] },
];

// ---------- Products ----------
export const KINDS: Record<Kind, { name: string; sliders: [string, string, string]; audiences: [string, string, string] }> = {
  app: { name: 'App', sliders: ['Design', 'Speed', 'Features'], audiences: ['Students', 'Everyone', 'Enthusiasts'] },
  game: { name: 'Game', sliders: ['Graphics', 'Gameplay', 'Story'], audiences: ['Kids', 'Everyone', 'Hardcore players'] },
  saas: { name: 'SaaS', sliders: ['Reliability', 'Features', 'Ease of use'], audiences: ['Freelancers', 'Small teams', 'Big companies'] },
};
export interface Genre { id: string; kind: Kind; name: string; mix: [number, number, number]; audience: number }
const g = (kind: Kind, id: string, name: string, mix: [number, number, number], audience: number): Genre => ({ id, kind, name, mix, audience });
export const GENRES: Genre[] = [
  g('app', 'weather', 'Weather', [4, 5, 1], 1), g('app', 'fitness', 'Fitness', [4, 2, 4], 2), g('app', 'recipes', 'Recipes', [6, 1, 3], 1),
  g('app', 'photo', 'Photo editing', [3, 3, 4], 2), g('app', 'study', 'Study helper', [2, 3, 5], 0), g('app', 'chat', 'Group chat', [3, 6, 1], 0),
  g('game', 'farm', 'Farming', [3, 5, 2], 1), g('game', 'racing', 'Racing', [5, 5, 0], 1), g('game', 'puzzle', 'Puzzle', [2, 7, 1], 1),
  g('game', 'quest', 'Fantasy quest', [3, 2, 5], 2), g('game', 'arena', 'Arena battle', [3, 7, 0], 2), g('game', 'pets', 'Pet care', [6, 2, 2], 0),
  g('saas', 'planning', 'Planning', [2, 3, 5], 1), g('saas', 'invoices', 'Invoices', [4, 1, 5], 0), g('saas', 'support', 'Help desk', [3, 5, 2], 1),
  g('saas', 'analytics', 'Analytics', [2, 6, 2], 2), g('saas', 'backup', 'Backups', [8, 1, 1], 2), g('saas', 'booking', 'Bookings', [3, 2, 5], 0),
];
export const GENRE = Object.fromEntries(GENRES.map(x => [x.id, x])) as Record<string, Genre>;
export const PRICES = ['Low', 'Normal', 'High'];
export const SCOPES = [
  { name: 'Small', work: 600, total: 900, level: 1 }, { name: 'Medium', work: 4000, total: 4200, level: 3 },
  { name: 'Large', work: 30000, total: 21000, level: 5 }, { name: 'Huge', work: 220000, total: 100000, level: 7 },
  { name: 'Colossal', work: 1600000, total: 640000, level: 10 },
];
export const HALF_LIFE = 480;
/** However many racks help, a product takes at least this long. */
export const minSeconds = (scope: number) => 45 + scope * 25;
export const projectSlots = (level: number) => (level < 3 ? 2 : level < 6 ? 3 : level < 9 ? 4 : 5);
export const productSlots = (level: number) => 6 + Math.floor(level / 2);

export const modelWork = (gen: number) => 40000 * 4 ** gen;
export const aiDemand = (gen: number) => (gen ? 520 * 2.5 ** (gen - 1) : 0);
export const CORE = [
  { name: 'Foundation', price: 6e6, work: 8e6 }, { name: 'Magnet ring', price: 12e6, work: 16e6 },
  { name: 'Plasma chamber', price: 22e6, work: 32e6 }, { name: 'First light', price: 40e6, work: 60e6 },
];

// ---------- Geometry shared by the rules and the 3D view ----------
export const size = (d: Def, r: number): [number, number] => (r % 2 ? [d.d, d.w] : [d.w, d.d]);
export interface PortPos { x: number; y: number; z: number; ox: number; oz: number }
/** Where a cable plugs in: the socket itself, and the floor point just in front of it. */
export function portPos(mc: Pick<Machine, 'kind' | 'x' | 'z' | 'r'>, kind: CableKind, port: number): PortPos {
  const d = DEF[mc.kind];
  let lx: number, lz: number, y = 0.1, out: number;
  if (d.role === 'rack') { lx = kind === 'power' ? 0.22 : kind === 'network' ? -0.22 : 0; lz = d.d / 2 - 0.03; out = 0.24; }
  else if (d.role === 'hub') { lx = -0.26 + (port % 3) * 0.26; lz = port < 3 ? -0.15 : 0.15; y = 0.075; out = (lz < 0 ? -1 : 1) * 0.22; }
  else { lx = (port - (d.ports - 1) / 2) * Math.min(0.32, (d.w - 0.3) / d.ports); lz = d.d / 2; y = 0.2; out = 0.26; }
  const a = mc.r * Math.PI / 2, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a));
  const at = (px: number, pz: number): [number, number] => [mc.x + px * c + pz * s, mc.z - px * s + pz * c];
  const [x, z] = at(lx, lz), [ox, oz] = at(lx, lz + out);
  return { x, y, z, ox, oz };
}
