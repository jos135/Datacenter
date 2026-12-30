import { audio } from './sound';
import { prefs } from './prefs';

/** The neighbours love hardbass. Their track is written here note by note, rendered once, and heard only through the wall. */
const BPM = 150, STEP = 60 / BPM / 4, BARS = 32, LOOP = BARS * 16 * STEP, RATE = 22050;
// They play the track four times, then the street is quiet for a while. It follows the company clock, so friends hear the same thing.
const START = 8, PARTY = LOOP * 4, CYCLE = PARTY + 100;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
// One root note for each bar, and the tune as [step in two bars, note, length in steps].
const ROOTS = [45, 45, 41, 43, 45, 45, 48, 40];
const TUNE: [number, number, number][][] = [
  [[0, 69, 2], [3, 69, 1], [4, 72, 2], [6, 71, 2], [8, 69, 2], [10, 64, 4], [16, 69, 2], [19, 71, 1], [20, 72, 2], [22, 74, 2], [24, 76, 6]],
  [[0, 77, 2], [3, 76, 1], [4, 74, 2], [6, 72, 2], [8, 69, 4], [14, 72, 2], [16, 74, 2], [19, 72, 1], [20, 71, 2], [22, 67, 2], [24, 71, 6]],
  [[0, 76, 2], [3, 76, 1], [4, 76, 2], [6, 74, 2], [8, 72, 2], [10, 69, 4], [16, 72, 2], [19, 74, 1], [20, 76, 2], [22, 72, 2], [24, 69, 6]],
  [[0, 79, 2], [3, 77, 1], [4, 76, 2], [6, 72, 2], [8, 74, 4], [14, 72, 2], [16, 71, 2], [18, 68, 2], [20, 71, 2], [22, 74, 2], [24, 76, 4], [28, 68, 4]],
];

function render() {
  const c = new OfflineAudioContext(1, Math.round(LOOP * RATE), RATE), master = c.createDynamicsCompressor(); master.threshold.value = -14; master.ratio.value = 5; master.connect(c.destination);
  const hiss = c.createBuffer(1, RATE, RATE), h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
  const shape = (at: number, len: number, vol: number) => { const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.004); g.gain.exponentialRampToValueAtTime(0.001, at + len); g.connect(master); return g; };
  const tone = (at: number, len: number, vol: number, type: OscillatorType, from: number, to = from, slide = 0.05, into: AudioNode = shape(at, len, vol)) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, at); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + slide); o.connect(into); o.start(at); o.stop(at + len + 0.01); };
  const noise = (at: number, len: number, vol: number, type: BiquadFilterType, f: number) => { const s = c.createBufferSource(), q = c.createBiquadFilter(); s.buffer = hiss; q.type = type; q.frequency.value = f; s.connect(q); q.connect(shape(at, len, vol)); s.start(at, Math.random() * 0.5, len); };
  const kick = (at: number) => { tone(at, 0.2, 1, 'sine', 210, 48, 0.07); noise(at, 0.02, 0.3, 'highpass', 2000); };
  // The donk: a hollow, metallic knock that carries the bass line between the kicks.
  const donk = (at: number, n: number, vol = 0.6) => { tone(at, 0.17, vol, 'sine', hz(n) * 2.6, hz(n), 0.025); tone(at, 0.09, vol * 0.45, 'square', hz(n + 12)); tone(at, 0.13, vol * 0.5, 'sawtooth', hz(n)); };
  // A shout: a rough voice through two vowel shaped filters.
  const hey = (at: number) => { const g = shape(at, 0.2, 1.4); for (const f of [520, 1800]) { const q = c.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 5; q.connect(g); for (const p of [150, 157, 226]) tone(at, 0.2, 0, 'sawtooth', p * 1.2, p, 0.16, q); } };
  for (let bar = 0; bar < BARS; bar++) {
    const t = bar * 16 * STEP, root = ROOTS[bar % 8], pause = bar >= 16 && bar < 20, tune = bar >= 8;
    for (let k = 0; k < 16; k++) {
      const at = t + k * STEP;
      if (!pause) {
        if (k % 4 === 0) kick(at);
        if (k % 4 === 2) donk(at, root + (k === 14 ? 7 : 0));
        if (k % 4 === 3 && bar % 2) donk(at, root + (k > 8 ? 12 : 0), 0.4);
        if (k % 8 === 4) noise(at, 0.13, 0.4, 'bandpass', 1500);
        if (k % 4 === 2) noise(at, 0.05, 0.2, 'highpass', 7000);
      } else if (bar === 19 || (bar === 18 && k % 2 === 0)) noise(at, 0.08, 0.15 + k * 0.02, 'bandpass', 900 + k * 60);
      if (pause && k === 0) for (const n of [0, 7, 12]) tone(at, STEP * 15, 0.13, 'sawtooth', hz(root + n));
    }
    if (tune && bar % 2 === 0) for (const [k, n, len] of TUNE[(bar / 2) % 4]) { const at = t + k * STEP, l = len * STEP * 0.95; tone(at, l, 0.2, 'sawtooth', hz(n - 12)); tone(at, l, 0.16, 'square', hz(n - 12) * 1.006); tone(at, l, 0.09, 'sawtooth', hz(n)); }
    if (!pause && bar % 4 === 3) for (const k of [8, 12]) hey(t + k * STEP);
  }
  return c.startRendering();
}

