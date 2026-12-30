// The neighbours and their hardbass. You can knock on the wall, host their radio for free, or play louder than they do.
// It is a side story: nothing here takes money away, and losing costs nothing but pride.
import { PLACES } from './catalog.ts';
import { andList, together } from './crew.ts';
import { ideas } from './research.ts';
import { random, type Emit } from './sim.ts';
import type { Feud, Player, World } from './types.ts';

// They play the track four times, then the street is quiet for a while. It follows the company clock, so friends hear the same thing.
export const LOOP = 51.2, START = 8, PARTY = LOOP * 4, CYCLE = PARTY + 100;
/** How far into the party they are, or -1 when they are quiet. */
export const party = (clock: number) => { const t = (((clock - START) % CYCLE) + CYCLE) % CYCLE; return clock >= START && t < PARTY ? t : -1; };

/** The hatch in the right wall of each location, through which you see them: its middle, its width, and its lower and upper edge. */
export const HATCH = [[0.3, 1.45], [3.7, 1.9], [4, 2.2], [4.4, 2.6]].map(([z, w]) => ({ z, w, low: 1.2, high: 2.36 }));
/** The shutter goes up when somebody stands this close. */
export const PEEK = 2.9;

export const FEUD_LEVEL = 2;
/** The wall is this close, in metres, when you can knock on it. */
export const WALL = 3.5;
/** Seconds between the knocks that they give back. */
export const KNOCK = 0.45;
/** Their radio uses this part of the racks that are not rented out, and once you are friends it brings this much extra product income. */
export const HOST = 0.04, RADIO = 0.06;
const HOST_MOOD = 3.5 / 60;
/** How long a bass battle lasts, and how long one beat of it is. Both follow the track, which has 150 beats a minute. */
export const BATTLE = 40, BEAT = 0.8;
/** How far a player may stand from the speaker during a battle. */
export const NEAR = 5;
/** What the neighbours bring to each battle. They get something bigger after every one they lose. */
export const THEIRS: [name: string, power: number][] = [['Kitchen radio', 0.6], ['Car stereo without a car', 1], ['Wedding speakers', 1.5], ['Festival stack', 2], ['Everything at once', 2.6]];
export const POWER: Record<string, number> = { speak1: 1, speak2: 2, speak3: 3 };

export const newFeud = (): Feud => ({ mood: 30, volume: 1, rest: 0, wish: 1, host: false, friends: false, wins: 0, battles: 0, calmed: 0, knocks: 0, hello: 0, next: 0, place: 0, met: false, answer: null, duel: null, say: '' });
/** How loud they are now: 0 for silence, 1 for a normal party and 2 for a very loud one. They stop to listen when somebody knocks. */
export const loudness = (w: World) => (w.feud.duel ? 2 : w.feud.answer || party(w.clock) < 0 ? 0 : w.feud.volume);
export const theirs = (w: World) => THEIRS[Math.min(w.feud.wins, THEIRS.length - 1)];
/** The best speaker of the company, or undefined. */
export const speaker = (w: World) => w.machines.filter(m => POWER[m.kind]).sort((a, b) => POWER[b.kind] - POWER[a.kind])[0];
/** How fast they push the bar towards your side, for each second of the battle. */
export const pushBack = (w: World) => { const s = speaker(w), k = Math.min(w.feud.wins, THEIRS.length - 1); return Math.max(1, 2.1 + 0.15 * k + 0.8 * (THEIRS[k][1] - (s ? POWER[s.kind] : 0))); };
/** Their radio earns its keep once you are friends. */
export const radio = (w: World) => (w.feud.friends && w.feud.host && w.compute > 0 ? 1 + RADIO : 1);
export const moodWord = (f: Feud) => (f.friends ? 'Friends' : f.mood >= 70 ? 'Almost friends' : f.mood >= 45 ? 'Friendly' : f.mood >= 20 ? 'Loud but polite' : 'Grumpy');

