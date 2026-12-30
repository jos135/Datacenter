import { randomInt } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { networkInterfaces } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { start } from './app.ts';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), configFile = join(root, 'config.json'), page = join(root, 'dist', 'index.html');
if (!existsSync(page)) { console.error('The game is not built yet. Run: npm run build'); process.exit(1); }

/** Settings live in config.json, which is made on the first start. */
interface Config { port: number; host: string; inviteCode: string; saves: string }
const letters = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
let config: Config = { port: 3000, host: '0.0.0.0', inviteCode: Array.from({ length: 8 }, () => letters[randomInt(letters.length)]).join(''), saves: 'saves' };
if (existsSync(configFile)) config = { ...config, ...JSON.parse(readFileSync(configFile, 'utf8')) };
else writeFileSync(configFile, JSON.stringify(config, null, 2) + '\n');

if (config.inviteCode.trim().length < 8) console.warn('\n  Warning: the invite code is short. Use at least 8 characters, so that nobody can guess it.');
const saves = resolve(root, config.saves), game = start(config.port, config.host, { page, saves, code: config.inviteCode });
game.http.on('error', e => { console.error((e as NodeJS.ErrnoException).code === 'EADDRINUSE' ? `Port ${config.port} is already in use. Is the game running already?` : e); process.exit(1); });
game.http.on('listening', () => {
  const lan = Object.values(networkInterfaces()).flat().filter(a => a && a.family === 'IPv4' && !a.internal).map(a => `http://${a!.address}:${config.port}`);
  console.log(`\n  Garage to Gigawatt is running.\n\n  On this PC:   http://localhost:${config.port}\n  At home:      ${lan.join('  ') || '-'}\n  Invite code:  ${config.inviteCode}\n  Saves:        ${saves}\n\n  Close with Ctrl+C. Everything is saved first.\n`);
});
let closing = false;
const quit = async () => { if (closing) return; closing = true; await game.stop(); console.log('Saved. Goodbye.'); process.exit(0); };
for (const s of ['SIGINT', 'SIGTERM', 'SIGHUP', 'SIGBREAK'] as const) process.on(s, () => void quit());
