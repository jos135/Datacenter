import * as THREE from 'three';
import { canvasTexture, rng } from './materials';

/** Hills and a city around the building. Red holds the shapes, green the lit windows. */
const skyline = canvasTexture(2048, 256, g => {
  const r = rng(5); g.fillStyle = '#000'; g.fillRect(0, 0, 2048, 256);
  g.fillStyle = 'rgb(90,0,0)'; g.beginPath(); g.moveTo(0, 256); for (let x = 0; x <= 2048; x += 8) g.lineTo(x, 160 - Math.sin(x / 2048 * Math.PI * 6) * 26 - Math.sin(x / 2048 * Math.PI * 16 + 1) * 12); g.lineTo(2048, 256); g.fill();
  for (const [red, tall, step] of [[150, 120, 34], [220, 80, 46]]) for (let x = 0; x < 2048; x += step * (0.7 + r() * 0.7)) {
    const w = step * (0.6 + r() * 0.5), h = 26 + r() ** 2 * tall; g.fillStyle = `rgb(${red},0,0)`; g.fillRect(x, 226 - h, w, h + 40);
    for (let a = x + 4; a < x + w - 5; a += 7) for (let b = 232 - h; b < 222; b += 9) if (r() > 0.52) { g.fillStyle = `rgb(${red},${140 + r() * 115},0)`; g.fillRect(a, b, 3, 4); }
  }
  g.fillStyle = 'rgb(255,0,0)'; g.fillRect(0, 226, 2048, 30);
}, false);
skyline.wrapS = THREE.RepeatWrapping;
/** What you see through every window. It stays far away while you walk, like the real outdoors. */
export const outside = new THREE.ShaderMaterial({
  uniforms: { city: { value: skyline }, day: { value: 1 }, hour: { value: 0.5 } },
  vertexShader: 'varying vec3 vAt; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
  fragmentShader: `uniform sampler2D city; uniform float day; uniform float hour; varying vec3 vAt;
    float dots(vec2 p) { vec2 i = floor(p), f = fract(p) - 0.5; float n = fract(sin(dot(i, vec2(12.99, 78.23))) * 43758.5); return step(0.965, n) * smoothstep(0.16, 0.0, length(f)); }
    void main() {
      vec3 d = normalize(vAt - cameraPosition); float a = atan(d.z, d.x) / 6.28318, up = d.y;
      float glow = exp(-pow((day - 0.35) * 3.2, 2.0));
      vec3 top = mix(vec3(0.012, 0.02, 0.06), vec3(0.16, 0.38, 0.78), day), low = mix(vec3(0.04, 0.06, 0.14), vec3(0.62, 0.8, 0.95), day);
      low = mix(low, vec3(1.0, 0.45, 0.2), glow * 0.8); vec3 col = mix(low, top, smoothstep(0.0, 0.55, up));
      col += dots(vec2(a * 240.0, up * 60.0)) * (1.0 - day) * step(0.08, up);
      float y = (up + 0.12) / 0.42; vec4 c = texture2D(city, vec2(a * 2.0, clamp(y, 0.0, 1.0)));
      float solid = step(0.2, c.r) * step(y, 0.98); vec3 wall = mix(vec3(0.03, 0.04, 0.09), vec3(0.42, 0.47, 0.52), day) * mix(1.25, 0.75, c.r); wall = mix(wall, vec3(0.55, 0.3, 0.22), glow * 0.35);
      col = mix(col, wall + c.g * vec3(1.4, 1.0, 0.5) * (1.0 - day) * step(0.3, c.g), solid);
      gl_FragColor = vec4(col * 1.15, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
