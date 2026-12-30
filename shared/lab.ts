// The AI lab: small models that the team trains together while the money comes in.
import { andList, together } from './crew.ts';
import { news } from './market.ts';
import { ideas } from './research.ts';
import { breakIt, random, type Emit } from './sim.ts';
import type { LabModel, LabRun, Product, World } from './types.ts';

export const LAB_LEVEL = 2, SHELF = 6, EARLY = 0.6;
export interface ModelType { id: string; name: string; about: string; fits: string[]; words: string }
/** Every genre of product has one type of model that suits it best. */
export const TYPES: ModelType[] = [
  { id: 'chat', name: 'Chatbot', about: 'Answers questions, day and night.', fits: ['chat', 'study', 'support'], words: 'Chatterbox Smalltalk Parrot Gossip Whisper Babble' },
  { id: 'image', name: 'Image maker', about: 'Paints what you ask for. Counts fingers now.', fits: ['photo', 'recipes', 'pets'], words: 'Doodle Easel Crayon Mosaic Sketch Palette' },
  { id: 'game', name: 'Game player', about: 'A tough opponent that lets you win sometimes.', fits: ['farm', 'racing', 'puzzle', 'arena'], words: 'Joystick Checkmate Gambit Highscore Sidekick Combo' },
  { id: 'voice', name: 'Voice helper', about: 'Talks and listens. Even with a mouth full.', fits: ['fitness', 'quest', 'booking'], words: 'Echo Hummer Yodel Murmur Megaphone Tenor' },
  { id: 'numbers', name: 'Number cruncher', about: 'Sees patterns where you see a table.', fits: ['weather', 'planning', 'invoices', 'analytics', 'backup'], words: 'Abacus Decimal Oracle Tally Fraction Compass' },
];
export const TYPE = Object.fromEntries(TYPES.map(t => [t.id, t])) as Record<string, ModelType>;
/** `value` is what a model with score 70 sells for. */
export const SIZES = [
  { name: 'Tiny', work: 450, value: 420, level: 2 }, { name: 'Small', work: 2500, value: 1500, level: 3 }, { name: 'Medium', work: 16000, value: 6500, level: 5 },
  { name: 'Large', work: 130000, value: 32000, level: 7 }, { name: 'Huge', work: 900000, value: 130000, level: 9 }, { name: 'Giant', work: 6000000, value: 550000, level: 11 },
];
export const DATA = [
  { id: 'web', name: 'From the web', about: 'Free, but messy.', start: 34, price: 0, work: 1 },
  { id: 'bought', name: 'Bought library', about: 'Clean from the start, for a price.', start: 43, price: 0.12, work: 1 },
  { id: 'hand', name: 'Picked by hand', about: 'Free and very clean, but training takes 40% longer.', start: 47, price: 0, work: 1.4 },
];
export const SHARES = [{ name: 'A quarter', v: 0.25 }, { name: 'Half', v: 0.5 }, { name: 'Most of it', v: 0.8 }];
/** However many racks help, training takes at least this long, so that there is time to steer. */
export const labSeconds = (size: number) => 75 + size * 20;
export const dataPrice = (size: number, data: string) => Math.round(SIZES[size].value * (DATA.find(d => d.id === data)?.price ?? 0));

