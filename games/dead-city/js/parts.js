/* Parts and paints for the guns: sights, muzzles, lasers, magazines. All made here from simple shapes, so they cost no download.
 * outfit(gun, k, kit) changes one copy of a gun model; call it again with another kit and the old parts are gone.
 * In a gun's own space z is forward, y up, x to the left of the shooter; the line of sight is the node SightEye. */
import { THREE } from './stage.js';
import { mergeGeometries } from '../../shared/3d/vendor/utils/BufferGeometryUtils.js';
const { PI, sin, cos, floor, hypot, max, min } = Math, geo = new Map();

// ---------------------------------------------------------------- shapes
const at = (g, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { if (rx) g.rotateX(rx); if (ry) g.rotateY(ry); if (rz) g.rotateZ(rz); return g.translate(x, y, z); };
const plain = g => { const q = g.index ? g.toNonIndexed() : g; for (const n in q.attributes) if (!/^(position|normal)$/.test(n)) q.deleteAttribute(n); return q; };
/** turned on a lathe around z: [radius, z] from the back to the front. Every step keeps its hard edge. */
const lathe = (p, n = 40) => mergeGeometries(p.slice(1).map((b, i) => plain(new THREE.LatheGeometry([new THREE.Vector2(p[i][0], p[i][1]), new THREE.Vector2(b[0], b[1])], n))).filter(Boolean)).rotateX(PI / 2);
const outline = (w, h, r) => { const s = new THREE.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, PI / 2, PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, PI, PI * 1.5); return s; };
/** a block w wide, h high, l long with rounded and broken edges; `hole` cuts a window through it */
const block = (w, h, l, r = .0015, b = .0006, hole = null) => { const s = outline(w - 2 * b, h - 2 * b, max(1e-4, r - b)); if (hole) s.holes.push(outline(hole[0] + 2 * b, hole[1] + 2 * b, hole[2])); return plain(new THREE.ExtrudeGeometry(s, { depth: l - 2 * b, bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 2, curveSegments: 6 })).translate(0, 0, -l / 2 + b); };
const rod = (r, l, n = 24) => plain(new THREE.CylinderGeometry(r, r, l, n)).rotateX(PI / 2);
const knurl = (r, z, l, n) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI; return at(plain(new THREE.BoxGeometry(r * 2 * PI / n * .5, .0009, l)), 0, r, z).rotateZ(a); });
const screw = (r, x, y, z, ry) => [['steel', at(rod(r, .0016, 16), x, y, z, 0, ry)], ['hole', at(plain(new THREE.CylinderGeometry(r * .5, r * .5, .0018, 6)).rotateX(PI / 2), x, y, z, 0, ry)]];

// ---------------------------------------------------------------- materials
const MATS = {}; function mats() {
  if (MATS.dark) return MATS; const M = (c, r, m = 1, o = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(...c), roughness: r, metalness: m, ...o });
  return Object.assign(MATS, { dark: M([.056, .063, .074], .42), black: M([.02, .022, .025], .55, .6), poly: M([.03, .032, .035], .62, 0), rubber: M([.013, .0145, .016], .8, 0), steel: M([.45, .48, .52], .26), hole: M([.0012, .0012, .0015], 1, 0), amber: M([.75, .3, .035], .3), glass: M([.05, .09, .13], .06, .9, { transparent: true, opacity: .34, depthWrite: false }), tint: M([.12, .2, .24], .08, .4, { transparent: true, opacity: .13, depthWrite: false, side: THREE.DoubleSide }),
    red: new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, .16, .07), toneMapped: false }), beam: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, .06, .03) }), ink: new THREE.MeshBasicMaterial({ color: 0x050607 }), eye: new THREE.MeshBasicMaterial({ colorWrite: false }) });
}

