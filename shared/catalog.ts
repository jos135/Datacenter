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
export type Role3 = 'rack' | 'source' | 'hub' | 'mix' | 'desk' | 'dock' | 'coffee' | 'core' | 'pad' | 'decor' | 'speaker';
export interface Def {
  id: string; name: string; group: string; role: Role3; price: number; level: number; w: number; d: number; h: number; about: string;
  feeds?: CableKind; capacity?: number; ports: number; boost?: number; /** A combiner: how many of its sockets take in, and what it adds to every machine that feeds it. */ ins?: number; bonus?: number; solid: boolean; fault?: string;
}
const m = (id: string, name: string, group: string, role: Role3, price: number, level: number, w: number, d: number, h: number, about: string, x: Partial<Def> = {}): Def =>
  ({ id, name, group, role, price, level, w, d, h, about, ports: 0, solid: true, ...x });
export const DEFS: Def[] = [
  m('rack1', 'Starter rack', 'Racks', 'rack', 600, 1, 0.8, 1, 2.3, 'Holds eight parts.', { ports: 1, boost: 1, fault: 'card' }),
  m('rack4', 'Workshop rack', 'Racks', 'rack', 2200, 3, 0.8, 1, 2.3, 'Same bays, 12% more output.', { ports: 1, boost: 1.12, fault: 'card' }),
  m('rack2', 'Pro rack', 'Racks', 'rack', 7000, 5, 0.8, 1, 2.3, 'Same bays, 25% more output.', { ports: 1, boost: 1.25, fault: 'card' }),
  m('rack5', 'Blade rack', 'Racks', 'rack', 38000, 7, 0.8, 1, 2.3, 'Same bays, 40% more output.', { ports: 1, boost: 1.4, fault: 'card' }),
  m('rack3', 'Titan rack', 'Racks', 'rack', 110000, 8, 0.8, 1, 2.3, 'Same bays, 60% more output.', { ports: 1, boost: 1.6, fault: 'card' }),
  m('rack6', 'Nova rack', 'Racks', 'rack', 650000, 10, 0.8, 1, 2.3, 'Same bays, 90% more output.', { ports: 1, boost: 1.9, fault: 'card' }),
  m('rack7', 'Singularity rack', 'Racks', 'rack', 3000000, 12, 0.8, 1, 2.3, 'Same bays, 140% more output.', { ports: 1, boost: 2.4, fault: 'card' }),
  m('gen1', 'Diesel generator', 'Power', 'source', 800, 1, 1.6, 0.9, 1.5, 'Gives 5 kW.', { feeds: 'power', capacity: 5, ports: 2, fault: 'fuse' }),
  m('gen5', 'Silent generator', 'Power', 'source', 2600, 3, 1.7, 0.9, 1.5, 'Gives 12 kW.', { feeds: 'power', capacity: 12, ports: 2, fault: 'fuse' }),
  m('gen2', 'Twin generator', 'Power', 'source', 7500, 4, 2, 1, 1.7, 'Gives 24 kW.', { feeds: 'power', capacity: 24, ports: 3, fault: 'fuse' }),
  m('gen6', 'Gas turbine', 'Power', 'source', 32000, 6, 2.6, 1.2, 1.8, 'Gives 60 kW.', { feeds: 'power', capacity: 60, ports: 3, fault: 'fuse' }),
  m('gen3', 'Grid transformer', 'Power', 'source', 90000, 7, 2, 1.4, 2.2, 'Gives 120 kW.', { feeds: 'power', capacity: 120, ports: 4, fault: 'fuse' }),
  m('gen7', 'Substation', 'Power', 'source', 270000, 9, 2.8, 1.8, 2.6, 'Gives 350 kW.', { feeds: 'power', capacity: 350, ports: 5, fault: 'fuse' }),
  m('gen4', 'Pocket reactor', 'Power', 'source', 900000, 10, 2.6, 2.6, 3, 'Gives 900 kW.', { feeds: 'power', capacity: 900, ports: 6, fault: 'fuse' }),
  m('gen8', 'Twin reactor', 'Power', 'source', 2200000, 11, 4.4, 2.6, 3.2, 'Gives 2,500 kW.', { feeds: 'power', capacity: 2500, ports: 8, fault: 'fuse' }),
  m('hubp', 'Power strip', 'Power', 'hub', 80, 1, 0.8, 0.3, 0.2, 'Splits power over six sockets.', { feeds: 'power', ports: 6, solid: false }),
  m('hubp2', 'Power panel', 'Power', 'hub', 900, 5, 1.5, 0.3, 0.2, 'A splitter. One line in, 11 out.', { feeds: 'power', ports: 12, solid: false }),
  m('hubp3', 'Busbar', 'Power', 'hub', 25000, 9, 2.6, 0.3, 0.2, 'A splitter. One line in, 19 out.', { feeds: 'power', ports: 20, solid: false }),
  m('mixp1', 'Power combiner', 'Power', 'mix', 350, 2, 1.0, 0.6, 1.1, 'Joins up to 3 power sources into one line with 2 outlets. Everything that feeds it gives 5% more.', { feeds: 'power', ports: 5, ins: 3, bonus: 0.05 }),
  m('mixp2', 'Power switchboard', 'Power', 'mix', 12000, 6, 1.7, 0.6, 1.5, 'Joins up to 6 power sources into one line with 4 outlets. Everything that feeds it gives 10% more.', { feeds: 'power', ports: 10, ins: 6, bonus: 0.1 }),
  m('mixp3', 'Grid control room', 'Power', 'mix', 400000, 10, 2.8, 0.6, 1.9, 'Joins up to 12 power sources into one line with 8 outlets. Everything that feeds it gives 15% more.', { feeds: 'power', ports: 20, ins: 12, bonus: 0.15 }),
  m('cool1', 'Small chiller', 'Cooling', 'source', 700, 1, 0.9, 0.8, 1.6, 'Cools 5 kW.', { feeds: 'coolant', capacity: 5, ports: 2, fault: 'leak' }),
  m('cool5', 'Tower chiller', 'Cooling', 'source', 2400, 3, 0.9, 0.9, 2.1, 'Cools 12 kW.', { feeds: 'coolant', capacity: 12, ports: 2, fault: 'leak' }),
  m('cool2', 'Twin chiller', 'Cooling', 'source', 6500, 4, 1.5, 0.9, 1.8, 'Cools 24 kW.', { feeds: 'coolant', capacity: 24, ports: 3, fault: 'leak' }),
  m('cool6', 'Long chiller', 'Cooling', 'source', 28000, 6, 2.6, 1.1, 1.7, 'Cools 60 kW.', { feeds: 'coolant', capacity: 60, ports: 3, fault: 'leak' }),
  m('cool3', 'Fan chiller', 'Cooling', 'source', 80000, 7, 1.8, 1.8, 2, 'Cools 120 kW.', { feeds: 'coolant', capacity: 120, ports: 4, fault: 'leak' }),
  m('cool7', 'Ice plant', 'Cooling', 'source', 240000, 9, 2.8, 1.8, 2.6, 'Cools 350 kW.', { feeds: 'coolant', capacity: 350, ports: 5, fault: 'leak' }),
  m('cool4', 'Cooling tower', 'Cooling', 'source', 800000, 10, 2.6, 2.6, 3, 'Cools 900 kW.', { feeds: 'coolant', capacity: 900, ports: 6, fault: 'leak' }),
  m('cool8', 'Deep lake cooler', 'Cooling', 'source', 1900000, 11, 4.4, 2.6, 3.2, 'Cools 2,500 kW.', { feeds: 'coolant', capacity: 2500, ports: 8, fault: 'leak' }),
  m('hubc', 'Coolant manifold', 'Cooling', 'hub', 120, 1, 0.8, 0.3, 0.2, 'Splits coolant over six couplings.', { feeds: 'coolant', ports: 6, solid: false }),
  m('hubc2', 'Wide manifold', 'Cooling', 'hub', 1000, 5, 1.5, 0.3, 0.2, 'A splitter. One line in, 11 out.', { feeds: 'coolant', ports: 12, solid: false }),
  m('hubc3', 'Coolant trunk', 'Cooling', 'hub', 28000, 9, 2.6, 0.3, 0.2, 'A splitter. One line in, 19 out.', { feeds: 'coolant', ports: 20, solid: false }),
  m('mixc1', 'Coolant combiner', 'Cooling', 'mix', 400, 2, 1.0, 0.6, 1.1, 'Joins up to 3 chillers into one line with 2 outlets. Everything that feeds it gives 5% more.', { feeds: 'coolant', ports: 5, ins: 3, bonus: 0.05 }),
  m('mixc2', 'Pump station', 'Cooling', 'mix', 13000, 6, 1.7, 0.6, 1.5, 'Joins up to 6 chillers into one line with 4 outlets. Everything that feeds it gives 10% more.', { feeds: 'coolant', ports: 10, ins: 6, bonus: 0.1 }),
  m('mixc3', 'Cooling control room', 'Cooling', 'mix', 420000, 10, 2.8, 0.6, 1.9, 'Joins up to 12 chillers into one line with 8 outlets. Everything that feeds it gives 15% more.', { feeds: 'coolant', ports: 20, ins: 12, bonus: 0.15 }),
  m('net1', 'Wall modem', 'Network', 'source', 400, 1, 0.5, 0.4, 1.3, 'Connects 4 racks.', { feeds: 'network', capacity: 4, ports: 2, fault: 'drop' }),
  m('net4', 'Office router', 'Network', 'source', 1800, 3, 0.7, 0.5, 1.4, 'Connects 8 racks.', { feeds: 'network', capacity: 8, ports: 3, fault: 'drop' }),
  m('net2', 'Fiber cabinet', 'Network', 'source', 6000, 4, 0.7, 0.6, 1.7, 'Connects 16 racks.', { feeds: 'network', capacity: 16, ports: 3, fault: 'drop' }),
  m('net5', 'Fiber exchange', 'Network', 'source', 35000, 6, 1.2, 0.7, 1.9, 'Connects 40 racks.', { feeds: 'network', capacity: 40, ports: 4, fault: 'drop' }),
  m('net3', 'Backbone node', 'Network', 'source', 150000, 7, 1, 0.8, 2.1, 'Connects 80 racks.', { feeds: 'network', capacity: 80, ports: 6, fault: 'drop' }),
  m('net6', 'Satellite uplink', 'Network', 'source', 600000, 10, 2, 2, 3, 'Connects 400 racks.', { feeds: 'network', capacity: 400, ports: 8, fault: 'drop' }),
  m('hubn', 'Network switch', 'Network', 'hub', 100, 1, 0.8, 0.3, 0.2, 'Splits network over six ports.', { feeds: 'network', ports: 6, solid: false }),
  m('hubn2', 'Wide switch', 'Network', 'hub', 800, 5, 1.5, 0.3, 0.2, 'A splitter. One line in, 11 out.', { feeds: 'network', ports: 12, solid: false }),
  m('hubn3', 'Core switch', 'Network', 'hub', 22000, 9, 2.6, 0.3, 0.2, 'A splitter. One line in, 19 out.', { feeds: 'network', ports: 20, solid: false }),
  m('mixn1', 'Network combiner', 'Network', 'mix', 300, 2, 1.0, 0.6, 1.1, 'Joins up to 3 network machines into one line with 2 outlets. Everything that feeds it gives 5% more.', { feeds: 'network', ports: 5, ins: 3, bonus: 0.05 }),
  m('mixn2', 'Load balancer', 'Network', 'mix', 10000, 6, 1.7, 0.6, 1.5, 'Joins up to 6 network machines into one line with 4 outlets. Everything that feeds it gives 10% more.', { feeds: 'network', ports: 10, ins: 6, bonus: 0.1 }),
  m('mixn3', 'Network control room', 'Network', 'mix', 380000, 10, 2.8, 0.6, 1.9, 'Joins up to 12 network machines into one line with 8 outlets. Everything that feeds it gives 15% more.', { feeds: 'network', ports: 20, ins: 12, bonus: 0.15 }),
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
  m('speak1', 'Boombox', 'Style', 'speaker', 700, 2, 0.8, 0.45, 1.15, 'Answers the neighbours in their own language. Press E to start a bass battle.'),
  m('speak2', 'Club speakers', 'Style', 'speaker', 24000, 5, 1.5, 0.7, 1.9, 'Twice the boom. The neighbours will notice.'),
  m('speak3', 'Wall of sound', 'Style', 'speaker', 600000, 9, 2.6, 0.9, 2.6, 'Can be heard from the next town.'),
  m('core', 'Gigawatt Core', 'Endgame', 'core', 5000000, 12, 5, 5, 4.5, 'A small sun of your own. Built in four stages.'),
  m('pad', 'Launch pad', 'Endgame', 'pad', 4000000, 13, 4, 4, 1, 'Rockets with AI satellites leave from here.'),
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
  { id: 'train', name: 'Training', level: 8, about: 'Trains your house model, and helps in the AI lab.' },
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
  { name: 'Old warehouse', w: 17, d: 13, h: 4.6, price: 16000, level: 4, blocked: [] },
  { name: 'Data hall', w: 28, d: 20, h: 5.5, price: 260000, level: 7, blocked: [] },
  { name: 'Gigawatt campus', w: 42, d: 30, h: 8, price: 9000000, level: 10, blocked: [] },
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
  { name: 'Small', work: 600, total: 1200, level: 1 }, { name: 'Medium', work: 4000, total: 5600, level: 3 },
  { name: 'Large', work: 30000, total: 25000, level: 5 }, { name: 'Huge', work: 220000, total: 100000, level: 7 },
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
  { name: 'Foundation', price: 5e6, work: 8e6 }, { name: 'Magnet ring', price: 9e6, work: 16e6 },
  { name: 'Plasma chamber', price: 14e6, work: 30e6 }, { name: 'First light', price: 22e6, work: 50e6 },
];

