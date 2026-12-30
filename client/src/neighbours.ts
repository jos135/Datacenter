import { audio } from './sound';
import { prefs } from './prefs';
import { LOOP } from '../../shared/feud.ts';

/** The neighbours love hardbass. Their track is our own: written here note by note, rendered once, and muffled by the wall until they open the hatch. */
const BPM = 150, STEP = 60 / BPM / 4, BARS = 32, RATE = 32000;
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);
// One root note for each bar. The bass answers every kick with two or three hits: [step, half tones above the root, loudness].
const ROOTS = [45, 45, 41, 43, 45, 45, 48, 40];
const BOUNCE: [number, number, number][][] = [
  [[2, 0, 1], [3, 0, 0.6], [6, 0, 1], [7, 12, 0.6], [10, 0, 1], [11, 0, 0.6], [14, 7, 1], [15, 3, 0.7]],
  [[2, 0, 1], [3, 12, 0.6], [6, 0, 1], [7, 0, 0.6], [9, 7, 0.6], [10, 0, 1], [13, 3, 0.7], [14, 0, 1], [15, 12, 0.7]],
];
// The tune as [step in two bars, note, length in steps]. It is short and stubborn, in A minor with a sharp seventh.
const TUNE: [number, number, number][][] = [
  [[0, 69, 1], [2, 69, 1], [3, 69, 1], [4, 72, 1], [6, 71, 1], [7, 69, 1], [8, 76, 2], [11, 74, 1], [12, 72, 1], [14, 71, 1], [16, 69, 1], [18, 69, 1], [19, 69, 1], [20, 72, 1], [22, 71, 1], [23, 69, 1], [24, 68, 2], [27, 69, 1], [28, 71, 3]],
  [[0, 77, 1], [2, 77, 1], [3, 77, 1], [4, 76, 1], [6, 74, 1], [7, 72, 1], [8, 74, 2], [11, 72, 1], [12, 71, 1], [14, 69, 1], [16, 67, 1], [18, 71, 1], [19, 74, 1], [20, 79, 1], [22, 77, 1], [23, 74, 1], [24, 71, 2], [27, 72, 1], [28, 74, 3]],
  [[0, 69, 1], [2, 69, 1], [3, 69, 1], [4, 72, 1], [6, 71, 1], [7, 69, 1], [8, 76, 2], [11, 77, 1], [12, 76, 1], [14, 72, 1], [16, 69, 1], [18, 72, 1], [19, 76, 1], [20, 81, 2], [23, 79, 1], [24, 77, 1], [26, 76, 1], [28, 72, 3]],
  [[0, 79, 1], [2, 79, 1], [3, 79, 1], [4, 76, 1], [6, 74, 1], [7, 72, 1], [8, 74, 2], [11, 76, 1], [12, 72, 1], [14, 71, 1], [16, 68, 1], [18, 71, 1], [19, 74, 1], [20, 76, 1], [22, 74, 1], [23, 71, 1], [24, 68, 1], [26, 71, 1], [28, 76, 3]],
];
/** What they shout, as [step, sound before it, vowel, length in steps, sound after it]. */
type Word = [at: number, before: string, vowel: string, len: number, after?: string];
const COUNT: Word[] = [[0, 'r', 'a', 2, 's'], [4, 'd', 'a', 2.4], [8, 't', 'i', 2.4], [12, 'ch', 'i', 0.9], [13, 't', 'y', 0.9], [14, 'r', 'e', 1.6]];
const DAVAI: Word[] = [[8, 'd', 'a', 1.6], [10, 'd', 'ai', 4]], BASS: Word[] = [[8, 'h', 'a', 1.6, 't'], [11, 'd', 'a', 2.6, 's']], HEY: Word[] = [[4, 'h', 'e', 1.8], [12, 'h', 'e', 1.8]];
const VOWEL: Record<string, [number, number, number]> = { a: [760, 1180, 2550], e: [540, 1780, 2500], i: [300, 2200, 2900], y: [330, 1500, 2400] };

