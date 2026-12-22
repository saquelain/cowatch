/* What the movement lies in and on: base plates, holder with the crown, and the watchmaker's desk around it. */
import * as THREE from './three-shim.js';
import { M, T, tex } from './metal.js';
import { PLATE, ZONES } from './layout.js';
import { TAU, band, circle, cut, flat, group, hole, jewel, lathe, mesh, screw } from './shapes.js';

export function basePlates() {
  const s = circle(PLATE), z = ZONES; for (const k of ['balance', 'tourbillon', 'moon', 'calendar']) hole(s, z[k][2] - 0.06, z[k][0], z[k][1]); hole(s, 0.5, z.escape[0], z.escape[1]);
  const top = mesh(cut(s, 0.4, 5.7, 0.035, 56), M.plate, 0, 0, -0.4), low = mesh(flat(new THREE.CylinderGeometry(PLATE - 0.05, PLATE - 0.05, 0.12, 80).rotateX(Math.PI / 2), 5.7), M.deep, 0, 0, -0.82), g = group(top, low);
  // polished rims around the openings, and screws holding the plate
  for (const k of ['balance', 'tourbillon', 'moon', 'calendar']) g.add(mesh(cut(hole(circle(z[k][2]), z[k][2] - 0.09), 0.05, z[k][2], 0.015, 48), M.polish, z[k][0], z[k][1], -0.015));
  g.add(mesh(cut(hole(circle(PLATE + 0.005), PLATE - 0.075), 0.06, PLATE, 0.02, 72), M.polish, 0, 0, -0.045));
  for (const a of [0.05, 1.18, 2.02, 3.02, 4.42, 5.05]) { const q = screw(0.17); q.position.set(Math.cos(a) * 5.32, Math.sin(a) * 5.32, 0.04); q.rotation.z = a * 5; g.add(q); }
  for (const k of ['balance', 'tourbillon']) { const j = jewel(0.2); j.position.set(z[k][0], z[k][1], -0.72); g.add(j); }
  return g;
}
export function holder() {
  const ring = mesh(cut(hole(circle(7.1), 6.36), 1.5, 7.1, 0.07, 88), M.holder, 0, 0, -1.3), g = group(ring);
  const words = tex(4096, 128, (x, W, H) => { x.fillStyle = 'rgba(18,22,26,.86)'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 60; i++) { const u = (i / 60 * W + W / 4) % W; x.fillRect(u - (i % 5 ? 1.5 : 3), 0, i % 5 ? 3 : 6, i % 5 ? 22 : 34); if (i % 5 === 0) { x.font = '500 58px Jost, sans-serif'; x.fillText(String(i || 60), u, 80); } } });
  const m = mesh(band(6.42, 7.02, -Math.PI, Math.PI, 128), new THREE.MeshStandardMaterial({ map: words, transparent: true, roughness: 0.6 }), 0, 0, 0.212); m.castShadow = false; g.add(m); return g;
}
/** The winding crown on its stem, pointing right. Spin the returned group's `turn`. */
export function crown() {
  const n = 26, s = new THREE.Shape(); for (let i = 0; i < n * 2; i++) { const a = i / n * Math.PI, r = i % 2 ? 0.86 : 0.95; const p = [[r, a - 0.05], [r, a + 0.05]]; p.forEach(([q, b], j) => (i || j ? s.lineTo(Math.cos(b) * q, Math.sin(b) * q) : s.moveTo(Math.cos(b) * q, Math.sin(b) * q))); } s.closePath();
  const knurl = mesh(cut(s, 0.85, 1, 0.05), M.gold, 0, 0, 0.45), cap = mesh(lathe('cap', [[0, 0.2], [0.45, 0.17], [0.78, 0.07], [0.82, 0], [0, 0]], 40), M.gold, 0, 0, 1.29), stem = mesh(lathe('stem', [[0.2, -1], [0.2, 0.1], [0.42, 0.14], [0.42, 0.34], [0.7, 0.4], [0.7, 0.5], [0, 0.5]], 32), M.polish), gem = mesh(lathe('ruby2', [[0, 0.2], [0.2, 0.15], [0.3, 0]], 24), M.ruby, 0, 0, 1.44), turn = group(knurl, cap, stem, gem), g = group(turn); g.rotation.y = Math.PI / 2; g.position.set(7.0, 0, -0.45); g.userData.turn = turn; return g;
}

