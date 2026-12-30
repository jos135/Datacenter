import { CORE, DEF, PLACES } from './catalog.ts';
import { SWARM } from './orbit.ts';
import type { World } from './types.ts';

export interface Goal { text: string; hint: string; target: number; value: (w: World) => number; money?: boolean }
export interface Level { name: string; chapter: string; story: string; reward: number; goals: Goal[] }

const running = (w: World) => w.machines.filter(m => m.s?.on && DEF[m.kind].role === 'rack').length;
const has = (w: World, k: string) => w.machines.filter(m => m.kind === k).length;
const launches = (w: World) => w.counts.launches.app + w.counts.launches.game + w.counts.launches.saas;
const goal = (text: string, target: number, value: Goal['value'], hint: string, money = false): Goal => ({ text, target, value, hint, money });
/** Combiners that join two or more running sources. */
const joined = (w: World) => w.machines.filter(m => DEF[m.kind].role === 'mix' && w.cables.filter(c => c.b !== null && (c.a === m.id || c.b === m.id) && DEF[w.machines.find(q => q.id === (c.a === m.id ? c.b : c.a))?.kind ?? '']?.role === 'source').length >= 2).length;
const move = (i: number) => goal(`Move to the ${PLACES[i].name.toLowerCase()}`, 1, w => (w.location >= i ? 1 : 0), 'Open the Mission Board, then Expand.');
const racksUp = (n: number) => goal(`Run ${n} racks at once`, n, running, 'Every rack needs parts, power, cooling and network.');
const compute = (n: number) => goal(`Reach ${n.toLocaleString('en-US')} compute`, n, w => w.compute, 'Add racks and better cards. A combiner joins several generators or chillers into one strong line.');

