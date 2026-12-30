import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GENRES } from '../shared/catalog.ts';
import { apply, Refused } from '../shared/commands.ts';
import { exampleWorld } from '../shared/example.ts';
import { CARD, CARDS, demand, labScore, labSeconds, modelBoost, modelPrice, SHELF, TYPES } from '../shared/lab.ts';
import { newWorld, tick } from '../shared/sim.ts';
import type { Command, Player, World } from '../shared/types.ts';
import { readWorld } from '../server/saves.ts';

const quiet = () => {}, player = (id = 'Ann'): Player => ({ id, name: id, color: '#ffffff', face: 0, x: 0, z: 0, yaw: 0, pitch: 0, coffee: 0 });
/** One running rack at level 2. */
function company(seed = 5) {
  const w = newWorld('Lab', seed), go = (c: Command, who = 'Ann') => apply(w, player(who), c, quiet);
  for (const [kind, x] of [['rack1', 0], ['gen1', 3], ['cool1', 1.5], ['net1', -1.5]] as const) go({ c: 'place', kind, x, z: -2.5, r: 0 });
  const [rack, ...rest] = w.machines; go({ c: 'fill', id: rack.id }); for (const [i, kind] of (['power', 'coolant', 'network'] as const).entries()) { go({ c: 'cstart', id: rest[i].id, kind }); go({ c: 'cplug', id: rack.id }); }
  w.level = 2; tick(w, 0.25, quiet); return { w, go, rack };
}
/** Trains one model. `pick` chooses an answer, or -1 to say nothing. Returns the seconds it took. */
function train(g: ReturnType<typeof company>, pick: (card: string) => number, who = ['Ann'], type = 'chat') {
  g.go({ c: 'labStart', type, size: 0, data: 'web' }); let s = 0, n = 0;
  for (; g.w.lab.run && s < 2000; s += 0.25) { const a = g.w.lab.run.ask; if (a) { const i = pick(a.card); if (i >= 0) g.go({ c: 'labPick', card: a.card, pick: i }, who[n++ % who.length]); } tick(g.w, 0.25, quiet); }
  assert.equal(g.w.lab.run, null); return s;
}
const best = (id: string) => { const o = CARD[id].options; return o.reduce((a, q, i) => ((q.p === undefined ? q.q : 0) > (o[a].p === undefined ? o[a].q : 0) ? i : a), 0); };
const worst = (id: string) => { const o = CARD[id].options; return o.reduce((a, q, i) => (q.q < o[a].q ? i : a), 0); };

