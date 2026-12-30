import { store } from '../net';
import { aiDemand, BAYS, CORE, DEF, DEFS, FAULTS, GENRE, GENRES, KINDS, modelWork, MODES, nextUp, PART, PART_TYPE_NAME, PARTS, PLACES, PRICES, productSlots, projectSlots, RATE, ROLES, SCOPES } from '../../../shared/catalog.ts';
import { MIND, PER_PLANE, PLANES, ROCKETS, SAT, SWARM } from '../../../shared/orbit.ts';
import { planUpgrades } from '../../../shared/upgrade.ts';
import { LEVELS } from '../../../shared/campaign.ts';
import { spiritBoost } from '../../../shared/crew.ts';
import { COPIED, dealGoal, dealText, rank, RIVALS, VIRAL } from '../../../shared/market.ts';
import { costOf, names, partCost, saleValue, upgradeCost } from '../../../shared/commands.ts';
import { knows, PERKS, perkChoice, TOPICS } from '../../../shared/research.ts';
import { productName } from '../../../shared/names.ts';
import { projectSpeed, rackSpec, updateDue } from '../../../shared/sim.ts';
import type { CrewStat, Kind, Machine, Plan, Product, World } from '../../../shared/types.ts';
import { big, cash, clock, esc, game, me } from '../game';
import { logo } from './logo';
import { musicOn } from '../music';
import { HATS } from '../../../shared/style.ts';
import { muted } from '../sound';
import { View } from '../view';

/** What the player is choosing in the open panel. */
export const choice = {
  guide: store.get('g2g-guide') !== '0', tab: 'goals', shop: 'Racks', bay: 0, sell: 0, cancel: 0,
  /** The player typed this name, so keep it when the genre changes. */
  typed: false,
  plan: { kind: 'game', genre: 'farm', audience: 1, price: 1, scope: 0, mix: [4, 3, 3], name: '' } as Plan,
};
export const act = (name: string, label: string, a: unknown = '', cls = '', off = false) => `<button data-do="${name}" data-a="${esc(typeof a === 'string' ? a : JSON.stringify(a))}" class="${cls}"${off ? ' disabled' : ''}>${label}</button>`;
const send = (c: object, label: string, cls = '', off = false) => act('cmd', label, c, cls, off);
const head = (title: string, w: World) => `<header><h2>${title}</h2><span class="cash">${cash(w.money)}</span>${act('close', 'Close')}</header>`;
const bar = (v: number, color = '') => `<div class="bar"><i style="width:${Math.max(0, Math.min(100, v * 100)).toFixed(1)}%${color && `;background:${color}`}"></i></div>`;
/** Suggests a new name, unless the player typed one. */
export const rename = () => { choice.plan.name = productName(choice.plan.genre, game.world ? names(game.world) : [], Math.random); choice.typed = false; choice.plan.logo = Math.floor(Math.random() * 1000); };
export const newLogo = () => { choice.plan.logo = ((choice.plan.logo ?? 0) + 1 + Math.floor(Math.random() * 400)) % 1000; };
/** The bar that shows when a live product is ready for an update, or how far its update is. */
export function updateBar(w: World, p: Product) {
  const u = w.projects.find(q => q.target === p.id), d = updateDue(w, p);
  if (u) return { v: u.done / u.work, text: `Updating, ${Math.floor(u.done / u.work * 100)}%`, color: 'var(--green)', ready: false };
  return d.v >= 1 ? { v: 1, text: 'Update now', color: 'var(--amber)', ready: true } : { v: d.v, text: `Update in ${clock(d.left)}`, color: 'var(--amber)', ready: false };
}
const fact = (label: string, value: string, note = '') => `<div><small>${label}</small><b>${value}</b>${note && `<small>${note}</small>`}</div>`;

export function shop(w: World) {
  const groups = [...new Set(DEFS.filter(d => d.level <= w.level + 3).map(d => d.group))];
  const card = (d: (typeof DEFS)[number]) => {
    const lock = d.level > w.level, price = costOf(w, d.id), poor = w.money < price;
    return `<div class="item ${lock ? 'lock' : ''}"><strong>${d.name}</strong><span>${d.about}</span><footer><span class="${poor && !lock ? 'err' : 'cash'}">${cash(price)}</span>${lock ? `<small>Level ${d.level}</small>` : act('place', 'Place', d.id, 'main', poor)}</footer></div>`;
  }, list = DEFS.filter(d => d.group === choice.shop && d.level <= w.level + 3), heads: Record<string, string> = { source: 'Supply', mix: 'Combiners: many lines into one', hub: 'Splitters: one line into many' };
  const items = [undefined, ...Object.keys(heads)].map(k => { const part = list.filter(d => (k ? d.role === k : !heads[d.role])); return part.length ? `${k ? `<h3>${heads[k]}</h3>` : ''}<div class="grid">${part.map(card).join('')}</div>` : ''; }).join('');
  return `<div class="card sheet slim">${head('Shop', w)}<div class="tabs">${groups.map(g => act('shop', g, g, g === choice.shop ? 'on' : '')).join('')}</div><main>${items}</main></div>`;
}