// ---------- Questions during the training ----------
export interface Choice { label: string; q: number; say: string; /** The chance that it goes this way. Otherwise `else` happens. */ p?: number; else?: { q: number; say: string }; work?: number; speed?: number; end?: boolean; risk?: number }
export interface Card { id: string; text: string; options: Choice[]; only?: string[] }
const more = (q: number, say: string): Choice => ({ label: 'Give it more variety', q, say, work: 1.06 }), longer = (q: number, say: string): Choice => ({ label: 'Repeat the lessons', q, say }), done = (q: number, say: string): Choice => ({ label: 'Finish now', q, say, end: true });
export const CARDS: Card[] = [
  { id: 'parrot', text: 'It gets 98 out of 100 on its homework, but only 55 on new questions.', options: [more(8, 'Now it understands the lessons instead of knowing them by heart.'), longer(-5, 'It now knows its homework by heart. Nothing else.'), done(-1, 'You stopped before it got worse.')] },
  { id: 'slow', text: 'It gets 48 out of 100 on its homework, and 47 on new questions.', options: [longer(8, 'It just needed more practice.'), more(1, 'Nice, but it was not ready for that yet.'), done(-4, 'It left school a bit early.')] },
  { id: 'flat', text: 'The score has not moved for a while: 91 on its homework, 90 on new questions.', options: [done(6, 'Good eye. There was nothing left to learn.'), longer(0, 'Nothing changed. It was already as good as it gets.'), more(1, 'A tiny bit better.')] },
  { id: 'dirt', text: 'A third of the examples turn out to be exact copies of each other.', options: [{ label: 'Remove the copies', q: 8, say: 'Less data, better lessons.' }, { label: 'Leave them in', q: -3, say: 'It now says some things three times.' }, { label: 'Copy the rest too, to be fair', q: -5, say: 'Fair, but not smart.' }] },
  { id: 'labels', text: 'Somebody mixed up the labels. Every muffin is called a chihuahua.', options: [{ label: 'Fix the labels first', q: 8, say: 'Muffins are muffins again.', work: 1.05 }, { label: 'Throw those examples away', q: 3, say: 'Safe, but it never learned what a muffin is.' }, { label: 'It will work it out', q: -5, say: 'It did not work it out. Do not eat the chihuahua.' }] },
  { id: 'push', text: 'The racks have some room left. You could turn them up a notch.', options: [{ label: 'Push the hardware', q: 2, say: 'Training goes 40% faster.', speed: 1.4, risk: 0.3 }, { label: 'Use the room for bigger lessons', q: 5, say: 'It takes in more at once.' }, { label: 'Keep it calm', q: 1, say: 'Slow and steady.' }] },
  { id: 'wild', text: 'It jumps from very good to very bad and back again, every minute.', options: [{ label: 'Take smaller steps', q: 8, say: 'It calms down and keeps getting better.' }, { label: 'Take bigger steps', q: -5, say: 'Now it jumps even further.' }, { label: 'Wait and see', q: 2, say: 'It settled down by itself.', p: 0.4, else: { q: -3, say: 'It kept jumping.' } }] },
  { id: 'crawl', text: 'It gets better in a perfectly straight line. A very, very slow one.', options: [{ label: 'Take bigger steps', q: 7, say: 'Off it goes. Same line, but steeper.', speed: 1.15 }, { label: 'Take smaller steps', q: -4, say: 'You can hardly see it move now.' }, { label: 'Wait and see', q: 0, say: 'Still slow, still straight.' }] },
  { id: 'liar', text: 'When it does not know the answer, it makes one up. With great confidence.', options: [{ label: 'Reward "I don\'t know"', q: 8, say: 'It admits when it has no idea. Very grown up.' }, { label: 'Reward long answers', q: -4, say: 'It now makes up longer answers.' }, { label: 'Add a warning label', q: 1, say: 'Honest, in a way.' }] },
  { id: 'rude', text: 'It picked up some very rude words from the training data.', options: [{ label: 'Filter the data', q: 7, say: 'Polite again.', work: 1.04 }, { label: 'Teach it manners', q: 5, say: 'It says sorry now, sometimes twice.' }, { label: 'Call it a personality', q: 6, say: 'Testers love the attitude!', p: 0.35, else: { q: -5, say: 'Testers did not love the attitude.' } }] },
  { id: 'extra', text: 'A friend offers a hard drive full of extra examples. It smells of soup.', options: [{ label: 'Check it, then use it', q: 6, say: 'Half of it was great. The other half was soup.', work: 1.05 }, { label: 'Use all of it', q: 10, say: 'Pure gold!', p: 0.4, else: { q: -4, say: 'Mostly soup recipes.' } }, { label: 'No thank you', q: 0, say: 'Your friend eats soup alone.' }] },
  { id: 'cheat', text: 'It scores 100 out of 100. It found the answer sheet in the training data.', options: [{ label: 'Take the answers out', q: 8, say: 'Now it has to think. It does!' }, { label: 'Celebrate', q: -5, say: 'A short party. It fails every new test.' }, { label: 'Write a new test', q: 4, say: 'The real score is lower, but at least it is real.' }] },
  { id: 'fingers', only: ['image'], text: 'All the people it paints have seven fingers.', options: [{ label: 'Show it more hands', q: 8, say: 'Five fingers. Most of the time.' }, { label: 'Paint everyone with gloves', q: 3, say: 'Clever. A little warm.' }, { label: 'Tell people it is art', q: -3, say: 'The critics are not sure.' }] },
  { id: 'polite', only: ['chat', 'voice'], text: 'It agrees with everything you say. You are never wrong, it says.', options: [{ label: 'Reward honest answers', q: 8, say: 'It told you your hat is ugly. Progress!' }, { label: 'Enjoy it', q: -4, say: 'It agreed that this was a good choice. It was not.' }, { label: 'Make it a bit grumpy', q: 3, say: 'It sighs a lot, but it is right more often.' }] },
  { id: 'corner', only: ['game'], text: 'It found out that nobody can beat you if you hide in a corner forever.', options: [{ label: 'Give points for playing', q: 8, say: 'It comes out and plays for real.' }, { label: 'Remove the corners', q: 3, say: 'Round levels. It hides behind a tree now.' }, { label: 'Respect the strategy', q: -3, say: 'It wins, and everyone is bored.' }] },
  { id: 'past', only: ['numbers'], text: 'It predicts last week perfectly. Next week, not so much.', options: [{ label: 'Hide the future during practice', q: 8, say: 'Now it really has to predict.' }, { label: 'Sell it as a history model', q: 1, say: 'There is a small market for that.' }, { label: 'Only ask about last week', q: -4, say: 'Customers noticed.' }] },
];
export const CARD = Object.fromEntries(CARDS.map(c => [c.id, c])) as Record<string, Card>;
const MARKS = [0.12, 0.34, 0.56, 0.78];
export const ASK_SECONDS = 45;