test('good answers make a better model, and saying nothing is never the worst', () => {
  const score = (pick: (c: string) => number) => { let sum = 0; for (let s = 1; s <= 8; s++) { const g = company(s); train(g, pick); sum += g.w.lab.models[0].score; } return sum / 8; };
  const good = score(best), silent = score(() => -1), bad = score(worst);
  assert.ok(good > 82 && good <= 100, `good ${good}`); assert.ok(silent > 58 && silent < 70, `silent ${silent}`); assert.ok(bad < silent - 6, `bad ${bad}`);
});
test('every question has a clear best answer, and suits a type', () => {
  for (const c of CARDS) { assert.ok(c.options.length === 3 && Math.max(...c.options.map(o => o.q)) >= 5 && Math.min(...c.options.map(o => o.else?.q ?? o.q)) <= 1, c.id); for (const t of c.only ?? []) assert.ok(TYPES.some(q => q.id === t)); }
  for (const g of GENRES) assert.equal(TYPES.filter(t => t.fits.includes(g.id)).length, 1, g.id);
});
test('training takes time to steer, however many racks there are', () => {
  const w = exampleWorld(), s0 = w.clock; apply(w, player(), { c: 'labStart', type: 'chat', size: 0, data: 'web' }, quiet); while (w.lab.run && w.clock - s0 < 500) { if (w.lab.run.ask) w.lab.run.ask = null; tick(w, 0.25, quiet); }
  assert.ok(w.clock - s0 >= labSeconds(0) - 1 && w.clock - s0 < labSeconds(0) + 5); assert.equal(w.lab.models.length, 1);
});
test('a friend who answers or repairs helps the model', () => {
  const alone = company(3), both = company(3); train(alone, best); train(both, best, ['Ann', 'Bob']);
  assert.ok(both.w.lab.models[0].score > alone.w.lab.models[0].score); assert.ok(both.w.spirit > alone.w.spirit); assert.equal(both.w.crew.find(c => c.name === 'Bob')!.helped, 1);
  const g = company(4); g.go({ c: 'labStart', type: 'chat', size: 0, data: 'web' }); g.rack.fault = { type: 'card', step: 0, age: 0 }; for (let i = 0; i < 40; i++) tick(g.w, 0.25, quiet);
  assert.equal(g.w.lab.run!.done, 0); assert.ok(g.w.lab.run!.good < g.w.lab.run!.time / 2); const low = labScore(g.w.lab.run!); g.w.lab.run!.good = g.w.lab.run!.time; assert.ok(labScore(g.w.lab.run!) > low);
  for (let i = 0; i < 3; i++) apply(g.w, { ...player('Bob'), z: -1.5 }, { c: 'repair', id: g.rack.id }, quiet); assert.deepEqual(g.w.lab.run!.by, ['Ann', 'Bob']);
});
test('a model sells for less when the market is full, and recovers', () => {
  const { w, go } = company(), m = { id: 90, name: 'A', type: 'chat', size: 0, score: 70 }, base = modelPrice(w, m) / demand(w, 'chat'); w.lab.models = [m, { ...m, id: 91 }];
  const cash = w.money, price = modelPrice(w, m); go({ c: 'labSell', id: 90 }); assert.equal(w.money, cash + price); assert.ok(modelPrice(w, m) < price * 0.8); assert.throws(() => go({ c: 'labSell', id: 90 }), Refused);
  w.clock += 1200 * 4; assert.ok(modelPrice(w, m) > base * 0.98);
});
test('a model in a product brings income, once, and survives an update', () => {
  const { w, go } = company(); w.products.push({ id: 9, kind: 'app', genre: 'chat', audience: 0, price: 0, scope: 0, mix: [3, 6, 1], name: 'X', score: 80, review: '', peak: 100, age: 200, version: 1, income: 0 });
  const m = { id: 90, name: 'Parrot 1', type: 'chat', size: 0, score: 80 }, p = w.products[0]; w.lab.models = [m, { ...m, id: 91 }]; assert.ok(modelBoost(m, p).peak > modelBoost({ ...m, type: 'image' }, p).peak);
  go({ c: 'labUse', id: 90, product: 9 }); assert.equal(p.peak, 150); assert.equal(p.score, 90); assert.equal(p.age, 100); assert.equal(p.model, 'Parrot 1'); assert.throws(() => go({ c: 'labUse', id: 91, product: 9 }), Refused); assert.equal(w.lab.models.length, 1);
  go({ c: 'update', id: 9 }); w.projects[0].done = w.projects[0].work; tick(w, 0.25, quiet); assert.equal(p.version, 2); assert.equal(p.model, 'Parrot 1');
});
test('bad requests to the lab are refused and change nothing', () => {
  const { w, go } = company(); w.lab.models = Array.from({ length: SHELF - 1 }, (_, i) => ({ id: 80 + i, name: 'M', type: 'chat', size: 0, score: 50 })); const before = JSON.stringify(w);
  for (const c of [{ c: 'labStart', type: 'chat', size: 1, data: 'web' }, { c: 'labStart', type: '__proto__', size: 0, data: 'web' }, { c: 'labStart', type: 'chat', size: 0.5, data: 'web' }, { c: 'labStart', type: 'chat', size: '0', data: 'web' }, { c: 'labStart', type: 'chat', size: 0, data: 'x' }, { c: 'labStop' }, { c: 'labPick', card: 'slow', pick: 0 }, { c: 'labShare', share: 9 }, { c: 'labSell', id: 1 }, { c: 'labUse', id: 80, product: 1 }] as unknown as Command[]) assert.throws(() => go(c), Refused, JSON.stringify(c));
  assert.equal(JSON.stringify(w), before);
  go({ c: 'labStart', type: 'chat', size: 0, data: 'web' }); assert.throws(() => go({ c: 'labStart', type: 'chat', size: 0, data: 'web' }), /busy/); while (!w.lab.run!.ask) tick(w, 0.25, quiet); const card = w.lab.run!.ask!.card;
  for (const pick of [7, -1, 'x', 'length', null]) assert.throws(() => go({ c: 'labPick', card, pick } as unknown as Command), Refused); go({ c: 'labPick', card, pick: 0 }); assert.throws(() => go({ c: 'labPick', card, pick: 0 }), Refused);
  go({ c: 'labStop' }); assert.equal(w.lab.run, null); assert.equal(w.lab.models.length, SHELF - 1);
  w.lab.models.push(w.lab.models[0]); assert.throws(() => go({ c: 'labStart', type: 'chat', size: 0, data: 'web' }), /shelf/);
});
test('racks set to training help the lab first and the house model with the rest', () => {
  const w: World = exampleWorld(), was = w.model.done; tick(w, 1, quiet); const free = w.model.done - was; apply(w, player(), { c: 'labStart', type: 'chat', size: 5, data: 'web' }, quiet); const now = w.model.done; tick(w, 1, quiet);
  assert.ok(w.lab.run!.done > 0); assert.ok(w.model.done - now < free);
});
test('a save from before the lab still loads, with everything in it', () => {
  const old = JSON.parse(JSON.stringify(exampleWorld())), keep = JSON.stringify([old.machines, old.products, old.money, old.model]); delete old.lab; const w = readWorld(JSON.stringify(old));
  assert.equal(JSON.stringify([w.machines, w.products, w.money, w.model]), keep); apply(w, player(), { c: 'labStart', type: 'chat', size: 0, data: 'web' }, quiet); tick(w, 1, quiet);
  const again = readWorld(JSON.stringify(w)); assert.deepEqual(again.lab, JSON.parse(JSON.stringify(w.lab)));
});
test('models can be named and renamed', () => {
  const { w, go } = company(); go({ c: 'labStart', type: 'chat', size: 0, data: 'web', name: '  Our \n bot ' }); assert.equal(w.lab.run!.name, 'Our bot'); go({ c: 'labName', id: 0, name: 'x'.repeat(99) }, 'Bob'); assert.equal(w.lab.run!.name.length, 24); assert.deepEqual(w.lab.run!.by, ['Ann']);
  w.lab.models = [{ id: 80, name: 'M', type: 'chat', size: 0, score: 50 }]; go({ c: 'labName', id: 80, name: 'Steve' }); assert.equal(w.lab.models[0].name, 'Steve');
  for (const [id, name] of [[80, '  '], [81, 'A'], [-1, 'A']] as const) assert.throws(() => go({ c: 'labName', id, name }), Refused); w.level = 8; go({ c: 'labName', id: -1, name: 'Big Steve' }); assert.equal(readWorld(JSON.stringify(w)).model.name, 'Big Steve');
});