const need: Record<string, string> = { 'No power': 'Run a power cable (C) to a generator or power strip.', 'No cooling': 'Run a coolant hose (C) to a chiller or manifold.', 'No network': 'Run a network cable (C) to a modem or switch.', 'Low power': 'The generators give less than the racks use. Add one and join them with a combiner, or the fuse will blow.', 'Too hot': 'The chillers cool less than the racks heat. Add one and join them with a combiner.', 'Slow network': 'The modem serves more racks than it can handle. Add one.' };
export function machine(w: World, id: number) {
  const m = w.machines.find(q => q.id === id); if (!m) return '';
  const d = DEF[m.kind], sell = m.kind === 'core' || m.kind === 'pad' ? '' : choice.sell === m.id ? send({ c: 'sell', id }, `Really sell for ${cash(saleValue(m))}`, 'warn') : act('sell', `Sell for ${cash(saleValue(m))}`, id);
  const up = nextUp(m.kind), price = up ? upgradeCost(w, m) : 0;
  const foot = `${up && up.level <= w.level + 3 ? `<div class="row" style="margin-top:16px"><div><strong>Upgrade to ${up.name.toLowerCase()}</strong><br><small>${up.about} It keeps its place${m.slots ? ', parts' : ''} and cables.</small></div>${up.level > w.level ? `<small>Level ${up.level}</small>` : send({ c: 'upgrade', id }, cash(price), 'main', w.money < price)}</div>` : ''}<div class="pick" style="margin-top:16px">${act('move', 'Move', id)}${sell}</div>`;
  if (m.slots) return rackPanel(w, m, `<div class="pick" style="margin-top:16px">${act('move', 'Move', id)}${sell}</div>`, foot.slice(0, foot.lastIndexOf('<div class="pick"')));
  const s = m.s, unit = d.feeds === 'network' ? 'racks' : 'kW';
  let body = `<p>${d.about}</p>`;
  if (m.fault) body += `<p class="note">${FAULTS[m.fault.type].name}. Close this and hold E to repair it.</p>`;
  if (d.feeds && s) body += `<div class="facts" style="margin-top:12px">${fact('In use on this line', `${Math.round(s.load * s.cap * 10) / 10} ${unit}`)}${fact('Available on this line', `${s.cap} ${unit}`)}${fact('Sockets in use', `${w.cables.filter(c => c.a === id || c.b === id).length} of ${d.ports}`)}</div>${bar(s.load, s.load > 1 ? '#ff7a6e' : '')}`;
  if (d.ins) { const joined = w.cables.filter(c => c.a === id || c.b === id).map(c => w.machines.find(q => q.id === (c.a === id ? c.b : c.a))).filter(q => q && DEF[q.kind].role === 'source'); body += `<h3>Joined here</h3>${joined.map(q => `<div class="row"><div>${DEF[q!.kind].name}</div><small>${q!.fault ? 'Broken' : `${DEF[q!.kind].capacity} ${unit}, ${Math.round(d.bonus! * 100)}% extra`}</small></div>`).join('') || `<p>Nothing yet. Pull a cable (C) from ${{ power: 'a generator', coolant: 'a chiller', network: 'a modem' }[d.feeds!]} to this machine.</p>`}`; }
  if (d.role === 'desk') body += m.worker ? `<div class="row" style="margin-top:12px"><div><strong>${m.worker.name}</strong><br><small>${ROLES[m.worker.role].name}. ${ROLES[m.worker.role].about}</small></div>${send({ c: 'fire', id }, 'Let go')}</div>`
    : `<h3>Hire someone</h3>${(['technician', 'developer', 'marketer'] as const).map(r => `<div class="row"><div><strong>${ROLES[r].name}</strong><br><small>${ROLES[r].about} ${cash(ROLES[r].wage * (1 + w.location * 1.5))} a minute.</small></div>${send({ c: 'hire', id, role: r }, `Hire for ${cash(ROLES[r].fee)}`, 'main', w.money < ROLES[r].fee)}</div>`).join('')}`;
  if (m.kind === 'core') body += `<p style="margin:12px 0">${w.core.stage} of ${CORE.length} stages complete.</p>${act('tab', 'Open the Mission Board', 'core', 'main')}`;
  return `<div class="card sheet slim">${head(d.name, w)}<main>${body}${foot}</main></div>`;
}
/** What the upgrade button would do, in words. */
function upgradeRow(w: World, list: Machine[], label: string, id?: number) {
  const p = planUpgrades(w, list), supply = (k: string) => w.machines.reduce((s, m) => s + (DEF[m.kind].role === 'source' && DEF[m.kind].feeds === k ? DEF[m.kind].capacity! : 0), 0), use = w.machines.reduce((s, m) => s + (m.s?.kw ?? 0), 0) + p.kw, short = [['power', 'power'], ['coolant', 'cooling']].filter(([k]) => use > supply(k)).map(q => q[1]).join(' and ');
  return `<div class="row"><div><strong>${label}</strong><br><small>${p.changes.length ? `${big(p.gain)} more compute, uses ${p.kw.toFixed(1)} kW more. Better frames and parts, and all cables stay.` : 'Nothing better that you can afford now.'}</small></div>${send(id === undefined ? { c: 'improve' } : { c: 'improve', id }, p.changes.length ? `Upgrade for ${cash(p.cost)}` : 'Upgrade', 'main', !p.changes.length)}</div>${short && p.changes.length ? `<p class="note">You will need more ${short} after this.</p>` : ''}`;
}
function rackPanel(w: World, m: Machine, foot: string, frame: string) {
  const spec = rackSpec(m), state = View.state(m), n = w.machines.filter(q => q.slots).indexOf(m) + 1, slot = choice.bay, type = BAYS[slot], cur = m.slots![slot] ? PART[m.slots![slot]!] : null;
  const list = PARTS.filter(p => p.type === type && p.level <= w.level + 2).map(p => {
    const mine = cur?.id === p.id, price = partCost(w, p.price) - (cur ? Math.floor(cur.price * 0.6) : 0), what = p.cu ? `${p.cu} compute, ${p.watts} W` : p.supply ? `Supplies ${p.supply / 1000} kW` : p.mult === 1 ? `Needed to run, ${p.watts} W` : `${Math.round((p.mult! - 1) * 100)}% more output, ${p.watts} W`;
    return `<div class="row"><div><strong>${p.name}</strong><br><small>${what}</small></div>${p.level > w.level ? `<small>Level ${p.level}</small>` : mine ? '<small>Fitted</small>' : send({ c: 'part', id: m.id, slot, part: p.id }, price >= 0 ? cash(price) : `Get ${cash(-price)}`, 'main', w.money < price)}</div>`;
  }).join('');
  const bays = m.slots!.map((s, i) => `<button data-do="bay" data-a="${i}" class="${i === slot ? 'on' : ''}" style="display:flex;justify-content:space-between;gap:8px;width:100%;margin-bottom:5px;text-align:left"><span>${PART_TYPE_NAME[BAYS[i]]}</span><small>${s ? PART[s].name : 'Empty'}</small></button>`).join('');
  const modes = MODES.filter(q => q.level <= w.level);
  return `<div class="card sheet">${head(`Rack ${String(n).padStart(2, '0')}`, w)}<main>
  <div class="facts">${fact('Output', `${big(m.s?.out ?? 0)} cu`, `of ${big(spec.out)} possible`)}${fact('Uses', `${(spec.watts / 1000).toFixed(1)} kW`)}${fact('Status', m.fault ? 'Broken' : state || 'Running')}</div>
  ${m.fault ? `<p class="note">${FAULTS[m.fault.type].name}. Close this and hold E to repair it.</p>` : spec.missing ? `<p class="note">This rack still needs ${spec.missing}.</p>` : state ? `<p class="note">${need[state] ?? state}</p>` : ''}
  <h3>Upgrade</h3>${upgradeRow(w, [m], 'Best parts and frame', m.id)}${frame}
  ${modes.length > 1 ? `<h3>Job</h3><div class="pick">${modes.map(q => send({ c: 'mode', id: m.id, mode: q.id }, q.name, m.mode === q.id ? 'on' : '')).join('')}</div>` : ''}
  <div class="two"><section><h3>Bays</h3>${bays}${send({ c: 'fill', id: m.id }, 'Fill empty bays for me', 'main', m.slots!.every(Boolean))}</section>
  <section><h3>${PART_TYPE_NAME[type]}</h3>${list}${cur ? send({ c: 'part', id: m.id, slot, part: null }, `Take out for ${cash(Math.floor(cur.price * 0.6))}`) : ''}</section></div>${foot}</main></div>`;
}