// ---------- Prices ----------
const WANTED_SECONDS = 240;
/** The type that buyers want most. It changes every four minutes and pays 50% more. */
export const wanted = (w: World) => ({ type: TYPES[Math.floor(w.clock / WANTED_SECONDS) * 3 % TYPES.length].id, left: WANTED_SECONDS - w.clock % WANTED_SECONDS });
/** How many models of this type the market still remembers. It forgets half of them every four minutes. */
const recent = (w: World, type: string) => { const s = w.lab.sold[type]; return s ? s.n * 0.5 ** ((w.clock - s.at) / WANTED_SECONDS) : 0; };
export const demand = (w: World, type: string) => 0.75 ** recent(w, type) * (wanted(w).type === type ? 1.5 : 1);
export const modelPrice = (w: World, m: Pick<LabModel, 'type' | 'size' | 'score'>) => Math.round(SIZES[m.size].value * (m.score / 70) ** 1.6 * demand(w, m.type));
/** What a model does for a product. A small model helps a big product less. */
export function modelBoost(m: LabModel, p: Product) {
  const fits = TYPE[m.type].fits.includes(p.genre), k = m.score / 80 * Math.min(1, (m.size + 1) / (p.scope + 1));
  return { fits, peak: 1 + (fits ? 0.5 : 0.2) * k, score: Math.min(100 - p.score, Math.round((fits ? 10 : 4) * k)) };
}

