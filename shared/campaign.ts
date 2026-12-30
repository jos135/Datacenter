import { CORE, DEF, PLACES } from './catalog.ts';
import type { World } from './types.ts';

export interface Goal { text: string; hint: string; target: number; value: (w: World) => number; money?: boolean }
export interface Level { name: string; chapter: string; story: string; reward: number; goals: Goal[] }

const running = (w: World) => w.machines.filter(m => m.s?.on && DEF[m.kind].role === 'rack').length;
const has = (w: World, k: string) => w.machines.filter(m => m.kind === k).length;
const launches = (w: World) => w.counts.launches.app + w.counts.launches.game + w.counts.launches.saas;
const goal = (text: string, target: number, value: Goal['value'], hint: string, money = false): Goal => ({ text, target, value, hint, money });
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
  { name: 'Side Hustle', chapter: 'The garage', reward: 5000, story: 'Friends ask what you do all night. An app, a game and a service, you say.', goals: [
    goal('Launch an app, a game and a SaaS product', 3, w => Object.values(w.counts.launches).filter(Boolean).length, 'Try all three kinds.'),
    racksUp(3), compute(50),
    goal('Repair a fault', 1, w => w.counts.repairs, 'When something breaks, look at it and hold E.'),
  ] },
  { name: 'Real Company', chapter: 'The warehouse', reward: 8000, story: 'The neighbours complain about the noise. An old warehouse is for rent across town.', goals: [
    move(1),
    goal('Hire an employee', 1, w => w.machines.filter(m => m.worker && m.worker.role !== 'drone').length, 'Place a desk, then press E on it.'),
    goal('Launch a product that scores 75', 75, w => w.counts.best, 'Reviews tell you which values were off. Your notes are kept.'),
  ] },
  { name: 'Growing Pains', chapter: 'The warehouse', reward: 25000, story: 'Customers want updates, more speed and someone who picks up the phone.', goals: [
    racksUp(6), compute(400),
    goal('Release 3 updates', 3, w => w.counts.updates, 'Updates bring back customers of an older product.'),
    goal('Launch a large product', 1, w => (w.counts.biggest >= 2 ? 1 : 0), 'Choose Large when you plan it.'),
  ] },
  { name: 'Always On', chapter: 'The warehouse', reward: 90000, story: 'The first big customer has one demand: it must never go down.', goals: [
    goal('Run 4 racks for 5 minutes without a long outage', 300, w => w.counts.streak, 'Repair every fault within a minute. A technician helps.'),
    goal('Earn $15,000 a minute', 15000, w => w.income, 'Large products and rental add up.', true),
  ] },
  { name: 'Going Big', chapter: 'The data hall', reward: 250000, story: 'Investors walk through the aisles and nod. There is a real hall with your name on it.', goals: [
    move(2), racksUp(10), compute(4000),
    goal('Launch a huge product', 1, w => (w.counts.biggest >= 3 ? 1 : 0), 'It takes a lot of computing power.'),
  ] },
  { name: 'A Mind of Its Own', chapter: 'The data hall', reward: 600000, story: 'What if the racks could think along? The model lab opens.', goals: [
    goal('Train your first AI model', 1, w => w.model.gen, 'Set racks to Training.'),
    racksUp(14), compute(14000),
  ] },
  { name: 'Everyone Uses It', chapter: 'The data hall', reward: 2500000, story: 'Your model answers homework, love letters and tax forms. All at once.', goals: [
    goal('Serve 30,000 AI users', 30000, w => w.ai.users, 'Open the AI platform and set racks to it. A better model attracts more people.'),
    goal('Earn $18 million in total', 1.8e7, w => w.earned, 'Every business counts.', true),
  ] },
  { name: 'The Campus', chapter: 'The campus', reward: 6000000, story: 'A field, a fence and a permit for a very small reactor.', goals: [
    move(3), goal('Start a pocket reactor', 1, w => has(w, 'gen4'), 'You find it in the shop under Power.'),
    racksUp(20),
    goal('Launch a colossal product', 1, w => (w.counts.biggest >= 4 ? 1 : 0), 'The biggest size there is.'),
  ] },
  { name: 'Autopilot', chapter: 'The campus', reward: 12000000, story: 'You drink coffee. The company runs. It feels strange.', goals: [
    goal('Have 5 employees and 2 drones', 7, w => Math.min(5, w.machines.filter(m => m.worker && m.worker.role !== 'drone').length) + Math.min(2, has(w, 'dock')), 'Desks and drone docks are in the shop under Team.'),
    racksUp(28), compute(220000), goal('Train the third AI model', 3, w => w.model.gen, 'Set more racks to Training.'),
  ] },
  { name: 'Gigawatt', chapter: 'The campus', reward: 0, story: 'It started with one rack in a garage. Now light up the sky.', goals: [
    goal('Place the Gigawatt Core', 1, w => has(w, 'core'), 'It needs a lot of floor space.'),
    goal('Complete all four stages', CORE.length, w => w.core.stage, 'Pay for each stage on the Mission Board. Racks set to Products build it.'),
  ] },
];
export const goalsDone = (w: World) => LEVELS[w.level - 1].goals.every(x => x.value(w) >= x.target);
