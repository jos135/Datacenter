import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PER_PLANE, PLANES, SWARM, type Swarm } from '../../../shared/orbit.ts';

/** The place of a satellite, worked out on the graphics card. path = tilt, turn, start, distance. */
const where = `
uniform float uTime; uniform float uFresh; uniform float uGrow;
vec3 place(vec4 path, float n) {
  float r = n >= uFresh ? mix(1.0, path.w, uGrow) : path.w, a = path.z + uTime * 0.05 / path.w;
  vec3 p = vec3(cos(a), 0.0, sin(a)) * r;
  float c = cos(path.x), s = sin(path.x); p = vec3(p.x, -p.z * s, p.z * c);
  c = cos(path.y); s = sin(path.y); return vec3(p.x * c + p.z * s, p.y, p.z * c - p.x * s);
}`;
const noise = `
float hash(vec3 p) { p = fract(p * 0.3183099 + vec3(0.11, 0.37, 0.73)); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float noise(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y), mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { v += a * noise(p); p = p * 2.03 + 11.3; a *= 0.5; } return v; }`;
const pathOf = (i: number): [number, number, number, number] => { const p = Math.floor(i / PER_PLANE), k = i % PER_PLANE; return [[0.93, 0.62, 1.32][p % 3], p * Math.PI * 2 / PLANES * 5, k / PER_PLANE * Math.PI * 2 + p * 0.9, 1.2 + (p % 3) * 0.075]; };

