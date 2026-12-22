/* Metals, stones and the light they reflect. Every surface finish is drawn here: perlage, Geneva stripes, sunburst, leather. */
import * as THREE from './three-shim.js';

// ---- picture grade: neutral film curve with a touch more contrast, cool shadows and warm lights ----
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping( vec3 color ) {
  color = NeutralToneMapping( color ); float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
  color = pow( max( color, 0.0 ) / 0.2, vec3( 1.1 ) ) * 0.2;
  return saturate( color * mix( vec3( 0.95, 0.99, 1.06 ), vec3( 1.02, 1.0, 0.97 ), smoothstep( 0.0, 0.5, l ) ) );
}`);
export const TONE = THREE.CustomToneMapping;

const canvas = (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); return c; };
export function tex(w, h, draw, { srgb = true, repeat = 0 } = {}) {
  const t = new THREE.CanvasTexture(canvas(w, h, draw)); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(repeat); } return t;
}
let seed = 7; export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** Overlapping polished spots, the classic finish of a main plate. */
const perlage = () => tex(1024, 1024, (x, w) => {
  x.fillStyle = '#cfcfcf'; x.fillRect(0, 0, w, w); const r = 23, s = 31;
  for (let j = 0; j <= w / s + 1; j++) for (let i = 0; i <= w / s + 1; i++) {
    const cx = i * s + (j % 2) * s / 2, cy = j * s * 0.92, g = x.createConicGradient(0.5 + rnd() * 0.25, cx, cy);
    [[0, 176], [0.12, 250], [0.25, 176], [0.4, 205], [0.5, 172], [0.62, 246], [0.75, 172], [0.9, 206], [1, 176]].forEach(([k, v]) => g.addColorStop(k, `rgb(${v},${v},${v})`));
    x.fillStyle = g; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.strokeStyle = 'rgba(60,60,60,.28)'; x.lineWidth = 1; x.stroke();
    x.strokeStyle = 'rgba(255,255,255,.12)'; for (let k = 5; k < r; k += 4) { x.beginPath(); x.arc(cx, cy, k, 0, 7); x.stroke(); }
  }
});
/** Geneva stripes: each band catches the light on one side. */
const stripes = () => tex(1024, 256, (x, w, h) => { const n = 9, s = w / n; for (let i = 0; i < n; i++) { const g = x.createLinearGradient(i * s, 0, (i + 1) * s, 0); g.addColorStop(0, '#a9a9a9'); g.addColorStop(0.08, '#c4c4c4'); g.addColorStop(0.75, '#f6f6f6'); g.addColorStop(1, '#ffffff'); x.fillStyle = g; x.fillRect(i * s, 0, s + 1, h); }
  for (let i = 0; i < 1500; i++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.09})`; x.fillRect(rnd() * w, 0, 1, h); } });
