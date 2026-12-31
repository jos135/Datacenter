import * as THREE from 'three';
import { DEF, GENRES, PLACES } from '../../shared/catalog.ts';
import { LEVELS } from '../../shared/campaign.ts';
import { apply } from '../../shared/commands.ts';
import { CRISES, spiritBoost } from '../../shared/crew.ts';
import { growAt } from '../../shared/regulars.ts';
import { labTip } from '../../shared/lab.ts';
import { dealText } from '../../shared/market.ts';
import { knows, TOPICS } from '../../shared/research.ts';
import { applyPatch } from '../../shared/diff.ts';
import { newWorld, tick } from '../../shared/sim.ts';
import type { ToClient } from '../../shared/room.ts';
import type { CableKind, Command, GameEvent, Kind, Player, World } from '../../shared/types.ts';
import { Controls, type Ui } from './controls';
import { big, cash, clock, cmd, esc, game, me } from './game';
import { hasServer, Online, playSolo, soloSave, store, type Company, type Handlers, type Look } from './net';
import { play, setHum, setVolume, wake } from './sound';
import { prefs, RANGES, setPref, type Prefs } from './prefs';
import { keys, settings } from './ui/settings';
import { advise, type Advice } from '../../shared/advice.ts';
import { fit, fitStart, refit } from './ui/fit';
import { morph } from './ui/morph';
import { board, choice, dealBar, newLogo, orbit, storePage, wardrobe, rename, updateBar, goalList, machine, menu, shop } from './ui/panels';
import { logo } from './ui/logo';
import { music } from './music';
import { neighbours, render as renderTrack } from './neighbours';
import { BATTLE, FEUD_LEVEL, HATCH, KNOCK, loudness, party as partyAt, speaker, theirs } from '../../shared/feud.ts';
import { CLOSE, lane, lastHit, ZONE } from './battle';
import { guide, GUIDE_STEPS, type Hint } from '../../shared/guide.ts';
import { daylight, hour } from '../../shared/style.ts';
import { View } from './view';
import { FACES } from './world/bot';

const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const view = new View($<HTMLCanvasElement>('view'));

// ---------- Panels ----------
let open: { name: string; id: number } | null = null, shown = '', pressing = false;
function draw(force = false) {
  const w = game.world, p = $('panel'); p.hidden = !open || !w; if (!open || !w) return;
  if (!force && pressing) return;
  const html = open.name === 'shop' ? shop(w) : open.name === 'board' ? board(w) : open.name === 'orbit' ? orbit(w) : open.name === 'wardrobe' ? wardrobe(w) : open.name === 'product' ? storePage(w, open.id) : open.name === 'menu' ? menu(w, view.high, !!game.link?.solo) : machine(w, open.id);
  if (!html) { ui.close(); return; }
  if (html === shown) return;
  morph(p, shown = html); fit(p, place());
}
/** The page that is open. Each one gets its own scale. */
const place = () => `${open!.name} ${open!.id} ${open!.name === 'board' ? choice.tab : open!.name === 'shop' ? choice.shop : open!.name === 'menu' ? choice.menu : ''}`;
addEventListener('resize', () => { if (open && game.world) fit($('panel'), place()); if (!$('start').hidden) fitStart($('start')); });
const orbitMode = (on: boolean) => { view.showOrbit(on); document.body.classList.toggle('orbit', on); };
const ui: Ui = {
  open(name, id = 0) { choice.sell = choice.cancel = 0; choice.naming = null; shown = ''; refit(); open = { name, id }; orbitMode(name === 'orbit'); controls.keys.clear(); controls.placing = null; controls.unlock(); play('click'); draw(true); $('panel').querySelector('main')?.scrollTo(0, 0); },
  close() { if (!open) return; open = null; orbitMode(false); shown = ''; $('panel').hidden = true; $('panel').innerHTML = ''; view.canvas.focus(); if (game.world) controls.lock(); },
  isOpen: () => !!open || !$('chatform').hidden || !$('start').hidden,
  chat() { controls.keys.clear(); controls.unlock(); $('chatform').hidden = false; $('chattext').focus(); },
  toast(text, type = 'toast') { const el = document.createElement('div'); el.className = `card toast ${type}`; el.textContent = text; $('toasts').append(el); while ($('toasts').children.length > 4) $('toasts').firstChild!.remove(); setTimeout(() => el.remove(), Math.max(3500, text.length * 75)); },
};
const controls = new Controls(view, ui);

