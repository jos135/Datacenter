import type { Swarm } from './orbit.ts';
export type CableKind = 'power' | 'coolant' | 'network';
export type Mode = 'build' | 'rent' | 'mine' | 'train' | 'ai';
export type Role = 'technician' | 'developer' | 'marketer' | 'drone';
export type Kind = 'app' | 'game' | 'saas';
export type Vec2 = [number, number];

/** Values the server works out every tick. */
export interface Status { on: boolean; out: number; kw: number; p: number; c: number; n: number; load: number; cap: number }
export interface Fault { type: string; step: number; age: number; by?: string[] }
export interface Machine {
  id: number; kind: string; x: number; z: number; r: number;
  slots?: (string | null)[]; mode?: Mode; worker?: { role: Role; name: string };
  fault?: Fault; heat?: number; s?: Status;
}
export interface Cable { id: number; kind: CableKind; a: number; pa: number; b: number | null; pb: number; pts: Vec2[]; holder: string | null; from?: string; /** Set when the cable goes over the trays: its corners up there. */ over?: Vec2[] }
/** A straight piece of cable tray under the ceiling, on a half metre grid. */
export interface Tray { id: number; a: Vec2; b: Vec2 }
export interface Plan { kind: Kind; genre: string; audience: number; price: number; scope: number; mix: [number, number, number]; name: string; logo?: number }
export interface Project extends Plan { id: number; work: number; done: number; type: 'new' | 'update' | 'core' | 'sat' | 'mind'; target?: number; hot: boolean }
export interface Product extends Plan { id: number; score: number; review: string; peak: number; age: number; version: number; income: number; viral?: number; /** The AI model inside, by name. */ model?: string; copy?: { by: number; left: number }; /** Developers leave this product alone. */ manual?: boolean }
/** A small AI model in training. `ask` is the question that waits for an answer, `good` the seconds without rack trouble. */
export interface LabRun { type: string; size: number; data: string; name: string; work: number; done: number; speed: number; bonus: number; good: number; time: number; asked: number; seen: string[]; ask: { card: string; left: number; turn: number } | null; last: { text: string; q: number; who: string } | null; by: string[] }
export interface LabModel { id: number; name: string; type: string; size: number; score: number }
/** A job from a big customer. `on` is true once the team accepted it. */
export interface Deal { id: number; client: string; type: 'launch' | 'rent' | 'update' | 'uptime'; target: number; genre?: string; kind?: Kind; reward: number; left: number; done: number; on: boolean }
/** A customer who stays. `terms` is null until the team signs, `happy` goes from 0 to 100, `more` means that it wants to grow. */
export interface Regular { id: number; name: string; need: number; terms: number | null; happy: number; time: number; by?: string; more?: boolean }
/** A machine in a box, on its way to the place (tx, tz) where it will stand. */
export interface Crate { id: number; kind: string; x: number; z: number; tx: number; tz: number; r: number; price: number; holders: string[]; by: string[] }
export interface Crisis { type: string; left: number; total: number; spots: { id: number; x: number; z: number; step: number }[]; by: string[] }
/** The story with the neighbours. `mood` goes from 0 to 100, `rest` counts parties that they skip, `wish` is the volume that friends asked for. */
export interface Feud {
  mood: number; volume: 0 | 1 | 2; rest: number; wish: 0 | 1 | 2; host: boolean; friends: boolean; wins: number; battles: number; calmed: number;
  /** Goes up with every knock, so that all players hear it. */ knocks: number; hello: number; /** The clock time from which a new battle is possible. */ next: number; place: number; met: boolean;
  /** They knocked `n` times and wait until the team has done the same. */ answer: { id: number; n: number; got: number; wait: number; left: number; by: string[] } | null;
  /** A bass battle. `push` is 100 when you win at once. `hits` has the clock time of the last hit of each player. */ duel: { left: number; push: number; hits: Record<string, number> } | null;
  say: string;
}
export interface CrewStat { name: string; repairs: number; cables: number; carried: number; crises: number; helped: number; hat?: string }
export interface Helper { id: number; x: number; z: number; job: number | null; wait: number; /** The corners it still has to pass. */ way?: Vec2[] }
export interface World {
  v: 1; name: string; seed: number; clock: number; nextId: number;
  money: number; earned: number; income: number; costs: number; compute: number;
  level: number; location: number; finished: boolean;
  machines: Machine[]; cables: Cable[]; trays: Tray[]; projects: Project[]; products: Product[]; helpers: Helper[];
  trend: { kind: Kind; genre: string; left: number };
  known: Record<string, { mix: boolean; audience: boolean }>;
  counts: { launches: Record<Kind, number>; biggest: number; best: number; updates: number; repairs: number; streak: number };
  coins: number; coinPrice: number; coinHistory: number[];
  model: { gen: number; done: number; name?: string }; ai: { open: boolean; users: number };
  core: { stage: number }; swarm: Swarm; nextFault: number;
  crates: Crate[]; crisis: Crisis | null; nextCrisis: number; spirit: number; fiveIn: number; crew: CrewStat[];
  rivals: { income: number; beaten: boolean }[]; deals: Deal[]; dealsDone: number; heat: { wait: number; left: number } | null; nextSurprise: number; news: { at: number; text: string }[];
  research: { points: number; done: string[] }; perks: string[]; hats: string[];
  lab: { run: LabRun | null; models: LabModel[]; sold: Record<string, { n: number; at: number }>; trained: number; best: number; share: number };
  /** Developers start updates by themselves. */ auto: { updates: boolean };
  regulars: Regular[]; nextRegular: number; awards: string[]; feud: Feud;
}
export interface Player { id: string; name: string; color: string; face: number; x: number; z: number; yaw: number; pitch: number; coffee: number; hat?: string; /** Height above the floor while jumping. */ y?: number }
export type GameEvent = { type: 'toast' | 'good' | 'bad' | 'level' | 'win' | 'crisis' | 'five'; text: string; sound?: string; to?: string };

