import { GENRE } from '../../../shared/catalog.ts';
import { esc } from '../game';

/** One simple picture for each genre, drawn on a 64 by 64 field. */
const ART: Record<string, string> = {
  weather: '<circle cx="25" cy="25" r="10"/><path d="M20 47a9 9 0 0 1 2-18 13 13 0 0 1 25 3 8 8 0 0 1 0 15z" class="b"/>',
  fitness: '<rect x="20" y="29" width="24" height="6" rx="2"/><rect x="13" y="20" width="8" height="24" rx="3"/><rect x="43" y="20" width="8" height="24" rx="3"/>',
  recipes: '<path d="M18 30h28l-3 16H21z"/><path d="M14 26h36v4H14z" class="b"/><path d="M26 22c-3-4 3-5 0-9M34 22c-3-4 3-5 0-9" class="l"/>',
  photo: '<rect x="13" y="22" width="38" height="26" rx="5"/><rect x="24" y="16" width="16" height="8" rx="2"/><circle cx="32" cy="35" r="8" class="h"/><circle cx="32" cy="35" r="4"/>',
  study: '<path d="M32 19c-6-4-13-4-18-3v28c5-1 12-1 18 3 6-4 13-4 18-3V16c-5-1-12-1-18 3z"/><path d="M32 20v26" class="k"/>',
  chat: '<path d="M14 16h28a5 5 0 0 1 5 5v13a5 5 0 0 1-5 5H27l-9 9v-9h-4z"/><circle cx="23" cy="28" r="2.6" class="h"/><circle cx="31" cy="28" r="2.6" class="h"/><circle cx="39" cy="28" r="2.6" class="h"/>',
  farm: '<path d="M30 50V30h4v20z"/><path d="M32 33C20 33 16 24 16 17c10 0 16 5 16 16zM32 28c0-10 6-14 16-14 0 9-6 14-16 14z" class="b"/>',
  racing: '<path d="M17 14h4v38h-4z"/><path d="M21 16h28v20H21z"/><path d="M28 16h7v7h-7zM42 16h7v7h-7zM21 23h7v7h-7zM35 23h7v7h-7zM28 30h7v6h-7zM42 30h7v6h-7z" class="h"/>',
  puzzle: '<path d="M16 22h11a6 6 0 1 1 10 0h11v11a6 6 0 1 0 0 9v8H16z"/>',
  quest: '<path d="M32 10l6 8v20H26V18z"/><rect x="19" y="37" width="26" height="5" rx="2" class="b"/><rect x="29" y="42" width="6" height="11" rx="2"/>',
  arena: '<path d="M32 12l19 6v13c0 11-8 18-19 22-11-4-19-11-19-22V18z"/><path d="M35 20L24 35h7l-3 11 12-16h-7z" class="h"/>',
  pets: '<ellipse cx="32" cy="40" rx="11" ry="9"/><circle cx="18" cy="29" r="5"/><circle cx="27" cy="20" r="5.5"/><circle cx="38" cy="20" r="5.5"/><circle cx="46" cy="29" r="5"/>',
  planning: '<rect x="14" y="14" width="10" height="34" rx="3"/><rect x="27" y="14" width="10" height="22" rx="3" class="b"/><rect x="40" y="14" width="10" height="28" rx="3"/>',
  invoices: '<path d="M18 12h28v40l-5-4-4 4-5-4-5 4-4-4-5 4z"/><path d="M24 22h16M24 29h16M24 36h9" class="k"/>',
  support: '<path d="M16 36v-5a16 16 0 0 1 32 0v5" class="l"/><rect x="12" y="32" width="9" height="14" rx="4"/><rect x="43" y="32" width="9" height="14" rx="4"/><path d="M47 46c0 5-5 6-11 6" class="l"/>',
  analytics: '<rect x="14" y="34" width="8" height="16" rx="2"/><rect x="28" y="26" width="8" height="24" rx="2" class="b"/><rect x="42" y="16" width="8" height="34" rx="2"/>',
  backup: '<rect x="13" y="13" width="38" height="38" rx="6"/><circle cx="32" cy="32" r="11" class="h"/><path d="M32 24v16M24 32h16" class="l"/>',
  booking: '<rect x="14" y="17" width="36" height="33" rx="5"/><path d="M14 27h36" class="k"/><path d="M23 12v9M41 12v9" class="l"/><path d="M24 38l6 6 11-11" class="k"/>',
};
/** The logo of a product. The number picks the colors and the shape, so every friend sees the same one. */
export function logo(genre: string, n = 0, px = 44) {
  const hue = (n * 47 + genre.charCodeAt(0) * 31 + genre.length * 60) % 360, hue2 = (hue + 25 + n % 5 * 22) % 360, shape = [16, 32, 6][n % 3], id = `g${genre}${n}`, dark = `hsl(${hue} 60% 22%)`;
  return `<svg class="logo" width="${px}" height="${px}" viewBox="0 0 64 64" role="img" aria-label="${esc(GENRE[genre]?.name)} logo"><defs><linearGradient id="${id}" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue} 78% 60%)"/><stop offset="1" stop-color="hsl(${hue2} 72% 40%)"/></linearGradient></defs><rect width="64" height="64" rx="${shape}" fill="url(#${id})"/>${n % 4 === 1 ? '<circle cx="50" cy="12" r="22" fill="#fff" opacity=".14"/>' : n % 4 === 2 ? '<path d="M0 44L64 20V64H0z" fill="#000" opacity=".13"/>' : ''}<g fill="#fff" style="--k:${dark}">${ART[genre] ?? ''}</g></svg>`;
}
