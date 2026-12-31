import { prefs } from './prefs';
let ctx: AudioContext | null = null, out: GainNode | null = null, hum: GainNode | null = null;

/** All sounds are made here, there are no sound files. Browsers allow sound only after a click. */
export function wake() {
  if (ctx) { void ctx.resume().catch(() => {}); return; }
  try { ctx = new AudioContext(); } catch { return; }
  out = ctx.createGain(); out.gain.value = prefs.sound / 200; out.connect(ctx.destination);
  hum = ctx.createGain(); hum.gain.value = 0;
  const low = ctx.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 220;
  for (const [f, type] of [[55, 'sawtooth'], [110.6, 'triangle'], [82.7, 'sine']] as const) { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(low); o.start(); }
  low.connect(hum); hum.connect(out);
}
export const setHum = (racks: number) => { if (ctx && hum) hum.gain.setTargetAtTime(Math.min(0.05, racks * 0.006), ctx.currentTime, 1); };
/** Uses the volume from the settings. */
export function setVolume() { if (out && ctx) out.gain.setTargetAtTime(prefs.sound / 200, ctx.currentTime, 0.05); }

export const audio = () => (ctx && ctx.state === 'running' ? { ctx, out: ctx.destination } : null);
function note(f: number, at: number, len: number, type: OscillatorType = 'sine', vol = 0.2, to = f) {
  if (!ctx || !out) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0005, t + len);
  o.connect(g); g.connect(out); o.start(t); o.stop(t + len + 0.02);
}
const bank: Record<string, () => void> = {
  place: () => { note(130, 0, 0.16, 'triangle', 0.5, 60); note(900, 0.02, 0.05, 'square', 0.05); },
  part: () => { note(1200, 0, 0.04, 'square', 0.08); note(500, 0.05, 0.08, 'triangle', 0.3, 300); },
  plug: () => { note(300, 0, 0.06, 'square', 0.1, 180); note(700, 0.06, 0.07, 'triangle', 0.25); },
  cash: () => [880, 1175, 1568].forEach((f, i) => note(f, i * 0.06, 0.16, 'triangle', 0.18)),
  launch: () => [523, 659, 784, 1047].forEach((f, i) => note(f, i * 0.09, 0.3, 'triangle', 0.22)),
  level: () => { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => note(f, i * 0.12, 0.6, 'triangle', 0.25)); [262, 330, 392].forEach(f => note(f, 0.72, 1.4, 'sine', 0.16)); },
  alarm: () => [0, 0.28, 0.56].forEach(t => note(740, t, 0.2, 'square', 0.09, 520)),
  fixed: () => [440, 660, 880].forEach((f, i) => note(f, i * 0.08, 0.2, 'sine', 0.25)),
  five: () => { note(1500, 0, 0.05, 'square', 0.16, 500); note(260, 0, 0.09, 'triangle', 0.5, 120); [784, 1047].forEach((f, i) => note(f, 0.1 + i * 0.08, 0.2, 'triangle', 0.2)); },
  game: () => [523, 659, 523, 784, 659, 1047].forEach((f, i) => note(f, i * 0.09, 0.08, 'square', 0.09)), hello: () => { note(620, 0, 0.1, 'sine', 0.2, 880); note(880, 0.12, 0.12, 'sine', 0.2); },
  knock: () => { note(150, 0, 0.09, 'triangle', 0.6, 75); note(420, 0, 0.03, 'square', 0.07, 200); }, rap: () => { note(235, 0, 0.08, 'triangle', 0.55, 130); note(900, 0, 0.02, 'square', 0.06, 500); },
  bass2: () => { note(330, 0, 0.16, 'sine', 0.7, 82); note(165, 0, 0.13, 'square', 0.12, 82); note(1320, 0.02, 0.1, 'triangle', 0.14); }, bass1: () => { note(260, 0, 0.14, 'sine', 0.55, 73); note(130, 0, 0.1, 'square', 0.09, 73); }, bass0: () => note(120, 0, 0.18, 'sawtooth', 0.09, 62),
  jump: () => note(220, 0, 0.12, 'sine', 0.16, 420), beep: () => note(880, 0, 0.12, 'square', 0.06),
  rocket: () => { for (let i = 0; i < 26; i++) note(50 + Math.random() * 40, i * 0.13, 0.3, 'sawtooth', 0.2 * (1 - i / 30), 35); note(120, 0, 3.4, 'triangle', 0.3, 420); },
  step: () => note(95 + Math.random() * 30, 0, 0.06, 'triangle', 0.09, 50),
  coffee: () => { for (let i = 0; i < 6; i++) note(180 + i * 25, i * 0.09, 0.08, 'sine', 0.2); note(1300, 0.6, 0.3, 'sine', 0.12); },
  no: () => note(190, 0, 0.16, 'square', 0.08, 140), mark: () => { note(990, 0, 0.12, 'sine', 0.2); note(1320, 0.1, 0.16, 'sine', 0.2); }, click: () => note(700, 0, 0.03, 'square', 0.04), turn: () => note(420, 0, 0.08, 'triangle', 0.2, 260),
};
export const play = (name?: string) => { if (name && prefs.sound) bank[name]?.(); };