const todo: Record<string, (a: string) => void> = {
  open: a => { const [n, id] = a.split(':'); if (open?.name === n && !id) ui.close(); else ui.open(n, Number(id ?? 0)); }, close: () => ui.close(),
  cmd: a => cmd(JSON.parse(a)), shop: a => { choice.shop = a; }, place: a => controls.start(a), tray: () => controls.startTray(), bay: a => { choice.bay = Number(a); },
  move: a => { const m = game.world?.machines.find(q => q.id === Number(a)); if (m) controls.start(m.kind, m.id); }, sell: a => { choice.sell = Number(a); },
  buy: a => { choice.shop = a; ui.open('shop'); }, battle: () => { cmd({ c: 'battle' }); ui.close(); },
  copy: a => { const m = game.world?.machines.find(q => q.id === Number(a)); if (m) controls.copy(m); }, endRegular: a => { const id = Number(a); if (choice.cancel === id) { cmd({ c: 'endRegular', id }); choice.cancel = 0; } else choice.cancel = id; },
  tab: a => { choice.tab = a; if (open?.name !== 'board') ui.open('board'); else $('panel').querySelector('main')?.scrollTo(0, 0); },
  kind: a => { const g = GENRES.find(q => q.kind === a)!; Object.assign(choice.plan, { kind: a as Kind, genre: g.id }); if (!choice.typed) rename(); }, plan: a => { const q = JSON.parse(a); Object.assign(choice.plan, q); if (q.genre && !choice.typed) rename(); }, rename: () => rename(), newLogo: () => newLogo(),
  mix: a => { const { i, d } = JSON.parse(a); choice.plan.mix[i] += d; },
  develop: () => { cmd({ c: 'develop', plan: choice.plan }); choice.plan = { ...choice.plan, mix: [...choice.plan.mix], name: '' }; choice.typed = false; (document.activeElement as HTMLElement | null)?.blur(); },
  cancel: a => { const id = Number(a); if (choice.cancel === id) { cmd({ c: 'cancel', id }); choice.cancel = 0; } else choice.cancel = id; },
  retire: a => { const id = Number(a); if (choice.cancel === id) { cmd({ c: 'retire', id }); choice.cancel = 0; } else choice.cancel = id; },
  lab: a => { Object.assign(choice.lab, JSON.parse(a)); }, labStart: () => { cmd({ c: 'labStart', ...choice.lab, name: choice.labName }); choice.labName = ''; (document.activeElement as HTMLElement | null)?.blur(); },
  naming: a => { const q = a ? JSON.parse(a) as { id: number; name: string } : null; choice.naming = q ? q.id : null; choice.newName = q?.name ?? ''; if (q) { draw(true); const i = document.querySelector<HTMLInputElement>('#mname'); i?.focus(); i?.select(); } },
  labName: () => { if (choice.naming !== null && choice.newName.trim()) cmd({ c: 'labName', id: choice.naming, name: choice.newName }); choice.naming = null; }, labFor: a => { choice.labFor = Number(a); }, labStop: () => { if (choice.cancel === -1) { cmd({ c: 'labStop' }); choice.cancel = 0; } else choice.cancel = -1; },
  menuTab: a => { choice.menu = a; }, guide: () => { choice.guide = !choice.guide; store.set('g2g-guide', choice.guide ? '1' : '0'); hud(); }, leave: () => leave(),
};
document.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-do]'); if (!b || (b as HTMLButtonElement).disabled) return;
  wake(); if (b.dataset.do !== 'open') play('click'); if (b.dataset.do !== 'develop' && document.activeElement?.id === 'pname') b.focus(); todo[b.dataset.do!]?.(b.dataset.a ?? ''); draw(true);
});
// 1, 2 and 3 answer the question of the AI lab.
addEventListener('keydown', e => { if (/^Digit[123]$/.test(e.code) && open && !e.repeat && !(e.target instanceof HTMLInputElement)) document.querySelectorAll<HTMLElement>('#panel .answers button')[Number(e.code.at(-1)) - 1]?.click(); });
$('panel').addEventListener('pointerdown', e => { pressing = true; if (e.target === $('panel')) ui.close(); });
addEventListener('pointerup', () => { pressing = false; }); addEventListener('pointercancel', () => { pressing = false; });
$('panel').addEventListener('input', e => { if ((e.target as HTMLElement).id === 'pname') { choice.plan.name = (e.target as HTMLInputElement).value; choice.typed = !!choice.plan.name; } if ((e.target as HTMLElement).id === 'lname') choice.labName = (e.target as HTMLInputElement).value; if ((e.target as HTMLElement).id === 'mname') choice.newName = (e.target as HTMLInputElement).value; });
$('panel').addEventListener('keydown', e => { if (e.key === 'Enter' && (e.target as HTMLElement).id === 'mname') { todo.labName(''); draw(true); } });

// ---------- Settings, in the main menu and while playing ----------
function applyPrefs() { setVolume(); view.setFov(prefs.fov); $('fps').hidden = !prefs.fps; }
document.addEventListener('input', e => {
  const i = e.target as HTMLInputElement, k = i.dataset.pref as keyof typeof RANGES | undefined; if (!k) return;
  setPref(k, Number(i.value)); i.nextElementSibling!.textContent = `${i.value}${RANGES[k][4]}`; applyPrefs();
});
document.addEventListener('change', e => { if ((e.target as HTMLElement).dataset.pref === 'sound') { wake(); play('plug'); } });
document.addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest<HTMLElement>('[data-set]'); if (!b) return; const on = !!b.dataset.v;
  if (b.dataset.set === 'high') view.quality(on); else setPref(b.dataset.set as 'flip' & keyof Prefs, on); applyPrefs(); play('click'); if (open) draw(true); else if (!$('start').hidden) start();
});

