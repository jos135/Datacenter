import { store } from './net';
/** Personal settings, kept in this browser. */
export interface Prefs { sound: number; music: number; mouse: number; fov: number; flip: boolean; fps: boolean }
const saved = (): Partial<Prefs> => { try { return JSON.parse(store.get('g2g-prefs') ?? '{}'); } catch { return {}; } };
export const prefs: Prefs = { sound: store.get('g2g-muted') === '1' ? 0 : 100, music: [store.get('g2g-music') === '0', store.get('g2g-muted') === '1'].includes(true) ? 0 : 100, mouse: 100, fov: 68, flip: false, fps: true, ...saved() };
export const RANGES = { sound: ['Sound', 0, 100, 5, '%'], music: ['Music', 0, 100, 5, '%'], mouse: ['Mouse speed', 20, 300, 10, '%'], fov: ['Field of view', 55, 95, 1, '°'] } as const;
export function setPref<K extends keyof Prefs>(k: K, v: Prefs[K]) { prefs[k] = v; store.set('g2g-prefs', JSON.stringify(prefs)); }