export const goalList = (w: World) => LEVELS[w.level - 1].goals.map(g => { const v = Math.min(g.target, g.value(w)), done = v >= g.target, f = (n: number) => (g.money ? cash(n) : big(Math.floor(n))); return `<div class="goal ${done ? 'done' : ''}"><span>${done ? 'Done' : g.target > 1 ? `${f(v)} / ${f(g.target)}` : ''}</span>${g.text}${done ? '' : `<small>${g.hint}</small>${g.target > 1 ? bar(v / g.target) : ''}`}</div>`; }).join('');

const tabs: [string, string, number][] = [['goals', 'Campaign', 1], ['products', 'Products', 1], ['racks', 'Racks', 1], ['market', 'Market', 2], ['ideas', 'Research', 2], ['team', 'Team', 1], ['places', 'Expand', 3], ['business', 'Business', 5], ['ai', 'AI lab', 8], ['core', 'Gigawatt Core', 12], ['sky', 'Satellites', 13]];
export function board(w: World) {
  if (!tabs.some(t => t[0] === choice.tab && t[2] <= w.level)) choice.tab = 'goals';
  const body = { goals, products, racks, market, ideas, team, places, business, ai, core, sky }[choice.tab]!(w);
  return `<div class="card sheet">${head('Mission Board', w)}<div class="tabs">${tabs.filter(t => t[2] <= w.level).map(t => act('tab', t[1], t[0], t[0] === choice.tab ? 'on' : '')).join('')}</div><main>${body}</main></div>`;
}
function goals(w: World) {
  const l = LEVELS[w.level - 1];
  return `<div class="two"><section><h2>${w.finished ? 'You did it' : `Level ${w.level}: ${l.name}`}</h2><p style="margin:6px 0 12px">${w.finished ? 'The campaign is complete. Keep building for as long as you like.' : l.story}</p>${w.finished ? '' : `${goalList(w)}${l.reward ? `<p style="margin-top:12px">Reward: <span class="cash">${cash(l.reward)}</span></p>` : ''}`}
  <div class="facts" style="margin-top:16px">${fact('Income', `${cash(w.income)}`, 'a minute')}${fact('Costs', cash(w.costs), 'power and wages a minute')}${fact('Earned', cash(w.earned), 'in total')}</div></section>
  <section><ul class="levels">${LEVELS.map((q, i) => { const n = i + 1, first = !i || LEVELS[i - 1].chapter !== q.chapter; return `${first ? `<h3>${q.chapter}</h3>` : ''}<li class="${n > w.level ? 'later' : ''}"><b class="ring" style="width:26px;height:26px;border-width:2px;font-size:13px">${n}</b><span>${q.name}<br><small>${n < w.level || w.finished ? 'Complete' : n === w.level ? 'Now' : ''}</small></span></li>`; }).join('')}</ul></section></div>`;
}
function products(w: World) {
  if (!choice.plan.name && !choice.typed) rename();
  const p = choice.plan, k = KINDS[p.kind], g = GENRE[p.genre], known = w.known[p.genre], left = 10 - p.mix[0] - p.mix[1] - p.mix[2], pool = w.machines.filter(m => m.slots && (m.mode ?? 'build') === 'build').reduce((s, m) => s + (m.s?.out ?? 0), 0) * projectSpeed(w);
  const share = pool / Math.max(1, w.projects.length + 1), news = w.projects.filter(q => q.type === 'new').length, full = w.projects.length >= projectSlots(w.level), many = w.products.length + news >= productSlots(w.level);
  const pickers = (label: string, list: string[], field: string, now: number) => `<h3>${label}</h3><div class="pick">${list.map((t, i) => act('plan', t, { [field]: i }, i === now ? 'on' : '')).join('')}</div>`;
  const dev = w.projects.map(q => `<div class="row">${['core', 'sat', 'mind'].includes(q.type) ? '' : logo(q.genre, q.logo, 36)}<div><strong>${esc(q.name)}</strong> <small>${q.type === 'update' ? 'Update' : q.type === 'core' ? 'Core stage' : q.type === 'sat' || q.type === 'mind' ? 'Satellites' : `${KINDS[q.kind].name}, ${GENRE[q.genre].name}`}</small>${bar(q.done / q.work)}</div>${q.type === 'core' ? '' : act('cancel', choice.cancel === q.id ? 'Really stop' : 'Stop', q.id, choice.cancel === q.id ? 'warn' : '')}</div>`).join('');
  const live = [...w.products].sort((a, b) => b.income - a.income).map(q => { const u = updateBar(w, q); return `<div class="row live">${act('open', logo(q.genre, q.logo), `product:${q.id}`, 'plain')}<div><strong>${esc(q.name)}</strong> <small>v${q.version}, ${GENRE[q.genre].name}, score ${q.score}. ${esc(q.review)}</small>${q.viral ? `<b class="chip hot">Viral: ${VIRAL}x for ${clock(q.viral)}</b>` : ''}${q.copy ? `<b class="chip bad">Copied by ${RIVALS[q.copy.by].name}: ${Math.round((1 - COPIED) * 100)}% less. Update it!</b>` : ''}</div><span class="num">${cash(q.income)}/min</span>${send({ c: 'update', id: q.id }, 'Update', u.ready ? 'main' : '', full || w.projects.some(x => x.target === q.id))}${act('retire', choice.cancel === q.id ? 'Really retire' : 'Retire', q.id, choice.cancel === q.id ? 'warn' : '')}<div class="due ${u.ready ? 'ready' : ''}">${bar(u.v, u.color)}<small>${u.text}</small></div></div>`; }).join('');
  return `<div class="two"><section><h2>Plan a product</h2>
  <p class="note">Trend: <b>${GENRE[w.trend.genre].name}</b> (${KINDS[w.trend.kind].name}) earns 50% more for ${clock(w.trend.left)}.</p>
  <div class="pick">${(Object.keys(KINDS) as Kind[]).map(q => act('kind', KINDS[q].name, q, q === p.kind ? 'on' : '')).join('')}</div>
  <h3>Genre</h3><div class="pick">${GENRES.filter(q => q.kind === p.kind).map(q => act('plan', q.name, { genre: q.id }, q.id === p.genre ? 'on' : '')).join('')}</div>
  ${known?.mix || known?.audience ? `<p class="note">Your notes: ${[known.mix ? k.sliders.map((s, i) => `${s} ${g.mix[i]}`).join(', ') : '', known.audience ? `for ${k.audiences[g.audience].toLowerCase()}` : ''].filter(Boolean).join('; ')}.</p>` : ''}
  <h3>Divide 10 points${left ? `, ${left} left` : ''}</h3>${k.sliders.map((s, i) => `<div class="slide"><span>${s}</span>${act('mix', '−', { i, d: -1 }, '', !p.mix[i])}${bar(p.mix[i] / 10)}${act('mix', '+', { i, d: 1 }, '', !left)}<b>${p.mix[i]}</b></div>`).join('')}
  ${pickers('Audience', k.audiences, 'audience', p.audience)}${pickers('Price', PRICES, 'price', p.price)}
  <h3>Size</h3><div class="pick">${SCOPES.map((s, i) => act('plan', s.level > w.level ? `${s.name} (level ${s.level})` : s.name, { scope: i }, i === p.scope ? 'on' : '', s.level > w.level)).join('')}</div>
  <h3>Name and logo</h3><div class="name">${logo(p.genre, p.logo)}<input id="pname" maxlength="24" placeholder="Leave empty for a surprise" value="${esc(p.name)}" aria-label="Product name">${act('rename', 'New name')}${act('newLogo', 'New logo')}</div>
  <p style="margin:12px 0">${big(SCOPES[p.scope].work)} work, about ${pool ? clock(Math.max(45 + p.scope * 25, SCOPES[p.scope].work / share)) : 'forever: no rack is running'}.</p>
  ${act('develop', full ? 'All development slots are in use' : many ? 'Retire a product first' : left ? 'Divide all points first' : 'Start development', '', 'main', full || many || left !== 0)}</section>
  <section><h2>In development</h2><small>${w.projects.length} of ${projectSlots(w.level)} slots</small><div style="margin-top:8px">${dev || '<p>Nothing yet.</p>'}</div>
  <h2 style="margin-top:18px">Live</h2><small>${w.products.length} of ${productSlots(w.level)} products. Income fades with time. A full bar means half of it is gone: update to bring customers back.</small><div style="margin-top:8px">${live || '<p>Your first launch will show up here.</p>'}</div></section></div>`;
}
function racks(w: World) {
  const all = w.machines.filter(m => m.slots), modes = MODES.filter(q => q.level <= w.level);
  return `<div class="facts">${fact('Compute', `${big(w.compute)} cu`)}${fact('Running', `${all.filter(m => m.s?.on).length} of ${all.length}`)}${fact('Power used', `${big(all.reduce((s, m) => s + (m.s?.kw ?? 0), 0))} kW`)}</div>
  ${all.length ? upgradeRow(w, all, 'Upgrade all racks') : ''}
  ${modes.length > 1 ? `<h3>Set all racks to</h3><div class="pick" style="margin-bottom:12px">${modes.map(q => send({ c: 'modeAll', mode: q.id }, q.name)).join('')}</div>` : ''}
  ${all.map((m, i) => `<div class="row"><div><strong>Rack ${String(i + 1).padStart(2, '0')}</strong> <small>${m.fault ? 'Broken' : View.state(m) || 'Running'}</small></div><span class="num">${big(m.s?.out ?? 0)} cu</span>${modes.length > 1 ? modes.map(q => send({ c: 'mode', id: m.id, mode: q.id }, q.name, m.mode === q.id ? 'on' : '')).join('') : ''}${act('open', 'Open', `machine:${m.id}`)}</div>`).join('') || '<p>No racks yet. Press B to open the shop.</p>'}`;
}
/** A friendly title for what somebody does most. */
export function title(s: CrewStat) {
  const best = ([['repairs', 'Fixer'], ['cables', 'Cable wizard'], ['carried', 'Strong arm'], ['crises', 'Calm in a storm'], ['helped', 'Best friend']] as const).reduce((a, b) => (s[b[0]] > s[a[0]] ? b : a));
  return s[best[0]] > 1 ? best[1] : 'New here';
}
function team(w: World) {
  const list = [...w.crew].sort((a, b) => b.helped - a.helped || b.cables - a.cables);
  return `<h2>Team spirit</h2><p style="margin:4px 0 10px">Everything you do together raises it. It fades slowly. Development now goes ${Math.round((spiritBoost(w) - 1) * 100)}% faster.</p>${bar(w.spirit / 100, 'var(--pink)')}
  <div class="grid" style="margin:14px 0 20px">${[['Carry a crate together', 'Order a rack or big machine with T for 15% off.'], ['Repair together', 'Both hold E on the same machine.'], ['Finish a friend\'s cable', 'Put a cable down with X, a friend picks it up with C.'], ['Solve a small crisis', 'Split up. Nothing breaks if you are too late.'], ['High five', 'Press H next to a friend.']].map(([a, b]) => `<div class="item"><strong>${a}</strong><span>${b}</span></div>`).join('')}</div>
  <div class="pick" style="margin-bottom:16px">${act('open', 'Open the wardrobe', 'wardrobe')}</div><h2>Who did what</h2>${list.map(s => `<div class="row"><div><strong>${esc(s.name)}</strong> <small>${title(s)}</small></div><small>${s.cables} cables</small><small>${s.repairs} repairs</small><small>${s.carried} crates</small><small>${s.crises} crisis jobs</small><small>${s.helped} times together</small></div>`).join('') || '<p>Lay a cable or repair something to appear here.</p>'}`;
}
const ideaCard = (w: World, q: (typeof TOPICS)[number]) => { const done = knows(w, q.id), need = q.needs && !knows(w, q.needs), low = w.level < q.level; return `<div class="item ${done ? 'known' : need || low ? 'lock' : ''}"><strong>${q.name}</strong><span>${q.about}</span><footer>${done ? '<small>Studied</small>' : low ? `<small>Level ${q.level}</small>` : need ? `<small>After ${TOPICS.find(t => t.id === q.needs)!.name}</small>` : `<span class="num">${q.cost} ideas</span>${send({ c: 'study', id: q.id }, 'Study', 'main', w.research.points < q.cost)}`}</footer></div>`; };
function ideas(w: World) {
  const at = perkChoice(w);
  return `${at >= 0 ? `<h2>Who are you? Choose one</h2><p style="margin:4px 0 10px">Every location shapes the company once. You can't change it later.</p><div class="grid perks">${PERKS.filter(q => q.place === at).map(q => `<div class="item"><strong>${q.name}</strong><span>${q.about}</span><footer><small>${PLACES[at].name}</small>${send({ c: 'perk', id: q.id }, 'Choose', 'main')}</footer></div>`).join('')}</div>` : ''}
  <h2 style="margin-top:14px">Research <span class="num">${w.research.points} ideas</span></h2><p style="margin:4px 0 10px">Ideas come from launches, big customers and solving crises. Better and larger products give more.</p>
  <div class="tree">${['Hardware', 'Products', 'Team'].map(b => `<section><h3>${b}</h3>${TOPICS.filter(q => q.branch === b).map(q => ideaCard(w, q)).join('')}</section>`).join('')}</div>
  ${w.perks.length ? `<h2 style="margin-top:18px">Your company</h2><div class="grid" style="margin-top:8px">${w.perks.map(id => PERKS.find(q => q.id === id)!).map(q => `<div class="item known"><strong>${q.name}</strong><span>${q.about}</span></div>`).join('')}</div>` : ''}`;
}
const PRAISE = ['I told my whole street about this.', 'My cat walked over the keyboard and gave it five stars. I agree.', 'Finally something that just works.', 'I missed my bus because of this. Worth it.', 'Better than the last three I tried.'];
const MEH = ['It is fine. My expectations were low.', 'Does what it says, most of the time.', 'Good idea, needs some love.', 'I keep opening it and closing it again.'];
const GRUMBLE = ['My toaster has better software.', 'I asked for my money back. It was free.', 'Bold choice to release this.', 'The logo is nice.'];
const FANS = ['Mira', 'Otto', 'Juno', 'Sef', 'Ada', 'Bram', 'Lin', 'Pim', 'Noor', 'Teo'];
/** The store page of a live product. */
export function storePage(w: World, id: number) {
  const q = w.products.find(p => p.id === id); if (!q) return '';
  const g = GENRE[q.genre], k = KINDS[q.kind], u = updateBar(w, q), stars = Math.max(1, Math.min(5, Math.round(q.score / 20 * 2) / 2)), words = q.score >= 80 ? PRAISE : q.score >= 55 ? MEH : GRUMBLE;
  const pts = Array.from({ length: 31 }, (_, i) => `${i * 10},${(8 + (1 - 0.5 ** (i / 10)) * 80).toFixed(1)}`).join(' '), users = Math.round(q.income * (q.price === 0 ? 9 : q.price === 1 ? 5 : 3) + q.score);
  return `<div class="card sheet">${head('Store page', w)}<main><div class="store">${logo(q.genre, q.logo, 112)}<div><h1>${esc(q.name)}</h1><p>${k.name}, ${g.name.toLowerCase()}. Made by ${esc(w.name)} for ${k.audiences[q.audience].toLowerCase()}.</p><p class="stars" aria-label="${stars} of 5 stars">${'★'.repeat(Math.floor(stars))}${stars % 1 ? '⯨' : ''}<i>${'★'.repeat(5 - Math.ceil(stars))}</i> <b>${stars}</b></p>${q.viral ? `<b class="chip hot">Everybody is talking about this</b>` : ''}${q.copy ? `<b class="chip bad">${RIVALS[q.copy.by].name} made a copy</b>` : ''}</div></div>
  <div class="facts" style="margin-top:14px">${fact('Users now', big(users))}${fact('Income', cash(q.income), 'a minute')}${fact('Score', String(q.score))}${fact('Version', `${q.version}.0`)}</div>
  <div class="two"><section><h3>Income without an update</h3><svg viewBox="0 0 300 92" style="width:100%;height:110px" preserveAspectRatio="none" role="img" aria-label="Income halves each time the update bar fills"><polyline points="${pts}" fill="none" stroke="#ffb13d" stroke-width="2" vector-effect="non-scaling-stroke"/></svg><div class="due ${u.ready ? 'ready' : ''}">${bar(u.v, u.color)}<small>${u.text}</small></div><div class="pick" style="margin-top:12px">${send({ c: 'update', id }, 'Make an update', 'main', w.projects.some(x => x.target === id) || w.projects.length >= projectSlots(w.level))}${act('tab', 'All products', 'products')}</div></section>
  <section><h3>Reviews</h3><p class="note"><b>The Daily Byte, ${q.score} of 100:</b> ${esc(q.review)}</p>${[0, 1, 2].map(i => `<p class="news"><b>${FANS[(id * 3 + i * 7) % FANS.length]}</b> ${words[(id + i) % words.length]}</p>`).join('')}</section></div></main></div>`;
}
export const dealBar = (d: World['deals'][number]) => bar(Math.min(1, d.done / dealGoal(d)), 'var(--green)');
function market(w: World) {
  const offers = w.deals.filter(d => !d.on), jobs = w.deals.filter(d => d.on), busy = jobs.length >= 2, me = rank(w);
  const all = [...w.rivals.map((r, i) => ({ name: RIVALS[i].name, about: RIVALS[i].about, income: r.income, us: false })), { name: esc(w.name), about: 'That is you.', income: w.income, us: true }].sort((a, b) => b.income - a.income);
  return `<div class="two"><section><h2>Big customers</h2><small>Say yes to at most two jobs at once. If you are too late, it costs nothing.</small><div style="margin-top:8px">
  ${jobs.map(d => `<div class="row"><div><strong>${esc(d.client)}</strong> <small>${dealText(d)}</small>${dealBar(d)}</div><span class="num">${cash(d.reward)}</span><small>${clock(d.left)}</small></div>`).join('')}
  ${offers.map(d => `<div class="row"><div><strong>${esc(d.client)}</strong> <small>${dealText(d)}. The offer ends in ${clock(d.left)}.</small></div><span class="num">${cash(d.reward)}</span>${send({ c: 'accept', id: d.id }, 'Accept', 'main', busy)}${send({ c: 'refuse', id: d.id }, 'No thanks')}</div>`).join('')}
  ${w.deals.length ? '' : '<p>Nobody is asking right now. New customers come by themselves.</p>'}</div>
  <h2 style="margin-top:18px">Trend</h2><p class="note"><b>${GENRE[w.trend.genre].name}</b> (${KINDS[w.trend.kind].name}) earns 50% more for ${clock(w.trend.left)}.</p>
  ${w.heat ? `<p class="note">${w.heat.wait > 0 ? `Heat wave in ${clock(w.heat.wait)}` : `Heat wave, ${clock(w.heat.left)} left`}. Chillers cool 20% less.</p>` : ''}</section>
  <section><h2>You are number ${me}</h2><div style="margin-top:8px">${all.map((q, i) => `<div class="row ${q.us ? 'us' : ''}"><b class="ring" style="width:26px;height:26px;border-width:2px;font-size:13px">${i + 1}</b><div><strong>${q.name}</strong><br><small>${q.about}</small></div><span class="num">${cash(q.income)}/min</span></div>`).join('')}</div>
  <h2 style="margin-top:18px">News</h2>${w.news.map(n => `<p class="news"><small>${clock(Math.max(0, w.clock - n.at))} ago</small> ${esc(n.text)}</p>`).join('') || '<p>It is quiet today.</p>'}</section></div>`;
}
function places(w: World) {
  return `<p style="margin-bottom:12px">Everything moves along and stays exactly where it is: racks, cables, products, staff and money. You only get more room.</p><div class="grid">${PLACES.map((p, i) => `<div class="item ${i > w.location + 1 ? 'lock' : ''}"><strong>${p.name}</strong><span>${p.w} by ${p.d} meters</span><footer>${i < w.location ? '<small>Outgrown</small>' : i === w.location ? '<small>You are here</small>' : `<span class="cash">${cash(p.price)}</span>${p.level > w.level ? `<small>Level ${p.level}</small>` : i === w.location + 1 ? send({ c: 'expand' }, 'Move in', 'main', w.money < p.price) : ''}`}</footer></div>`).join('')}</div>`;
}
function business(w: World) {
  const pool = (k: string) => w.machines.filter(m => m.mode === k).reduce((s, m) => s + (m.s?.out ?? 0), 0), h = w.coinHistory, hi = Math.max(...h, 1), pts = h.map((v, i) => `${(i / Math.max(1, h.length - 1) * 300).toFixed(1)},${(88 - v / hi * 80).toFixed(1)}`).join(' ');
  return `<h2>Rental</h2><p style="margin:4px 0 10px">Racks set to Rental earn steady money, whatever happens.</p><div class="facts">${fact('Rented out', `${big(pool('rent'))} cu`)}${fact('Income', cash(pool('rent') * RATE.rent * 60), 'a minute')}</div>
  ${w.level >= 7 ? `<h2>Mining</h2><p style="margin:4px 0 10px">Racks set to Mining dig GigaCoin. The price moves around $100.</p><div class="facts">${fact('Mining', `${big(pool('mine'))} cu`)}${fact('Wallet', `${big(w.coins)} coins`, cash(w.coins * w.coinPrice))}${fact('Price now', `$${w.coinPrice.toFixed(2)}`)}</div><svg viewBox="0 0 300 92" style="width:100%;height:110px" preserveAspectRatio="none" role="img" aria-label="Coin price over the last minutes"><polyline points="${pts}" fill="none" stroke="#ffb13d" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>${send({ c: 'sellCoins' }, `Sell all for ${cash(w.coins * w.coinPrice)}`, 'main', w.coins < 0.01)}` : '<p><small>Mining unlocks at level 7.</small></p>'}`;
}
function ai(w: World) {
  const pool = (k: string) => w.machines.filter(m => m.mode === k).reduce((s, m) => s + (m.s?.out ?? 0), 0), work = modelWork(w.model.gen), train = pool('train');
  return `<h2>Model lab</h2><p style="margin:4px 0 10px">Racks set to Training work on the next generation. Every generation makes your products score higher and attracts more AI users.</p><div class="facts">${fact('Current model', w.model.gen ? `Generation ${w.model.gen}` : 'None')}${fact('Training', `${big(train)} cu`)}${fact('Next one ready in', train ? clock((work - w.model.done) / train) : 'Not training')}</div>${bar(w.model.done / work)}
  <h2 style="margin-top:22px">AI platform</h2>${w.level < 9 ? '<p><small>Unlocks at level 9.</small></p>' : w.ai.open ? `<p style="margin:4px 0 10px">Racks set to AI platform serve your users. More racks than the demand does not help.</p><div class="facts">${fact('Users', big(Math.round(w.ai.users)))}${fact('Serving', `${big(pool('ai'))} cu`, `demand ${big(aiDemand(w.model.gen))} cu`)}${fact('Income', cash(w.ai.users / 25 * RATE.ai * 60), 'a minute')}</div>` : `<p style="margin:4px 0 10px">Let the world talk to your model.</p>${send({ c: 'openAi' }, w.model.gen ? 'Open the platform' : 'Train a model first', 'main', !w.model.gen)}`}`;
}
function core(w: World) {
  const has = w.machines.some(m => m.kind === 'core'), busy = w.projects.find(p => p.type === 'core');
  return `<h2>The Gigawatt Core</h2><p style="margin:4px 0 12px">${has ? 'Each stage costs money and a lot of work from racks set to Products.' : 'First place the core. You find it in the shop under Endgame.'}</p>${CORE.map((s, i) => `<div class="row"><div><strong>${s.name}</strong> <small>${big(s.work)} work</small>${i === w.core.stage && busy ? bar(busy.done / busy.work, '#ff7fc0') : ''}</div>${i < w.core.stage ? '<span class="num">Complete</span>' : i === w.core.stage ? (busy ? '<small>Building</small>' : send({ c: 'core' }, `Build for ${cash(s.price)}`, 'main', !has || w.money < s.price)) : `<small>${cash(s.price)}</small>`}</div>`).join('')}`;
}
function swarmStats(w: World) { const s = w.swarm; return `<div class="big"><b>${s.sats.toLocaleString('en-US')}</b> <small>of ${SWARM.toLocaleString('en-US')} satellites</small></div>${bar(s.sats / SWARM, s.awake ? '#ff7fc0' : '')}<div class="facts" style="margin-top:12px">${fact('Orbits filled', `${Math.floor(s.sats / PER_PLANE)} of ${PLANES}`)}${fact('Flights', String(s.flights))}${fact('Computing power', `+${big(s.sats * SAT.cu)}`)}${fact('Income', `+${cash(s.sats * SAT.income)}`, 'a minute')}</div>`; }
function sky(w: World) { return `<h2>The satellite swarm</h2><p style="margin:4px 0 12px">Rockets bring AI satellites into orbit. Each one adds computing power and income.</p>${swarmStats(w)}${act('open', 'Open the orbit view (O)', 'orbit', 'main')}`; }
/** Shown over the Earth. Everything about the swarm is done from here. */
export function orbit(w: World) {
  const s = w.swarm, pad = w.machines.some(m => m.kind === 'pad'), job = w.projects.find(p => p.type === 'sat'), mind = w.projects.find(p => p.type === 'mind'), full = s.sats >= SWARM; let body = '';
  if (s.count > 0) body = `<div class="big" style="text-align:center"><small>Liftoff in</small><br><b>${Math.ceil(s.count)}</b></div>`;
  else if (s.ready) body = `<p class="note">The ${ROCKETS[s.ready - 1].name} is on the pad with ${ROCKETS[s.ready - 1].sats} satellites.</p>${send({ c: 'liftoff' }, 'Start the countdown', 'main')}`;
  else if (job || mind) { const q = (job ?? mind)!; body = `<strong>${q.name}</strong> <small>${Math.floor(q.done / q.work * 100)}%</small>${bar(q.done / q.work)}<p style="margin-top:8px"><small>Racks set to Products work on it.</small></p>`; }
  else if (s.awake) body = '<p class="note">The swarm is awake. It says hello, and asks how the garage is doing.</p>';
  else if (full) body = `<p>Every orbit is full. Connect all satellites into one mind.</p>${send({ c: 'awaken' }, `Wake the swarm for ${cash(MIND.price)}`, 'main', w.money < MIND.price)}`;
  else if (!pad) body = `<p>First place the launch pad. You find it in the shop under Endgame.</p>`;
  else body = `<h3>Build a rocket</h3>${ROCKETS.map((r, i) => `<div class="row"><div><strong>${r.name}</strong><br><small>${r.sats} satellites, ${big(r.work)} work</small></div>${r.level > w.level ? `<small>Level ${r.level}</small>` : send({ c: 'rocket', size: i + 1 }, cash(r.price), 'main', w.money < r.price)}</div>`).join('')}`;
  return `<div class="card sheet slim">${head('Orbit', w)}<main>${swarmStats(w)}${body}<p style="margin-top:12px"><small>Drag to turn the Earth and scroll to zoom. New satellites are orange.</small></p></main></div>`;
}
export function wardrobe(w: World) {
  const on = me()?.hat;
  return `<div class="card sheet slim">${head('Wardrobe', w)}<main><p style="margin-bottom:12px">What the company buys, everybody can wear. Press V to see your own robot.</p><div class="grid"><div class="item"><strong>No hat</strong><span>Just the antenna.</span><footer><span></span>${send({ c: 'hat', id: '' }, on ? 'Take off' : 'Wearing it', on ? '' : 'on')}</footer></div>${HATS.map(h => { const have = w.hats.includes(h.id); return `<div class="item"><strong>${h.name}</strong><footer><span class="cash">${have ? '' : cash(h.price)}</span>${send({ c: 'hat', id: h.id }, on === h.id ? 'Wearing it' : have ? 'Wear' : 'Buy', on === h.id ? 'on' : 'main', !have && w.money < h.price)}</footer></div>`; }).join('')}</div></main></div>`;
}
export function menu(w: World, high: boolean, solo: boolean) {
  const keys = [['W A S D', 'Walk'], ['Shift', 'Run'], ['Mouse', 'Look (click the view first, or drag)'], ['Click', 'Place, lay or plug in'], ['E', 'Open, use, or hold to repair'], ['B', 'Shop'], ['Tab', 'Mission Board'], ['C', 'Pull, lay and connect a cable'], ['T', 'While placing: carry it yourself for 15% off'], ['H', 'High five'], ['4 5 6', 'Wave, dance or cheer'], ['Space', 'Jump, also onto low machines'], ['O', 'Orbit view, from level 13'], ['V', 'See your own robot'], ['Q', 'Undo the last cable point'], ['X', 'Put a cable down, or remove one'], ['R', 'Turn a machine'], ['U', 'Upgrade the rack you look at'], ['G', 'Move a machine'], ['F', 'Point something out to your team'], ['Enter', 'Chat']];
  return `<div class="card sheet slim">${head(esc(w.name), w)}<main><div class="pick">${act('quality', `Graphics: ${high ? 'high' : 'low'}`)}${act('mute', `Sound: ${muted ? 'off' : 'on'}`)}${act('music', `Music: ${musicOn ? 'on' : 'off'}`)}${act('guide', `Guide: ${choice.guide ? 'on' : 'off'}`)}${act('open', 'Wardrobe', 'wardrobe')}${act('leave', 'Save and leave', '', 'warn')}</div><p style="margin:12px 0"><small>${game.link?.example ? 'This is the example campus. Try anything you like: changes here are not kept, and your own company is safe.' : solo ? 'This company is saved in this browser only.' : 'This company is saved on the game server every 20 seconds, and when everyone leaves.'}</small></p><h3>In the company now</h3><p>${game.players.map(p => esc(p.name)).join(', ')}</p><h3>Controls</h3>${keys.map(([a, b]) => `<div class="row"><div>${b}</div><kbd>${a}</kbd></div>`).join('')}</main></div>`;
}