const HELLO = ['Vadim shouts through the wall: "This one is new! Same as the old one, but faster!"', 'The glasses in the cupboard start to dance. Vadim is home.', 'Thump, thump, thump. Vadim calls it studying.', 'Vadim shouts: "Is it too loud?" You shout yes. He says thank you.', 'The bass is back. Somewhere a dog keeps the beat.'];
const GRUMPY = ['Vadim puts on a song called "For The People Next Door". It has no lyrics, only bass.', 'Vadim turned his speakers around. They now face your wall.'];
const FRIENDLY = ['Vadim shouts: "This one is for my friends with the computers!"', 'Vadim plays your song. You did not know you had one.', 'Vadim greets you on his radio. All eleven listeners wave.'];
const QUIET = ['Knock, knock. "Who is there?" You did not plan this far.', 'You knock. Vadim knocks back politely. It is oddly nice.', 'You knock. "We are not even playing!" says the wall.'];

function change(w: World, n: number, emit: Emit) {
  const f = w.feud; f.mood = Math.max(0, Math.min(100, f.mood + n));
  if (f.mood < 100 || f.friends) return;
  f.friends = true; if (!w.hats.includes('fur')) w.hats.push('fur');
  say(w, emit, `Peace on the street! Vadim brings a cake and his fur hat. It hangs in the wardrobe, and his radio now sends you customers.`, 'good', 'level');
  together(w, [], 25);
}
function say(w: World, emit: Emit, text: string, type: 'toast' | 'good' | 'bad' = 'toast', sound?: string) { w.feud.say = text; emit({ type, text, sound }); }
const locked = (w: World) => (w.level < FEUD_LEVEL ? `Unlocks at level ${FEUD_LEVEL}.` : '');

/** One knock on the wall. They knock back a few times, and the team has to repeat that number. */
export function knock(w: World, me: Player, emit: Emit): string {
  const f = w.feud, a = f.answer, why = locked(w); if (why) return why;
  if (PLACES[w.location].w / 2 - me.x > WALL) return 'Walk to the right wall to knock.';
  if (f.duel) return 'Nobody hears a knock now.';
  f.knocks++;
  if (!loudness(w) && !a) {
    if (w.clock - f.hello > 60 || !f.hello) { f.hello = w.clock; f.say = QUIET[f.knocks % QUIET.length]; emit({ type: 'toast', text: f.say }); }
    return '';
  }
  if (!a) { const n = 2 + Math.floor(random(w) * 4); f.answer = { id: f.knocks, n, got: 0, wait: 0.6 + n * KNOCK, left: 7, by: [] }; return ''; }
  if (a.wait > 0) return '';
  a.got++; a.left = 1.4; if (!a.by.includes(me.name)) a.by.push(me.name);
  if (a.got > a.n) a.left = 0;
  return '';
}
function answered(w: World, emit: Emit) {
  const f = w.feud, a = f.answer!; f.answer = null;
  if (!a.got) { say(w, emit, 'Vadim waits for an answer, shrugs and plays on.'); return; }
  if (a.got !== a.n) { f.volume = 2; say(w, emit, `${a.got} knocks? Vadim knocked ${a.n} times. He takes it as applause and turns it up.`, 'bad'); change(w, -3, emit); return; }
  f.volume = 0; f.calmed++; together(w, a.by, a.by.length > 1 ? 8 : 4);
  say(w, emit, `${a.n} knocks, exactly right. Vadim respects that and stops for now. Well done, ${andList(a.by)}.`, 'good', 'fixed'); change(w, 8, emit);
}

export function host(w: World, on: boolean, emit: Emit): string {
  const f = w.feud, why = locked(w); if (why) return why; if (f.host === on) return '';
  f.host = on;
  if (on) say(w, emit, 'Radio Vadim is now on your racks. "Free hosting? You are good people."', 'good', 'part');
  else { say(w, emit, 'Radio Vadim is off the air. The wall says something you can\'t repeat.'); change(w, -10, emit); }
  return '';
}

