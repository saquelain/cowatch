/* The look of the picture: a film-like colour grade, and a photo studio's soft boxes to light every surface. */
import * as THREE from './three-shim.js';

const SAT = 0.74, CON = 1.12;
THREE.ShaderChunk.tonemapping_pars_fragment = THREE.ShaderChunk.tonemapping_pars_fragment.replace('vec3 CustomToneMapping( vec3 color ) { return color; }', `
vec3 CustomToneMapping( vec3 color ) {
  color = NeutralToneMapping( color ); float l = dot( color, vec3( 0.2126, 0.7152, 0.0722 ) );
  color = max( mix( vec3( l ), color, ${SAT.toFixed(2)} ), 0.0 );
  color = pow( color / 0.2, vec3( ${CON.toFixed(2)} ) ) * 0.2;
  color *= mix( vec3( 0.94, 0.99, 1.08 ), vec3( 1.035, 1.0, 0.95 ), smoothstep( 0.0, 0.5, l ) );
  return saturate( color );
}`);
export const TONE = THREE.CustomToneMapping;
/** The same grade for plain colours the renderer leaves alone (background, fog). */
export function graded(hex) {
  const c = new THREE.Color(hex), l = c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722, u = Math.min(1, l / 0.5), k = u * u * (3 - 2 * u);
  [['r', 0.94, 1.035], ['g', 0.99, 1], ['b', 1.08, 0.95]].forEach(([q, a, b]) => { c[q] = Math.min(1, ((l + (c[q] - l) * SAT) / 0.2) ** CON * 0.2 * (a + (b - a) * k)); });
  return c;
}
let env = null;
/** Reflections of a softly lit studio, as a panorama. */
export function studio() {
  if (env) return env;
  const c = document.createElement('canvas'); c.width = 512; c.height = 256; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, '#c9d2e6'); g.addColorStop(0.45, '#767f96'); g.addColorStop(0.55, '#4b4a55'); g.addColorStop(1, '#2b2627'); x.fillStyle = g; x.fillRect(0, 0, 512, 256);
  x.filter = 'blur(7px)'; for (const [a, b, w, h, col] of [[96, 40, 90, 60, '#fff6e8'], [330, 52, 60, 78, '#e6efff'], [214, 18, 110, 22, '#ffffff'], [450, 70, 34, 80, '#ffe2c4']]) { x.fillStyle = col; x.fillRect(a, b, w, h); }
  env = new THREE.CanvasTexture(c); env.colorSpace = THREE.SRGBColorSpace; env.mapping = THREE.EquirectangularReflectionMapping; return env;
}