/** Tools lying around the holder. */
export function desk() {
  const g = new THREE.Group(), Z = -1.3, lay = (o, x, y, z, a) => { o.position.set(x, y, Z + z); o.rotation.z = a; g.add(o); return o; };
  const table = mesh(new THREE.PlaneGeometry(90, 90), M.table, 0, 0, Z); M.table.bumpMap.repeat.set(16, 16); table.castShadow = false; g.add(table);
  // screwdriver
  const along = (pts, seg = 32) => { const q = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), seg); q.rotateZ(-Math.PI / 2); return q; };
  const driver = (col, w) => { const h = group(mesh(along([[0, 0], [0.2, 0.02], [0.24, 0.12], [0.3, 0.2], [0.3, 0.5], [0.2, 0.62], [0.27, 0.8], [0.27, 3.2], [0.18, 3.35], [0.12, 3.9], [0.1, 3.95]]), M.holder), mesh(along([[0.275, 0.95], [0.29, 0.98], [0.29, 1.4], [0.275, 1.43]]), col), mesh(along([[0.09, 3.9], [w, 4.0], [w, 5.5], [0, 5.5]], 20), M.polish), mesh(new THREE.BoxGeometry(0.5, w * 2, 0.05), M.polish, 5.65, 0, 0)); return h; };
  lay(driver(M.blue, 0.09), -13.6, -3.6, 0.3, 1.22); lay(driver(M.gold, 0.07), -15.0, -3.2, 0.3, 1.3);
  lay(driver(M.blue, 0.08), -4.4, 12.6, 0.3, 0.06);
  // tweezers: two springy arms from one end
  const tw = new THREE.Group(); for (const k of [-1, 1]) { const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(1.2, 0.06, 2.4, 0.62, 4.2, 0.5); s.bezierCurveTo(5.6, 0.4, 6.4, 0.2, 7.4, 0.05); s.lineTo(7.4, 0.0); s.bezierCurveTo(6.4, 0.1, 5.6, 0.28, 4.2, 0.38); s.bezierCurveTo(2.4, 0.5, 1.2, -0.06, 0, -0.08); s.closePath(); const m = mesh(cut(s, 0.42, 4, 0.02, 24), M.steel); if (k < 0) { m.scale.y = -1; m.material = M.steel.clone(); m.material.side = THREE.DoubleSide; } tw.add(m); } lay(tw, 11.0, -6.6, 0.02, 1.25); const tw2 = tw.clone(); lay(tw2, -3.2, -11.3, 0.02, 0.1);
  // loupe
  const l = group(mesh(lathe('loupe', [[1.25, 0], [1.32, 0.1], [1.3, 0.5], [1.02, 1.5], [1.04, 1.66], [0.92, 1.7], [0.88, 1.5], [1.15, 0.5], [1.15, 0]], 48), M.dark), mesh(lathe('loupering', [[1.05, 1.5], [1.09, 1.54], [1.09, 1.64], [1.04, 1.68]], 48), M.gold), mesh(lathe('lens', [[0, 1.62], [0.5, 1.56], [0.9, 1.45]], 40), M.glass)); l.children[2].castShadow = false; lay(l, 15.2, 2.6, 0, 0); 
  // brass dish with spare jewels and screws
  const dish = group(mesh(lathe('dish', [[0, 0.06], [1.25, 0.08], [1.5, 0.34], [1.6, 0.36], [1.66, 0.3], [1.4, 0], [0, 0]], 56), M.wheel)); let a = 1; for (let i = 0; i < 15; i++) { a += 2.399; const r = 0.28 * Math.sqrt(i), o = i % 3 ? jewel(0.13 + (i % 4) * 0.02) : screw(0.12); o.position.set(Math.cos(a) * r, Math.sin(a) * r, 0.14); o.rotation.set((i % 3 - 1) * 0.16, (i % 2) * 0.2, i); dish.add(o); } lay(dish, -10.4, 5.2, 0, 0); const d2 = dish.clone(); lay(d2, 5.2, -10.8, 0, 1);
  return g;
}
export { T };
