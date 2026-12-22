/* Finished watches: case, dial, hands and strap, four designs for each of the seven calibres. */
import * as THREE from './three-shim.js';
import { WATCHES } from './data.js';
import { M, T, tex } from './metal.js';
import { TAU, arbor, circle, cut, flat, group, hole, lathe, mesh, screw } from './shapes.js';
import { balanceWheel } from './parts.js';

/** case metal, dial colour, dial ink, strap, hands */
const LOOK = [
  { c: '#d5d9dc', d: ['#eef0ef', '#1f5a60', '#22262a', '#d8c6a2'], s: ['#5b3a26', '#23282b', '#1f4a50', '#7a5433'], h: 'blue' },
  { c: '#ecc1ab', d: ['#f3eee8', '#7a2338', '#3a2226', '#e4c7ba'], s: ['#6b2333', '#3b1d23', '#2a2224', '#8a4a4a'], h: 'gold' },
  { c: '#d3d8dc', d: ['#1f3a78', '#dfe6ea', '#2b5fa8', '#6f94b4'], s: ['#1a2748', '#8a5a36', '#20262c', '#3b5670'], h: 'steel' },
  { c: '#e6e9ec', d: ['#2b62bd', '#e9ecee', '#12306b', '#8fb0d8'], s: ['#14305f', '#2a2d31', '#1c4fa0', '#5d6470'], h: 'steel' },
  { c: '#4a4d55', d: ['#17181b', '#c9a877', '#24262a', '#7e1f1f'], s: ['#17181b', '#a67c4c', '#232529', '#1a1b1e'], h: 'gold' },
  { c: '#efcf92', d: ['#1c5a42', '#f1ece0', '#173f35', '#caa75a'], s: ['#163a2c', '#4a2f1d', '#1a1c1e', '#24503d'], h: 'gold' },
  { c: '#eceef1', d: ['#0f1c3f', '#101113', '#5a1a34', '#e9ecee'], s: ['#101a35', '#131416', '#3c1626', '#2a2d33'], h: 'gold' },
];
const lum = h => { const c = new THREE.Color(h); return c.r * 0.3 + c.g * 0.6 + c.b * 0.1; };