// ---------- Chat ----------
const say = (from: string, color: string, text: string) => { const el = document.createElement('div'); el.innerHTML = `<b style="color:${esc(color)}">${esc(from)}</b> ${esc(text)}`; $('chatlog').append(el); while ($('chatlog').children.length > 6) $('chatlog').firstChild!.remove(); setTimeout(() => el.remove(), 14000); };
const endChat = () => { $('chatform').hidden = true; $<HTMLInputElement>('chattext').value = ''; view.canvas.focus(); controls.lock(); };
$('chatform').addEventListener('submit', e => { e.preventDefault(); const text = $<HTMLInputElement>('chattext').value.trim(); if (text) game.link?.send({ t: 'chat', text }); endChat(); });
$('chattext').addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); endChat(); } });

// ---------- Big moments ----------
let partyEnd = 0;
function party(kind: string, title: string, text: string, big = false) {
  const p = $('party'); p.className = big ? 'big' : ''; p.innerHTML = `<div><strong style="color:var(--amber)">${esc(kind)}</strong><h1>${esc(title)}</h1><p>${esc(text)}</p></div>`;
  p.hidden = true; void p.offsetWidth; p.hidden = false; clearTimeout(partyEnd); partyEnd = window.setTimeout(() => { p.hidden = true; }, 6500); confetti();
}
const bits: { m: THREE.Mesh; v: THREE.Vector3; spin: number; life: number }[] = [], bitGeo = new THREE.PlaneGeometry(0.05, 0.08), bitMats = ['#ff5fae', '#49d9e8', '#ffb13d', '#5fe08f', '#a87bff'].map(color => new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
function confetti(n = 120) { const d = new THREE.Vector3(); view.camera.getWorldDirection(d); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(bitGeo, bitMats[i % 5]); m.position.copy(view.camera.position).addScaledVector(d, 2.2).add(new THREE.Vector3((Math.random() - 0.5) * 3.4, 0.6 + Math.random(), (Math.random() - 0.5) * 3.4)); view.scene.add(m); bits.push({ m, v: new THREE.Vector3((Math.random() - 0.5) * 1.6, 1 + Math.random() * 1.6, (Math.random() - 0.5) * 1.6), spin: Math.random() * 9, life: 3 + Math.random() * 2 }); } }

function event(e: GameEvent) {
  play(e.sound);
  if (e.type === 'win') { party('The campaign is complete', 'Gigawatt', e.text, true); return; }
  if (e.type === 'level') {
    // The event can arrive before the matching world update, so read it from the event itself.
    const n = Number(/^Level (\d+)/.exec(e.text)?.[1]), l = LEVELS[n - 1];
    if (l) party(`Level ${n}`, l.name, l.story);
    else party('New location', PLACES.find(x => e.text.includes(x.name.toLowerCase()))?.name ?? '', 'Everything came along and stands where you left it. Enjoy the space.', true);
    return;
  }
  if (e.type === 'five') { confetti(40); for (const p of game.players) if (e.text.includes(p.name)) view.emote(p.id, 'cheer'); }
  if (e.text) ui.toast(e.text, e.type === 'crisis' ? 'bad' : e.type === 'five' ? 'good' : e.type);
}
const marks: { el: HTMLElement; at: THREE.Vector3; until: number }[] = [];
function message(m: ToClient) {
  if (m.t === 'welcome') {
    const again = !!game.world; game.world = m.world; game.you = m.you; game.players = m.players; game.rev++;
    if (!again) { const p = me()!; controls.pos.set(p.x, controls.pos.y, p.z); controls.yaw = 0.05; $('start').hidden = true; $('game').hidden = false; view.canvas.focus(); controls.lock(); if (game.link?.example) party('Example', 'A full campus', 'Look around, open machines with E and follow the cables. Nothing here changes your own company.'); else if (m.world.clock < 2) party('Chapter 1: The garage', LEVELS[0].name, LEVELS[0].story); }
  } else if (m.t === 'patch') { if (game.world) { applyPatch(game.world, m.p); game.rev++; if (open) draw(); } }
  else if (m.t === 'players') game.players = m.list;
  else if (m.t === 'event') event(m.e);
  else if (m.t === 'emote') { view.emote(m.id, m.kind); play('hello'); }
  else if (m.t === 'refused') { ui.toast(m.text, 'bad'); play('no'); }
  else if (m.t === 'chat') { say(m.from, m.color, m.text); play('mark'); }
  else if (m.t === 'mark') { const el = document.createElement('div'); el.className = 'tag mark'; el.style.borderColor = m.color; el.textContent = `${m.from}: ${m.text}`; $('tags').append(el); marks.push({ el, at: new THREE.Vector3(m.x, m.y, m.z), until: performance.now() + 6000 }); play('mark'); }
}

