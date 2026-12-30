import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { N8AOPass } from 'n8ao';
import { buildGarage, ROOM } from './world/garage';
import { animated, type RackSpec, type Slot } from './world/machines';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>('view');
const renderer = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.95;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#0b0f14');
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.32;
const { racks, blockers, tags } = buildGarage(scene);

const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 40);
let yaw = 0.12, pitch = -0.1;
camera.position.set(0.5, 1.55, 1.9);

const composer = new EffectComposer(renderer);
const ao = new N8AOPass(scene, camera, 1, 1);
ao.configuration.aoRadius = 0.45; ao.configuration.distanceFalloff = 0.6; ao.configuration.intensity = 3.2; ao.configuration.gammaCorrection = false;
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.2, 0.45, 1.25);
composer.addPass(ao); composer.addPass(bloom); composer.addPass(new OutputPass()); composer.addPass(new SMAAPass());

let high = true;
function resize() {
  const ratio = Math.min(devicePixelRatio, high ? 2 : 1);
  renderer.setPixelRatio(ratio); composer.setPixelRatio(ratio);
  renderer.setSize(innerWidth, innerHeight, false); composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
$('quality').addEventListener('click', e => {
  high = !high;
  (e.currentTarget as HTMLElement).textContent = `Quality: ${high ? 'high' : 'low'}`;
  ao.enabled = true; ao.configuration.halfRes = !high; bloom.enabled = high;
  resize(); canvas.focus();
});
resize();

// Look and walk
const keys = new Set<string>();
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey) return;
  keys.add(e.code);
  if (e.code === 'KeyE' && !e.repeat) togglePanel();
  if (e.code === 'Escape') $('panel').hidden = true;
  if (e.code.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => keys.clear());
const turn = (dx: number, dy: number, k = 0.0032) => { yaw -= dx * k; pitch = THREE.MathUtils.clamp(pitch - dy * k, -1.4, 1.4); };
let drag: number | null = null, lx = 0, ly = 0;
canvas.addEventListener('pointerdown', e => { drag = e.pointerId; lx = e.clientX; ly = e.clientY; canvas.setPointerCapture(drag); canvas.focus(); });
canvas.addEventListener('pointermove', e => { if (e.pointerId === drag) { turn(e.clientX - lx, e.clientY - ly); lx = e.clientX; ly = e.clientY; } });
canvas.addEventListener('pointerup', () => { drag = null; });
canvas.addEventListener('pointercancel', () => { drag = null; });

const R = 0.28;
const free = (x: number, z: number) => Math.abs(x) < ROOM.w / 2 - R && Math.abs(z) < ROOM.d / 2 - R && !blockers.some(b => x > b.x0 - R && x < b.x1 + R && z > b.z0 - R && z < b.z1 + R);
let bob = 0;
function walk(dt: number) {
  const on = (...c: string[]) => c.some(k => keys.has(k)) ? 1 : 0;
  const f = on('KeyW', 'ArrowUp') - on('KeyS', 'ArrowDown'), s = on('KeyD', 'ArrowRight') - on('KeyA', 'ArrowLeft');
  if (f || s) {
    const l = Math.hypot(f, s), v = 2.6 * dt / l, sin = Math.sin(yaw), cos = Math.cos(yaw);
    const x = camera.position.x + (-sin * f + cos * s) * v, z = camera.position.z + (-cos * f - sin * s) * v;
    if (free(x, camera.position.z)) camera.position.x = x;
    if (free(camera.position.x, z)) camera.position.z = z;
    bob += dt * 9;
  }
  camera.position.y = 1.55 + Math.sin(bob) * 0.018;
  camera.rotation.set(pitch, yaw, 0, 'YXZ');
}

// Rack panel
const partName: Record<Slot, [string, string]> = {
  gpu: ['Kestrel G2 graphics card', '6 cu'], ram: ['Ribbon 64 GB memory', 'Fitted'], cpu: ['Anvil 16 processor', 'Fitted'],
  disk: ['Drawer disk array', 'Fitted'], psu: ['2 kW power supply', 'Fitted'], empty: ['Empty bay', 'Add part'],
};
const ray = new THREE.Raycaster(); ray.far = 3.2;
let target: RackSpec | null = null;
function aim() {
  ray.setFromCamera(new THREE.Vector2(), camera);
  let o: THREE.Object3D | null = ray.intersectObjects(racks, true)[0]?.object ?? null;
  while (o && !o.userData.rack) o = o.parent;
  target = (o?.userData.rack as RackSpec) ?? null;
  $('prompt').hidden = !target || !$('panel').hidden;
  if (target) $('prompt-name').textContent = target.name;
}
function togglePanel() {
  const p = $('panel');
  if (!p.hidden || !target) { p.hidden = true; return; }
  p.innerHTML = `<h2>${target.name}<small>${target.output === "0 cu" ? "Needs parts" : "Running"}</small></h2><dl><div><dt>Output</dt><dd>${target.output}</dd></div><div><dt>Power</dt><dd>${target.watts}</dd></div><div><dt>Cooling</dt><dd>18 °C</dd></div></dl><ul>${target.slots.map(s => `<li class="${s}"><span>${partName[s][0]}</span><span>${partName[s][1]}</span></li>`).join('')}</ul><button type="button" id="close">Close</button>`;
  p.hidden = false;
  $('close').addEventListener('click', () => { p.hidden = true; canvas.focus(); });
}

// Name tags
const tagEls = tags.map(t => {
  const el = document.createElement('div'); el.className = 'tag'; el.textContent = t.text; el.style.borderLeft = `4px solid ${t.color}`; $('tags').append(el); return el;
});
const v = new THREE.Vector3();
function placeTags() {
  tags.forEach((t, i) => {
    v.copy(t.at.position).setY(1.62).project(camera);
    tagEls[i].style.display = v.z < 1 ? '' : 'none';
    tagEls[i].style.transform = `translate(${(v.x + 1) / 2 * innerWidth}px,${(1 - v.y) / 2 * innerHeight}px) translate(-50%,-100%)`;
  });
}

const timer = new THREE.Timer();
let frames = 0, since = 0, cash = 4397;
function frame() {
  timer.update();
  const real = timer.getDelta(), dt = Math.min(real, 0.05), t = timer.getElapsed();
  walk(dt); camera.updateMatrixWorld(); aim(); placeTags();
  for (const f of animated) f(t, dt);
  cash += dt * 214 / 60; $('s-cash').textContent = `$${Math.floor(cash).toLocaleString('en-US')}`;
  composer.render();
  frames++; since += real;
  if (since > 1) { $('fps').textContent = `${Math.round(frames / since)} fps`; frames = 0; since = 0; }
}
renderer.setAnimationLoop(frame);

// Used by scripts/shots.mjs to take pictures from fixed places.
Object.assign(window, { shot: (x: number, z: number, y: number, p: number) => { camera.position.set(x, 1.55, z); yaw = y; pitch = p; }, info: () => renderer.info });