// ---------- Geometry shared by the rules and the 3D view ----------
export const size = (d: Def, r: number): [number, number] => (r % 2 ? [d.d, d.w] : [d.w, d.d]);
/** The roof of a rack. Its `h` is higher, because the screen stands on top. */
export const RACK_TOP = 2;
export interface PortPos { x: number; y: number; z: number; ox: number; oz: number }
/** Where a cable plugs in: the socket itself, and the floor point just in front of it. */
export function portPos(mc: Pick<Machine, 'kind' | 'x' | 'z' | 'r'>, kind: CableKind, port: number): PortPos {
  const d = DEF[mc.kind];
  let lx: number, lz: number, y = 0.1, out: number;
  if (d.role === 'rack') { lx = kind === 'power' ? 0.22 : kind === 'network' ? -0.22 : 0; lz = d.d / 2 - 0.03; out = 0.24; }
  else if (d.role === 'hub' || d.role === 'mix') {
    // Splitters have sockets on both long sides. A combiner takes lines in at the back and gives them out at the front.
    const back = d.ins ?? d.ports / 2, first = port < back, n = first ? back : d.ports - back, i = first ? port : port - back;
    lx = (i - (n - 1) / 2) * Math.min(0.26, d.w / n); lz = (first ? -1 : 1) * d.d / 2; y = d.ins ? 0.2 : 0.075; out = (first ? -1 : 1) * (d.ins ? 0.26 : 0.22);
  }
  else { lx = (port - (d.ports - 1) / 2) * Math.min(0.32, (d.w - 0.3) / d.ports); lz = d.d / 2; y = 0.2; out = 0.26; }
  const a = mc.r * Math.PI / 2, s = Math.round(Math.sin(a)), c = Math.round(Math.cos(a));
  const at = (px: number, pz: number): [number, number] => [mc.x + px * c + pz * s, mc.z - px * s + pz * c];
  const [x, z] = at(lx, lz), [ox, oz] = at(lx, lz + out);
  return { x, y, z, ox, oz };
}

/** The next better machine of the same kind, which can take its place with every part and cable. */
export const nextUp = (kind: string) => { const d = DEF[kind], same = DEFS.filter(q => q.role === d.role && q.feeds === d.feeds); return ['rack', 'source', 'hub', 'mix'].includes(d.role) ? same[same.indexOf(d) + 1] : undefined; };