/** A small working garage, seen behind the start screen. */
function demo() {
  const w = newWorld('Demo', 3), p: Player = { id: 'demo', name: '', color: '#ffffff', face: 0, x: 0, z: 0, yaw: 0, pitch: 0, coffee: 0 }, go = (c: Command) => apply(w, p, c, () => {});
  w.level = 7; w.money = 1e6;
  for (const x of [-1, 0, 1]) go({ c: 'place', kind: 'rack1', x, z: -2.5, r: 0 });
  go({ c: 'place', kind: 'gen1', x: 3.4, z: -1, r: 3 }); go({ c: 'place', kind: 'cool1', x: 2.5, z: -2.75, r: 0 }); go({ c: 'place', kind: 'net1', x: -4, z: -1.5, r: 1 });
  for (const [kind, x] of [['hubp', 1.6], ['hubc', 0.4], ['hubn', -1]] as const) go({ c: 'place', kind, x, z: -0.75, r: 0 });
  const id = (k: string) => w.machines.find(m => m.kind === k)!.id, wire = (a: number, b: number, kind: CableKind) => { go({ c: 'cstart', id: a, kind }); go({ c: 'cplug', id: b }); };
  wire(id('gen1'), id('hubp'), 'power'); wire(id('cool1'), id('hubc'), 'coolant'); wire(id('net1'), id('hubn'), 'network');
  w.machines.filter(m => m.slots).forEach((m, i) => { m.slots = ['g3', 'g2', i ? 'g3' : null, i === 1 ? 'g4' : null, 'c2', 'r2', 'd1', 'p3']; m.mode = (['build', 'mine', 'rent'] as const)[i]; wire(id('hubp'), m.id, 'power'); wire(id('hubc'), m.id, 'coolant'); wire(id('hubn'), m.id, 'network'); });
  tick(w, 0.1, () => {}); return w;
}

