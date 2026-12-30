// Takes screenshots of the built client. Run "npm run build" first.
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');

const views = {
  overview: [0.5, 1.9, 0.12, -0.1], racks: [-0.55, -0.35, -0.35, -0.12], team: [-0.6, 1.2, 0.75, -0.08],
  power: [1.0, 1.1, -0.95, -0.3], bench: [0.6, 0.6, 2.5, -0.1], panel: [0.15, -0.55, -0.12, -0.12],
};
const only = process.argv.slice(2);
mkdirSync('shots', { recursive: true });
const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('console', m => ['error', 'warning'].includes(m.type()) && console.log(m.type(), m.text().slice(0, 300)));
page.on('pageerror', e => console.log('pageerror', e.message));
await page.goto(pathToFileURL('dist/index.html').href);
for (const [name, v] of Object.entries(views)) {
  if (only.length && !only.includes(name)) continue;
  await page.evaluate(a => window.shot(...a), v);
  await page.waitForTimeout(6000);
  if (name === 'panel') { await page.keyboard.press('e'); await page.waitForTimeout(3000); }
  await page.screenshot({ path: `shots/${name}.png`, timeout: 120000 });
  if (name === 'panel') await page.keyboard.press('Escape');
}
console.log(await page.evaluate(() => JSON.stringify({ ...window.info().render, ...window.info().memory })));
await browser.close();