// ---------- Training ----------
export const newLab = (): World['lab'] => ({ run: null, models: [], sold: {}, trained: 0, best: 0, share: 0.5 });
const steady = (r: LabRun) => (r.time ? r.good / r.time : 1);
export const labScore = (r: LabRun) => Math.round(Math.max(5, Math.min(100, DATA.find(d => d.id === r.data)!.start + 22 * Math.min(1, r.done / r.work) + 8 * steady(r) + r.bonus + (r.by.length > 1 ? 3 : 0))));

/** `RUN` and `HOUSE` stand for the model in training and the house model where a model id is asked. */
export const RUN = 0, HOUSE = -1, NAME = 24;
const tidy = (name: unknown) => String(name ?? '').replace(/[\s\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, NAME).trim();
export const houseName = (w: World) => w.model.name ?? 'House model';
/** All of these return why it can't be done, or an empty string. */
export function labStart(w: World, type: unknown, size: unknown, data: unknown, who: string, name?: unknown) {
  const s = SIZES[size as number], d = DATA.find(q => q.id === data), t = TYPES.find(q => q.id === type);
  if (!s || !d || !t || !Number.isInteger(size)) return 'Choose a type, a size and data.';
  if (w.level < Math.max(LAB_LEVEL, s.level)) return `Unlocks at level ${Math.max(LAB_LEVEL, s.level)}.`;
  if (w.lab.run) return 'The lab is busy.';
  if (w.lab.models.length >= SHELF) return 'The shelf is full. Sell or use a model first.';
  const price = dataPrice(size as number, d.id); if (w.money < price) return `You need $${price.toLocaleString('en-US')}.`;
  w.money -= price; const words = t.words.split(' ');
  w.lab.run = { type: t.id, size: size as number, data: d.id, name: tidy(name) || `${words[w.lab.trained % words.length]} ${w.lab.trained + 1}`, work: s.work * d.work, done: 0, speed: 1, bonus: 0, good: 0, time: 0, asked: 0, seen: [], ask: null, last: null, by: [who] };
  return '';
}
export function labName(w: World, id: unknown, name: unknown) {
  const text = tidy(name); if (!text) return 'Type a name first.';
  if (id === HOUSE && w.level < 8) return 'Unlocks at level 8.';
  const m = id === RUN ? w.lab.run : id === HOUSE ? w.model : w.lab.models.find(q => q.id === id); if (!m) return 'That model is gone.';
  // A product shows the name its model had when it went in.
  m.name = text; return '';
}
export function labPick(w: World, card: unknown, pick: unknown, who: string, emit: Emit) {
  const r = w.lab.run, a = r?.ask; if (!r || !a || a.card !== card) return 'This is already decided.';
  const o = CARD[a.card].options[pick as number]; if (!o || !Number.isInteger(pick)) return 'Unknown choice.';
  const res = o.p !== undefined && random(w) >= o.p ? o.else! : o;
  r.ask = null; r.bonus += res.q; r.work *= o.work ?? 1; r.speed *= o.speed ?? 1; if (!r.by.includes(who)) r.by.push(who);
  r.last = { text: res.say, q: res.q, who };
  if (o.risk && w.level >= 3 && random(w) < o.risk) { const m = w.machines.filter(q => q.slots && !q.fault && q.s?.on), hit = m[Math.floor(random(w) * m.length)]; if (hit) breakIt(w, hit, emit, 'A card in a rack shook loose from the hard work. Look at it and hold E.'); }
  emit({ type: res.q > 0 ? 'good' : 'toast', text: `${r.name}: ${res.say}`, sound: res.q > 2 ? 'fixed' : res.q < 0 ? 'no' : 'part' });
  if (o.end) finish(w, emit);
  return '';
}
/** Before 60% the model is thrown away, after that it is finished as it is. */
export function labStop(w: World, emit: Emit) {
  const r = w.lab.run; if (!r) return 'Nothing is being trained.';
  if (r.done / r.work < EARLY) w.lab.run = null; else finish(w, emit); return '';
}
function finish(w: World, emit: Emit) {
  const r = w.lab.run!, score = labScore(r), m: LabModel = { id: w.nextId++, name: r.name, type: r.type, size: r.size, score };
  w.lab.run = null; w.lab.models.push(m); w.lab.trained++; w.lab.best = Math.max(w.lab.best, score); ideas(w, 1);
  if (r.by.length > 1) together(w, r.by, 8);
  if (score >= 90) news(w, `${m.name}, a new model by ${w.name}, scores ${score}.`);
  emit({ type: 'good', text: `${andList(r.by)} trained ${m.name}. It scores ${score}. Sell it or use it in the AI lab (L).`, sound: 'launch' });
}
export function labSell(w: World, id: unknown, emit: Emit) {
  const m = w.lab.models.find(q => q.id === id); if (!m) return 'That model is gone.';
  const price = modelPrice(w, m); w.money += price; w.earned += price; w.lab.models = w.lab.models.filter(q => q !== m);
  w.lab.sold[m.type] = { n: recent(w, m.type) + 1, at: w.clock };
  emit({ type: 'good', text: `${m.name} sold for $${price.toLocaleString('en-US')}.`, sound: 'cash' }); return '';
}
export function labUse(w: World, id: unknown, product: unknown, emit: Emit) {
  const m = w.lab.models.find(q => q.id === id), p = w.products.find(q => q.id === product); if (!m) return 'That model is gone.'; if (!p) return 'That product is gone.';
  if (p.model) return 'This product already has a model.';
  const b = modelBoost(m, p); p.peak *= b.peak; p.score += b.score; p.age *= 0.5; p.model = m.name; w.lab.models = w.lab.models.filter(q => q !== m);
  emit({ type: 'good', text: `${p.name} now runs on ${m.name}. ${b.fits ? 'A perfect match! ' : ''}Old customers come back to try it.`, sound: 'launch' }); return '';
}

/** The most work the lab can take in this step. */
export const labNeed = (w: World, dt: number) => { const r = w.lab.run; return r ? Math.max(0, Math.min(SIZES[r.size].work * DATA.find(d => d.id === r.data)!.work / labSeconds(r.size) * dt, (r.work - r.done) / r.speed)) : 0; };
export function tickLab(w: World, dt: number, work: number, emit: Emit) {
  const r = w.lab.run; if (!r) return;
  r.done = Math.min(r.work, r.done + work * r.speed); r.time += dt;
  if (!w.machines.some(m => m.slots && (m.fault || (m.s?.on && Math.min(m.s.p, m.s.c, m.s.n) < 0.97)))) r.good += dt;
  if (r.ask) { if ((r.ask.left -= dt) <= 0) { r.ask = null; r.last = { text: 'Nobody answered, so it went on as before.', q: 0, who: '' }; } }
  else if (r.asked < MARKS.length && r.done / r.work >= MARKS[r.asked]) {
    // Stopping early only makes sense near the end.
    const late = r.done / r.work >= EARLY - 0.1, list = CARDS.filter(c => !r.seen.includes(c.id) && (!c.only || c.only.includes(r.type)) && (late || !c.options.some(o => o.end)));
    const c = list[Math.floor(random(w) * list.length)];
    r.asked++; r.seen.push(c.id); r.ask = { card: c.id, left: ASK_SECONDS, turn: Math.floor(random(w) * c.options.length) };
    emit({ type: 'toast', text: `The AI lab has a question about ${r.name}. Press L.`, sound: 'mark' });
  }
  if (!r.ask && r.done >= r.work - 1e-6) finish(w, emit);
}
/** What the lab can do for the company right now, in one line. */
export function labTip(w: World) {
  if (w.level < LAB_LEVEL || w.lab.run) return '';
  if (w.lab.models.length) return 'A finished AI model is on the shelf. Sell it or put it in a product: press L.';
  return w.compute > 0 ? 'Waiting for money? Train a model in the AI lab: press L.' : '';
}
