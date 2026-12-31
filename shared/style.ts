import type { World } from './types.ts';
/** Outfits are bought once by the company and then free to wear for everybody. */
export const HATS: { id: string; name: string; price: number; /** Can't be bought: how to get it. */ gift?: string }[] = [
  { id: 'cap', name: 'Red cap', price: 200 }, { id: 'phones', name: 'Headphones', price: 400 }, { id: 'beanie', name: 'Beanie', price: 600 }, { id: 'party', name: 'Party hat', price: 1200 },
  { id: 'chef', name: 'Chef hat', price: 4000 }, { id: 'bow', name: 'Big bow', price: 9000 }, { id: 'wizard', name: 'Wizard hat', price: 40000 }, { id: 'halo', name: 'Halo', price: 250000 }, { id: 'crown', name: 'Crown', price: 1000000 },
  { id: 'fur', name: 'Fur hat', price: 0, gift: 'Become friends with the neighbours.' }, { id: 'gold', name: 'Golden headphones', price: 0, gift: 'Win five bass battles.' },
];
export const EMOTES = ['wave', 'dance', 'cheer'] as const;
export type Emote = (typeof EMOTES)[number];
/** One day in the game lasts 12 minutes. 0 is midnight, 0.5 is noon. A company starts in the evening. */
export const DAY = 720;
export const hour = (w: World) => (w.clock / DAY + 0.72) % 1;
/** How light it is outside, from 0 to 1. */
export const daylight = (h: number) => Math.max(0, Math.min(1, 0.5 - Math.cos(h * Math.PI * 2) * 0.95));