export function startBattle(w: World, me: Player, emit: Emit): string {
  const f = w.feud, why = locked(w); if (why) return why;
  if (f.duel) return 'The battle is already on.'; if (!speaker(w)) return 'Buy a speaker first. It is in the shop under Style.';
  if (w.crisis) return 'First solve the crisis.'; if (w.clock < f.next) return 'Vadim is still looking for his cables. Try again later.';
  f.answer = null; f.battles++; f.duel = { left: BATTLE, push: 50, hits: {} };
  say(w, emit, `${me.name} challenges the neighbours. Vadim brings out: ${theirs(w)[0].toLowerCase()}.`, 'toast', 'alarm');
  return '';
}
/** One hit on the bass. `q` is 2 on the beat, 1 for close and 0 for a miss. */
export function bass(w: World, me: Player, q: unknown): string {
  const d = w.feud.duel, s = speaker(w); if (!d) return ''; if (!s) return 'The speaker is gone.';
  if (Math.hypot(me.x - s.x, me.z - s.z) > NEAR + 0.5) return 'Stand closer to your speaker.';
  // One hit counts for each beat, however fast somebody presses.
  if (w.clock - (d.hits[me.name] ?? -9) < BEAT * 0.6) return '';
  d.hits[me.name] = Math.round(w.clock * 10) / 10;
  const n = Object.keys(d.hits).length; d.push = Math.min(100, d.push + (q === 2 ? 3.2 : q === 1 ? 1.8 : 0) / (1 + 0.6 * (n - 1)));
  return '';
}
function battle(w: World, dt: number, emit: Emit) {
  const f = w.feud, d = f.duel!; d.left -= dt; d.push = speaker(w) ? Math.max(0, d.push - pushBack(w) * dt) : 0;
  if (d.left > 0 && d.push > 0 && d.push < 100) return;
  const by = Object.keys(d.hits), gear = theirs(w)[0].toLowerCase(), team = by.length > 1; f.duel = null; f.next = w.clock + 240;
  if (d.push <= 50 || !by.length) { f.volume = 2; say(w, emit, `The ${gear} wins this time. Vadim plays a victory song. It is the same song.`, 'bad'); if (by.length) change(w, 2, emit); return; }
  const bonus = Math.round((200 * w.level + w.income * 0.8) * (team ? 1.5 : 1)); w.money += bonus; w.earned += bonus; ideas(w, team ? 3 : 2); together(w, by, team ? 18 : 9);
  f.wins++; f.volume = 0; f.rest = 1;
  if (f.wins === THEIRS.length) { if (!w.hats.includes('gold')) w.hats.push('gold'); say(w, emit, `${andList(by)} beat everything Vadim has. You are the kings of the street! His golden headphones hang in the wardrobe. Prize: $${bonus.toLocaleString('en-US')}.`, 'good', 'level'); }
  else say(w, emit, `${andList(by)} beat the ${gear}! The street cheers and pays $${bonus.toLocaleString('en-US')}. Vadim stays quiet for a while.`, 'good', 'level');
  if (!f.friends) change(w, -4, emit);
}
/** Friends may ask Vadim how loud he plays. */
export function ask(w: World, v: unknown): string { const f = w.feud; if (!f.friends) return 'Become friends first.'; if (v !== 0 && v !== 1 && v !== 2) return 'Bad value.'; f.wish = f.volume = v; if (v === 0) f.answer = null; return ''; }

export function tickFeud(w: World, dt: number, emit: Emit) {
  const f = w.feud, now = party(w.clock), starts = now >= 0 && party(w.clock - dt) < 0;
  if (starts && !f.duel) {
    if (f.rest > 0) { f.rest--; f.volume = 0; } else f.volume = f.friends ? f.wish : 1;
    if (w.level >= FEUD_LEVEL && f.volume) {
      const n = Math.floor(w.clock / CYCLE), list = f.friends ? FRIENDLY : f.mood < 20 ? GRUMPY : HELLO;
      say(w, emit, !f.met ? 'Thump, thump, thump. That is Vadim from next door, and he loves hardbass. Knock on the right wall, or press N.' : f.place < w.location ? 'Guess who also moved? Vadim rents the place next door. He says hello, very loudly.' : list[n % list.length]);
      f.met = true; f.place = w.location;
    }
  }
  if (f.answer) { if (f.answer.wait > 0) f.answer.wait = Math.max(0, f.answer.wait - dt); else if ((f.answer.left -= dt) <= 0) answered(w, emit); }
  if (f.duel) battle(w, dt, emit);
  if (f.host && w.compute > 0 && !f.friends) change(w, HOST_MOOD * dt, emit);
  // A very loud party gets on everybody's nerves a little.
  if (loudness(w) === 2 && !f.duel && w.level >= FEUD_LEVEL && !f.friends) w.spirit = Math.max(0, w.spirit - dt * 0.03);
}