/** Renders the track in pieces of two bars, because one piece with thousands of notes takes a computer very long, and then glues them into a loop. */
export async function render() {
  const size = 2, tail = 1, all = Math.round(LOOP * RATE), c = new OfflineAudioContext(1, all, RATE), sum = c.createBuffer(1, all, RATE), to = sum.getChannelData(0);
  for (let bar = 0; bar < BARS; bar += size * 4) await Promise.all([0, 1, 2, 3].map(async i => {
    const from = bar + i * size, d = (await piece(from, size, tail)).getChannelData(0), at = Math.round(from * 16 * STEP * RATE); for (let k = 0; k < d.length; k++) to[(at + k) % all] += d[k];
  }));
  const s = c.createBufferSource(), master = c.createDynamicsCompressor(), out = c.createGain(); s.buffer = sum; master.threshold.value = -12; master.ratio.value = 6; master.attack.value = 0.002; master.release.value = 0.08; out.gain.value = 0.45; s.connect(master); master.connect(out); out.connect(c.destination); s.start(); return c.startRendering();
}
function piece(first: number, size: number, tail: number) {
  const c = new OfflineAudioContext(1, Math.round((size * 16 * STEP + tail) * RATE), RATE), master = c.destination;
  const curve = (k: number) => { const f = new Float32Array(1025); for (let i = 0; i < 1025; i++) f[i] = Math.tanh((i / 512 - 1) * k); return f; };
  const bus = (vol: number, drive = 0) => { const g = c.createGain(); let end: AudioNode = g; if (drive) { const s = c.createWaveShaper(); s.curve = curve(drive); g.connect(s); end = s; } const o = c.createGain(); o.gain.value = vol; end.connect(o); o.connect(master); return { in: g, out: o }; };
  const drums = bus(0.8, 2.2), low = bus(0.62, 1.8), lead = bus(0.62), voice = bus(0.85, 2.5), rest = bus(0.5);
  // The tune echoes a little and ducks under every kick, so that everything pumps.
  const echo = c.createDelay(1), back = c.createGain(); echo.delayTime.value = STEP * 3; back.gain.value = 0.28; lead.in.connect(echo); echo.connect(back); back.connect(echo); back.connect(lead.out);
  const hiss = c.createBuffer(1, RATE, RATE), h = hiss.getChannelData(0); for (let i = 0; i < h.length; i++) h[i] = Math.random() * 2 - 1;
  const shape = (at: number, len: number, vol: number, to: AudioNode, hold = 0) => { const g = c.createGain(); g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(vol, at + 0.003); if (hold) g.gain.setValueAtTime(vol, at + hold); g.gain.exponentialRampToValueAtTime(0.001, at + len); g.connect(to); return g; };
  const osc = (at: number, len: number, type: OscillatorType, from: number, to: number, slide: number, into: AudioNode | AudioParam) => { const o = c.createOscillator(); o.type = type; o.frequency.setValueAtTime(from, at); if (to !== from) o.frequency.exponentialRampToValueAtTime(to, at + slide); o.connect(into as AudioNode); o.start(at); o.stop(at + len + 0.01); return o; };
  const noise = (at: number, len: number, vol: number, type: BiquadFilterType, f: number, to: AudioNode = drums.in, q = 0.8) => { const s = c.createBufferSource(), b = c.createBiquadFilter(); s.buffer = hiss; b.type = type; b.frequency.value = f; b.Q.value = q; s.connect(b); b.connect(shape(at, len, vol, to)); s.start(at, Math.random() * 0.4, len + 0.02); };
  const kick = (at: number) => { osc(at, 0.24, 'sine', 230, 49, 0.055, shape(at, 0.24, 1.1, drums.in, 0.05)); noise(at, 0.012, 0.5, 'highpass', 2500); lead.out.gain.setValueAtTime(0.2, at); lead.out.gain.linearRampToValueAtTime(0.62, at + 0.17); };
  // The donk: a sine that is bent hard by another one for a moment. That gives the hollow pipe sound that hardbass is built on.
  const donk = (at: number, n: number, vol: number) => { const f = hz(n), g = shape(at, 0.19, vol, low.in, 0.03), o = osc(at, 0.19, 'sine', f * 3.2, f, 0.018, g), m = c.createGain(); m.gain.setValueAtTime(f * 9, at); m.gain.exponentialRampToValueAtTime(f * 0.3, at + 0.075); m.connect(o.frequency); osc(at, 0.19, 'sine', f * 2, f * 2, 0, m); osc(at, 0.06, 'square', f * 4, f * 4, 0, shape(at, 0.05, vol * 0.16, low.in)); };
  const clap = (at: number) => { for (const d of [0, 0.011, 0.023]) noise(at + d, 0.03, 0.45, 'bandpass', 1700); noise(at + 0.03, 0.14, 0.4, 'bandpass', 1500); };
  const saw = (at: number, n: number, len: number, vol: number, to: AudioNode) => { const q = c.createBiquadFilter(), g = shape(at, len, vol, q, len * 0.6); q.type = 'lowpass'; q.Q.value = 3; q.frequency.setValueAtTime(5200, at); q.frequency.exponentialRampToValueAtTime(1500, at + len); q.connect(to); for (const d of [-14, -5, 6, 13]) osc(at, len, 'sawtooth', hz(n - 1.5 + d / 100), hz(n + d / 100), 0.022, g); };
  // A rough crowd: buzzing voices through the resonances of an open mouth.
  const shout = (w: Word, bar: number, pitch = 0) => {
    const at = (bar - first) * 16 * STEP + w[0] * STEP, len = w[3] * STEP * 1.1, on = at + (w[1] === 'ch' || w[1] === 'h' ? 0.05 : 0.025);
    if (w[1] === 'h') noise(at, 0.08, 0.5, 'bandpass', 1300, voice.in); else if (w[1] === 'ch') noise(at, 0.07, 0.7, 'bandpass', 3200, voice.in, 1.5); else if (w[1] === 't') noise(at, 0.03, 0.8, 'highpass', 3000, voice.in); else noise(at, 0.02, 0.4, 'lowpass', 700, voice.in);
    const from = VOWEL[w[2][0]], to = VOWEL[w[2].at(-1)!];
    from.forEach((f, i) => { const q = c.createBiquadFilter(); q.type = 'bandpass'; q.Q.value = [6, 9, 10][i]; q.frequency.setValueAtTime(w[1] === 'r' || w[1] === 'd' ? f * 0.7 : f, on); q.frequency.linearRampToValueAtTime(f, on + 0.04); if (f !== to[i]) { q.frequency.setValueAtTime(f, on + len * 0.35); q.frequency.linearRampToValueAtTime(to[i], on + len * 0.8); } const g = shape(on, len, [1.5, 1.1, 0.6][i], voice.in, len * 0.55); q.connect(g); for (const p of [104, 118, 121, 139]) osc(on, len, 'sawtooth', p * 1.16 * 2 ** (pitch / 12), p * 0.94 * 2 ** (pitch / 12), len, q); });
    if (w[4] === 's') noise(on + len * 0.75, 0.13, 0.4, 'highpass', 4500, voice.in); if (w[4] === 't') noise(on + len * 0.85, 0.03, 0.6, 'highpass', 3000, voice.in);
  };
  for (let bar = first; bar < first + size; bar++) {
    const t = (bar - first) * 16 * STEP, root = ROOTS[bar % 8], pause = bar >= 16 && bar < 20, tune = (bar >= 8 && bar < 16) || bar >= 20;
    for (let k = 0; k < 16; k++) {
      const at = t + k * STEP;
      if (pause) { if (bar === 19 ? k < 14 : bar === 18 && k % 2 === 0) { clap(at); noise(at, 0.07, 0.1 + k * 0.02, 'bandpass', 900 + k * 90); } continue; }
      if (k % 4 === 0) kick(at);
      if (k % 8 === 4 && bar >= 2) clap(at);
      if (k % 4 === 2) noise(at, 0.09, 0.5, 'highpass', 7000); else if (k % 2) noise(at, 0.025, 0.22, 'highpass', 9000);
    }
    if (pause) { for (const n of [12, 15, 19, 24]) { const q = c.createBiquadFilter(), len = STEP * 16; q.type = 'lowpass'; q.frequency.setValueAtTime(500 + (bar - 16) * 500, t); q.frequency.linearRampToValueAtTime(1000 + (bar - 16) * 700, t + len); q.connect(shape(t, len, 0.1, rest.in, len * 0.85)); for (const d of [-0.08, 0.08]) osc(t, len, 'sawtooth', hz(root + n + d), hz(root + n + d), 0, q); } }
    else for (const [k, n, v] of BOUNCE[bar % 2]) donk(t + k * STEP, root + n, v);
    if (tune && bar % 2 === 0) for (const [k, n, len] of TUNE[(bar / 2) % 4]) { const at = t + k * STEP, l = len * STEP * 0.92; saw(at, n, l, 0.5, lead.in); if (bar >= 20) saw(at, n + 12, l, 0.22, lead.in); }
    if ([3, 16, 17, 18].includes(bar)) for (const q of COUNT) shout(q, bar, bar === 17 || bar === 18 ? 1.5 : 0);
    if ([7, 15].includes(bar)) for (const q of DAVAI) shout(q, bar);
    if (bar === 19) for (const q of DAVAI) shout(q, bar, 3);
    if ([11, 23, 27, 31].includes(bar)) for (const q of BASS) shout(q, bar);
    if (bar >= 20 && bar % 4 === 1) for (const q of HEY) shout(q, bar);
  }
  return c.startRendering();
}