function dial(w, L, col) {
  const dark = lum(col) < 0.25, ink = dark ? '#f2f3f2' : '#15181b';
  return tex(1024, 1024, (x, W) => {
    x.translate(512, 512); const base = new THREE.Color(col), mix = (k, q) => '#' + base.clone().lerp(new THREE.Color(q), k).getHexString(), g = x.createConicGradient(0.3, 0, 0), n = 4;
    if (w.k === 0 && !dark) { const r = x.createRadialGradient(0, 0, 100, 0, 0, 512); r.addColorStop(0, mix(0.25, '#ffffff')); r.addColorStop(1, mix(0.06, '#000000')); x.fillStyle = r; } else { for (let i = 0; i <= n; i++) g.addColorStop(i / n, mix(i % 2 ? (dark ? 0.34 : 0.13) : (dark ? 0.2 : 0.12), i % 2 ? '#000000' : '#ffffff')); x.fillStyle = g; } x.fillRect(-512, -512, W, W);
    for (let i = 0; i < 1400; i++) { const a = Math.random() * TAU; x.strokeStyle = `rgba(${i % 2 ? '0,0,0' : '255,255,255'},${Math.random() * 0.05})`; x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(a) * 730, Math.sin(a) * 730); x.stroke(); }
    if (w.k === 1) { x.strokeStyle = dark ? 'rgba(0,0,0,.22)' : 'rgba(0,0,0,.1)'; x.lineWidth = 2; for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; x.beginPath(); x.arc(Math.cos(a) * 165, Math.sin(a) * 165, 165, 0, 7); x.stroke(); } }
    const v = x.createRadialGradient(0, 0, 250, 0, 0, 512); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, dark ? 'rgba(0,0,0,.5)' : 'rgba(0,0,0,.13)'); x.fillStyle = v; x.fillRect(-512, -512, W, W);
    x.fillStyle = ink; for (let i = 0; i < 60; i++) { x.save(); x.rotate(i / 60 * TAU); x.globalAlpha = i % 5 ? 0.6 : 1; x.fillRect(i % 5 ? -1.5 : -3, -494, i % 5 ? 3 : 6, i % 5 ? 14 : 22); x.restore(); }
    x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 40px Jost, sans-serif'; try { x.letterSpacing = '7px'; } catch (e) { /* older browsers */ } x.fillText('MAINSPRING', 3, -238); x.font = '400 27px Jost, sans-serif'; try { x.letterSpacing = '4px'; } catch (e) { /* older browsers */ } x.fillText(w.name.toUpperCase(), 2, -196);
    if (w.k === 1) { try { x.letterSpacing = '0px'; } catch (e) { /* older browsers */ } x.font = '500 76px Jost, sans-serif'; ['XII', 'I', 'II', 'III', 'IIII', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'].forEach((t, i) => { const a = i / 12 * TAU; x.save(); x.rotate(a); x.translate(0, -412); x.fillText(t, 0, 0); x.restore(); }); }
    const sub = (cx, cy, r, m) => { x.save(); x.translate(cx, cy); const q = x.createRadialGradient(0, 0, r * 0.2, 0, 0, r); q.addColorStop(0, mix(0.12, dark ? '#ffffff' : '#000000')); q.addColorStop(1, mix(0.3, '#000000')); x.fillStyle = w.k === 2 ? (dark ? mix(0.82, '#ffffff') : mix(0.75, '#0d0f12')) : q; x.beginPath(); x.arc(0, 0, r, 0, 7); x.fill(); x.fillStyle = w.k === 2 ? (dark ? '#14171a' : '#f2f3f2') : ink; for (let i = 0; i < m; i++) { x.save(); x.rotate(i / m * TAU); x.fillRect(-1.5, -r + 5, 3, i % 5 ? 9 : 18); x.restore(); } x.restore(); };
    if (w.k === 0) sub(0, 215, 112, 60); if (w.k === 2) { sub(-205, 0, 118, 30); sub(205, 0, 118, 60); sub(0, 210, 112, 60); }
  });
}
export function buildWatch(id, time = null) {
  const w = WATCHES[id], L = LOOK[w.cal], col = L.d[w.k], dark = lum(col) < 0.25, g = new THREE.Group(), own = [], mat = o => { const m = new THREE.MeshStandardMaterial(o); own.push(m); return m; };
  const body = mat({ color: L.c, metalness: 1, roughness: 0.3, map: T.ring }), shine = mat({ color: L.c, metalness: 1, roughness: 0.1 }), hands = L.h === 'blue' ? M.blue : L.h === 'gold' ? M.gold : M.polish, marks = L.h === 'gold' ? M.gold : M.polish;
  g.add(mesh(lathe('case', [[0, -1.7], [4.6, -1.7], [5.7, -1.3], [6.15, -0.9], [6.2, -0.2], [6.05, 0.1], [5.9, 0.16]], 96), body), mesh(lathe('bezel', [[5.05, 0.1], [5.12, 0.42], [5.3, 0.56], [5.62, 0.56], [6.0, 0.22], [6.02, 0.05]], 96), shine));
  if (w.k === 2) { const t = tex(1024, 1024, (x, W) => { x.fillStyle = w.cal === 4 ? '#3a2a18' : '#14171b'; x.fillRect(0, 0, W, W); x.translate(512, 512); x.fillStyle = '#eef0f0'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '600 28px Jost, sans-serif'; for (let i = 0; i < 12; i++) { x.save(); x.rotate(i / 12 * TAU); x.fillText(i ? i * 5 : '▼', 0, -478); x.rotate(TAU / 24); x.fillRect(-2, -490, 4, 22); x.restore(); } }); const b = mesh(flat(new THREE.RingGeometry(5.18, 5.86, 96), 5.9), mat({ map: t, roughness: 0.18, metalness: 0.2 }), 0, 0, 0.585); g.add(b); }
  if (w.cal === 6) for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, m = mesh(new THREE.OctahedronGeometry(0.17), M.gem, Math.cos(a) * 5.62, Math.sin(a) * 5.62, 0.5); m.rotation.set(0.5, i, 0); if (w.k !== 2) g.add(m); }
  // lugs and strap
  const lug = new THREE.Shape(); lug.moveTo(0, -0.9); lug.lineTo(0, 2.55); lug.bezierCurveTo(0, 2.95, 0.12, 3.05, 0.4, 3.05); lug.bezierCurveTo(0.85, 3.05, 0.95, 2.9, 1.0, 2.5); lug.bezierCurveTo(1.12, 1.5, 1.45, 0.4, 2.15, -0.9); lug.closePath();
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) { const m = mesh(cut(lug, 0.95, 3, 0.09, 12), sx * sy < 0 ? (() => { const q = shine.clone(); q.side = THREE.DoubleSide; own.push(q); return q; })() : shine, sx * 2.95, sy * 4.1, -1.35); m.scale.set(sx, sy, 1); g.add(m); }
  const leather = mat({ color: L.s[w.k], roughness: 0.62, bumpMap: T.strap || (T.strap = (() => { const t = T.grain.clone(); t.repeat.set(3, 9); t.needsUpdate = true; return t; })()), bumpScale: 1.2 });
  for (const d of [-1, 1]) { const st = new THREE.Shape(), l = 17; st.moveTo(-2.85, 5.4); st.lineTo(-2.5, l); st.lineTo(2.5, l); st.lineTo(2.85, 5.4); st.closePath(); const q = mesh(cut(st, 0.6, 10, 0.14, 4), leather, 0, 0, -1.3); q.rotation.z = d < 0 ? Math.PI : 0; g.add(q); const n = 26; const sts = new THREE.InstancedMesh(new THREE.BoxGeometry(0.07, 0.3, 0.06), M.thread, n * 2), o = new THREE.Object3D(); for (let i = 0; i < n * 2; i++) { const y = 6.6 + (i >> 1) * 0.42, e = 2.85 - (y - 5.4) / (l - 5.4) * 0.35 - 0.28; o.position.set((i & 1 ? 1 : -1) * e, y * d, -0.7); o.updateMatrix(); sts.setMatrixAt(i, o.matrix); } g.add(sts); }
  // dial, markers, hands
  g.add(mesh(flat(new THREE.CylinderGeometry(5.08, 5.08, 0.1, 80).rotateX(Math.PI / 2), 5.08), mat({ color: dark ? '#ffffff' : '#c9c9c9', map: dial(w, L, col), roughness: w.k === 1 ? 0.5 : 0.3, metalness: w.k === 1 ? 0.1 : 0.45 }), 0, 0, -0.06));
  if (w.k !== 1) for (let i = 0; i < 12; i++) { const a = i / 12 * TAU, big = i % 3 === 0; if ((w.k === 0 || w.k === 2) && i === 6 && w.k === 2) continue; const b = w.k === 2 ? mesh(lathe('dot', [[0, 0.12], [0.2, 0.12], [0.25, 0.07], [0.25, 0]], 20), M.white) : mesh(new THREE.BoxGeometry(big ? 0.2 : 0.13, big ? 0.95 : 0.75, 0.13), marks); b.position.set(Math.sin(a) * (w.k === 2 ? 4.25 : 4.08), Math.cos(a) * (w.k === 2 ? 4.25 : 4.08), 0.04); b.rotation.z = -a; if (w.k === 2 && big) b.scale.setScalar(1.3); g.add(b); }
  const hand = (l, wd, tail, m) => { const s = new THREE.Shape(); if (w.k === 1) { s.moveTo(-wd * 0.35, -tail); s.lineTo(-wd * 0.3, l * 0.55); s.bezierCurveTo(-wd * 1.3, l * 0.68, -wd * 0.9, l * 0.78, 0, l); s.bezierCurveTo(wd * 0.9, l * 0.78, wd * 1.3, l * 0.68, wd * 0.3, l * 0.55); s.lineTo(wd * 0.35, -tail); } else { s.moveTo(-wd * 0.55, -tail); s.lineTo(-wd, l * 0.62); s.lineTo(0, l); s.lineTo(wd, l * 0.62); s.lineTo(wd * 0.55, -tail); } s.closePath(); return mesh(cut(s, 0.07, 5, 0.018, 8), m); };
  const now = time || [10, 9, 36], H = hand(2.55, 0.2, 0.5, hands), Mi = hand(3.95, 0.15, 0.6, hands), se = hand(w.k === 0 ? 0.95 : 4.3, 0.025, w.k === 0 ? 0.25 : 1.1, w.k === 2 ? M.red : hands); H.position.z = 0.16; Mi.position.z = 0.26; H.rotation.z = -((now[0] % 12) + now[1] / 60) / 12 * TAU; Mi.rotation.z = -(now[1] + now[2] / 60) / 60 * TAU; se.rotation.z = -now[2] / 60 * TAU; se.position.set(0, w.k === 0 ? -2.13 : 0, w.k === 0 ? 0.03 : 0.36); g.add(H, Mi, se, arbor(0.17, 0, 0.42));
  if (w.k === 2) [[-2.03, 0, 1], [2.03, 0, 2.4], [0, -2.08, 4]].forEach(([x, y, a]) => { const h = hand(0.95, 0.04, 0.2, M.red); h.position.set(x, y, 0.02); h.rotation.z = a; g.add(h); });
  if (w.k === 3) { // open heart: the tourbillon shows through the dial
    const o = group(mesh(new THREE.CircleGeometry(1.2, 40), M.dark, 0, 0, 0.01), mesh(cut(hole(circle(1.3), 1.13), 0.14, 1.3, 0.04, 40), marks)), b = balanceWheel(0.95, false), lid = mesh(cut(circle(0.16), 0.1, 1), M.ruby, 0, 0, 0.17); b.scale.z = 0.7; b.position.z = 0.03; o.add(b, lid); const cage = new THREE.Shape(); for (let i = 0; i < 3; i++) { const m = mesh(new THREE.BoxGeometry(1.1, 0.07, 0.05), M.polish, Math.cos(i * TAU / 3 + 0.5) * 0.55, Math.sin(i * TAU / 3 + 0.5) * 0.55, 0.17); m.rotation.z = i * TAU / 3 + 0.5; o.add(m); } o.position.set(0, -2.35, 0.02); g.add(o); g.userData.heart = b; }
  // crown and pushers
  const cr = mesh(lathe('wcrown', [[0.3, 0], [0.3, 0.3], [0.72, 0.36], [0.78, 0.5], [0.78, 1.05], [0.7, 1.2], [0, 1.24]], 24), shine); cr.rotation.y = Math.PI / 2; cr.position.set(6.05, 0, -0.55); g.add(cr); if (w.k === 2) for (const y of [2.5, -2.5]) { const p = cr.clone(); p.scale.setScalar(0.6); p.position.set(5.6, y, -0.55); p.rotation.set(0, Math.PI / 2, 0); g.add(p); }
  const glass = mesh(lathe('crystal', [[0, 0.72], [3, 0.68], [4.6, 0.56], [5.1, 0.42]], 64), M.glass); glass.castShadow = glass.receiveShadow = false; g.add(glass);
  g.userData.second = se; g.userData.free = () => own.forEach(m => { if (m.map && m.map !== T.ring) m.map.dispose(); m.dispose(); }); return g;
}
export { screw };
