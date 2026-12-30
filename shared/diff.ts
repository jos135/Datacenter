import type { World } from './types.ts';

const LISTS = ['machines', 'cables', 'trays', 'projects', 'products', 'helpers', 'crates', 'deals', 'regulars'] as const;
type ListKey = (typeof LISTS)[number];
/** Only what changed since the last message. Lists are compared item by item. */
export interface Patch { set?: Partial<World>; lists?: Partial<Record<ListKey, { put?: { id: number }[]; del?: number[] }>> }

export class Differ {
  private last = new Map<string, string>();
  private ids: Record<string, Set<number>> = {};
  patch(w: World): Patch | null {
    const out: Patch = {};
    for (const [k, v] of Object.entries(w)) {
      if ((LISTS as readonly string[]).includes(k)) continue;
      const j = JSON.stringify(v);
      if (this.last.get(k) !== j) { this.last.set(k, j); (out.set ??= {} as Partial<World>)[k as 'name'] = v; }
    }
    for (const k of LISTS) {
      const seen = new Set<number>(), put: { id: number }[] = [];
      for (const it of w[k]) {
        seen.add(it.id);
        const j = JSON.stringify(it), key = `${k}:${it.id}`;
        if (this.last.get(key) !== j) { this.last.set(key, j); put.push(it); }
      }
      const del = [...(this.ids[k] ?? [])].filter(id => !seen.has(id));
      for (const id of del) this.last.delete(`${k}:${id}`);
      this.ids[k] = seen;
      if (put.length || del.length) (out.lists ??= {})[k] = { ...(put.length && { put }), ...(del.length && { del }) };
    }
    return out.set || out.lists ? out : null;
  }
}

export function applyPatch(w: World, p: Patch) {
  Object.assign(w, p.set);
  for (const k of LISTS) {
    const l = p.lists?.[k]; if (!l) continue;
    const list = w[k] as { id: number }[], gone = new Set(l.del);
    if (gone.size) (w as unknown as Record<string, unknown>)[k] = list.filter(x => !gone.has(x.id));
    const now = w[k] as { id: number }[];
    for (const it of l.put ?? []) { const i = now.findIndex(x => x.id === it.id); if (i < 0) now.push(it); else now[i] = it; }
  }
}