// ---------- Start screen ----------
const COLORS = ['#f4672f', '#2f9be8', '#9ad13c', '#e8476f', '#8f6be8', '#f2b01e', '#2bb5a6', '#e9ebe8'];
const look: Look = { name: '', color: COLORS[1], face: 0, ...(() => { try { return JSON.parse(store.get('g2g-look') ?? '{}'); } catch { return {}; } })() };
let link: Online | null = null, companies: Company[] | null = null, server = false, note = '', naming = '', code = store.get('g2g-code') ?? '';
/** The page of the main menu, and what to do once the player has a name. */
let page = 'main', then = '';
function start() {
  const s = $('start'), solo = soloSave(), b = (d: string, label: string, cls = '', a = '') => `<button data-s="${d}" data-a="${esc(a)}" class="${cls}">${label}</button>`;
  const item = (d: string, name: string, about: string, cls = '', a = '') => b(d, `<strong>${name}</strong><small>${about}</small>`, `item ${cls}`, a), top = (title: string) => `<header>${b('page', 'Back', '', 'main')}<h2>${title}</h2></header>`;
  const robot = `<label for="who">Your name</label><input id="who" maxlength="16" value="${esc(look.name)}" autocomplete="nickname" placeholder="Name"><label>Color</label><div class="colors">${COLORS.map((c, i) => `<button data-s="color" data-a="${c}" class="${c === look.color ? 'on' : ''}" style="background:${c}" aria-label="Color ${i + 1}"></button>`).join('')}</div><label>Face</label><div class="pick">${FACES.map((f, i) => b('face', f, i === look.face ? 'on' : '', String(i))).join('')}</div><div class="go">${b('named', then ? 'Continue' : 'Done', 'main')}</div>`;
  const lobby = companies && `<h3>Choose a company</h3>${companies.map(c => `<div class="row"><div><strong>${esc(c.name)}</strong><br><small>Level ${c.level}, ${c.hours} hours${c.players ? `, ${c.players} playing now` : ''}</small></div>${b('join', c.players >= 4 ? 'Full' : 'Play', 'main', c.id)}</div>`).join('') || '<p>There are none yet.</p>'}<label for="cname">Or start a new one</label><div class="name"><input id="cname" maxlength="30" placeholder="Company name" value="${esc(naming)}">${b('create', 'Start')}</div><div style="margin-top:8px">${b('full', 'Start with a full campus')}</div>`;
  const friends = server ? lobby || `<p>Everyone who has the invite code can join, up to four players in one company.</p><label for="code">Invite code</label><input id="code" value="${esc(code)}" autocomplete="off" spellcheck="false"><div class="go">${b('enter', 'Connect', 'main')}</div>` : '<p>Playing together needs a game server on one of your computers.</p><ol><li>One of you starts <b>start.bat</b> on a Windows PC.</li><li>Everyone opens the address of that PC in the browser.</li><li>Enter the invite code that the server shows.</li></ol><p><small>This page did not come from a game server, so here you can only play alone.</small></p>';
  const main = `<h1>Garage to Gigawatt</h1><p class="sub">Build a data center together, from one rack to a swarm of satellites.</p><nav class="menu">${solo ? item('solo', 'Continue', `Level ${solo.level}: ${LEVELS[solo.level - 1].name}, ${cash(solo.money)}`, 'main') : ''}${server ? item('page', 'Play with friends', 'Join or start a company on this server', solo ? '' : 'main', 'friends') : ''}${item(solo ? 'page' : 'fresh', 'New company', 'Start alone in an empty garage', solo || server ? '' : 'main', 'fresh')}${server ? '' : item('page', 'Play with friends', 'How to play together', '', 'friends')}${item('example', 'Example campus', 'Walk around in a finished data center')}</nav><div class="pick low">${b('page', `Your robot${look.name ? `: ${esc(look.name)}` : ''}`, '', 'robot')}${b('page', 'Settings', '', 'settings')}${b('page', 'Controls', '', 'controls')}</div>`;
  const body = page === 'friends' ? top('Play with friends') + friends : page === 'robot' ? top('Your robot') + robot : page === 'settings' ? top('Settings') + settings(view.high) : page === 'controls' ? top('Controls') + keys() : page === 'fresh' ? `${top('New company')}<p>You already have a solo company at level ${solo?.level}. Starting a new one removes it for good.</p><div class="go">${b('fresh', 'Remove it and start over', 'warn')}${b('page', 'Keep my company', 'main', 'main')}</div>` : main;
  s.className = page; morph(s, `<div class="card">${body}${note ? `<p class="err" style="margin-top:12px" role="alert">${esc(note)}</p>` : ''}</div>`); fitStart(s);
}
const go = (p: string) => { page = p; note = ''; start(); $('start').scrollTo(0, 0); $('start').querySelector<HTMLElement>(p === 'robot' ? '#who' : p === 'friends' ? '#code, #cname' : '.main, button')?.focus({ preventScroll: true }); };
/** A new player first gets a name and a robot, then goes on. */
const named = (what: string) => { if (look.name.trim()) return true; then = what; go('robot'); return false; };
const create = (example: boolean) => { if (!naming.trim()) { note = 'Give the company a name.'; return; } keepLook(); game.link = link; link!.join({ create: naming, example }, look); };
const keepLook = () => { look.name = look.name.trim() || 'Player'; store.set('g2g-look', JSON.stringify(look)); };
const handlers: Handlers = { lobby: c => { companies = c; note = ''; store.set('g2g-code', code); if (!game.world) start(); }, error: t => { if (game.world) ui.toast(t, 'bad'); else { note = t; if (!companies) { link?.close(); link = null; } start(); } }, message, state: s => { $('lost').hidden = s === 'back'; if (s === 'gone') $('lost').textContent = 'The game server is gone. Reload the page to try again.'; } };
const starts: Record<string, (a: string) => void> = {
  page: a => { then = ''; go(a); if (a === 'friends') named('friends'); }, named: () => { keepLook(); const t = then; then = ''; go('main'); if (t === 'friends') go('friends'); else if (t) starts[t](''); },
  color: a => { look.color = a; }, face: a => { look.face = Number(a); },
  enter: () => { note = 'Connecting...'; link?.close(); link = new Online(code, handlers); },
  join: a => { keepLook(); game.link = link; link!.join({ id: a }, look); }, create: () => create(false), full: () => create(true),
  solo: () => { if (!named('solo')) return; keepLook(); link?.close(); game.link = playSolo(look, 'saved', message); }, example: () => { if (!named('example')) return; keepLook(); link?.close(); game.link = playSolo(look, 'example', message); }, fresh: () => { if (!named('fresh')) return; keepLook(); link?.close(); game.link = playSolo(look, 'fresh', message); },
};
$('start').addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-s]'); if (!b) return; wake(); note = ''; starts[b.dataset.s!](b.dataset.a ?? ''); if (!$('start').hidden) start(); });
$('start').addEventListener('input', e => { const i = e.target as HTMLInputElement; if (i.id === 'who') look.name = i.value; if (i.id === 'code') code = i.value; if (i.id === 'cname') naming = i.value; });
$('start').addEventListener('keydown', e => { const id = (e.target as HTMLElement).id; if (e.key !== 'Enter') return; if (id === 'code') starts.enter(''); if (id === 'cname') starts.create(''); if (id === 'who') starts.named(''); });
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('start').hidden && page !== 'main') { then = ''; go('main'); } });
function leave() { game.link?.close(); location.reload(); }