let track: AudioBuffer | 'busy' | null = null, wall: { gain: GainNode; low: BiquadFilterNode[]; boom: BiquadFilterNode; pan: StereoPannerNode } | null = null, source: AudioBufferSourceNode | null = null, began = 0;
const stop = () => { if (!source || !wall) return; const t = wall.gain.context.currentTime; wall.gain.gain.setTargetAtTime(0, t, 0.12); source.stop(t + 0.8); source = null; };
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
/** Seconds into the track, so that dancing and the bass battle follow what you hear. Without sound it is just an even clock. */
export const songTime = () => { const a = source && audio(); return a ? a.ctx.currentTime - began : performance.now() / 1000; };

/** What the player hears of them. `far` is the distance to their wall in metres, `side` says where it is, from -1 (left) to 1 (right), and `clear` goes from 0 behind the wall to 1 right in front of the open hatch. */
export interface Ears { at: number; loud: number; far: number; side: number; clear: number }
/** Call this a few times a second. Returns true while they are playing, so that the game's own music can step back. */
export function neighbours(e: Ears | null) {
  const a = audio();
  if (!a || !e || !prefs.neighbours || !e.loud || document.hidden) { stop(); return false; }
  if (!track) { track = 'busy'; render().then(b => { track = b; }, () => {}); }
  if (track === 'busy') return false;
  const { ctx, out } = a, now = ctx.currentTime;
  if (!wall) {
    // A wall lets the low notes through and swallows the rest. Two filters in a row make it steep, and the room booms a little.
    const gain = ctx.createGain(), pan = ctx.createStereoPanner(), boom = ctx.createBiquadFilter(), low = [0, 1].map(() => { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 0.6; f.frequency.value = 300; return f; });
    gain.gain.value = 0; boom.type = 'peaking'; boom.frequency.value = 105; boom.Q.value = 1.2; boom.gain.value = 4;
    low[0].connect(low[1]); low[1].connect(boom); boom.connect(gain); gain.connect(pan); pan.connect(out); wall = { gain, low, boom, pan };
  }
  if (!source) { const at = e.at % LOOP; source = ctx.createBufferSource(); source.buffer = track; source.loop = true; source.connect(wall.low[0]); source.start(now, at); began = now - at; }
  const near = Math.max(0.35, 1 / (1 + Math.max(0, e.far) / 9)), muffled = 230 + 230 * near;
  wall.gain.gain.setTargetAtTime(prefs.neighbours / 100 * (0.2 * near + 0.16 * e.clear) * (e.loud > 1 ? 1.4 : 1), now, 0.25);
  for (const f of wall.low) f.frequency.setTargetAtTime(muffled * (13000 / muffled) ** e.clear, now, 0.2);
  wall.boom.gain.setTargetAtTime(4 * (1 - e.clear), now, 0.2); wall.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, e.side)) * 0.6, now, 0.15);
  return true;
}