/** Fine lines around a centre. `burst` makes them run outward, like a sunburst dial. */
const brushed = burst => tex(512, 512, (x, w) => { const c = w / 2, g = x.createConicGradient(0.4, c, c), n = 14;
  for (let i = 0; i <= n; i++) { const v = i % n === 0 ? 215 : 176 + rnd() * 76 | 0; g.addColorStop(i / n, `rgb(${v},${v},${v})`); } x.fillStyle = g; x.fillRect(0, 0, w, w);
  if (burst) for (let i = 0; i < 900; i++) { const a = rnd() * 6.283; x.strokeStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.1})`; x.beginPath(); x.moveTo(c, c); x.lineTo(c + Math.cos(a) * w, c + Math.sin(a) * w); x.stroke(); }
  else for (let r = 2; r < c * 1.45; r += 1.5) { x.strokeStyle = `rgba(${rnd() < 0.5 ? '0,0,0' : '255,255,255'},${rnd() * 0.13})`; x.beginPath(); x.arc(c, c, r, 0, 7); x.stroke(); } });
/** Leather grain as a height map. */
const grain = () => tex(512, 512, (x, w) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, w); for (let i = 0; i < 5200; i++) { const px = rnd() * w, py = rnd() * w, r = 2.5 + rnd() * 5, g = x.createRadialGradient(px, py, 0, px, py, r), v = rnd() < 0.5 ? 255 : 0; g.addColorStop(0, `rgba(${v},${v},${v},.3)`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g; for (const ox of [0, w, -w]) for (const oy of [0, w, -w]) if (px + ox > -9 && px + ox < w + 9 && py + oy > -9 && py + oy < w + 9) { x.setTransform(1, 0, 0, 1, ox, oy); x.fillRect(px - r, py - r, r * 2, r * 2); } x.setTransform(1, 0, 0, 1, 0, 0); } }, { srgb: false, repeat: 1 });

export const T = {};
export const M = {};
const metal = (color, rough, extra = {}) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness: rough, ...extra });
export function makeMaterials() {
  T.perlage = perlage(); T.stripes = stripes(); T.ring = brushed(false); T.sun = brushed(true); T.grain = grain();
  Object.assign(M, {
    plate: metal('#b9bdc0', 0.36, { map: T.perlage }), deep: metal('#7d8286', 0.42, { map: T.perlage }), bridge: metal('#c6cacd', 0.3, { map: T.stripes }),
    wheel: metal('#e6c283', 0.27, { map: T.ring }), steel: metal('#d4d8dc', 0.2, { map: T.ring }), polish: metal('#e4e7ea', 0.09), holder: metal('#aeb4b8', 0.34, { map: T.ring }),
    gold: metal('#ecc47c', 0.2), rotor: metal('#ecc684', 0.28, { map: T.stripes }), blue: metal('#203a80', 0.17), black: metal('#24262b', 0.12), spring: metal('#4a5f92', 0.24, { side: THREE.DoubleSide }), hair: metal('#7f97c9', 0.2, { side: THREE.DoubleSide }),
    ruby: new THREE.MeshPhysicalMaterial({ color: '#c0062f', roughness: 0.06, metalness: 0, emissive: '#5c0014', emissiveIntensity: 0.55, clearcoat: 1, clearcoatRoughness: 0.04 }),
    table: new THREE.MeshStandardMaterial({ color: '#1f5a60', roughness: 0.72, bumpMap: T.grain, bumpScale: 1.6 }),
    white: new THREE.MeshStandardMaterial({ color: '#f4f4f1', roughness: 0.35 }), dark: new THREE.MeshStandardMaterial({ color: '#15171a', roughness: 0.55 }),
    gem: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, metalness: 0.35, clearcoat: 1, flatShading: true, emissive: '#8fb4e0', emissiveIntensity: 0.25 }), red: new THREE.MeshStandardMaterial({ color: '#cf2f22', roughness: 0.35 }), thread: new THREE.MeshStandardMaterial({ color: '#d9cdb8', roughness: 0.9 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.02, metalness: 0, transparent: true, opacity: 0.12, clearcoat: 1, depthWrite: false }),
  });
  return M;
}
/** Colours of a calibre, blended in over time by the stage. */
export function calibreColours(c) { const k = v => new THREE.Color(v), dark = k(c.plate).multiplyScalar(0.55); return [[M.table, k(c.bg)], [M.plate, k(c.plate)], [M.deep, dark], [M.bridge, k(c.plate).lerp(k('#ffffff'), 0.12)], [M.wheel, k(c.wheel)], [M.steel, k(c.steel)]]; }

/** A photographer's light tent, bright enough to give metal real highlights. z is up. */
export function studioLight(renderer) {
  const s = new THREE.Scene(), box = (w, h, x, y, z, v, tint = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(v), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  const room = new THREE.Mesh(new THREE.SphereGeometry(30, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec3 p; void main(){ float u = p.z * .5 + .5; vec3 c = mix(vec3(.13,.135,.15), vec3(.42,.46,.52), smoothstep(.35, 1., u)); c += vec3(.5,.46,.4) * smoothstep(.55, 1., dot(p, normalize(vec3(-.45,.75,.6)))); gl_FragColor = vec4(c, 1.); }' }));
  s.add(room); box(13, 7, -7, 13, 15, 5.2, '#fff4e4'); box(5, 15, 15, 5, 9, 4.2, '#e6f0ff'); box(16, 2.2, 2, -16, 9, 5, '#ffffff'); box(3, 12, -16, -4, 7, 3.4, '#ffe9d0'); box(3, 3, 4, 3, 18, 7);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.012).texture; p.dispose(); return t;
}
