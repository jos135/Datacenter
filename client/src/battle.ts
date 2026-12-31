import { BEAT } from '../../shared/feud.ts';
import { songTime } from './neighbours';
/** Where the marker of the bass battle is, from 0 to 1. The middle is the kick, also for whoever plays without sound. */
export const lane = () => (songTime() / BEAT + 0.5) % 1;
export const ZONE = 0.09, CLOSE = 0.2;
/** 2 on the beat, 1 for close and 0 for a miss. */
export const judge = () => { const off = Math.abs(lane() - 0.5); return off < ZONE ? 2 : off < CLOSE ? 1 : 0; };
export const lastHit = { at: -9, q: 0 };