/** The Earth with every satellite that the company has launched. */
export class Orbit {
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(42, 1, 0.05, 60);
  yaw = 0.6; pitch = 0.3; far = 4.2;
  private uni = { uTime: { value: 0 }, uFresh: { value: SWARM }, uGrow: { value: 1 }, uAwake: { value: 0 }, uShare: { value: 0 }, sun: { value: new THREE.Vector3(1, 0.35, 0.55).normalize() } };
  private craft: THREE.InstancedBufferGeometry; private links: THREE.BufferGeometry; private earth: THREE.Mesh; private shown = -1; private spin = 0; private grown = 1;
  constructor() {
    const u = this.uni; this.scene.background = new THREE.Color('#02040a');
    this.earth = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), new THREE.ShaderMaterial({ uniforms: u,
      vertexShader: 'varying vec3 vP; varying vec3 vN; varying vec3 vV; void main() { vP = position; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `varying vec3 vP; varying vec3 vN; varying vec3 vV; uniform vec3 sun; uniform float uTime; uniform float uShare; uniform float uAwake; ${noise}
        void main() {
          vec3 p = normalize(vP); float h = fbm(p * 1.9 + 4.0) + 0.25 * fbm(p * 6.0) - 0.12, land = smoothstep(0.5, 0.515, h), ice = smoothstep(0.8, 0.9, abs(p.y) + 0.16 * fbm(p * 5.0) - 0.05);
          float dry = smoothstep(0.42, 0.62, fbm(p * 3.1 + 9.0)) * (1.0 - smoothstep(0.35, 0.7, abs(p.y)));
          vec3 ground = mix(vec3(0.07, 0.2, 0.06), vec3(0.42, 0.3, 0.14), dry); ground = mix(ground, vec3(0.2, 0.17, 0.13), smoothstep(0.6, 0.72, h));
          vec3 sea = mix(vec3(0.01, 0.05, 0.16), vec3(0.02, 0.2, 0.32), smoothstep(0.4, 0.5, h)), col = mix(mix(sea, ground, land), vec3(0.85, 0.92, 0.97), ice);
          float cloud = smoothstep(0.5, 0.75, fbm(p * 3.4 + vec3(uTime * 0.006, 0.0, uTime * 0.004) + 1.4 * fbm(p * 2.0 + uTime * 0.003)));
          float d = dot(vN, sun), day = smoothstep(-0.12, 0.25, d); vec3 lit = mix(col, vec3(0.95), cloud * 0.85) * (0.04 + 1.25 * max(d, 0.0) + 0.1 * day);
          lit += (1.0 - land) * (1.0 - cloud) * pow(max(dot(reflect(-sun, vN), vV), 0.0), 40.0) * vec3(1.0, 0.85, 0.6) * 0.7;
          float town = smoothstep(0.62, 0.8, noise(p * 26.0)) * smoothstep(0.45, 0.65, noise(p * 90.0)) * land * (1.0 - ice);
          vec3 night = town * mix(vec3(1.0, 0.68, 0.3), vec3(0.35, 1.0, 1.0), max(uShare * 0.6, uAwake)) * 1.6 * (1.0 - cloud * 0.8);
          float wave = uAwake * pow(max(0.0, sin(p.y * 9.0 - uTime * 0.8)), 24.0);
          vec3 c = lit + night * (1.0 - day) + wave * vec3(0.1, 0.7, 0.9) * 0.5; float rim = pow(1.0 - max(dot(vN, vV), 0.0), 3.0);
          c += rim * vec3(0.25, 0.55, 1.0) * (0.12 + 0.9 * day); gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` }));
    const air = new THREE.Mesh(new THREE.SphereGeometry(1.07, 64, 48), new THREE.ShaderMaterial({ uniforms: u, side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vN = normalize(normal); vec4 w = modelMatrix * vec4(position, 1.0); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform vec3 sun; void main() { float e = pow(clamp(-dot(vN, vV) * 2.4, 0.0, 1.0), 2.2); gl_FragColor = vec4(vec3(0.3, 0.6, 1.0) * e * (0.12 + 0.9 * smoothstep(-0.3, 0.6, dot(vN, sun))), 1.0); }' }));
    // Stars
    const stars = new Float32Array(2400 * 3), v = new THREE.Vector3(); let seed = 5; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
    for (let i = 0; i < 2400; i++) { v.set(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize().multiplyScalar(30).toArray(stars, i * 3); }
    const sky = new THREE.BufferGeometry(); sky.setAttribute('position', new THREE.BufferAttribute(stars, 3)); this.scene.add(new THREE.Points(sky, new THREE.PointsMaterial({ color: '#cfe0ff', size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.8 })));

    // One satellite: a gold body, two solar wings and a glowing eye.
    const part = (w: number, h: number, d: number, x: number, z: number, color: string, glow: number) => { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(); g.translate(x, 0, z); const n = g.attributes.position.count, c = new THREE.Color(color), a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b, glow], i * 4); g.setAttribute('paint', new THREE.BufferAttribute(a, 4)); g.deleteAttribute('uv'); return g; };
    const shape = mergeGeometries([part(0.4, 0.4, 0.6, 0, 0, '#d9a441', 0), part(1, 0.04, 0.5, 0.75, 0, '#2a5fc4', 0), part(1, 0.04, 0.5, -0.75, 0, '#2a5fc4', 0), part(0.2, 0.2, 0.1, 0, 0.33, '#7ff0ff', 1)])!;
    const paths = new Float32Array(SWARM * 4), nr = new Float32Array(SWARM); for (let i = 0; i < SWARM; i++) { paths.set(pathOf(i), i * 4); nr[i] = i; }
    const craft = this.craft = new THREE.InstancedBufferGeometry(); craft.attributes = { ...shape.attributes }; craft.setAttribute('path', new THREE.InstancedBufferAttribute(paths, 4)); craft.setAttribute('nr', new THREE.InstancedBufferAttribute(nr, 1)); craft.instanceCount = 0;
    const sats = new THREE.Mesh(craft, new THREE.ShaderMaterial({ uniforms: u,
      vertexShader: `attribute vec4 path; attribute float nr; attribute vec4 paint; varying vec4 vC; varying vec3 vN; varying float vNew; ${where}
        void main() { vec3 c = place(path, nr), up = normalize(c), side = normalize(cross(up, vec3(0.0, 1.0, 0.01))), fwd = cross(side, up);
          vec3 q = (side * position.x + up * position.y + fwd * position.z) * 0.021; vN = side * normal.x + up * normal.y + fwd * normal.z; vC = paint; vNew = nr >= uFresh ? 1.0 : 0.0; gl_Position = projectionMatrix * viewMatrix * vec4(c + q, 1.0); }`,
      fragmentShader: `varying vec4 vC; varying vec3 vN; varying float vNew; uniform vec3 sun; uniform float uAwake;
        void main() { vec3 g = mix(vC.rgb, vec3(1.0, 0.45, 0.8), uAwake * vC.a); vec3 c = g * (0.35 + 1.1 * max(dot(normalize(vN), sun), 0.0)) + g * vC.a * 1.6; c = mix(c, vec3(1.0, 0.72, 0.25), vNew * 0.65); gl_FragColor = vec4(c, 1.0);
          #include <colorspace_fragment>
        }` })); sats.frustumCulled = false;
    // Soft lights, so that the swarm is visible from far away.
    const dots = new THREE.BufferGeometry(); dots.setAttribute('position', new THREE.BufferAttribute(new Float32Array(SWARM * 3), 3)); dots.setAttribute('path', new THREE.BufferAttribute(paths, 4)); dots.setAttribute('nr', new THREE.BufferAttribute(nr, 1)); dots.setDrawRange(0, 0); this.dots = dots;
    const glow = new THREE.Points(dots, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 path; attribute float nr; varying float vNew; ${where} void main() { vNew = nr >= uFresh ? 1.0 : 0.0; vec4 m = viewMatrix * vec4(place(path, nr), 1.0); gl_PointSize = clamp(60.0 / -m.z, 8.0, 40.0) * (1.0 + vNew * 0.5); gl_Position = projectionMatrix * m; }`,
      fragmentShader: 'varying float vNew; uniform float uAwake; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = pow(max(0.0, 1.0 - d), 3.0); gl_FragColor = vec4(mix(mix(vec3(0.25, 0.85, 1.0), vec3(1.0, 0.4, 0.8), uAwake * 0.6), vec3(1.0, 0.65, 0.2), vNew) * a * 0.75, 1.0); }' })); glow.frustumCulled = false;
    // Laser links between neighbours. The last link closes the ring.
    const from: number[] = [], own: number[] = []; for (let i = 0; i < SWARM; i++) { const p = Math.floor(i / PER_PLANE), k = i % PER_PLANE; if (k) for (const n of [i - 1, i]) { from.push(...pathOf(n)); own.push(n); } if (k === PER_PLANE - 1) for (const n of [i, p * PER_PLANE]) { from.push(...pathOf(n)); own.push(n); } }
    const links = this.links = new THREE.BufferGeometry(); links.setAttribute('position', new THREE.BufferAttribute(new Float32Array(own.length * 3), 3)); links.setAttribute('path', new THREE.BufferAttribute(new Float32Array(from), 4)); links.setAttribute('nr', new THREE.BufferAttribute(new Float32Array(own), 1)); links.setDrawRange(0, 0);
    const web = new THREE.LineSegments(links, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec4 path; attribute float nr; varying float vA; ${where} void main() { vA = path.z; gl_Position = projectionMatrix * viewMatrix * vec4(place(path, nr), 1.0); }`,
      fragmentShader: 'varying float vA; uniform float uTime; uniform float uAwake; void main() { float p = pow(0.5 + 0.5 * sin(vA * 4.0 - uTime * 3.0), 12.0); gl_FragColor = vec4(mix(vec3(0.1, 0.55, 0.8), vec3(0.9, 0.3, 0.75), uAwake * 0.6) * (0.28 + p * (0.4 + uAwake)), 1.0); }' })); web.frustumCulled = false;
    this.scene.add(this.earth, air, web, sats, glow);
  }
  private dots: THREE.BufferGeometry;
  /** Two rings of links start at the first satellites of a plane, so a full plane has one link per satellite. */
  private count(n: number) { this.craft.instanceCount = n; this.dots.setDrawRange(0, n); const full = Math.floor(n / PER_PLANE), rest = n % PER_PLANE; this.links.setDrawRange(0, (full * PER_PLANE + Math.max(0, rest - 1)) * 2); }
  update(s: Swarm, t: number, dt: number, aspect: number, idle: boolean) {
    const u = this.uni;
    if (s.sats !== this.shown) { if (this.shown >= 0 && s.sats > this.shown) { u.uFresh.value = this.shown; this.grown = 0; } this.shown = s.sats; this.count(s.sats); }
    // New satellites climb from the ground to their orbit and stay orange for a while.
    this.grown += dt; u.uGrow.value = 1 - (1 - Math.min(1, this.grown / 5)) ** 3; if (this.grown > 14) u.uFresh.value = SWARM;
    u.uTime.value = t; u.uShare.value = s.sats / SWARM; u.uAwake.value += ((s.awake ? 1 : 0) - u.uAwake.value) * Math.min(1, dt * 0.6);
    if (idle) this.yaw += dt * 0.04; this.earth.rotation.y = this.spin += dt * 0.012;
    const c = this.camera; c.aspect = aspect; c.position.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(this.far); c.lookAt(0, 0, 0);
    // The list with numbers covers the right side, so the Earth moves to the left.
    if (aspect > 1.2) c.setViewOffset(1000 * aspect, 1000, 170, 0, 1000 * aspect, 1000); else c.setViewOffset(1000 * aspect, 1000, 0, 180, 1000 * aspect, 1000);
  }
  turn(dx: number, dy: number) { this.yaw -= dx * 0.005; this.pitch = Math.max(-1.4, Math.min(1.4, this.pitch + dy * 0.005)); }
  zoom(n: number) { this.far = Math.max(1.75, Math.min(7, this.far * (1 + n * 0.1))); }
}