// ---------------------------------------------------------------- the parts: lists of [material, shape]
const slots = (n, z0, dz, r, w, l) => Array.from({ length: n }, (_, i) => [[1, 0], [-1, 0], [0, 1]].map(([x, y]) => ['hole', at(block(x ? .003 : w, y ? .003 : w, l, .0008, .0002), x * r, y * r, z0 + i * dz)])).flat();
const MAKE = {
  brake: ({ r, l = .054 }) => [['dark', lathe([[r * .8, 0], [r * 1.02, .002], [r * 1.02, .009], [r * .9, .011], [r * .9, .013], [r * 1.08, .0155], [r * 1.08, l - .004], [r * .96, l], [r * .55, l], [r * .55, l - .014]])], ...knurl(r * 1.02, .0055, .006, 26).map(g => ['dark', g]), ...slots(floor((l - .022) / .0105), .0225, .0105, r * 1.0, r * .95, .0058), ['hole', at(rod(r * .54, .001), 0, 0, l - .012)]],
  choke: ({ r }) => [['steel', lathe([[r * .9, 0], [r * 1.12, .0025], [r * 1.12, .006], [r, .008]])], ['dark', lathe([[r, .008], [r, .055], [r * 1.1, .058], [r * 1.1, .068], [r * 1.0, .07], [r * .74, .07], [r * .74, .05]])], ...Array.from({ length: 18 }, (_, i) => { const a = i * 1.05; return ['hole', at(plain(new THREE.CylinderGeometry(.0026, .0026, .0012, 12)), 0, r + .0001, .015 + (i % 6) * .0068).rotateZ(a + floor(i / 6) * 2.09)]; }), ['hole', at(rod(r * .73, .001), 0, 0, .052)]],
  silencer: ({ r, l }) => { const R = r, L = l; return [['dark', lathe([[R * .7, 0], [R * .82, .002], [R * .82, .018], [R * .74, .02], [R * .74, .023], [R * .97, .027], [R, .03], [R, L * .52], [R * .965, L * .52 + .001], [R * .965, L * .52 + .004], [R, L * .52 + .005], [R, L - .024], [R * .965, L - .023], [R * .965, L - .019], [R, L - .018], [R, L - .004], [R * .93, L], [R * .5, L], [R * .42, L - .004], [R * .42, L - .02]], 48)], ...knurl(R * .82, .01, .013, 30).map(g => ['dark', g]), ...Array.from({ length: 6 }, (_, i) => ['hole', at(rod(R * .08, .0012, 12), R * .72 * cos(i * PI / 3), R * .72 * sin(i * PI / 3), L)]), ['hole', at(rod(R * .43, .001), 0, 0, L - .016)]]; },
  laser: () => [['poly', block(.0215, .0195, .052, .003, .0009)], ['dark', at(block(.0165, .0145, .008, .0026, .0008), 0, 0, .028)], ['steel', at(lathe([[.0052, 0], [.0052, .004], [.0044, .0045], [.0034, .0045], [.0034, .002]]), 0, .0005, .0305)], ['beam', at(rod(.0033, .0006), 0, .0005, .033)], ['rubber', at(block(.012, .002, .016, .0009, .0004), 0, .0102, -.012)], ['black', at(block(.0225, .0025, .004, .0005, .0002), 0, .006, .012)], ['black', at(block(.0225, .0025, .004, .0005, .0002), 0, .006, .019)], ...screw(.0024, .0109, -.003, -.015, PI / 2), ...screw(.0024, .0109, -.003, .008, PI / 2)],
  // the window stands on the line of sight, the foot on the rail `down` metres below it
  holo: ({ down }) => { const w = .034, h = .031, foot = down - h / 2; return [['dark', at(block(w, h, .017, .0055, .001, [w - .0072, h - .0072, .0036]), 0, 0, .014)], ['poly', at(block(.0305, max(.004, down - .0115), .05, .002, .0008), 0, -.0115 - max(.004, down - .0115) / 2, -.003)], ['dark', at(block(.036, .0062, .058, .0016, .0007), 0, -down + .0031, 0)], ...foot > .002 ? [] : [], ['rubber', at(block(.0075, .0016, .0055, .001, .0004), .0072, -.0113, -.021)], ['rubber', at(block(.0075, .0016, .0055, .001, .0004), -.0072, -.0113, -.021)], ...screw(.0031, .0183, -down + .0034, .012, PI / 2), ...screw(.0031, .0183, -down + .0034, -.014, PI / 2), ['tint', at(plain(new THREE.PlaneGeometry(w - .007, h - .007)), 0, 0, .0135)], ['red', at(plain(new THREE.RingGeometry(.00525, .00565, 48)), 0, 0, .0128, 0, PI)], ['red', at(plain(new THREE.CircleGeometry(.00042, 16)), 0, 0, .0128, 0, PI)], ...[0, 1, 2, 3].map(i => ['red', at(plain(new THREE.PlaneGeometry(.0005, .0014)), 0, .0062, 0, 0, PI).rotateZ(i * PI / 2).translate(0, 0, .0128)])]; },
  reflex: ({ down }) => [['dark', at(block(.0265, .0225, .007, .0048, .0009, [.0208, .0166, .0036]), 0, 0, .012)], ['dark', at(block(.0265, max(.004, down - .009), .04, .0022, .0008), 0, -.009 - max(.004, down - .009) / 2, -.003)], ['rubber', at(rod(.0042, .0012), .0128, -.0135, -.004, 0, PI / 2)], ['rubber', at(rod(.0042, .0012), -.0128, -.0135, -.004, 0, PI / 2)], ...screw(.002, .008, -.0089, -.017, 0).map(([m, g]) => [m, g.rotateX(0)]), ['tint', at(plain(new THREE.PlaneGeometry(.021, .0168)), 0, 0, .0125)], ['red', at(plain(new THREE.CircleGeometry(.00062, 18)), 0, 0, .0118, 0, PI)]],
  scope3: ({ down }) => { const f = -down; return [['dark', lathe([[.0168, 0], [.0186, .0008], [.0195, .003], [.0195, .012], [.0182, .0135], [.0182, .0265], [.0152, .034], [.0152, .066], [.0176, .072], [.0184, .076], [.0184, .098], [.0176, .1], [.0163, .1], [.0163, .094]], 48)], ['rubber', lathe([[.0196, .0032], [.0203, .0042], [.0203, .0108], [.0196, .0118]], 48)], ['black', lathe([[.0163, .094], [.0163, .004], [.0168, 0]], 48)], ...knurl(.0184, .0205, .0095, 34).map(g => ['dark', g]),
    ['dark', at(rod(.0082, .011, 28), 0, .0195, .05, PI / 2)], ...knurl(.0082, 0, .006, 20).map(g => ['dark', at(g, 0, .0215, .05, PI / 2)]), ['steel', at(rod(.0032, .001, 6), 0, .0253, .05, PI / 2)], ['dark', at(rod(.0082, .011, 28), -.0195, 0, .05, 0, PI / 2)], ['steel', at(rod(.0032, .001, 6), -.0253, 0, .05, 0, PI / 2)],
    ...[.036, .062].flatMap(z => [['dark', at(lathe([[.0152, -.005], [.0182, -.0045], [.0182, .0045], [.0152, .005]], 40), 0, 0, z)], ['dark', at(block(.014, max(.004, down - .016), .009, .0014, .0006), 0, -(.016 + down) / 2, z)], ...screw(.0022, .0165, -.0075, z, PI / 2)]), ['dark', at(block(.034, .0066, .05, .0016, .0007), 0, f + .0033, .05)], ...screw(.0034, .0172, f + .0035, .035, PI / 2), ...screw(.0034, .0172, f + .0035, .063, PI / 2),
    ['glass', at(plain(new THREE.CircleGeometry(.0163, 40)), 0, 0, .097)], ['lens', at(plain(new THREE.CircleGeometry(.0162, 40)), 0, 0, .004, 0, PI)], ...reticle(.0162, .0036)]; },
  short: ({ down }) => { const f = -down; return [['dark', lathe([[.017, 0], [.0195, .001], [.0205, .003], [.0205, .034], [.0155, .046], [.0155, .108], [.0205, .122], [.0212, .126], [.0212, .164], [.0204, .167], [.019, .167], [.019, .16]], 48)], ['rubber', lathe([[.0206, .006], [.0213, .007], [.0213, .024], [.0206, .025]], 48)], ...knurl(.0206, .0295, .006, 36).map(g => ['dark', g]), ['black', lathe([[.019, .16], [.0155, .11]], 48)],
    ['dark', at(rod(.0095, .014, 28), 0, .021, .077, PI / 2)], ...knurl(.0095, 0, .008, 24).map(g => ['dark', at(g, 0, .0235, .077, PI / 2)]), ['steel', at(rod(.004, .001, 6), 0, .0283, .077, PI / 2)], ['dark', at(rod(.0095, .014, 28), -.021, 0, .077, 0, PI / 2)], ['dark', at(rod(.0082, .012, 28), .0205, 0, .077, 0, PI / 2)],
    ...[.055, .1].flatMap(z => [['dark', at(lathe([[.0155, -.007], [.0192, -.0063], [.0192, .0063], [.0155, .007]], 40), 0, 0, z)], ['dark', at(block(.03, max(.004, down - .015), .012, .0014, .0006), 0, -(.015 + down) / 2, z)], ...screw(.0026, .0165, -.009, z - .003, PI / 2)]), ['glass', at(plain(new THREE.CircleGeometry(.019, 40)), 0, 0, .163)], ['glass', at(plain(new THREE.CircleGeometry(.0168, 40)), 0, 0, .002, 0, PI)], ['ink', at(plain(new THREE.CircleGeometry(.0165, 40)), 0, 0, .012, 0, PI)]]; },
  loop: ({ w }) => [['rubber', at(plain(new THREE.TorusGeometry(w, .0028, 10, 24, PI)), 0, 0, 0, PI, PI / 2)], ['rubber', at(block(.013, .007, w * 2 + .006, .002, .0008), 0, .002, 0)]],
  tube: ({ l }) => [['dark', lathe([[.0126, 0], [.0136, .001], [.0136, .008], [.0122, .009], [.0122, l - .016], [.0136, l - .015], [.0136, l - .003], [.0116, l], [0, l]])], ...knurl(.0136, l - .009, .009, 24).map(g => ['dark', g])],
};
/** the middle of the underside of a magazine, in the gun's space */
function foot(gun, M) {
  gun.updateMatrixWorld(true); const inv = gun.matrixWorld.clone().invert(), v = new THREE.Vector3(), P = []; for (const c of M.children) if (c.isMesh && !c.userData.part) { const a = c.geometry.attributes.position; for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(c.matrixWorld).applyMatrix4(inv); P.push([v.y, v.z]); } }
  const low = min(...P.map(p => p[0])), Z = P.filter(p => p[0] < low + .012).map(p => p[1]); return [0, low + .003, (min(...Z) + max(...Z)) / 2];
}
function reticle(r, z) { const bar = (w, h, x, y) => ['ink', at(plain(new THREE.PlaneGeometry(w, h)), x, y, z, 0, PI)], L = r * .62, m = r * .69; return [bar(.00022, r * .8, 0, -r * .5), bar(L, .00055, m, 0), bar(L, .00055, -m, 0), bar(.00055, L * .8, 0, -r * .75), bar(r * .5, .0002, r * .28, 0), bar(r * .5, .0002, -r * .28, 0), bar(.0022, .0002, 0, -r * .2), bar(.0016, .0002, 0, -r * .34), ['red', at(plain(new THREE.CircleGeometry(.00036, 14)), 0, 0, z - .0001, 0, PI)], ['shade', at(plain(new THREE.RingGeometry(r * .74, r, 48, 6)), 0, 0, z + .0001, 0, PI)]]; }
/* where they sit. rail: height of the rail under the sight; m: muzzle [radius of the part, how far it slides back over the barrel]; s: silencer [radius, length] */
const SEAT = {
  ar: { rail: .0997, sight: 'RedDotSight', z: .02, m: [.0152, .034], s: [.0192, .168], laser: [.0345, .066, .43, -PI / 2], more: [0, -.036, .0085], loop: .015, back: .056 },
  smg: { rail: .0957, sight: 'Sight', z: .034, m: [.0142, .03], s: [.0185, .15], laser: [.034, .06, .29, -PI / 2], more: [0, -.036, .0065], loop: .011, back: .05 },
  shotgun: { rail: .0935, sight: 'Sight', z: .09, rise: .013, m: [.0135, .03], s: [.021, .2], laser: [.0245, .05, .545, -PI / 2], tube: [.033, .575, .066] },
  sniper: { rail: .106, sight: 'Scope', z: .02, m: [.0195, .1, .108], s: [.0245, .26], more: [0, -.022, 0], loop: .02, back: .112 },
  scout: { rail: .106, sight: 'Scope', z: .02, m: [.0128, .024], s: [.0195, .19], more: [0, -.02, 0], loop: .018, back: .022 },
  pistol: { rail: .0885, z: -.014, rise: .0115, on: 'Slide', m: [.0118, .006], s: [.0148, .125], laser: [0, .0235, .118, 0], more: [0, -.017, -.0045], loop: .013, back: .006 },
};
function part(name, o) {
  const key = name + JSON.stringify(o); if (!geo.has(key)) { const by = {}; for (const [m, g] of MAKE[name](o)) (by[m] ||= []).push(g); geo.set(key, Object.entries(by).map(([m, l]) => [m, mergeGeometries(l)])); }
  const G = new THREE.Group(), M = mats(); for (const [m, g] of geo.get(key)) { let q = M[m]; if (m === 'lens') q = M.glass; if (m === 'shade') q = shade(); const mesh = new THREE.Mesh(g, q); mesh.name = 'part-' + m; mesh.userData.keep = /^(red|beam|ink|lens|shade|glass|tint)$/.test(m); if (m === 'lens') { mesh.userData.lens = true; mesh.renderOrder = -10; } if (m === 'shade') mesh.renderOrder = 3; G.add(mesh); } return G;
}
/* the soft dark edge you see in a scope */
let soft = null; const shade = () => soft ||= new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying float d; void main() { d = length( position.xy ); gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }', fragmentShader: 'varying float d; void main() { gl_FragColor = vec4( 0.008, 0.009, 0.01, smoothstep( 0.0118, 0.0158, d ) ); }' });

