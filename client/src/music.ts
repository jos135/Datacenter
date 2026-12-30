import { audio } from './sound';
import { store } from './net';
export let musicOn = store.get('g2g-music') !== '0';
export const setMusic = (on: boolean) => { musicOn = on; store.set('g2g-music', on ? '1' : '0'); };

/** Slow, warm music that is made up while you play. It follows the time of day, and pushes a little during a crisis. */
const CHORDS = [[0, 4, 7, 11], [9, 12, 16, 19], [5, 9, 12, 16], [7, 11, 14, 17], [4, 7, 11, 14], [9, 12, 16, 21], [2, 5, 9, 12], [7, 11, 14, 21]], SCALE = [0, 2, 4, 7, 9, 12, 14, 16];
let next = 0, beat = 0, gain: GainNode | null = null, walk = 4;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
export function music(night: boolean, tense: boolean) {
  const a = audio(); if (!a) return; const { ctx, out } = a;
  if (!gain) { gain = ctx.createGain(); gain.gain.value = 0; const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 1900; gain.connect(soft); soft.connect(out); }
  gain.gain.setTargetAtTime(musicOn ? 0.34 : 0, ctx.currentTime, 0.6);
  if (!musicOn) { next = 0; return; }
  if (next < ctx.currentTime) next = ctx.currentTime + 0.1;
  const step = tense ? 0.27 : night ? 0.4 : 0.34, root = night ? 55 : 60;
  const tone = (n: number, at: number, len: number, vol: number, type: OscillatorType = 'triangle') => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = hz(n); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + Math.min(0.05, len / 4)); g.gain.exponentialRampToValueAtTime(0.0004, at + len); o.connect(g); g.connect(gain!); o.start(at); o.stop(at + len + 0.05); };
  while (next < ctx.currentTime + 0.6) {
    const bar = Math.floor(beat / 8), k = beat % 8, chord = CHORDS[bar % (night ? 4 : 8)];
    if (k === 0) { for (const n of chord) tone(root - 12 + n, next, step * 8.5, 0.06, 'sine'); tone(root - 24 + chord[0], next, step * 4, 0.17, 'triangle'); }
    if (k === 5) tone(root - 24 + chord[0] + (bar % 2 ? 7 : 0), next, step * 2, 0.11);
    if (bar % 8 > 1 && Math.random() < (night ? 0.28 : 0.45)) { walk = Math.max(0, Math.min(SCALE.length - 1, walk + Math.floor(Math.random() * 3) - 1)); tone(root + 12 + SCALE[walk], next, step * 2.4, 0.055, 'sine'); }
    if (tense && k % 2 === 0) tone(root - 24, next, 0.12, 0.09, 'square');
    next += step; beat++;
  }
}
