import type { Emit } from './sim.ts';
import type { World } from './types.ts';

/** The last chapter: a swarm of AI satellites. `ready` is the rocket on the pad, counted from 1. */
export interface Swarm { sats: number; flights: number; ready: number; count: number; awake: boolean }
export const newSwarm = (): Swarm => ({ sats: 0, flights: 0, ready: 0, count: 0, awake: false });
export const ROCKETS = [
  { name: 'Sparrow', sats: 12, price: 2.5e6, work: 1.2e7, level: 13 },
  { name: 'Heron', sats: 60, price: 6e6, work: 4e7, level: 14 },
  { name: 'Albatross', sats: 240, price: 1.4e7, work: 1.2e8, level: 15 },
];
export const SWARM = 1200, PLANES = 24, PER_PLANE = SWARM / PLANES;
/** What one satellite adds: computing power from orbit, and dollars a minute. */
export const SAT = { cu: 150, income: 400 };
export const MIND = { name: 'Wake the swarm', price: 3e7, work: 2.5e8 };
export const COUNTDOWN = 10;

export function tickSwarm(w: World, dt: number, emit: Emit) {
  const s = w.swarm; if (s.count <= 0) return;
  if ((s.count -= dt) > 0) return;
  const r = ROCKETS[s.ready - 1], first = !s.sats; s.count = 0; s.ready = 0; s.flights++; s.sats = Math.min(SWARM, s.sats + r.sats);
  emit({ type: 'good', text: `${first ? 'Your first satellites are in orbit' : `${r.name} brought ${r.sats} satellites into orbit`}. Press O to look.`, sound: 'rocket' });
}