// ---------------------------------------------------------------- paints
/* soft noise that repeats after n steps */
const noise = (seed, n) => { const v = Array.from({ length: n * n }, (_, i) => { const s = sin(i * 127.1 + seed * 311.7) * 43758.5453; return s - floor(s); }), k = t => t * t * (3 - 2 * t); return (x, y) => { x *= n; y *= n; const i = floor(x), j = floor(y), a = k(x - i), b = k(y - j), q = (u, w) => v[((w % n + n) % n) * n + (u % n + n) % n]; return (q(i, j) * (1 - a) + q(i + 1, j) * a) * (1 - b) + (q(i, j + 1) * (1 - a) + q(i + 1, j + 1) * a) * b; }; };
function sheet(N, f) { const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d'), d = x.createImageData(N, N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = f(i / N, j / N, i, j), o = (j * N + i) * 4; d.data[o] = q[0]; d.data[o + 1] = q[1]; d.data[o + 2] = q[2]; d.data[o + 3] = 255; } x.putImageData(d, 0, 0); return c; }
const camo = (C, seed, sharp = 0) => { const a = [1, 2, 3].map(i => noise(seed + i, 5)), b = [1, 2, 3].map(i => noise(seed + 10 + i, 13)); return (x, y) => { if (sharp) { x = floor(x * sharp) / sharp; y = floor(y * sharp) / sharp; } for (let i = 0; i < 3; i++) if (a[i](x, y) * .68 + b[i](x, y) * .32 > [.6, .585, .56][i]) return C[i]; return C[3]; }; };
const tiger = () => { const a = noise(4, 6), b = noise(9, 4); return (x, y) => { const w = sin((x * 3 + a(x, y) * .55 + (b(x, y) - .5) * .5) * 2 * PI * 2), cut = .28 + b(y, x) * .55; return w > cut ? [16, 14, 13] : w > cut - .1 ? [120, 52, 12] : [226, 112, 22]; }; };
const weave = (x, y, i, j) => { const n = 16, u = floor(i / n), w = floor(j / n), over = ((u + w) % 4 + 4) % 4 < 2, t = over ? (i % n) / n : (j % n) / n, s = over ? 1 : .55, k = (18 + 46 * sin(t * PI)) * s + 6; return [k, k * 1.03, k * 1.08]; };
/* c: colour, m: metal, r: roughness, pic: a pattern [pixels, rule], size: how often it repeats */
export const COATS = {
  factory: null,
  sand: { c: [.42, .3, .17], r: .62 }, night: { c: [.018, .019, .022], r: .5 },
  woodland: { r: .66, pic: () => sheet(256, camo([[34, 38, 24], [96, 72, 46], [62, 82, 44], [128, 124, 88]], 3)) },
  digital: { r: .62, pic: () => sheet(256, camo([[30, 34, 40], [120, 126, 130], [70, 78, 86], [168, 172, 172]], 21, 44)) },
  arctic: { r: .5, pic: () => sheet(256, camo([[92, 104, 116], [176, 186, 194], [222, 228, 232], [244, 246, 247]], 40)) },
  carbon: { r: .24, m: .25, pic: () => sheet(256, weave), size: 7 },
  tiger: { r: .42, pic: () => sheet(256, tiger()) },
  crimson: { c: [.42, .008, .012], r: .2, m: .75 },
  gold: { c: [1, .56, .13], r: .17, m: 1 },
};
const pics = {}; function pattern(id) { if (!pics[id]) { const t = pics[id] = new THREE.CanvasTexture(COATS[id].pic()); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.setScalar(COATS[id].size || 1); t.channel = 1; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; } return pics[id]; }
/** small picture of a paint for the menu */
export function swatch(id) { const C = COATS[id]; if (!C) return 'linear-gradient(135deg, #3a3d42, #17181b)'; if (C.pic) return `center / ${C.size ? 40 : 90}px url(${(pics[id + '!'] ||= C.pic().toDataURL())})`; const h = k => '#' + new THREE.Color(...C.c.map(v => min(1, v * k))).getHexString(); return `linear-gradient(135deg, ${h(1.7)}, ${h(.8)} 55%, ${h(1.2)})`; }
/* one drawing over the whole gun, 27 cm wide, whatever the model's own picture coordinates are */
function wrap(gun, o) {
  const g = o.geometry; if (g.attributes.uv1) return; gun.updateMatrixWorld(true); const m = gun.matrixWorld.clone().invert().multiply(o.matrixWorld), a = g.attributes.position, v = new THREE.Vector3(), u = new Float32Array(a.count * 2);
  for (let i = 0; i < a.count; i++) { v.fromBufferAttribute(a, i).applyMatrix4(m); u[i * 2] = (v.z + v.x * .7) / .27; u[i * 2 + 1] = (v.y - v.x * .7) / .27; } g.setAttribute('uv1', new THREE.BufferAttribute(u, 2));
}
function coat(gun, id) {
  gun.traverse(o => {
    if (!o.isMesh || !/^(Paint|Receiver|Slide)/.test(o.material.name) || o.userData.part) return; const m = o.material, K = o.userData.raw ||= { c: m.color.clone(), r: m.roughness, m: m.metalness, map: m.map }, C = COATS[id];
    m.color.copy(K.c); m.roughness = K.r; m.metalness = K.m; let map = K.map;
    if (C) { m.roughness = C.r; m.metalness = C.m || 0; if (C.pic) { wrap(gun, o); map = pattern(id); m.color.setRGB(1, 1, 1); } else m.color.setRGB(...C.c); } if (m.map !== map) { m.map = map; m.needsUpdate = true; }
  });
}

// ---------------------------------------------------------------- putting it on
/** kit: { sight, muzzle, mag, side, paint }. ready(mesh): called for each new mesh (shadows, light rules). Returns what the arms need to know. */
export function outfit(gun, k, kit = {}, ready = null) {
  const S = SEAT[k], find = n => gun.getObjectByName(n), U = gun.userData; for (const o of U.parts || []) o.parent?.remove(o); U.parts = [];
  if (!find('SightEye')) { coat(gun, kit.paint || 'factory'); return null; }   // the light model for far away takes only paint
  if (!U.muzzle) U.muzzle = find('Muzzle').position.clone(); const line = find('SightEye').position, body = find('Recoil') || gun, mz = U.muzzle, info = { rise: 0, lens: null };
  // everything is placed in the gun's own space first, then handed to the piece that moves with it
  const put = (o, to = body) => { gun.updateMatrixWorld(true); gun.add(o); to.attach(o); U.parts.push(o); o.traverse(m => { if (m.isMesh) { m.userData.part = 1; m.frustumCulled = false; if (m.userData.lens) info.lens = m; ready?.(m); } }); return o; };
  const old = S.sight && find(S.sight), sight = kit.sight && kit.sight !== 'std' ? kit.sight : null; if (old) old.visible = !sight;
  if (sight) { const rise = sight === 'reflex' || S.rise ? S.rise || 0 : 0, y = line.y + rise, o = part(sight, { down: +(y - S.rail).toFixed(4) }); o.position.set(0, y, sight === 'scope3' ? line.z + .066 : sight === 'short' ? line.z + .085 : S.z); put(o, S.on ? find(S.on) : body); info.rise = rise; }
  const muzzle = find('Muzzle'); muzzle.position.copy(mz); if (kit.muzzle && kit.muzzle !== 'std') { const q = kit.muzzle === 'silencer', o = part(kit.muzzle, q ? { r: S.s[0], l: S.s[1] } : { r: S.m[0], ...S.m[2] && { l: S.m[2] } }), back = q && S.back || S.m[1]; o.position.set(mz.x, mz.y, mz.z - back); put(o); muzzle.position.z += (q ? S.s[1] : kit.muzzle === 'choke' ? .07 : S.m[2] || .054) - back; }
  if (kit.side === 'laser') { const o = part('laser', {}), [x, y, z, turn] = S.laser; o.rotation.z = turn; o.position.set(x, y, z); put(o); }
  const bolt = kit.side === 'bolt' || kit.side === 'pump'; gun.traverse(o => { if (o.isMesh && (k === 'sniper' || k === 'scout' ? o.name === (k === 'sniper' ? 'Bolt_1' : 'Bolt_0') : k === 'shotgun' && o.name === 'Pump_1')) { const m = o.material, K = o.userData.raw2 ||= { c: m.color.clone(), r: m.roughness, m: m.metalness }; if (bolt) { m.color.setRGB(.75, .3, .035); m.roughness = .32; m.metalness = 1; } else { m.color.copy(K.c); m.roughness = K.r; m.metalness = K.m; } } });
  if (kit.mag === 'ext') { if (S.tube) { const o = part('tube', { l: S.tube[2] }); o.position.set(0, S.tube[0], S.tube[1]); put(o); } else { const M = find('Magazine'); for (const c of M.children.filter(c => c.isMesh && !c.userData.part)) { const o = new THREE.Mesh(c.geometry, c.material); gun.updateMatrixWorld(true); o.applyMatrix4(gun.matrixWorld.clone().invert().multiply(c.matrixWorld)); o.position.add(new THREE.Vector3(...S.more)); o.userData.keep = true; put(o, M); } } }
  if (kit.mag === 'quick') { const o = part('loop', { w: S.loop }), M = find('Magazine'); o.position.fromArray(M.userData.foot ||= foot(gun, M)); put(o, M); }
  coat(gun, kit.paint || 'factory'); return info;
}
/** through the lens of a scope you see the town and not the barrel: while aiming the glass only hides what is behind it */
export function look(info, aim) { const m = info?.lens; if (!m) return; const M = mats(), q = aim > .6 ? M.eye : M.glass; if (m.material !== q) m.material = q; }
