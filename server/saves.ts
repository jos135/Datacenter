import { closeSync, copyFileSync, existsSync, fsyncSync, mkdirSync, openSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DEF, PART } from '../shared/catalog.ts';
import { LEVELS } from '../shared/campaign.ts';
import { carryOn, newWorld } from '../shared/sim.ts';
import { goodTrays } from '../shared/trays.ts';
import type { World } from '../shared/types.ts';

const KEEP = 10;
export const slug = (name: string) => name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);

/** Accepts a save only if the game can run it. Missing newer fields get their defaults. */
export function readWorld(text: string): World {
  const raw = JSON.parse(text) as World;
  if (!raw || raw.v !== 1 || !Array.isArray(raw.machines) || !Array.isArray(raw.cables)) throw new Error('Not a save file of this game.');
  const w = { ...newWorld(String(raw.name)), ...raw }, ids = new Set(w.machines.map(m => m.id));
  if (!LEVELS[w.level - 1] || (!Number.isFinite(w.money) && w.level < 13)) throw new Error('The save file is damaged.');
  if (w.machines.some(m => !DEF[m.kind] || m.slots?.some(s => s && !PART[s]))) throw new Error('The save file uses unknown machines or parts.');
  w.cables = w.cables.filter(c => ids.has(c.a) && (c.b === null || ids.has(c.b)));
  w.trays = goodTrays(w.trays);
  return carryOn(w);
}

/** One JSON file per company, with older copies in a backups folder. */
export class Saves {
  dir: string;
  constructor(dir: string) { this.dir = dir; mkdirSync(join(dir, 'backups'), { recursive: true }); }
  private file(id: string) { return join(this.dir, `${id}.json`); }
  list() {
    return readdirSync(this.dir).filter(f => f.endsWith('.json')).flatMap(f => {
      const id = f.slice(0, -5);
      try { const w = this.load(id)!; return [{ id, name: w.name, level: w.level, hours: Math.round(w.clock / 360) / 10 }]; } catch { return []; }
    });
  }
  exists(id: string) { return existsSync(this.file(id)); }
  /** Falls back to the newest readable backup if the file is damaged. */
  load(id: string): World | null {
    if (!this.exists(id)) return null;
    try { return readWorld(readFileSync(this.file(id), 'utf8')); }
    catch (e) {
      for (const b of this.backups(id).reverse()) try { return readWorld(readFileSync(join(this.dir, 'backups', b), 'utf8')); } catch { /* try an older one */ }
      throw e;
    }
  }
  private backups(id: string) { return readdirSync(join(this.dir, 'backups')).filter(f => f.startsWith(`${id}.`) && /^\d+\.json$/.test(f.slice(id.length + 1))).sort(); }
  save(id: string, w: World) {
    const tmp = `${this.file(id)}.tmp`;
    // The new file is fully on the disk before it replaces the old one, so a power cut never leaves half a save.
    const f = openSync(tmp, 'w'); try { writeFileSync(f, JSON.stringify(w)); fsyncSync(f); } finally { closeSync(f); }
    renameSync(tmp, this.file(id));
  }
  backup(id: string) {
    if (!this.exists(id)) return;
    copyFileSync(this.file(id), join(this.dir, 'backups', `${id}.${Date.now()}.json`));
    for (const old of this.backups(id).slice(0, -KEEP)) rmSync(join(this.dir, 'backups', old));
  }
}