let track: AudioBuffer | 'busy' | null = null, wall: { gain: GainNode; low: BiquadFilterNode[]; pan: StereoPannerNode } | null = null, source: AudioBufferSourceNode | null = null;
/** How far into the party they are, or -1 when they are quiet. */
export const party = (clock: number) => { const t = (((clock - START) % CYCLE) + CYCLE) % CYCLE; return clock >= START && t < PARTY ? t : -1; };
const stop = () => { if (!source || !wall) return; const t = wall.gain.context.currentTime; wall.gain.gain.setTargetAtTime(0, t, 0.25); source.stop(t + 1.5); source = null; };
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });

/**
 * Call this a few times a second. `far` is the distance to their wall in metres and `side` says where it is, from -1 (left) to 1 (right).
 * Returns true while they are playing, so that the game's own music can step back.
 */
export function neighbours(clock: number, far: number, side: number, here = true) {
  const a = audio(), at = party(clock);
  if (!a || !here || !prefs.neighbours || at < 0 || document.hidden) { stop(); return false; }
  if (!track) { track = 'busy'; render().then(b => { track = b; }, () => {}); }
  if (track === 'busy') return false;
  const { ctx, out } = a, now = ctx.currentTime;
  if (!wall) {
    // A wall lets the low notes through and swallows the rest. Two filters in a row make it steep, and the room booms a little.
    const gain = ctx.createGain(), pan = ctx.createStereoPanner(), boom = ctx.createBiquadFilter(), low = [0, 1].map(() => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.6; return f; });
    gain.gain.value = 0; boom.type = 'peaking'; boom.frequency.value = 105; boom.Q.value = 1.2; boom.gain.value = 4;
    low[0].connect(low[1]); low[1].connect(boom); boom.connect(gain); gain.connect(pan); pan.connect(out); wall = { gain, low, pan };
  }
  if (!source) { source = ctx.createBufferSource(); source.buffer = track; source.loop = true; source.connect(wall.low[0]); source.start(now, at % LOOP); }
  const near = Math.max(0.35, 1 / (1 + Math.max(0, far) / 9));
  wall.gain.gain.setTargetAtTime(prefs.neighbours / 100 * 0.2 * near, now, 0.4);
  for (const f of wall.low) f.frequency.setTargetAtTime(230 + 230 * near, now, 0.4);
  wall.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, side)) * 0.6, now, 0.15);
  return true;
}
