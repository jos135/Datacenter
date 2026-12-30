/** Below this the text gets too small to read, so from there on the panel scrolls. */
const MIN = 0.7, MAX = 1.25, STEP = 0.05;
let key = '', scale = 1, need = 0;
/** The next call works out the size again. */
export const refit = () => { key = ''; };
/** Scales a panel with the class "fit" up or down, so that everything in it is visible without scrolling. */
export function fit(panel: HTMLElement, id: number) {
  const sheet = panel.querySelector<HTMLElement>('.sheet.fit'); if (!sheet) return;
  const main = sheet.querySelector('main')!, space = innerHeight - 40, now = `${id} ${innerWidth} ${innerHeight}`;
  const set = (name: string, v: string) => panel.style.setProperty(name, v);
  // The height of everything in the panel at this scale. A narrow window gets more room when the scale goes down.
  const height = (z: number) => { set('--fit', z.toFixed(2)); return sheet.querySelector('header')!.offsetHeight + main.scrollHeight + 4; };
  if (key !== now) { key = now; need = 0; scale = Math.max(1, Math.min(MAX, Math.floor((innerWidth - 32) / 1200 / STEP) * STEP)); }
  set('--need', '0px'); main.style.overflow = 'hidden';
  // While a rack stays open it only shrinks, so that it does not jump when you pick another bay.
  let h = height(scale); while (h * scale > space && scale > MIN + 0.001) { scale = Math.max(MIN, scale - STEP); need = 0; h = height(scale); }
  need = Math.max(need, h); set('--need', `${need}px`); main.style.overflow = '';
}
