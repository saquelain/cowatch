/* Studio: light, metals, paints and rubber for realistic machines. Used by every model in this folder.
   Everything is drawn in code. Materials are made once and shared; `own()` gives a model its own copy to recolour or make see-through. */
import { THREE } from './three.js';

// ---- picture grade: neutral film curve, a touch more contrast, cool shadows and warm lights ----
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping( vec3 color ) {
  color = NeutralToneMapping( color ); float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
  color = pow( max( color, 0.0 ) / 0.2, vec3( 1.1 ) ) * 0.2;
  return saturate( color * mix( vec3( 0.95, 0.99, 1.06 ), vec3( 1.02, 1.0, 0.97 ), smoothstep( 0.0, 0.5, l ) ) );
}`);

/** Renderer settings that the materials were tuned for. */
export function setup(renderer) { renderer.toneMapping = THREE.CustomToneMapping; renderer.toneMappingExposure = 1; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; return renderer; }

/** A photographer's light tent as an environment map. y is up. Set the result as `scene.environment`. */
export function studioLight(renderer) {
  const s = new THREE.Scene(), box = (w, h, x, y, z, v, tint = '#ffffff') => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(tint).multiplyScalar(v), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  s.add(new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), new THREE.ShaderMaterial({ side: THREE.BackSide, vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: 'varying vec3 p; void main(){ float u = p.y * .5 + .5; vec3 c = mix(vec3(.235,.235,.24), vec3(.36,.385,.42), smoothstep(.42, 1., u)); c *= mix(.8, 1., smoothstep(.0, .16, abs(p.y + .03))); c += vec3(.4,.37,.32) * smoothstep(.6, 1., dot(p, normalize(vec3(-.45,.6,.75)))); gl_FragColor = vec4(c, 1.); }' })));
  box(15, 8, -8, 17, 9, 5.6, '#fff3e2'); box(10, 14, -15, 5, 13, 2.5, '#fff4e6'); box(5, 17, 18, 6, 7, 4.4, '#e9f1ff'); box(3, 15, -19, 5, -5, 3.6, '#ffe8cf'); box(20, 3, 0, 12, -18, 4.6); box(6, 13, 12, 4, -15, 2.6, '#eef4ff'); box(12, 16, 4, 4, 20, 1.5); box(4, 4, 5, 21, 2, 7); box(30, 9, 0, -14, 12, 0.6, '#fff8ee');
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.01).texture; p.dispose(); return t;
}

// ---- surfaces ----
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
export function tex(w, h, draw, { srgb = true, repeat = null } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t;
}
/** Soft dots that join up at the edges: the skin of cast metal, rubber and powder coat. */
const dots = (n, r0, r1, a) => (x, w) => { x.fillStyle = '#808080'; x.fillRect(0, 0, w, w); for (let i = 0; i < n; i++) { const r = r0 + rnd() * (r1 - r0), px = rnd() * w, py = rnd() * w, v = rnd() < 0.5 ? 255 : 0; for (const ox of [0, w, -w]) for (const oy of [0, w, -w]) { const X = px + ox, Y = py + oy; if (X < -r || X > w + r || Y < -r || Y > w + r) continue; const g = x.createRadialGradient(X, Y, 0, X, Y, r); g.addColorStop(0, `rgba(${v},${v},${v},${a})`); g.addColorStop(1, `rgba(${v},${v},${v},0)`); x.fillStyle = g; x.fillRect(X - r, Y - r, r * 2, r * 2); } } };
/** Wrinkle paint: small raised cells with soft valleys between them. */
const wrinkle = (x, w) => { const n = 44, s = w / n, P = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) P.push([(i + rnd()) * s, (j + rnd()) * s]); const im = x.createImageData(w, w), d = im.data;
  for (let y = 0; y < w; y++) for (let q = 0; q < w; q++) { const ci = q / s | 0, cj = y / s | 0; let a = 1e9, b = 1e9; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const I = ci + i, J = cj + j, p = P[(J + n) % n * n + (I + n) % n], dx = p[0] + (I < 0 ? -w : I >= n ? w : 0) - q, dy = p[1] + (J < 0 ? -w : J >= n ? w : 0) - y, e = dx * dx + dy * dy; if (e < a) { b = a; a = e; } else if (e < b) b = e; } const v = 70 + 185 * Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / (s * 0.55)) ** 0.6, o = (y * w + q) * 4; d[o] = d[o + 1] = d[o + 2] = v; d[o + 3] = 255; } x.putImageData(im, 0, 0); };
/** Straight fine scratches, as left by a belt sander. */
const lines = (x, w, h) => { x.fillStyle = '#f0f0f0'; x.fillRect(0, 0, w, h); for (let i = 0; i < 6000; i++) { const v = rnd() < 0.5 ? 0 : 255; x.fillStyle = `rgba(${v},${v},${v},${rnd() * 0.05})`; const l = w * (0.05 + rnd() * 0.35), px = rnd() * w, py = rnd() * h | 0; x.fillRect(px, py, l, 1); if (px + l > w) x.fillRect(0, py, px + l - w, 1); } };
/** Turned on a lathe: rings round the middle that flash as you move. */
const rings = (x, w) => { const c = w / 2, g = x.createConicGradient(0.4, c, c); for (let i = 0; i <= 14; i++) { const v = i % 14 === 0 ? 214 : 168 + rnd() * 84 | 0; g.addColorStop(i / 14, `rgb(${v},${v},${v})`); } x.fillStyle = g; x.fillRect(0, 0, w, w); for (let r = 2; r < c * 1.45; r += 1.4) { const v = rnd() < 0.5 ? 0 : 255; x.strokeStyle = `rgba(${v},${v},${v},${rnd() * 0.15})`; x.beginPath(); x.arc(c, c, r, 0, 7); x.stroke(); } };
/** Exhaust steel after a hard run: blue and violet by the port, straw, then bare metal. */
const heat = (x, w, h) => { const g = x.createLinearGradient(0, 0, w, 0); [[0, '#8f949c'], [0.05, '#7f8dad'], [0.12, '#8a80a8'], [0.2, '#b08c8f'], [0.3, '#cda676'], [0.44, '#d8c39c'], [0.66, '#d0cbc1'], [1, '#c4c5c6']].forEach(([k, c]) => g.addColorStop(k, c)); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { x.fillStyle = `rgba(${rnd() < 0.5 ? '20,20,30' : '255,250,240'},${rnd() * 0.07})`; x.fillRect(rnd() * w, 0, 1 + rnd() * 2, h); } };
/** Woven steel hose. */
const braid = (x, w) => { x.fillStyle = '#3a3c40'; x.fillRect(0, 0, w, w); const n = 8, s = w / n; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const up = (i + j) % 2, g = x.createLinearGradient(i * s, j * s, i * s + (up ? s : 0), j * s + (up ? 0 : s)); g.addColorStop(0, '#6c7076'); g.addColorStop(0.5, '#e8ebee'); g.addColorStop(1, '#6c7076'); x.fillStyle = g; x.fillRect(i * s + 1, j * s + 1, s - 2, s - 2); x.strokeStyle = 'rgba(30,32,36,.55)'; for (let k = 1; k < 4; k++) { x.beginPath(); if (up) { x.moveTo(i * s, (j + k / 4) * s); x.lineTo((i + 1) * s, (j + k / 4) * s); } else { x.moveTo((i + k / 4) * s, j * s); x.lineTo((i + k / 4) * s, (j + 1) * s); } x.stroke(); } } };
/** Dark links with bright pins, for chains. One link is one repeat. */
const links = (x, w, h) => { x.fillStyle = '#1b1c1f'; x.fillRect(0, 0, w, h); for (let k = 0; k < 2; k++) for (const [a, b] of [[0.04, 0.3], [0.7, 0.96]]) { x.fillStyle = k ? '#8f959c' : '#b9bec4'; x.beginPath(); x.roundRect(k * w / 2 + 2, h * a, w / 2 - 4, h * (b - a), 14); x.fill(); } x.fillStyle = '#e8ebee'; for (const q of [0.12, 0.38, 0.62, 0.88]) x.fillRect(w * q - 5, h * 0.05, 10, h * 0.9); };

const T = {}, lib = {}; let ready = false;
const metal = (color, roughness, extra) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, ...extra }), std = (color, roughness, extra) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
function make() {
  if (ready) return; ready = true; const bump = { srgb: false, repeat: [1, 1] };
  T.cast = tex(512, 512, dots(22000, 1, 3.4, 0.3), { srgb: false, repeat: [1.5, 1.5] }); T.fine = tex(256, 256, dots(5000, 1, 3, 0.35), { srgb: false, repeat: [3, 3] }); T.wrinkle = tex(512, 512, wrinkle, { srgb: false, repeat: [1.6, 1.6] }); T.lines = tex(512, 512, lines, { repeat: [1, 1] }); T.rings = tex(512, 512, rings); T.heat = tex(512, 16, heat); T.braid = tex(256, 256, braid, { repeat: [1, 1] }); T.links = tex(256, 64, links, { repeat: [1, 1] });
  Object.assign(lib, {
    cast: metal('#b7babc', 0.47, { bumpMap: T.cast, bumpScale: 0.55 }), castDark: metal('#5d6166', 0.5, { bumpMap: T.cast, bumpScale: 0.55 }), milled: metal('#c9cdd1', 0.27, { map: T.lines }), turned: metal('#cfd3d7', 0.24, { map: T.rings }), steel: metal('#b4b9bf', 0.23), forged: metal('#8b9096', 0.36, { bumpMap: T.fine, bumpScale: 0.35 }), chrome: metal('#e9ecef', 0.045), polish: metal('#dfe3e6', 0.1),
    dark: metal('#2c2f34', 0.34), zinc: metal('#cbc9c0', 0.27), brass: metal('#f2d08c', 0.31, { map: T.lines }), brassTurned: metal('#f0cd8a', 0.22, { map: T.rings }), brassPolish: metal('#eec583', 0.14), copper: metal('#c8764a', 0.26), titanium: metal('#ffffff', 0.21, { map: T.heat }), braid: metal('#d5d8db', 0.36, { map: T.braid, bumpMap: T.braid, bumpScale: 1.2 }),
    paint: new THREE.MeshPhysicalMaterial({ color: '#a80f16', roughness: 0.47, metalness: 0.12, bumpMap: T.wrinkle, bumpScale: 0.8, clearcoat: 0.35, clearcoatRoughness: 0.42 }), anodised: metal('#1e4fa8', 0.22), black: std('#15171a', 0.46, { bumpMap: T.fine, bumpScale: 0.5 }), plastic: std('#1b1d20', 0.36), rubber: std('#17181a', 0.74, { bumpMap: T.fine, bumpScale: 0.4 }), hole: std('#040405', 1, { envMapIntensity: 0.2 }), chain: metal('#ffffff', 0.3, { map: T.links }), red: std('#b8231c', 0.4), enamel: new THREE.MeshPhysicalMaterial({ color: '#d9dcdd', roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15 }), yellow: std('#e0a913', 0.42), graphite: metal('#4a4d52', 0.4, { bumpMap: T.fine, bumpScale: 0.3 }), satin: new THREE.MeshPhysicalMaterial({ color: '#dfe1e0', roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.3 }), visor: new THREE.MeshPhysicalMaterial({ color: '#07080a', roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 }), accent: std('#d8541c', 0.4), gloss: new THREE.MeshPhysicalMaterial({ color: '#0d3b2a', roughness: 0.36, metalness: 0.15, clearcoat: 1, clearcoatRoughness: 0.035 }), leather: std('#4a2a18', 0.55, { bumpMap: T.cast, bumpScale: 0.6 }), tyre: std('#1a1a1b', 0.82, { bumpMap: T.fine, bumpScale: 0.5 }), cell: std('#2f6f58', 0.35), board: std('#123528', 0.5), oil: new THREE.MeshPhysicalMaterial({ color: '#1c1204', roughness: 0.05, clearcoat: 1 }), nickel: metal('#dcd8ce', 0.24, { map: T.lines }),
  });
}
/** A shared material by name. */
export function mat(name) { make(); if (!lib[name]) throw new Error(`No material "${name}"`); return lib[name]; }
export const surface = name => { make(); return T[name]; };
/** A model's own copy. Needed for anything that is recoloured or that `ghost()` makes see-through. */
export function own(name, extra) {
  const m = mat(name).clone(); if (extra) m.setValues(extra); const g = m.userData.ghost = { value: 0 };
  m.onBeforeCompile = s => { s.uniforms.uGhost = g; s.fragmentShader = s.fragmentShader.replace('void main() {', 'uniform float uGhost;\nvoid main() {').replace('#include <opaque_fragment>', 'if (uGhost > 0.) { float gf = pow(1. - abs(dot(normalize(normal), normalize(vViewPosition))), 2.4); diffuseColor.a *= mix(1., .02 + .42 * gf, uGhost); }\n#include <opaque_fragment>'); }; m.customProgramCacheKey = () => 'ghost'; return m;
}
/** A see-through pane: windscreens, sights, tubes. */
export const pane = (color = '#dfe9ee', opacity = 0.16) => new THREE.MeshPhysicalMaterial({ color, metalness: 0, roughness: 0.04, transparent: true, opacity, side: THREE.DoubleSide, depthWrite: false, clearcoat: 1, clearcoatRoughness: 0.03 });
/** Turns materials from `own()` to glass, 0 to 1, so the works behind them show. */
export function ghost(list, k) { for (const m of list) { m.userData.ghost.value = k; const see = k > 0.002; if (m.transparent !== see) { m.transparent = see; m.needsUpdate = true; } m.depthWrite = k < 0.35; } }
/** Words cut into or printed on a surface: a thin plate with a see-through background. `lines`: [text, size, y] with sizes in parts of the height. */
export function words(w, h, lines, { color = '#1a1208', font = '600 {s}px Barlow, Arial, sans-serif', metalness = 0.4, roughness = 0.5, spacing = '0px', cut = true } = {}) {
  const W = 1024, H = Math.round(W * h / w), t = tex(W, H, x => { x.textAlign = 'center'; x.textBaseline = 'middle'; x.letterSpacing = spacing; for (const [s, size, y] of lines) { x.font = font.replace('{s}', Math.round(size * H)); if (cut) { x.fillStyle = 'rgba(255,240,205,.75)'; x.fillText(s, W / 2 + 1, y * H + 3); } x.fillStyle = color; x.fillText(s, W / 2, y * H); } });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, transparent: true, metalness, roughness, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false })); m.receiveShadow = true; return m;
}
