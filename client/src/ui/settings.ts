import { prefs, RANGES } from '../prefs';
/** The same settings and controls, in the main menu and while playing. */
export function settings(high: boolean) {
  const slide = (k: keyof typeof RANGES) => { const [name, min, max, step, unit] = RANGES[k]; return `<label class="set"><span>${name}</span><input type="range" data-pref="${k}" min="${min}" max="${max}" step="${step}" value="${prefs[k]}"><output>${prefs[k]}${unit}</output></label>`; };
  const pick = (name: string, k: string, on: boolean, yes: string, no: string) => `<div class="set"><span>${name}</span><div class="pick"><button data-set="${k}" data-v="1" class="${on ? 'on' : ''}" aria-pressed="${on}">${yes}</button><button data-set="${k}" data-v="" class="${on ? '' : 'on'}" aria-pressed="${!on}">${no}</button></div></div>`;
  return `${slide('sound')}${slide('music')}${slide('neighbours')}${slide('mouse')}${pick('Look up and down', 'flip', !prefs.flip, 'Normal', 'Reversed').replace('data-v="1"', 'data-v="no"').replace('data-v=""', 'data-v="1"').replace('data-v="no"', 'data-v=""')}${pick('Graphics', 'high', high, 'High', 'Low')}${slide('fov')}${pick('Show frame rate', 'fps', prefs.fps, 'Yes', 'No')}`;
}
const KEYS: [string, [string, string][]][] = [
  ['Move', [['W A S D', 'Walk'], ['Shift', 'Run'], ['Space', 'Jump, also onto low machines'], ['Mouse', 'Look around']]],
  ['Build', [['B', 'Shop'], ['Click', 'Place, lay or plug in'], ['R', 'Turn a machine'], ['T', 'While placing: carry it yourself for 15% off'], ['G', 'Move a machine'], ['K', 'Copy a machine. Racks come with parts and cables'], ['U', 'Upgrade the rack you look at'], ['E', 'Open, use, or hold to repair']]],
  ['Cables', [['C', 'Pull, lay and connect a cable'], ['Q', 'Undo the last cable point'], ['X', 'Put a cable down, or remove one'], ['Y', 'Move a cable between the floor and the trays']]],
  ['Company', [['Tab', 'Mission Board'], ['L', 'AI lab, from level 2'], ['N', 'Neighbours, from level 2'], ['O', 'Orbit view, from level 13'], ['Esc', 'Menu, or close a window']]],
  ['Together', [['Enter', 'Chat'], ['F', 'Point something out'], ['H', 'High five'], ['4 5 6', 'Wave, dance or cheer'], ['V', 'See your own robot']]],
];
export const keys = () => `<div class="keys">${KEYS.map(([t, l]) => `<section><h3>${t}</h3>${l.map(([a, b]) => `<div><kbd>${a}</kbd><span>${b}</span></div>`).join('')}</section>`).join('')}</div>`;
