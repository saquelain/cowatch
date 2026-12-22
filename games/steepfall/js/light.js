/* Light, haze and time of day. Every material of the mountain goes through `outdoor`, so all of it sits in the same air. */
import * as THREE from './three-shim.js';
import { clamp, mix, noise, random } from './world.js';

THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping( vec3 color ) {
  color *= toneMappingExposure; float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) ); color = mix( vec3( l ), color, 1.06 );
  color = max( color, 0.0 ); color = color * ( 1.0 + color / 3.2 ) / ( 1.0 + color * 0.86 ); color = pow( color / 0.2, vec3( 1.12 ) ) * 0.2; return saturate( color );
}`);
export const TONE = THREE.CustomToneMapping;
const C = v => new THREE.Color(v);
/** Shared by every shader. */
export const U = { uSun: { value: new THREE.Vector3(0, 0.4, -1).normalize() }, uSunC: { value: C('#fff') }, uFogA: { value: C('#bcd') }, uFogB: { value: C('#fed') }, uFogD: { value: 0.0022 }, uTime: { value: 0 }, uLamp: { value: 0 }, uLampP: { value: new THREE.Vector3() }, uLampD: { value: new THREE.Vector3(0, 0, -1) }, uN: { value: null }, uNight: { value: 0 }, uTop: { value: C('#48a') }, uHor: { value: C('#cde') }, uCloud: { value: C('#fff') } };

const DAY = [
  { at: 0, el: 13, az: -34, sun: '#ffcb9c', i: 3.5, top: '#2f5fa6', hor: '#f3c3a0', fa: '#a9b9d6', fb: '#ffd3a2', sky: '#8fb0ea', gnd: '#7f8fb8', h: 1.4, ex: 1.08, n: 0 },
  { at: 1100, el: 27, az: -42, sun: '#ffe6c4', i: 3.7, top: '#1f62b8', hor: '#c4dcf0', fa: '#b3cbe6', fb: '#ffeccd', sky: '#8db8f2', gnd: '#8fa6cf', h: 1.45, ex: 1.12, n: 0 },
  { at: 2500, el: 34, az: 30, sun: '#fff3e0', i: 3.6, top: '#1a5cb4', hor: '#b9d8f0', fa: '#b4d0ea', fb: '#f6f2e6', sky: '#93bdf4', gnd: '#93aad0', h: 1.5, ex: 1.14, n: 0 },
  { at: 3700, el: 14, az: 38, sun: '#ffac62', i: 3.5, top: '#37558f', hor: '#f7b27c', fa: '#b0a5bd', fb: '#ffbd80', sky: '#8f9fd8', gnd: '#7d7fa8', h: 1.25, ex: 1.08, n: 0 },
  { at: 4500, el: 5, az: 24, sun: '#ff7f55', i: 2.1, top: '#26346c', hor: '#e0836f', fa: '#6f6a94', fb: '#f08f6e', sky: '#6a78c0', gnd: '#54568a', h: 1.1, ex: 1.08, n: 0.25 },
  { at: 5200, el: 32, az: -24, sun: '#a9c4ff', i: 1.05, top: '#060c22', hor: '#1f3560', fa: '#1b2a4c', fb: '#2f4a7c', sky: '#4462a8', gnd: '#26345f', h: 0.62, ex: 1.2, n: 1 },
  { at: 6700, el: 26, az: -30, sun: '#a9c4ff', i: 1, top: '#081028', hor: '#2b4270', fa: '#22345a', fb: '#3a5688', sky: '#4a68ae', gnd: '#2a3966', h: 0.62, ex: 1.2, n: 1 },
  { at: 7400, el: 13, az: -34, sun: '#ffcb9c', i: 3.5, top: '#2f5fa6', hor: '#f3c3a0', fa: '#a9b9d6', fb: '#ffd3a2', sky: '#8fb0ea', gnd: '#7f8fb8', h: 1.4, ex: 1.08, n: 0 },
];
DAY.forEach(k => { for (const q of ['sun', 'top', 'hor', 'fa', 'fb', 'sky', 'gnd']) k[q] = C(k[q]); });
/** Sets the whole mood for a point on the way down. */
export function timeOfDay(d, sun, hemi, gl) {
  const t = ((d % 7400) + 7400) % 7400; let i = 0; while (i < DAY.length - 2 && DAY[i + 1].at <= t) i++; const a = DAY[i], b = DAY[i + 1], k = clamp((t - a.at) / (b.at - a.at), 0, 1), m = q => mix(a[q], b[q], k), c = (q, to) => to.lerpColors(a[q], b[q], k), R = Math.PI / 180, el = m('el') * R, az = m('az') * R;
  U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); c('sun', sun.color); sun.intensity = m('i'); c('sky', hemi.color); c('gnd', hemi.groundColor); hemi.intensity = m('h'); c('fa', U.uFogA.value); c('fb', U.uFogB.value); c('top', U.uTop.value); c('hor', U.uHor.value); U.uSunC.value.copy(sun.color).multiplyScalar(sun.intensity / 3.5); U.uNight.value = m('n'); U.uCloud.value.copy(sun.color).multiplyScalar(0.3 * hemi.intensity).lerp(U.uFogA.value, 0.62).multiplyScalar(1.15); gl.toneMappingExposure = m('ex'); return m('n');
}

/** Puts a standard material outdoors: haze that glows towards the sun, and the skier's headlamp at night. */
export function outdoor(mat, { frag = '', norm = '', pars = '', vert = '', vpars = '', fog = 1, add = {} } = {}) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, add);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vB; ${vpars}`).replace('#include <begin_vertex>', `#include <begin_vertex>\n vB = position; ${vert}`).replace('#include <project_vertex>', `#include <project_vertex>\n { vec4 q = vec4( transformed, 1.0 );\n#ifdef USE_INSTANCING\n q = instanceMatrix * q;\n#endif\n vW = ( modelMatrix * q ).xyz; }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; varying vec3 vB; uniform vec3 uSun, uSunC, uFogA, uFogB, uLampP, uLampD; uniform float uFogD, uTime, uLamp, uNight; uniform sampler2D uN; ${pars}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n vec3 wn = inverseTransformDirection( normal, viewMatrix ); float vD = distance( vW, cameraPosition ); ${norm} normal = normalize( ( viewMatrix * vec4( wn, 0.0 ) ).xyz ); ${frag}`)
      .replace('#include <opaque_fragment>', `if ( uLamp > 0.01 ) { vec3 q = vW - uLampP; float l = length( q ); outgoingLight += diffuseColor.rgb * vec3( 1.0, 0.93, 0.8 ) * uLamp * pow( smoothstep( 0.6, 1.0, dot( q / l, uLampD ) ), 2.5 ) * exp( -l * 0.03 ) * smoothstep( 1.0, 15.0, l ) * ( 0.35 + 0.65 * max( dot( wn, -q / l ), 0.0 ) ) * 2.2; }\n#include <opaque_fragment>`)
      .replace('#include <tonemapping_fragment>', `{ vec3 q = vW - cameraPosition; float l = length( q ); q /= l; float f = ( 1.0 - exp( -pow( l * uFogD, 1.6 ) ) ) * ${fog.toFixed(3)}, g = pow( max( dot( q, uSun ), 0.0 ), 5.0 ); gl_FragColor.rgb = mix( gl_FragColor.rgb, mix( uFogA, uFogB, g ), f ); }\n#include <tonemapping_fragment>`);
  };
  mat.customProgramCacheKey = () => pars + frag + norm + vert + fog; return mat;
}