export type Command =
  | { c: 'place'; kind: string; x: number; z: number; r: number }
  | { c: 'copy'; id: number; x: number; z: number; r: number }
  | { c: 'jobs'; mode: Mode; n: number }
  | { c: 'auto'; updates: boolean } | { c: 'manual'; id: number; on: boolean }
  | { c: 'sign'; id: number; terms: number } | { c: 'grow'; id: number } | { c: 'endRegular'; id: number }
  | { c: 'move'; id: number; x: number; z: number; r: number }
  | { c: 'sell'; id: number }
  | { c: 'upgrade'; id: number }
  | { c: 'improve'; id?: number }
  | { c: 'part'; id: number; slot: number; part: string | null }
  | { c: 'fill'; id: number }
  | { c: 'mode'; id: number; mode: Mode }
  | { c: 'modeAll'; mode: Mode }
  | { c: 'cstart'; id: number; kind: CableKind }
  | { c: 'cpoint'; x: number; z: number }
  | { c: 'cundo' } | { c: 'cdrop' }
  | { c: 'cplug'; id: number } | { c: 'cgrab'; id: number } | { c: 'ccut'; id: number }
  | { c: 'tray'; x: number; z: number; x2: number; z2: number } | { c: 'untray'; id: number }
  /** Moves a cable, or all of them, between the floor and the trays. */ | { c: 'over'; id?: number; on: boolean }
  | { c: 'develop'; plan: Plan }
  | { c: 'cancel'; id: number } | { c: 'update'; id: number } | { c: 'retire'; id: number }
  | { c: 'hire'; id: number; role: Role } | { c: 'fire'; id: number }
  | { c: 'expand' } | { c: 'sellCoins' } | { c: 'openAi' } | { c: 'core' }
  | { c: 'rocket'; size: number } | { c: 'liftoff' } | { c: 'awaken' }
  | { c: 'coffee'; id: number } | { c: 'repair'; id: number }
  | { c: 'order'; kind: string; x: number; z: number; r: number } | { c: 'lift'; id: number } | { c: 'crateBack'; id: number }
  | { c: 'labStart'; type: string; size: number; data: string; name?: string } | { c: 'labName'; id: number; name: string } | { c: 'labShare'; share: number } | { c: 'labPick'; card: string; pick: number } | { c: 'labStop' } | { c: 'labSell'; id: number } | { c: 'labUse'; id: number; product: number }
  | { c: 'knock' } | { c: 'host'; on: boolean } | { c: 'battle' } | { c: 'bass'; q: number } | { c: 'ask'; v: number }
  | { c: 'fix'; id: number } | { c: 'five' } | { c: 'accept'; id: number } | { c: 'refuse'; id: number } | { c: 'study'; id: string } | { c: 'perk'; id: string } | { c: 'hat'; id: string } | { c: 'play'; id: number };
