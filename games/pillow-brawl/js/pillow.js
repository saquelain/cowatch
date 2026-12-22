/* The weapons: soft, bendy things to hit people with. Built along +Y from the grip at the origin. */
import * as THREE from './three-shim.js';
import { BufferGeometryUtils } from './three-shim.js';
import { Lump, pattern, rbox, sph, cyl, cone, tor, cap } from './build.js';

/** Superellipsoid cushion: w wide, l long, d deep, with pinched corners. */
function cushion(w, l, d, { n = 26, pinch = 0.16, e = 0.45 } = {}) {
  const g = new THREE.SphereGeometry(1, n * 2, n), p = g.attributes.position, uv = [];
  const sp = (v, k) => Math.sign(v) * Math.pow(Math.abs(v), k);
  for (let i = 0; i < p.count; i++) {
    let x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const r = Math.hypot(x, y) || 1e-6, ax = x / r, ay = y / r;
    const m = Math.pow(Math.pow(Math.abs(ax), 2 / e) + Math.pow(Math.abs(ay), 2 / e), -e / 2);   // round square outline
    let px = ax * m * r, py = ay * m * r;
    const corner = Math.abs(px * py);
    const depth = sp(z, 0.8) * (1 - 0.82 * Math.pow(Math.min(1, r), 5));
    px *= 1 - pinch * (1 - Math.abs(py)) * Math.abs(px) * 0.6 + corner * 0.05; py *= 1 - pinch * (1 - Math.abs(px)) * Math.abs(py) * 0.6 + corner * 0.05;
    p.setXYZ(i, px * w / 2, py * l / 2 + l * 0.42, depth * d / 2);
    uv.push(px * w * 1.6 + 0.5, (py * l) * 1.6 + 0.5);
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
function extrude(shape, depth, bevel = 0.05, scale = 1) {
  let g = new THREE.ExtrudeGeometry(shape, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 20 });
  g.translate(0, 0, -(depth - bevel * 2) / 2);
  const p = g.attributes.position, uv = new Float32Array(p.count * 2); g.deleteAttribute('normal'); g.deleteAttribute('uv'); g = BufferGeometryUtils.mergeVertices(g, 1e-4);   // smooth all round
  { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { uv[i * 2] = q.getX(i) * 1.6; uv[i * 2 + 1] = q.getY(i) * 1.6; } g.setAttribute('uv', new THREE.BufferAttribute(uv.slice(0, q.count * 2), 2)); } g.scale(scale, scale, scale); g.computeVertexNormals(); return g;
}

/** Bends and squashes with uBend (sideways lag) and uFat, in the pillow's own space. */
function bendy(m) {
  m.userData.u = { uBend: { value: new THREE.Vector2() }, uSq: { value: 0 } };
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform vec2 uBend; uniform float uSq;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        { float k = max(transformed.y, 0.0); transformed.xz *= 1.0 + uSq * 0.5; transformed.y *= 1.0 - uSq * 0.28;
          transformed.z += uBend.y * k * k; transformed.x += uBend.x * k * k; }`);
  };
  m.customProgramCacheKey = () => 'bendy';
  return m;
}

/** Returns { group, len, mats }. */
export function buildPillow(def) {
  const g = new THREE.Group(), mats = [], a = def.a, b = def.b;
  const std = (o) => { const m = bendy(new THREE.MeshStandardMaterial({ roughness: def.metal ? 0.32 : 0.85, metalness: def.metal ? 0.65 : 0, emissive: def.glow ? a : 0x000000, emissiveIntensity: def.glow ? 0.35 : 0, ...o })); mats.push(m); return m; };
  const add = (geo, mat) => { const m = new THREE.Mesh(geo, mat); m.castShadow = true; g.add(m); return m; };
  const lump = l => add(l.geometry(), std({ vertexColors: true }));
  let len = 0.72;
  switch (def.shape) {
    case 'long': len = 1.0; add(cushion(0.34, 1.02, 0.26, { pinch: 0.06, e: 0.6 }), std({ map: pattern(def.pat, a, b) })); break;
    case 'heart': {
      const s = new THREE.Shape(); s.moveTo(0, -0.02); s.bezierCurveTo(-0.55, 0.3, -0.38, 0.72, 0, 0.5); s.bezierCurveTo(0.38, 0.72, 0.55, 0.3, 0, -0.02);
      add(extrude(s, 0.22, 0.09), std({ color: a })); break;
    }
    case 'star': {
      const s = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.17 : 0.36, t = i / 10 * 6.2832 + Math.PI / 2; s[i ? 'lineTo' : 'moveTo'](Math.cos(t) * r, Math.sin(t) * r + 0.38); }
      add(extrude(s, 0.22, 0.08), std({ color: a })); const l = new Lump(); for (const x of [-1, 1]) l.add(sph(0.035), '#2a1f3f', [x * 0.08, 0.42, 0.115]); l.add(tor(0.05, 0.012, 14, Math.PI), '#2a1f3f', [0, 0.36, 0.115], [0, 0, Math.PI]); lump(l); break;
    }
    case 'melon': {
      const s = new THREE.Shape(); s.absarc(0, 0.5, 0.5, Math.PI, Math.PI * 2); s.lineTo(-0.5, 0.5);
      const m = extrude(s, 0.16, 0.04), r = new Lump(); m.rotateZ(Math.PI / 2); m.translate(0.5, 0.36, 0); const c = m.clone(); void c;
      add(m, std({ map: pattern('melon', a, b) })); r.add(new THREE.TorusGeometry(0.53, 0.075, 10, 30, Math.PI), b, [0, 0.36, 0], [0, 0, -Math.PI / 2], [1, 1, 1.35]); r.add(new THREE.TorusGeometry(0.475, 0.05, 10, 30, Math.PI), '#e9f7c8', [0, 0.36, 0], [0, 0, -Math.PI / 2], [1, 1, 1.75]); lump(r); break;
    }
    case 'bread': { len = 0.95; const l = new Lump(); l.add(cap(0.11, 0.82), a, [0, 0.44, 0], [0, 0, 0], [1, 1, 0.82]); for (const z of [-1, 1]) for (let i = 0; i < 5; i++) l.add(cap(0.03, 0.15), b, [0, 0.13 + i * 0.155, z * 0.083], [0, 0, z * 0.85], [1, 1, 0.5]); lump(l); break; }
    case 'fish': { len = 0.82; const l = new Lump(); l.add(sph(0.2, 26, 18), a, [0, 0.46, 0], [0, 0, 0], [1, 2.0, 0.62]); l.add(sph(0.17), '#e9f4ff', [0.045, 0.45, 0], [0, 0, 0], [0.95, 1.95, 0.6]); for (const s of [-1, 1]) { l.add(cone(0.13, 0.26, 12), b, [s * 0.08, 0.04, 0], [0, 0, Math.PI - s * 0.55], [1, 1, 0.3]); l.add(sph(0.05), '#ffffff', [-0.06, 0.72, s * 0.09]); l.add(sph(0.026), '#15161f', [-0.065, 0.725, s * 0.132]); l.add(sph(0.08), b, [0.06, 0.5, s * 0.12], [0.3 * s, 0, 0.7], [0.5, 1, 0.25]); } l.add(cone(0.12, 0.26, 12), b, [-0.18, 0.46, 0], [0, 0, 0.9], [1, 1, 0.3]); l.add(tor(0.06, 0.02, 14), '#e0798a', [0, 0.855, 0], [Math.PI / 2, 0, 0], [1, 0.6, 1]); lump(l); break; }
    case 'duck': { const l = new Lump(); l.add(sph(0.27, 26, 18), a, [0, 0.27, 0], [0, 0, 0], [1.05, 0.92, 0.9]); l.add(sph(0.18), a, [0.06, 0.6, 0]); l.add(sph(0.1), b, [0.25, 0.58, 0], [0, 0, -0.1], [1.2, 0.45, 0.9]); for (const s of [-1, 1]) { l.add(sph(0.034), '#15161f', [0.17, 0.67, s * 0.1]); l.add(sph(0.14), '#f4b91f', [-0.06, 0.3, s * 0.2], [0, 0, 0.4], [1.3, 0.7, 0.4]); } l.add(cone(0.1, 0.2, 12), a, [-0.29, 0.36, 0], [0, 0, 0.9]); lump(l); break; }
    case 'cactus': { len = 0.86; const l = new Lump(); l.add(cap(0.15, 0.55), a, [0, 0.45, 0]); l.add(cap(0.075, 0.12), a, [0.21, 0.42, 0], [0, 0, Math.PI / 2]); l.add(cap(0.075, 0.2), a, [0.3, 0.55, 0]); l.add(cap(0.07, 0.1), a, [-0.2, 0.3, 0], [0, 0, Math.PI / 2]); l.add(cap(0.07, 0.14), a, [-0.27, 0.4, 0]); for (let i = 0; i < 26; i++) { const t = i * 2.4, y = 0.12 + (i / 26) * 0.66; l.add(cone(0.012, 0.06, 5), '#fff3d6', [Math.cos(t) * 0.165, y, Math.sin(t) * 0.165], [Math.sin(t) * 1.5, 0, -Math.cos(t) * 1.5]); } for (let i = 0; i < 6; i++) l.add(sph(0.06), b, [Math.cos(i * 1.047) * 0.07, 0.9, Math.sin(i * 1.047) * 0.07]); l.add(sph(0.05), '#ffd36b', [0, 0.93, 0]); lump(l); break; }
    case 'donut': { len = 0.78; const l = new Lump(); l.add(tor(0.25, 0.13, 40), a, [0, 0.36, 0]); for (const z of [-1, 1]) l.add(tor(0.25, 0.122, 40), b, [0, 0.36, z * 0.028], [0, 0, 0], [1.02, 1.02, 0.95]); const S = ['#ffffff', '#ffe36b', '#7fd0ff', '#a6f08a']; for (let i = 0; i < 26; i++) { const t = i * 2.4, r = 0.19 + (i * 0.37 % 1) * 0.12; l.add(cap(0.011, 0.035), S[i % 4], [Math.cos(t) * r, 0.36 + Math.sin(t) * r, i % 2 ? 0.14 : -0.14], [0, 0, i]); } lump(l); break; }
    case 'chicken': { len = 0.9; const l = new Lump(), o = '#ff9a2f'; for (const s of [-1, 1]) { l.add(cyl(0.028, 0.028, 0.2, 10), o, [s * 0.06, 0.1, 0]); for (const k of [-1, 0, 1]) l.add(cap(0.02, 0.06), o, [s * 0.06 + k * 0.03, -0.01, 0], [0, 0, -k * 0.6]); l.add(sph(0.12), '#ffc21f', [s * 0.17, 0.42, 0], [0, 0, s * 0.5], [0.45, 1.25, 0.5]); } l.add(sph(0.19, 26, 18), a, [0, 0.37, 0], [0, 0, 0], [0.95, 1.2, 0.8]); l.add(cap(0.085, 0.24), a, [0, 0.64, 0]); l.add(sph(0.12), a, [0, 0.83, 0]); l.add(cone(0.05, 0.16, 12), o, [0.15, 0.81, 0], [0, 0, -1.5708], [1, 1, 0.9]); for (const [x, y, q] of [[-0.05, 0.94, 0.05], [0.01, 0.965, 0.055], [0.065, 0.94, 0.045]]) l.add(sph(q), b, [x, y, 0], [0, 0, 0], [1, 1.2, 0.6]); l.add(sph(0.045), b, [0.1, 0.71, 0], [0, 0, 0], [0.7, 1.3, 0.6]); for (const s of [-1, 1]) { l.add(sph(0.036), '#ffffff', [0.05, 0.855, s * 0.095]); l.add(sph(0.019), '#15161f', [0.062, 0.857, s * 0.124]); } lump(l); break; }
    case 'anvil': { len = 0.84; const l = new Lump(); l.add(rbox(0.09, 0.36, 0.13, 0.04), '#c98a4f', [0, 0.17, 0]); l.add(rbox(0.42, 0.13, 0.27, 0.055), a, [0, 0.4, 0]); l.add(rbox(0.46, 0.2, 0.28, 0.07), b, [0, 0.72, 0]); l.add(rbox(0.22, 0.24, 0.22, 0.07), a, [0, 0.55, 0]); l.add(cone(0.095, 0.2, 18), b, [0.3, 0.74, 0], [0, 0, -1.5708], [1, 1, 1.2]); l.add(rbox(0.12, 0.13, 0.2, 0.04), b, [-0.24, 0.755, 0]); for (const s of [-1, 1]) { for (const x of [-1, 1]) l.add(sph(0.03), '#23263a', [x * 0.08, 0.74, s * 0.145]); l.add(tor(0.045, 0.012, 14, Math.PI), '#23263a', [0, 0.7, s * 0.145], [0, 0, Math.PI]); l.add(sph(0.028), '#ff9fb0', [-0.14, 0.7, s * 0.14], [0, 0, 0], [1.2, 0.8, 0.4]); l.add(sph(0.028), '#ff9fb0', [0.14, 0.7, s * 0.14], [0, 0, 0], [1.2, 0.8, 0.4]); } lump(l); break; }
    default: add(cushion(0.52, 0.74, 0.27), std({ map: pattern(def.pat, a, b) }));
  }
  return { group: g, len, mats };
}
export function setBend(p, x, z, sq) { for (const m of p.mats) { m.userData.u.uBend.value.set(x, z); m.userData.u.uSq.value = sq; } }