// ---------- HUD ----------
const tagEls = new Map<string, HTMLElement>(), v = new THREE.Vector3();
function pin(el: HTMLElement, x: number, y: number, z: number) { v.set(x, y, z).project(view.camera); const ok = v.z < 1; el.style.display = ok ? '' : 'none'; if (ok) el.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px,${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; }
const SHOUTS = ['Давай, давай!', 'More bass!', 'Раз, два, три!', 'Hey, computer people!', 'Louder, Kolya!', 'Хардбас!', 'Squat with us!', 'Is good song, yes?'];
function tags() {
  const w = game.world!, keep = new Set<string>();
  const put = (id: string, text: string, cls: string, color: string, x: number, y: number, z: number) => { keep.add(id); let el = tagEls.get(id); if (!el) { el = document.createElement('div'); $('tags').append(el); tagEls.set(id, el); } if (el.textContent !== text) el.textContent = text; el.className = `tag ${cls}`; el.style.borderLeft = color ? `4px solid ${color}` : ''; pin(el, x, y, z); };
  for (const p of game.players) if (p.id !== game.you) { const q = view.where(p); put(p.id, p.name, '', p.color, q.x, 1.62, q.z); }
  for (const m of w.machines) if (m.fault) put(`f${m.id}`, `${DEF[m.kind].name} is broken`, 'alarm', '', m.x, DEF[m.kind].h + 0.45, m.z);
  for (const s of w.crisis?.spots ?? []) put(`s${s.id}`, CRISES[w.crisis!.type].spot, 'alarm', '', s.x, w.crisis!.type === 'flood' ? 0.7 : 1.65, s.z);
  const f = w.feud, now2 = performance.now() / 1000, q = HATCH[w.location], x = PLACES[w.location].w / 2 - 0.1, s = f.duel && speaker(w);
  if (view.raps.some(r => Math.abs(now2 - r) < 0.17)) put('rap', 'KNOCK', 'boom', '', x, q.high - 0.1, q.z); else if (f.answer && f.answer.wait <= 0) put('rap', f.answer.got ? `You: ${f.answer.got}` : 'Your turn: knock back', 'mark', '', x, q.high - 0.1, q.z);
  else if (view.hatch > 0.9 && !f.answer && Math.hypot(controls.pos.x - x, controls.pos.z - q.z) < 6 && loudness(w)) { const n = Math.floor(now2 / 2.6); if (n % 3) put('rap', SHOUTS[n % SHOUTS.length], '', '', x, q.high - 0.1, q.z + (n % 3 - 1.5) * 0.7); }
  if (s) { const hit = Object.values(f.duel!.hits).some(h => w.clock - h < 0.35); put('stage', hit ? 'BOOM' : 'Our speaker', hit ? 'boom' : 'mark', '', s.x, DEF[s.kind].h + 0.2, s.z); }
  for (const c of w.crates) put(`c${c.id}`, `${DEF[c.kind].name}${c.holders.length === 1 ? ', needs a hand' : ''}`, 'mark', '', c.x, 1.35, c.z);
  for (const [id, el] of tagEls) if (!keep.has(id)) { el.remove(); tagEls.delete(id); }
  const now = performance.now(); for (const q of [...marks]) if (now > q.until) { q.el.remove(); marks.splice(marks.indexOf(q), 1); } else pin(q.el, q.at.x, q.at.y + 0.1, q.at.z);
}
const html = (id: string, text: string) => { const el = $(id); if (el.dataset.h !== text) { el.dataset.h = text; morph(el, text); } };
// The guided start: one step at a time, an arrow above the machine to walk to and a bright edge around the right button.
let hint: Hint | null = null, tip: Advice | null = null; const edge = document.createElement('style'); document.head.append(edge);
function showGuide(w: World) {
  hint = choice.guide && !w.crisis && !controls.placing && !controls.tray ? guide(w, game.you) : null; $('guide').hidden = !hint || !!open;
  const pick = hint?.item ? `[data-do=place][data-a="${hint.item}"],[data-do=shop][data-a="${DEF[hint.item].group}"]:not(.on)` : hint?.tab ? `[data-do=tab][data-a=${hint.tab}]:not(.on)` : ''; const css = pick && `:is(${pick}){outline:3px solid var(--cyan);outline-offset:2px}`;
  if (edge.textContent !== css) edge.textContent = css;
  tip = choice.guide && !hint ? advise(w) : null;
  if (hint) html('guide', `<small>Step ${hint.step} of ${GUIDE_STEPS}</small><strong>${hint.title}</strong><p>${hint.text}</p>`);
}
function guideMark(t: number) { const at = hint?.at ?? (controls.placing || controls.tray || hint ? undefined : tip?.at), m = at && !open ? game.world!.machines.find(q => q.id === at) : undefined, el = $('guidemark'); el.hidden = !m; if (m) pin(el, m.x, DEF[m.kind].h + 0.3 + Math.abs(Math.sin(t * 3)) * 0.15, m.z); }
function hud() {
  showGuide(game.world!);
  const w = game.world!, l = LEVELS[w.level - 1], net = w.income - w.costs, load = Math.max(0, ...w.machines.filter(m => DEF[m.kind].feeds === 'power' && DEF[m.kind].role === 'source').map(m => m.s?.load ?? 0));
  html('goals', `<header><b class="ring">${w.level}</b><div><strong>${l.name}</strong><br><small>${w.finished ? 'Campaign complete' : l.chapter}</small></div></header>${w.finished ? '' : goalList(w)}${w.deals.filter(d => d.on).map(d => `<div class="goal deal"><span>${clock(d.left)}</span>${esc(d.client)}<small>${dealText(d)}</small>${dealBar(d)}</div>`).join('')}${w.deals.some(d => !d.on) ? '<div class="goal deal"><small>A big customer is waiting on the Market tab.</small></div>' : ''}${w.regulars.some(q => q.terms === null || q.more && w.compute >= growAt(q)) ? `<div class="goal deal"><small>${w.regulars.some(q => q.terms === null) ? 'A new regular customer is waiting' : 'A regular customer wants to grow'}. See the Market tab.</small></div>` : ''}${tip ? `<div class="goal tip"><b>Tip</b> ${esc(tip.text)}</div>` : w.level > 1 && TOPICS.some(q => q.level <= w.level && q.cost <= w.research.points && !knows(w, q.id) && (!q.needs || knows(w, q.needs))) ? '<div class="goal deal"><small>You have enough ideas for new research.</small></div>' : labTip(w) && !hint ? `<div class="goal tip"><b>Tip</b> ${labTip(w)}</div>` : ''}`);
  html('stats', `${w.heat ? `<span class="card low">Heat wave ${w.heat.wait > 0 ? `in ${clock(w.heat.wait)}` : clock(w.heat.left)}</span>` : ''}<span class="card"><b>${big(w.compute)}</b> compute</span>${load > 1 ? '<span class="card low">Power overload</span>' : ''}<span class="card ${net < 0 ? 'low' : 'up'}">${net < 0 ? '' : '+'}${cash(net)} a minute</span><span class="card"><b>${cash(w.money)}</b></span><span class="card">${String(Math.floor(hour(w) * 24)).padStart(2, '0')}:${String(Math.floor(hour(w) * 144 % 6) * 10).padStart(2, '0')}</span>${w.spirit >= 1 ? `<span class="card">Team spirit <b>+${Math.round((spiritBoost(w) - 1) * 100)}%</b></span>` : ''}${w.level >= FEUD_LEVEL && loudness(w) && !w.feud.duel ? `<span class="card ${loudness(w) > 1 ? 'low' : ''}">Neighbours: ${loudness(w) > 1 ? 'very loud' : 'party'} <kbd>N</kbd></span>` : ''}${(me()?.coffee ?? 0) > 0 ? `<span class="card">Coffee ${clock(me()!.coffee)}</span>` : ''}`);
  const live = w.products.filter(p => !w.projects.some(q => q.target === p.id)).sort((a, b) => Number(!!(b.viral || b.copy)) - Number(!!(a.viral || a.copy)) || b.age - a.age).slice(0, 4);
  const run = w.lab.run, lab = run ? `<div class="card due ${run.ask ? 'ready' : ''}"><span>${run.ask ? `Press L, ${clock(run.ask.left)}` : `${Math.floor(run.done / run.work * 100)}%`}</span><b>AI lab: ${esc(run.name)}</b><div class="bar"><i style="width:${(run.done / run.work * 100).toFixed(1)}%;background:var(--pink)"></i></div></div>` : '';
  html('work', lab + w.projects.slice(0, 5).map(p => `<div class="card"><span>${Math.floor(p.done / p.work * 100)}%</span>${['core', 'sat', 'mind'].includes(p.type) ? '' : logo(p.genre, p.logo, 20)}${esc(p.name)}<div class="bar"><i style="width:${(p.done / p.work * 100).toFixed(1)}%"></i></div></div>`).join('') + live.map(p => { const u = updateBar(w, p); return `<div class="card due ${u.ready ? 'ready' : ''} ${p.viral ? 'viral' : p.copy ? 'copied' : ''}"><span>${p.viral ? `Viral ${clock(p.viral)}` : p.copy ? 'Copied, update!' : u.text}</span>${logo(p.genre, p.logo, 20)}<b>${esc(p.name)}</b><div class="bar"><i style="width:${(u.v * 100).toFixed(1)}%;background:${u.color}"></i></div></div>`; }).join(''));
  const cr = w.crisis; $('crisis').hidden = !cr;
  if (cr) html('crisis', `<span>${clock(cr.left)}</span><strong>${CRISES[cr.type].name}</strong><p>${CRISES[cr.type].about}</p><div class="bar"><i style="width:${(1 - cr.spots.length / cr.total) * 100}%;background:var(--green)"></i></div><small>${cr.total - cr.spots.length} of ${cr.total} fixed. Hold E at each one${game.players.length > 1 ? ', and split up for a team bonus' : ''}.</small>`);
  battle(w);
  setHum(w.machines.filter(m => m.s?.on).length);
}
/** The bass battle: who is louder, and a marker that has to be hit when it passes the middle. */
function battle(w: World) {
  const d = w.feud.duel, el = $('duel'); el.hidden = !d; if (!d) return;
  html('duel', `<span>${clock(Math.min(BATTLE, d.left))}</span><strong>Bass battle: ${esc(theirs(w)[0])}</strong><div class="push"><i></i><b>You</b><b>Neighbours</b></div>${controls.onStage ? `<div class="lane"><u style="left:${(0.5 - CLOSE) * 100}%;right:${(0.5 - CLOSE) * 100}%"></u><u class="best" style="left:${(0.5 - ZONE) * 100}%;right:${(0.5 - ZONE) * 100}%"></u><em></em></div><small>Press <kbd>E</kbd> when the line passes the middle. <q></q></small>` : '<small>Stand near your speaker and look for the beat.</small>'}`);
}
let knocked = -1, asked = -1;
/** Runs every frame: the marker of the battle, and the knocks on both sides of the wall. */
function feud(w: World) {
  const f = w.feud, now = performance.now() / 1000;
  if (f.duel) {
    const push = document.querySelector<HTMLElement>('#duel .push i'), mark = document.querySelector<HTMLElement>('#duel em'), word = document.querySelector<HTMLElement>('#duel q'), fresh = now - lastHit.at < 0.6;
    if (push) push.style.width = `${f.duel.push}%`; if (mark) { mark.style.left = `${lane() * 100}%`; mark.className = fresh ? `q${lastHit.q}` : ''; } if (word) word.textContent = fresh ? ['Miss', 'Good', 'Perfect!'][lastHit.q] : '';
  }
  if (knocked >= 0 && f.knocks > knocked) play('knock'); knocked = f.knocks;
  const id = f.answer?.id ?? -1; if (id !== asked) { asked = id; view.raps = []; if (f.answer && f.answer.wait > 0) for (let i = 0; i < f.answer.n; i++) { const wait = 0.5 + i * KNOCK; view.raps.push(now + wait); setTimeout(() => { if (asked === id) play('rap'); }, wait * 1000); } }
}
function prompt() {
  const p = controls.prompts(), el = $('prompt'); el.hidden = !p; el.classList.toggle('below', !!controls.aim.wall); $('cross').hidden = ui.isOpen(); if (!p) return;
  html('prompt', `<strong>${esc(p.title)}</strong>${p.info ? `<p>${esc(p.info)}</p>` : ''}<div>${p.keys.map(([k, t]) => `<span><kbd>${esc(k)}</kbd> ${esc(t)}</span>`).join('')}</div>${game.world && (controls.aim.machine?.fault || controls.aim.spot) ? '<div id="hold" class="bar"><i></i></div>' : ''}`);
  const bar = document.querySelector<HTMLElement>('#hold i'); if (bar) bar.style.width = `${controls.repair * 100}%`;
}

// Everybody hears the countdown, and the Earth can be turned by dragging.
let ticked = 0; function countdown(n: number) { const s = Math.ceil(n); if (s !== ticked) { ticked = s; if (s > 0) { play('beep'); if (!open && (s === 10 || s < 4)) ui.toast(`Liftoff in ${s}`); } } }
let turning = false; const canvas = view.canvas;
canvas.addEventListener('pointerdown', () => { turning = view.orbiting; }); addEventListener('pointerup', () => { turning = false; });
canvas.addEventListener('pointermove', e => { if (turning && view.orbiting) { view.orbit!.turn(e.movementX, e.movementY); view.touched = timer.getElapsed(); } });
canvas.addEventListener('wheel', e => { if (view.orbiting) view.orbit!.zoom(Math.sign(e.deltaY)); }, { passive: true });
// The neighbours live behind the right wall. In space nobody can hear them.
function nextDoor() {
  const far = PLACES[game.world!.location].w / 2 - view.camera.position.x; v.set(far + 1, 0, -view.camera.position.z).normalize();
  const w = game.world!, q = HATCH[w.location], gap = Math.hypot(far, q.z - view.camera.position.z), at = partyAt(w.clock);
  return neighbours(view.orbiting ? null : { at: at < 0 ? w.clock : at, loud: loudness(w), far, side: v.dot(new THREE.Vector3(1, 0, 0).applyQuaternion(view.camera.quaternion)), clear: view.hatch * Math.min(1, 1.6 / (1 + (gap / 2.5) ** 2)) });
}
const timer = new THREE.Timer(); let frames = 0, since = 0, slow = 0;
view.renderer.setAnimationLoop(() => {
  timer.update(); const real = timer.getDelta(), dt = Math.min(real, 0.05), t = timer.getElapsed();
  if (game.world) {
    controls.update(dt); if (!view.orbiting) tags(); countdown(game.world.swarm.count); feud(game.world); guideMark(t); prompt(); if ((slow -= real) <= 0) { slow = 0.25; hud(); const h = hour(game.world); music(daylight(h) < 0.35, !!game.world.crisis, nextDoor()); }
    for (const b of [...bits]) { b.life -= dt; b.v.y -= dt * 2.6; b.v.multiplyScalar(1 - dt * 0.9); b.m.position.addScaledVector(b.v, dt); b.m.rotation.set(t * b.spin, t * b.spin * 0.7, 0); if (b.life < 0 || b.m.position.y < 0) { view.scene.remove(b.m); bits.splice(bits.indexOf(b), 1); } }
  } else { neighbours(null); view.camera.position.set(Math.sin(t * 0.1) * 1.5, 1.6, 1.8); view.camera.rotation.set(-0.05, Math.sin(t * 0.1) * 0.3, 0, 'YXZ'); }
  view.render(t, dt);
  frames++; since += real; if (since > 1) { $('fps').textContent = `${Math.round(frames / since)} fps`; frames = 0; since = 0; }
});
view.demo = demo(); applyPrefs(); start(); void hasServer().then(ok => { server = ok; if (ok && !$('start').hidden) start(); });

// Lets the automated checks look at the game and take pictures.
Object.assign(window, { g2g: { game, controls, view, ui, choice, cmd, renderTrack } });