/** A tile of wind-packed snow: slope in red and green, height in blue, single crystals in alpha. */
export function snowTile() {
  const n = 256, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4), r = random(3), wrap = (f, x, y) => { const a = x / n, b = y / n; return mix(mix(f(x, y), f(x - n, y), a), mix(f(x, y - n), f(x - n, y - n), a), b); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = wrap((a, b) => noise(a / 38 + 90, b / 24 + 90) * 1.0 + noise(a / 15 + 50, b / 9 + 50) * 0.5 + noise(a / 6, b / 5) * 0.24 + noise(a / 2.6, b / 2.6) * 0.12, x, y);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4, g = (a, b) => h[((b + n) % n) * n + (a + n) % n]; d[o] = clamp(128 + (g(x - 1, y) - g(x + 1, y)) * 300, 0, 255); d[o + 1] = clamp(128 + (g(x, y - 1) - g(x, y + 1)) * 300, 0, 255); d[o + 2] = clamp(128 + h[y * n + x] * 80, 0, 255); d[o + 3] = r() * 255; }
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; U.uN.value = t; return t;
}
const SNOWPARS = `float rockiness; vec3 stone( vec3 p ) { float a = texture2D( uN, p.xz * 0.05 + p.y * 0.021 ).b, b = texture2D( uN, vec2( p.x + p.z, p.y * 2.6 ) * 0.09 ).b, c = texture2D( uN, p.xy * 0.31 + p.z * 0.17 ).b; return mix( vec3( 0.055, 0.056, 0.064 ), vec3( 0.23, 0.215, 0.2 ), clamp( a * 0.5 + b * 0.55 + c * 0.35 - 0.2, 0.0, 1.0 ) ); }`;
const SNOWNORM = (lo, hi) => `{ float near = exp( -vD * 0.022 ); vec4 a = texture2D( uN, vW.xz * 0.043 ), b = texture2D( uN, vW.xz * 0.21 ), e = texture2D( uN, vW.xz * 0.93 ); float gy = wn.y + ( a.b - 0.5 ) * 0.34 + ( b.b - 0.5 ) * 0.2; rockiness = smoothstep( ${hi}, ${lo}, gy ); wn.xz += ( ( a.rg - 0.5 ) * 0.5 * exp( -vD * 0.006 ) + ( b.rg - 0.5 ) * 0.42 * near + ( e.rg - 0.5 ) * 0.3 * exp( -vD * 0.09 ) ) * smoothstep( 0.05, 0.6, wn.y ); wn.xz += ( e.rg - 0.5 ) * rockiness * 1.2; wn = normalize( wn ); }`;
const SNOWFRAG = `{ vec3 snow = vec3( 0.86, 0.9, 0.97 ) * ( 0.93 + 0.12 * texture2D( uN, vW.xz * 0.07 ).b ); diffuseColor.rgb = mix( snow, stone( vW ), rockiness ); roughnessFactor = mix( 0.78, 0.92, rockiness );
  vec3 vd = normalize( cameraPosition - vW ); float g = texture2D( uN, vW.xz * 1.7 ).a, tw = fract( g * 9.0 + dot( vd, vec3( 23.0, 17.0, 31.0 ) ) ); totalEmissiveRadiance += uSunC * ( 1.0 - rockiness ) * smoothstep( 0.955, 1.0, tw ) * step( 0.62, g ) * exp( -vD * 0.06 ) * 1.3 * ( 1.0 - uNight * 0.6 );
  float through = pow( max( dot( -vd, uSun ), 0.0 ), 3.0 ); totalEmissiveRadiance += uSunC * snow * ( 1.0 - rockiness ) * through * 0.1; }`;
