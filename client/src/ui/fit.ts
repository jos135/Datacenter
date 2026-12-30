/** Below this the text gets too small to read, so from there on a menu scrolls. */
const MIN = 0.7, MAX = 1.25, STEP = 0.05;
const step = (v: number) => Math.floor(v / STEP + 1e-6) * STEP;
/** The scale that suits the window, whatever is in the menu. */
const base = (width: number, height: number) => step(Math.max(0.8, Math.min(MAX, (innerWidth - 32) / width, (innerHeight - 40) / height)));
let key = '', scale = 1, tall = 0, long = false;
/** The next call works out the size again. */
export const refit = () => { key = ''; };
/** Scales the open panel, so that as much as possible is visible without scrolling. The header and tabs keep one size, so they stay under the mouse. */
export function fit(panel: HTMLElement, page: string) {
  const sheet = panel.querySelector<HTMLElement>('.sheet'); if (!sheet) return;
  const main = sheet.querySelector('main')!, frame = base(1200, 760), now = `${page} ${innerWidth} ${innerHeight}`;
  const set = (name: string, v: string) => panel.style.setProperty(name, v), over = () => main.scrollHeight / main.clientHeight, zoom = (z: number) => set('--fit', (scale = z).toFixed(3));
  if (key !== now) { key = now; tall = 0; long = false; set('--tall', '0px'); set('--frame', frame.toFixed(2)); zoom(1); }
  if (long) return;
  // While a page stays open it only shrinks, so that it does not jump at every change.
  const min = MIN / frame, top = main.scrollTop; main.style.overflow = 'hidden';
  while (main.scrollHeight > main.clientHeight + 1 && scale > min + 0.001) zoom(Math.max(min, scale - STEP));
  // A long list scrolls anyway, so keep that easy to read.
  if (over() > 1.6) { long = true; zoom(1); }
  tall = Math.max(tall, sheet.offsetHeight); set('--tall', `${tall}px`); main.style.overflow = ''; main.scrollTop = top;
}
/** The same for the main menu. */
export function fitStart(el: HTMLElement) {
  let z = base(1000, 760); const set = () => el.style.setProperty('--fit', z.toFixed(3)); set();
  while (el.scrollHeight > el.clientHeight + 1 && z > MIN + 0.001) { z = Math.max(MIN, z - STEP); set(); }
}