export const LEVELS: Level[] = [
  { name: 'Spare Garage', chapter: 'The garage', reward: 1000, story: 'One empty garage, one big idea and just enough savings for a first rack.', goals: [
    goal('Place a rack', 1, w => w.machines.filter(m => DEF[m.kind].role === 'rack').length, 'Press B to open the shop.'),
    goal('Place a generator, a chiller and a modem', 3, w => Math.min(1, has(w, 'gen1')) + Math.min(1, has(w, 'cool1')) + Math.min(1, has(w, 'net1')), 'They are in the shop under Power, Cooling and Network.'),
    goal('Get the rack running', 1, running, 'Look at the rack and press E to fit parts. Then press C on a machine to pull a cable, and C on the other to connect it.'),
    goal('Start your first product', 1, w => w.projects.length + launches(w), 'Press Tab for the Mission Board, then Products.'),
  ] },
  { name: 'First Customers', chapter: 'The garage', reward: 1800, story: 'Somebody actually paid for it. Time to do that again, faster.', goals: [
    goal('Launch 2 products', 2, launches, 'A product launches by itself when its bar is full.'),
    goal('Run 2 racks at once', 2, running, 'A power strip, manifold and switch let machines share.'),
    goal('Earn $600 in total', 600, w => w.earned, 'Launched products earn money every minute.', true),
  ] },
  { name: 'Side Hustle', chapter: 'The garage', reward: 7500, story: 'Friends ask what you do all night. An app, a game and a service, you say.', goals: [
    goal('Launch an app, a game and a SaaS product', 3, w => Object.values(w.counts.launches).filter(Boolean).length, 'Try all three kinds.'),
    racksUp(3), compute(50),
    goal('Repair a fault', 1, w => w.counts.repairs, 'When something breaks, look at it and hold E.'),
  ] },
  { name: 'Real Company', chapter: 'The warehouse', reward: 12000, story: 'The neighbours complain about the noise. An old warehouse is for rent across town.', goals: [
    move(1),
    goal('Hire an employee', 1, w => w.machines.filter(m => m.worker && m.worker.role !== 'drone').length, 'Place a desk, then press E on it.'),
    goal('Launch a product that scores 75', 75, w => w.counts.best, 'Reviews tell you which values were off. Your notes are kept.'),
  ] },
  { name: 'Growing Pains', chapter: 'The warehouse', reward: 25000, story: 'Customers want updates, more speed and someone who picks up the phone.', goals: [
    racksUp(6), compute(400),
    goal('Release 3 updates', 3, w => w.counts.updates, 'Updates bring back customers of an older product.'),
    goal('Launch a large product', 1, w => (w.counts.biggest >= 2 ? 1 : 0), 'Choose Large when you plan it.'),
  ] },
  { name: 'Always On', chapter: 'The warehouse', reward: 130000, story: 'The first big customer has one demand: it must never go down.', goals: [
    goal('Run 4 racks for 5 minutes without a long outage', 300, w => w.counts.streak, 'Repair every fault within a minute. A technician helps.'),
    goal('Join two generators or chillers with a combiner', 1, joined, 'Buy a power or coolant combiner. Connect both machines to it with C, then lead one cable on to your racks.'),
    goal('Run 8 racks at once', 8, running, 'You need them in the data hall anyway. Upgrade old racks with U.'),
    goal('Earn $18,000 a minute', 18000, w => w.income, 'Large products and rental add up.', true),
  ] },
  { name: 'Going Big', chapter: 'The data hall', reward: 250000, story: 'Investors walk through the aisles and nod. There is a real hall with your name on it.', goals: [
    move(2), racksUp(10), compute(3500),
    goal('Launch a huge product', 1, w => (w.counts.biggest >= 3 ? 1 : 0), 'It takes a lot of computing power.'),
  ] },
  { name: 'A Mind of Its Own', chapter: 'The data hall', reward: 600000, story: 'What if the racks could think along? The small models were only practice.', goals: [
    goal('Train your first house model', 1, w => w.model.gen, 'Set racks to Training. You can follow it on the AI lab tab.'),
    racksUp(14), compute(14000),
  ] },
  { name: 'Everyone Uses It', chapter: 'The data hall', reward: 2500000, story: 'Your model answers homework, love letters and tax forms. All at once.', goals: [
    goal('Serve 30,000 AI users', 30000, w => w.ai.users, 'Open the AI platform and set racks to it. A better model attracts more people.'),
    goal('Train the second house model', 2, w => w.model.gen, 'Set more racks to Training. Every new model attracts more users.'),
    compute(30000),
    goal('Earn $9 million in total', 9e6, w => w.earned, 'Every business counts. The campus is next, so keep some money.', true),
  ] },
  { name: 'The Campus', chapter: 'The campus', reward: 6000000, story: 'A field, a fence and a permit for a very small reactor.', goals: [
    move(3), goal('Start a pocket reactor', 1, w => has(w, 'gen4'), 'You find it in the shop under Power.'),
    racksUp(20),
    goal('Launch a colossal product', 1, w => (w.counts.biggest >= 4 ? 1 : 0), 'The biggest size there is.'),
  ] },
  { name: 'Autopilot', chapter: 'The campus', reward: 12000000, story: 'You drink coffee. The company runs. It feels strange.', goals: [
    goal('Have 5 employees and 2 drones', 7, w => Math.min(5, w.machines.filter(m => m.worker && m.worker.role !== 'drone').length) + Math.min(2, has(w, 'dock')), 'Desks and drone docks are in the shop under Team.'),
    racksUp(28), compute(150000), goal('Train the third house model', 3, w => w.model.gen, 'Set more racks to Training.'),
  ] },
  { name: 'Gigawatt', chapter: 'The campus', reward: 15000000, story: 'It started with one rack in a garage. Now light up the sky.', goals: [
    goal('Place the Gigawatt Core', 1, w => has(w, 'core'), 'It needs a lot of floor space.'),
    goal('Complete all four stages', CORE.length, w => w.core.stage, 'Pay for each stage on the Mission Board. Racks set to Products build it.'),
  ] },
  { name: 'Countdown', chapter: 'The sky', reward: 6000000, story: 'The campus is full. Somebody looks up and says: there is plenty of room there.', goals: [
    goal('Place the launch pad', 1, w => has(w, 'pad'), 'It is in the shop under Endgame, and needs 4 by 4 meters.'),
    goal('Bring your first 12 AI satellites into orbit', 12, w => w.swarm.sats, 'Press O for the orbit view. Build a rocket there, then start the countdown.'),
  ] },
  { name: 'Constellation', chapter: 'The sky', reward: 20000000, story: 'On a clear night, children point at a line of moving stars. Those are yours.', goals: [
    goal('Have 240 satellites in orbit', 240, w => w.swarm.sats, 'The Heron carries 60 at once. Every satellite adds computing power and income.'),
  ] },
  { name: 'The Swarm', chapter: 'The sky', reward: 0, story: 'One satellite is a machine. A thousand of them could be something else.', goals: [
    goal('Have 600 satellites in orbit', 600, w => w.swarm.sats, 'You are halfway. Satellites also help to build the next rocket.'),
    goal(`Complete the swarm of ${SWARM.toLocaleString('en-US')} satellites`, SWARM, w => w.swarm.sats, 'The Albatross carries 240 at once.'),
    goal('Wake the swarm', 1, w => (w.swarm.awake ? 1 : 0), 'When every orbit is full, connect them all in the orbit view.'),
  ] },
];
export const goalsDone = (w: World) => LEVELS[w.level - 1].goals.every(x => x.value(w) >= x.target);
