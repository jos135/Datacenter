import type { Command, Player, World } from '../../shared/types.ts';
import type { Link } from './net';

/** What this browser knows. Everything in here comes from the server. */
export const game = {
  world: null as World | null, you: '', players: [] as Player[], link: null as Link | null,
  /** Goes up when something in the world changed. */
  rev: 0,
};
export const cmd = (c: Command) => game.link?.send({ t: 'cmd', cmd: c });
export const me = () => game.players.find(p => p.id === game.you);
export const held = () => game.world?.cables.find(c => c.holder === game.you);
export const cash = (n: number) => { const a = Math.abs(n), s = n < 0 ? '-$' : '$'; return a >= 1e9 ? `${s}${(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${s}${(a / 1e6).toFixed(2)}M` : a >= 1e5 ? `${s}${(a / 1e3).toFixed(0)}k` : `${s}${Math.floor(a).toLocaleString('en-US')}`; };
export const big = (n: number) => n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n >= 1e4 ? `${(n / 1e3).toFixed(1)}k` : (Math.round(n * 10) / 10).toLocaleString('en-US');
export const clock = (s: number) => !Number.isFinite(s) ? '--' : s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor(s % 3600 / 60)} min` : `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