export const snowMaterial = (lo = '0.5', hi = '0.62') => outdoor(new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.8, metalness: 0 }), { pars: SNOWPARS, norm: SNOWNORM(lo, hi), frag: SNOWFRAG });

/** Sky, far peaks and the sea of clouds. They travel with the camera. */
export function makeSky() {
  const g = new THREE.Group(), sky = new THREE.Mesh(new THREE.SphereGeometry(6000, 48, 32), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: `varying vec3 d; uniform vec3 uSun, uSunC, uTop, uHor, uFogA, uFogB; uniform float uTime, uNight; uniform sampler2D uN;
    void main(){ vec3 v = normalize( d ); float h = max( v.y, 0.0 ), s = max( dot( v, uSun ), 0.0 ); vec3 c = mix( uHor, uTop, pow( smoothstep( 0.0, 0.62, h ), 0.62 ) ); c = mix( c, mix( uFogA, uFogB, pow( s, 5.0 ) ), exp( -h * 13.0 ) );
      c += uSunC * ( pow( s, 7.0 ) * 0.16 + pow( s, 60.0 ) * 0.35 + pow( s, 900.0 ) * 2.0 ) * ( 1.0 - uNight * 0.8 ) + uSunC * smoothstep( 0.99965, 0.99985, s ) * mix( 14.0, 5.0, uNight );
      if ( v.y > 0.02 ) { vec2 q = v.xz / ( v.y + 0.16 ); float a = texture2D( uN, q * 0.035 + uTime * 0.0006 ).b, b = texture2D( uN, q * vec2( 0.17, 0.07 ) + uTime * 0.001 ).b; float k = smoothstep( 0.52, 0.86, a * 0.72 + b * 0.38 ) * smoothstep( 0.02, 0.22, v.y ); c = mix( c, mix( uHor, vec3( 1.0 ), 0.35 ) * ( 1.0 - uNight * 0.9 ) + uSunC * pow( s, 4.0 ) * 0.5, k * 0.5 );
        if ( uNight > 0.05 ) { vec2 w = q * 2.1; float r = texture2D( uN, w ).a; c += vec3( 0.8, 0.88, 1.0 ) * smoothstep( 0.985, 1.0, r ) * uNight * smoothstep( 0.05, 0.3, v.y ) * 0.9; float x = v.x * 3.0 + texture2D( uN, vec2( v.x * 0.35 + uTime * 0.004, 0.3 ) ).b * 2.4, y = v.y - 0.2 - 0.07 * sin( x * 1.7 + uTime * 0.12 ); float au = exp( -y * 9.0 ) * smoothstep( -0.03, 0.03, y ) * ( 0.45 + 0.55 * texture2D( uN, vec2( x * 0.24, uTime * 0.006 ) ).b ) * smoothstep( 0.2, -0.5, v.z ); c += mix( vec3( 0.1, 0.95, 0.55 ), vec3( 0.5, 0.25, 0.9 ), smoothstep( 0.0, 0.3, y ) ) * au * uNight * 0.55; } }
      gl_FragColor = vec4( c, 1.0 );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); sky.renderOrder = -10; sky.frustumCulled = false; g.add(sky);
  // far peaks: ridges with real slopes, lit by the same sun
  for (const [R0, R1, base, top, seed, fog, wide] of [[2300, 4300, -900, 780, 7, 0.55, 150], [1500, 2500, -900, 420, 31, 0.36, 170]]) {
    const A = 260, Q = 34, pos = [], idx = [], rr = random(seed), tops = Array.from({ length: 13 }, (_, i) => { const a = ((i + 0.2 + rr() * 0.6) / 13 - 0.5) * wide * 1.9 * Math.PI / 180, r = mix(R0, R1, 0.35 + rr() * 0.4); return [Math.sin(a) * r, -Math.cos(a) * r, (0.55 + rr() * 0.5) * mix(0.55, 1, smoothV(Math.abs(a) * 57.3)), 520 + rr() * 480]; }); for (let j = 0; j <= Q; j++) for (let i = 0; i <= A; i++) { const a = (i / A - 0.5) * wide * 2 * Math.PI / 180, k = j / Q, r = mix(R0, R1, k), x = Math.sin(a) * r, z = -Math.cos(a) * r; let h = 0.12, f = 1 / 420, am = 1, n = 0; for (let o = 0; o < 5; o++) { n += (1 - Math.abs(noise(x * f + seed * 13, z * f + seed * 7)) * 1.6) * am; f *= 2.1; am *= 0.5; } const wx = x + noise(x / 260, z / 260) * 130, wz = z + noise(x / 260 + 40, z / 260) * 130; for (const [px, pz, ph, pr] of tops) { const q = Math.hypot(wx - px, wz - pz) / pr; if (q < 1.6) h = Math.max(h, ph * (0.28 * Math.exp(-q * q * 2) + 0.78 * Math.max(0, 1 - q) ** 1.15)); } const ridge = Math.min(1, Math.sin(k * Math.PI) * 3); pos.push(x, base + (h + n * 0.075 * Math.min(1, h * 2.4)) * (top - base) * ridge, z); }
    for (let j = 0; j < Q; j++) for (let i = 0; i < A; i++) { const o = j * (A + 1) + i; idx.push(o, o + 1, o + A + 1, o + 1, o + A + 2, o + A + 1); } const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    const m = outdoor(new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.95, side: THREE.DoubleSide }), { pars: SNOWPARS, fog: 0.001, norm: `{ vec4 a = texture2D( uN, vB.xz * 0.0021 ), b = texture2D( uN, vB.xz * 0.009 ); rockiness = smoothstep( 0.72, 0.5, wn.y + ( a.b - 0.5 ) * 0.5 + ( b.b - 0.5 ) * 0.4 ); wn.xz += ( a.rg - 0.5 ) * 0.7 + ( b.rg - 0.5 ) * 0.7; wn = normalize( wn ); }`, frag: `diffuseColor.rgb = mix( vec3( 0.84, 0.88, 0.95 ), vec3( 0.12, 0.13, 0.16 ), rockiness );` });
    const old = m.onBeforeCompile; m.onBeforeCompile = s => { old(s); s.fragmentShader = s.fragmentShader.replace('#include <tonemapping_fragment>', `{ vec3 q = normalize( vW - cameraPosition ); vec3 fc = mix( uFogA, uFogB, pow( max( dot( q, uSun ), 0.0 ), 5.0 ) ); gl_FragColor.rgb = mix( gl_FragColor.rgb, fc, clamp( ${fog} + smoothstep( 60.0, -520.0, vB.y ) * 0.7, 0.0, 1.0 ) ); }\n#include <tonemapping_fragment>`); }; m.customProgramCacheKey = () => 'peaks' + seed;
    const mesh = new THREE.Mesh(geo, m); mesh.frustumCulled = false; mesh.renderOrder = -9 + (seed > 10 ? 1 : 0); g.add(mesh);
  }
  const sea = new THREE.Mesh(new THREE.CircleGeometry(5200, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: U, vertexShader: 'varying vec3 p; void main(){ vec4 q = modelMatrix * vec4( position, 1.0 ); p = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }', fragmentShader: `varying vec3 p; uniform vec3 uSun, uSunC, uFogA, uFogB, uCloud; uniform float uTime; uniform sampler2D uN; void main(){ vec3 q = p - cameraPosition; float l = length( q ); q /= l; vec2 u = p.xz * 0.00022; float a = texture2D( uN, u + uTime * 0.0005 ).b, b = texture2D( uN, u * 3.7 - uTime * 0.0009 ).b, c = texture2D( uN, u * 13.0 + uTime * 0.001 ).b, h = a * 0.55 + b * 0.32 + c * 0.13, h2 = texture2D( uN, u + uTime * 0.0005 + uSun.xz * 0.012 ).b * 0.55 + texture2D( uN, u * 3.7 - uTime * 0.0009 + uSun.xz * 0.02 ).b * 0.32 + c * 0.13; vec3 fc = mix( uFogA, uFogB, pow( max( dot( q, uSun ), 0.0 ), 5.0 ) ); vec3 col = uCloud + uSunC * clamp( ( h - h2 ) * 2.6 + 0.16, 0.0, 0.6 ); col = mix( col, fc, smoothstep( 1200.0, 4200.0, l ) ); gl_FragColor = vec4( col, smoothstep( 0.25, 0.47, h ) * 0.96 );\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); sea.position.y = -470; sea.renderOrder = -7; sea.frustumCulled = false; g.add(sea);
  return g;
}
const smoothV = a => clamp((a - 4) / 34, 0, 1);
export { THREE };
