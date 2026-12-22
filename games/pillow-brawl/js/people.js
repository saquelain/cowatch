/*
 * People made from a `look` (data.js): a skeleton of 15 bones, smooth skin / pyjama meshes and a rigid
 * head dressing (hair pieces, hats, glasses). Everything is modelled in the T-pose, facing +Z, feet at y = 0,
 * left hand towards +X, in metres.
 *
 * look: h height, w width, belly, head size, skin, hair + hairC, hat + hatC, beard + beardC, glasses,
 *       nose, lashes, cheeks, brow:'angry', top / pants { pat, a, b }, feet colour, robe colour, mask, fangs, glow
 */
import * as THREE from './three-shim.js';
import { Lump, soft, clothMat, blob, mergeBlobs, sph, cyl, cone, tor, cap, rbox, lathe } from './build.js';

export const HIPS = 0, CHEST = 1, HEAD = 2, UAL = 3, FAL = 4, HAL = 5, UAR = 6, FAR = 7, HAR = 8, THL = 9, SHL = 10, FTL = 11, THR = 12, SHR = 13, FTR = 14;
/** Points of the ragdoll. */
export const P = { hip: 0, waist: 1, neck: 2, head: 3, shL: 4, elL: 5, haL: 6, shR: 7, elR: 8, haR: 9, hpL: 10, knL: 11, ftL: 12, hpR: 13, knR: 14, ftR: 15 };

/** Rest positions of the 16 points for a look. */
export function restPoints(L) {
  const h = L.h || 1, w = L.w || 1, hr = 0.235 * (L.head || 1);
  const sx = 0.17 * w + 0.02, hx = 0.085 * w + 0.015, arm = 0.215 * h, y = v => v * h;
  const ny = y(0.93), pt = [];
  pt[P.hip] = [0, y(0.5), 0]; pt[P.waist] = [0, y(0.58), 0]; pt[P.neck] = [0, ny, 0]; pt[P.head] = [0, ny + hr * 0.95, 0.015];
  for (const [s, a, e, n, hp, k, f] of [[1, P.shL, P.elL, P.haL, P.hpL, P.knL, P.ftL], [-1, P.shR, P.elR, P.haR, P.hpR, P.knR, P.ftR]]) {
    pt[a] = [s * sx, y(0.86), 0]; pt[e] = [s * (sx + arm), y(0.86), 0]; pt[n] = [s * (sx + arm * 1.95), y(0.86), 0];
    pt[hp] = [s * hx, y(0.47), 0]; pt[k] = [s * (hx + 0.012), y(0.27), 0]; pt[f] = [s * (hx + 0.02), 0.075, 0];
  }
  return { pt, hr, h, w };
}

const cache = new Map();
/** Geometry shared by everyone with the same look. */
export function personAssets(L) {
  const key = JSON.stringify(L);
  if (cache.has(key)) return cache.get(key);
  const R = restPoints(L), { pt, hr, h, w } = R, b = L.belly || 1, p = n => pt[P[n]];
  const skin = L.skin, HC = p('head'), nz = L.nose || 1;
  const at = (x, y, z) => [HC[0] + x * hr, HC[1] + y * hr, HC[2] + z * hr];   // head units
  const R3 = (x, y, z) => [x * hr, y * hr, z * hr];
  const mul = (c, k) => '#' + new THREE.Color(c).multiplyScalar(k).getHexString();
  const lerp = (a, c, t) => a.map((v, i) => v + (c[i] - v) * t);

  // ---- skin ----
  const headSkin = L.mask || skin;
  const head = [
    { c: at(0, 0.1, 0), e: R3(0.94, 0.95, 0.9), bone: HEAD }, { c: at(0, -0.38, 0.08), e: R3(0.74, 0.55, 0.72), bone: HEAD },
    { a: at(0, -0.6, -0.05), b: [0, p('neck')[1] - 0.05, -0.005], r: hr * 0.36, r2: hr * 0.42, bone: HEAD },
    { c: at(0.5, -0.28, 0.42), e: R3(0.34, 0.3, 0.3), bone: HEAD, color: L.cheeks && !L.mask ? '#' + new THREE.Color(L.skin).lerp(new THREE.Color('#e27a68'), 0.38).getHexString() : null }, { c: at(-0.5, -0.28, 0.42), e: R3(0.34, 0.3, 0.3), bone: HEAD, color: L.cheeks && !L.mask ? '#' + new THREE.Color(L.skin).lerp(new THREE.Color('#e27a68'), 0.38).getHexString() : null },
  ];
  if (!L.mask) head.push(
    { c: at(0, -0.12, 0.88), e: R3(0.17 * nz, 0.15 * nz, 0.2 * nz), bone: HEAD, k: 0.02, color: mul(skin, nz > 1.1 ? 0.9 : 0.96) },
    { c: at(0.93, 0, 0), e: R3(0.13, 0.25, 0.2), bone: HEAD, k: 0.02 }, { c: at(-0.93, 0, 0), e: R3(0.13, 0.25, 0.2), bone: HEAD, k: 0.02 });
  const parts = [blob(head, { k: 0.05, cell: 0.0195, color: headSkin })];
  if (L.mask) parts.push(blob([{ c: at(0, 0.14, 0.62), e: R3(0.72, 0.2, 0.34), bone: HEAD }], { cell: 0.014, color: skin }));
  const hand = (s, n, bone) => { const q = p(n); return blob([{ c: [q[0] + s * 0.03, q[1], q[2]], e: [0.062 * h, 0.05 * h, 0.056 * h], bone }, { a: [q[0], q[1], q[2] + 0.03], b: [q[0] + s * 0.035, q[1] + 0.005, q[2] + 0.066], r: 0.021, bone, k: 0.02 }, { a: [q[0] - s * 0.09, q[1], 0], b: q, r: 0.036, bone: bone - 1 }], { k: 0.03, cell: 0.017, color: L.gloves || skin }); };
  parts.push(hand(1, 'haL', HAL), hand(-1, 'haR', HAR));
  // ---- slippers ----
  const barefoot = L.feet === skin;
  for (const [s, n, bone] of [[1, 'ftL', FTL], [-1, 'ftR', FTR]]) {
    const q = p(n);
    parts.push(blob([
      { a: [q[0], 0.048, -0.045], b: [q[0] + s * 0.012, 0.045, 0.1], r: 0.05, r2: 0.06, bone },
      { a: [q[0], 0.05, 0], b: [q[0], 0.13, -0.005], r: 0.04, bone, color: skin },
      ...(barefoot ? [] : [{ c: [q[0] + s * 0.012, 0.014, 0.03], e: [0.064, 0.02, 0.13], bone, k: 0.005, color: mul(L.feet, 0.62) }]),
    ], { k: 0.03, cell: 0.019, color: L.feet || '#fff' }));
  }
  // ---- soft hair ----
  const H = L.hairC || '#444', hair = [], hb = { bone: HEAD };
  const shell = (e = 1.02, low = 0.05, back = -0.12) => { hair.push({ c: at(0, 0.22, -0.12), e: R3(e, e * 0.96, e * 0.98), ...hb }); hair.push({ c: at(0, low - 0.55, 0.95), e: R3(0.86, 0.95, 0.86), cut: true }, { c: at(0, -1.15, 0.1), e: R3(1.6, 0.95, 1.4), cut: true }); void back; };
  const curls = (n, r, rad, y0 = 0.1, spread = 1) => { for (let i = 0; i < n; i++) { const t = i * 2.39996, yy = 1 - (i + 0.5) / n * (1 + y0) * spread, rr = Math.sqrt(Math.max(0, 1 - yy * yy)), x = Math.cos(t) * rr, z = Math.sin(t) * rr; if (z > 0.55 && yy < 0.55) continue; hair.push({ c: at(x * rad, yy * rad + 0.12, z * rad - 0.08), e: R3(r, r, r), ...hb, k: 0.012 }); } };
  switch (L.hair) {
    case 'mop': shell(1.04, 0.12); for (const [x, y, z, r] of [[-0.5, 0.86, 0.5, 0.3], [0, 0.98, 0.58, 0.34], [0.48, 0.9, 0.48, 0.3], [0.2, 0.7, 0.82, 0.22], [-0.24, 0.72, 0.8, 0.22], [0.1, 1.24, -0.1, 0.2]]) hair.push({ c: at(x, y, z), e: R3(r, r * 0.8, r), ...hb }); break;
    case 'bowl': shell(1.06, 0.3); break;
    case 'short': shell(0.99, 0.2); break;
    case 'surfer': shell(1.06, 0.12); for (let i = 0; i < 7; i++) hair.push({ a: at(-0.6 + i * 0.2, 0.95, 0.35), b: at(-0.75 + i * 0.25, 0.75 - Math.abs(i - 3) * 0.1, 0.85), r: hr * 0.14, r2: hr * 0.06, ...hb }); hair.push({ a: at(-0.7, 0.2, -0.5), b: at(-0.75, -0.6, -0.4), r: hr * 0.3, r2: hr * 0.12, ...hb }, { a: at(0.7, 0.2, -0.5), b: at(0.75, -0.6, -0.4), r: hr * 0.3, r2: hr * 0.12, ...hb }); break;
    case 'slick': shell(1.0, 0.22); hair.push({ a: at(-0.35, 1.0, 0.5), b: at(0.3, 0.98, 0.45), r: hr * 0.16, ...hb }); break;
    case 'side': shell(1.01, 0.2); hair.push({ a: at(-0.4, 0.98, 0.45), b: at(0.65, 0.7, 0.45), r: hr * 0.22, r2: hr * 0.1, ...hb }); break;
    case 'widow': shell(1.01, 0.12); hair.push({ a: at(0, 0.95, 0.5), b: at(0, 0.62, 0.86), r: hr * 0.2, r2: hr * 0.03, ...hb }); break;
    case 'bob': shell(1.08, 0.16); for (const s of [-1, 1]) hair.push({ a: at(s * 0.85, 0.2, -0.05), b: at(s * 0.82, -0.6, 0.08), r: hr * 0.3, r2: hr * 0.2, ...hb }); hair.push({ a: at(0, 0.1, -0.75), b: at(0, -0.55, -0.6), r: hr * 0.5, r2: hr * 0.4, ...hb }, { a: at(-0.45, 0.88, 0.5), b: at(0.4, 0.78, 0.62), r: hr * 0.2, r2: hr * 0.12, ...hb }); break;
    case 'long': shell(1.06, 0.16); for (const [x, z] of [[-0.8, 0], [0.8, 0], [-0.5, -0.6], [0.5, -0.6], [0, -0.75]]) hair.push({ a: at(x, 0, z), b: at(x * 1.05, -1.1, z * 0.9), r: hr * 0.34, r2: hr * 0.14, ...hb }); break;
    case 'braids': shell(1.05, 0.14); for (const s of [-1, 1]) for (let i = 0; i < 5; i++) hair.push({ c: at(s * (0.9 + i * 0.02), -0.3 - i * 0.3, 0.25), e: R3(0.2 - i * 0.012, 0.2, 0.2 - i * 0.012), ...hb, k: 0.01, color: i === 4 ? '#c8343f' : null }); break;
    case 'pigtails': shell(1.03, 0.16); for (const s of [-1, 1]) { hair.push({ c: at(s * 1.0, 0.5, -0.1), e: R3(0.14, 0.14, 0.14), ...hb, k: 0.005, color: '#ff5f8f' }, { a: at(s * 1.22, 0.5, -0.1), b: at(s * 1.42, -0.1, -0.1), r: hr * 0.3, r2: hr * 0.12, ...hb, k: 0.015 }); } break;
    case 'bun': shell(1.02, 0.2); hair.push({ c: at(0, 1.28, -0.2), e: R3(0.42, 0.38, 0.42), ...hb, k: 0.012 }); break;
    case 'grannybun': shell(1.04, 0.2); curls(26, 0.2, 0.98, -0.2); hair.push({ c: at(0, 1.25, -0.35), e: R3(0.46, 0.4, 0.46), ...hb, k: 0.012 }); break;
    case 'topknot': shell(1.0, 0.24); hair.push({ a: at(0, 1.05, -0.2), b: at(0, 1.3, 0.05), r: hr * 0.13, r2: hr * 0.18, ...hb, k: 0.02 }, { c: at(0, 1.3, 0.12), e: R3(0.2, 0.12, 0.26), ...hb, k: 0.02 }); break;
    case 'mohawk': shell(0.965, 0.3); hair[0].color = mul(skin, 0.86); for (let i = 0; i < 8; i++) { const t = -0.5 + i * 0.36; hair.push({ a: at(0, 0.95 * Math.cos(t) + 0.1, -0.95 * Math.sin(t) + 0.02), b: at(0, 1.55 * Math.cos(t) + 0.1, -1.4 * Math.sin(t) - 0.05), r: hr * 0.24, r2: hr * 0.1, ...hb, color: H, k: 0.03 }); } break;
    case 'afro': curls(60, 0.3, 1.06, 0.15); hair.push({ c: at(0, 0.25, -0.14), e: R3(1.06, 1.0, 1.0), ...hb }, { c: at(0, -0.35, 1.0), e: R3(0.84, 0.95, 0.86), cut: true }); break;
    case 'bigafro': curls(90, 0.34, 1.42, 0.1); hair.push({ c: at(0, 0.4, -0.16), e: R3(1.42, 1.32, 1.3), ...hb }, { c: at(0, -0.4, 1.2), e: R3(0.84, 1.0, 1.1), cut: true }); break;
    case 'ring': for (let i = 0; i < 13; i++) { const t = Math.PI * 0.94 + i / 12 * Math.PI * 1.12; hair.push({ c: at(Math.cos(t) * 0.95, 0.08 + (i % 2) * 0.1, Math.sin(t) * 0.92), e: R3(0.22, 0.26, 0.22), ...hb, k: 0.02 }); } break;
    case 'curlers': shell(1.0, 0.22); break;
    case 'mad': for (let i = 0; i < 26; i++) { const t = i * 2.39996, yy = 0.95 - i * 0.045, rr = Math.sqrt(1 - Math.min(1, yy * yy)), x = Math.cos(t) * rr, z = Math.sin(t) * rr; if (z > 0.4 && yy < 0.75) continue; if (yy > 0.8) continue; hair.push({ a: at(x * 0.85, yy * 0.8 + 0.1, z * 0.85), b: at(x * 1.6, yy * 1.5 + 0.15, z * 1.6), r: hr * 0.24, r2: hr * 0.05, ...hb, k: 0.02 }); } break;
    case 'flame': shell(1.03, 0.2); for (let i = 0; i < 12; i++) { const t = i / 12 * 6.283, x = Math.cos(t) * 0.6, z = Math.sin(t) * 0.6 - 0.15; hair.push({ a: at(x, 0.8, z), b: at(x * 1.3, 1.5 + (i % 3) * 0.2, z * 1.3 - 0.2), r: hr * 0.26, r2: hr * 0.04, ...hb }); } break;
    default:
  }
  if (/cap|beanie|viking|pirate|pillbox|chef|cone|fedora|banana|cowears|shark|dragon/.test(L.hat || '')) {
    // a hat squashes whatever is under it
    for (let i = hair.length - 1; i >= 0; i--) { const q = hair[i], y = (q.c ? q.c[1] : Math.max(q.a[1], q.b[1])) - HC[1]; if (!q.cut && i > 0 && y > hr * 0.62) hair.splice(i, 1); }
    if (hair[0] && hair[0].e) hair[0].e = hair[0].e.map(v => v * 0.965);
  }
  if (hair.length) parts.push(blob(hair, { k: 0.028, cell: L.hair === 'afro' || L.hair === 'bigafro' || L.hair === 'grannybun' ? 0.018 : 0.0155, color: H }));
  // ---- beards ----
  const BC = L.beardC || H, bd = [];
  if (L.beard === 'full' || L.beard === 'long') {
    for (let i = 0; i < 9; i++) { const t = -0.2 + i / 8 * (Math.PI + 0.4); bd.push({ c: at(Math.cos(t) * 0.72, -0.62 - Math.sin(t) * 0.14, 0.18 + Math.sin(t) * 0.52), e: R3(0.24, 0.32, 0.24), ...hb }); }
    if (L.beard === 'long') bd.push({ a: at(0, -0.8, 0.6), b: at(0, -2.1, 0.75), r: hr * 0.45, r2: hr * 0.08, ...hb });
    else bd.push({ c: at(0, -0.9, 0.55), e: R3(0.42, 0.34, 0.3), ...hb });
  }
  if (L.beard === 'walrus' || L.beard === 'full' || L.beard === 'long') for (const s of [-1, 1]) bd.push({ a: at(s * 0.06, -0.32, 0.92), b: at(s * 0.46, -0.52, 0.72), r: hr * 0.15, r2: hr * (L.beard === 'walrus' ? 0.13 : 0.07), ...hb });
  if (L.beard === 'tash') for (const s of [-1, 1]) bd.push({ a: at(s * 0.05, -0.33, 0.92), b: at(s * 0.36, -0.4, 0.8), r: hr * 0.1, r2: hr * 0.05, ...hb });
  if (L.beard === 'curl') for (const s of [-1, 1]) bd.push({ a: at(s * 0.04, -0.33, 0.93), b: at(s * 0.4, -0.38, 0.82), r: hr * 0.085, r2: hr * 0.05, ...hb }, { a: at(s * 0.4, -0.38, 0.82), b: at(s * 0.62, -0.12, 0.72), r: hr * 0.05, r2: hr * 0.03, ...hb }, { c: at(s * 0.54, -0.06, 0.76), e: R3(0.05, 0.05, 0.05), ...hb });
  if (bd.length) parts.push(blob(bd, { k: 0.022, cell: 0.0165, color: BC }));

  // ---- pyjamas ----
  const T = (n) => p(n), chestY = 0.76 * h, d = 0.125 * (0.55 + w * 0.45);
  const top = [
    { c: [0, chestY, -0.005], e: [0.155 * w + 0.03, 0.16 * h, d + 0.012], bone: CHEST },
    { a: [-(0.17 * w - 0.03), 0.855 * h, 0], b: [0.17 * w - 0.03, 0.855 * h, 0], r: 0.074 * h, bone: CHEST },
    { c: [0, 0.6 * h, 0.012 + (b - 1) * 0.09], e: [0.14 * w + 0.03 + (b - 1) * 0.1, 0.165 * h + (b - 1) * 0.02, d + 0.012 + (b - 1) * 0.16], bone: HIPS },
    { c: [0, 0.5 * h, 0], e: [0.135 * w + 0.04, 0.09 * h, d + 0.018], bone: HIPS },
    { a: [0, p('neck')[1] - 0.05, -0.008], b: [0, p('neck')[1] - 0.015, -0.005], r: hr * 0.5, bone: CHEST, k: 0.02 },
  ];
  for (const [s, a, e, n, ua, fa] of [[1, 'shL', 'elL', 'haL', UAL, FAL], [-1, 'shR', 'elR', 'haR', UAR, FAR]]) {
    const wr = lerp(T(e), T(n), 0.86);
    top.push({ a: T(a), b: T(e), r: 0.07 * h * (0.9 + w * 0.1), r2: 0.057 * h, bone: ua }, { a: T(e), b: wr, r: 0.057 * h, r2: 0.058 * h, bone: fa },
      { a: [wr[0] - s * 0.008, wr[1], 0], b: [wr[0] + s * 0.008, wr[1], 0], r: 0.066 * h, bone: fa, k: 0.008 });
  }
  const pants = [{ c: [0, 0.475 * h, 0], e: [0.128 * w + 0.03 + (b - 1) * 0.03, 0.1 * h, d + (b - 1) * 0.03], bone: HIPS }];
  for (const [a, k, f, th, sh] of [['hpL', 'knL', 'ftL', THL, SHL], ['hpR', 'knR', 'ftR', THR, SHR]]) {
    const an = lerp(T(k), T(f), 0.82);
    pants.push({ a: T(a), b: T(k), r: 0.083 * h * (0.7 + w * 0.3), r2: 0.066 * h, bone: th }, { a: T(k), b: an, r: 0.066 * h, r2: 0.064 * h, bone: sh },
      { a: [an[0], an[1] - 0.006, 0], b: [an[0], an[1] + 0.008, 0], r: 0.073 * h, bone: sh, k: 0.008 });
  }
  const mkCloth = (prims, c, g) => { const geo = blob(prims, { k: 0.045, cell: 0.0245 }); geo.setAttribute('rp', geo.attributes.position.clone()); geo.setAttribute('rn', geo.attributes.normal.clone()); return { geo, mat: clothMat(c), g }; };
  const cloths = [mkCloth(top, L.top), mkCloth(pants, L.pants)];
  if (L.robe) {
    // an open dressing gown / cape: a slab over the back and shoulders plus lapels
    const rb = [
      { c: [0, 0.8 * h, -0.075], e: [0.19 * w + 0.03, 0.17 * h, 0.085], bone: CHEST }, { c: [0, 0.52 * h, -0.105 - 0.01 * b], e: [0.2 * w + 0.03 + (b - 1) * 0.05, 0.28 * h, 0.075], bone: HIPS },
      { a: [-0.15 * w, 0.93 * h, -0.02], b: [0.15 * w, 0.93 * h, -0.02], r: 0.055, bone: CHEST },
    ];
    for (const s of [-1, 1]) rb.push({ a: [s * 0.1 * w, 0.93 * h, 0.04], b: [s * (0.12 * w + 0.02), 0.62 * h, 0.105 + (b - 1) * 0.09], r: 0.035, r2: 0.04, bone: CHEST }, { a: [s * (0.12 * w + 0.03), 0.62 * h, 0.09 + (b - 1) * 0.09], b: [s * (0.15 * w + 0.03), 0.4 * h, 0.05], r: 0.04, r2: 0.045, bone: HIPS });
    const geo = blob(rb, { k: 0.04, cell: 0.026 }); geo.setAttribute('rp', geo.attributes.position.clone()); geo.setAttribute('rn', geo.attributes.normal.clone());
    cloths.push({ geo, mat: clothMat({ pat: 'plain', a: L.robe }) });
  }

  // ---- rigid head pieces, in head units ----
  const rig = new Lump(), Ht = new THREE.Color(L.hatC || '#888').getStyle();
  hat(rig, L.hat, L.hatC || '#888888');
  if (L.hair === 'curlers') for (let i = 0; i < 9; i++) { const c = i % 3, r = (i / 3) | 0, t = -0.35 + r * 0.62; rig.at([(c - 1) * 0.55, Math.cos(t) * 1.05 + 0.16, -Math.sin(t) * 1.02 + 0.0], [-t, 0, (c - 1) * -0.45], 1, l => { l.add(cyl(0.17, 0.17, 0.46), i % 2 ? '#ff8fc0' : '#ffd36b', [0, 0, 0], [0, 0, Math.PI / 2]); l.add(tor(0.175, 0.03, 14), '#ffffff', [0.2, 0, 0], [0, Math.PI / 2, 0]); l.add(tor(0.175, 0.03, 14), '#ffffff', [-0.2, 0, 0], [0, Math.PI / 2, 0]); }); }
  void Ht;
  glasses(rig, L.glasses, L.hatC);
  if (L.mask) { rig.add(tor(0.87, 0.085, 30), '#d8344a', [0, 0.52, -0.02], [Math.PI / 2 + 0.12, 0, 0]); for (const s of [-1, 1]) rig.add(rbox(0.16, 0.7, 0.03, 0.01), '#d8344a', [s * 0.12, 0.2, -1.05], [0.3, 0, s * 0.25]); }
  const glass = new Lump();
  if (L.glasses === 'round') for (const s of [-1, 1]) glass.add(cyl(0.29, 0.29, 0.015, 24), '#dff4ff', [s * 0.36, 0.12, 0.99], [Math.PI / 2, 0, 0]);
  const A = {
    R, L, skinGeo: mergeBlobs(parts), cloths, rig: rig.geos.length ? rig.geometry() : null, glass: glass.geos.length ? glass.geometry() : null,
  };
  cache.set(key, A);
  return A;
}

/** Hats in head units (1 = head radius, origin at the head's centre). */
function hat(l, type, c) {
  const S = Math.PI / 2;
  const dome = (r = 1.05, y = 0.2, sy = 0.95) => l.add(new THREE.SphereGeometry(r, 26, 12, 0, 6.2832, 0, S), c, [0, y, -0.06], [-0.08, 0, 0], [1, sy, 1]);
  const dark = '#' + new THREE.Color(c).multiplyScalar(0.7).getHexString();
  switch (type) {
    case 'nightcap': {
      l.add(tor(0.93, 0.17, 30), '#ffffff', [0, 0.52, -0.05], [S - 0.12, 0, 0]);
      let px = 0, py = 0.62, pz = -0.08, r = 0.92, a = 0.05;
      for (let i = 0; i < 9; i++) { const n = r * 0.83, len = 0.27; l.add(new THREE.CylinderGeometry(n, r, len * 1.25, 22), i % 2 ? '#ffffff' : c, [px, py, pz], [-0.12 * i * 0.4, 0, -a]); px += Math.sin(a) * len; py += Math.cos(a) * len; pz -= 0.035; r = n; a += 0.3; }
      l.add(sph(0.24), '#ffffff', [px + 0.05, py - 0.05, pz]); break;
    }
    case 'capback': case 'cap': {
      dome(1.04, 0.22, 0.86); const s = type === 'cap' ? 1 : -1;
      l.add(new THREE.CylinderGeometry(0.78, 0.78, 0.07, 26, 1, false, -S, Math.PI), dark, [0, 0.34, s * 0.62 - 0.05], [s * 0.12, s > 0 ? 0 : Math.PI, 0], [1, 1, 1.05]);
      l.add(sph(0.09), dark, [0, 1.13, -0.1]); break;
    }
    case 'beanie': dome(1.06, 0.2, 1.05); l.add(tor(1.0, 0.14, 30), dark, [0, 0.3, -0.05], [S - 0.08, 0, 0]); l.add(sph(0.24), '#f4efe6', [0, 1.35, -0.1]); break;
    case 'pillbox': l.add(cyl(0.6, 0.62, 0.46, 26), c, [0.2, 1.12, 0], [0, 0, -0.25]); l.add(tor(0.62, 0.05, 26), '#ffd36b', [0.15, 0.93, 0], [S, 0.25, 0]); l.add(tor(0.6, 0.04, 26), '#ffd36b', [0.26, 1.34, 0], [S, 0.25, 0]); break;
    case 'chef': l.add(cyl(0.82, 0.86, 0.6, 26), c, [0, 0.95, -0.06], [-0.06, 0, 0]); for (let i = 0; i < 7; i++) { const t = i / 7 * 6.283; l.add(sph(0.52), c, [Math.cos(t) * 0.55, 1.5, Math.sin(t) * 0.55 - 0.08]); } l.add(sph(0.7), c, [0, 1.65, -0.08]); break;
    case 'bow': for (const s of [-1, 1]) l.add(sph(0.3), c, [s * 0.32, 1.08, 0.3], [0, 0, s * 0.35], [1, 0.62, 0.45]); l.add(sph(0.14), '#3f6fb0', [0, 1.06, 0.34]); break;
    case 'cone': l.add(rbox(1.7, 0.12, 1.7, 0.05), dark, [0, 0.72, -0.05]); l.add(cyl(0.12, 0.72, 1.7, 28), c, [0, 1.6, -0.05]); l.add(cyl(0.42, 0.55, 0.36, 28), '#ffffff', [0, 1.5, -0.05], [0, 0, 0], [1.03, 1, 1.03]); break;
    case 'pirate': dome(1.02, 0.25, 0.8); for (const s of [-1, 1]) l.add(sph(1), c, [0, 0.72, s * 0.62 - 0.05], [s * -0.35, 0, 0], [1.35, 0.5, 0.16]); l.add(sph(0.17), '#ffffff', [0, 0.84, 0.76], [0, 0, 0], [1, 0.9, 0.4]); l.add(rbox(0.5, 0.07, 0.05, 0.02), '#ffffff', [0, 0.66, 0.78], [0, 0, 0.5]); l.add(rbox(0.5, 0.07, 0.05, 0.02), '#ffffff', [0, 0.66, 0.78], [0, 0, -0.5]); break;
    case 'viking': dome(1.07, 0.2, 0.92); l.add(tor(1.05, 0.09, 30), '#d8a03a', [0, 0.3, -0.06], [S - 0.08, 0, 0]); l.add(rbox(0.14, 0.95, 0.1, 0.03), '#d8a03a', [0, 0.72, 0.8], [-0.75, 0, 0]);
      for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const t = i * 0.27; l.add(cyl(0.2 - i * 0.032, 0.235 - i * 0.032, 0.25, 14), i ? '#fff3d6' : '#d8a03a', [s * (1.05 + Math.sin(t) * 0.55 - i * 0.015 + i * 0.04), 0.5 + (1 - Math.cos(t)) * 0.9 + i * 0.07, -0.05], [0, 0, -s * (S - t * 1.15)]); } break;
    case 'crown': l.add(cyl(0.72, 0.64, 0.36, 28), c, [0, 1.0, -0.05]); for (let i = 0; i < 7; i++) { const t = i / 7 * 6.283; l.add(cone(0.2, 0.42, 4), c, [Math.sin(t) * 0.64, 1.35, Math.cos(t) * 0.64 - 0.05], [0, t, 0]); l.add(sph(0.08), i % 2 ? '#e0344a' : '#3fb7ff', [Math.sin(t) * 0.7, 1.02, Math.cos(t) * 0.7 - 0.05]); } l.add(tor(0.68, 0.07, 28), '#ffffff', [0, 0.84, -0.05], [S, 0, 0]); break;
    case 'party': for (let i = 0; i < 5; i++) l.add(new THREE.CylinderGeometry(0.44 - i * 0.088 - 0.088 + 0.0001, 0.44 - i * 0.088, 0.26, 20), i % 2 ? '#ffffff' : c, [i * 0.035 + 0.1, 1.05 + i * 0.255, 0], [0, 0, -0.14]); l.add(sph(0.16), '#ff6fae', [0.3, 2.36, 0]); break;
    case 'banana': for (let i = 0; i < 4; i++) { const t = i * S + 0.6; l.add(sph(0.5), c, [Math.sin(t) * 0.8, 0.62, Math.cos(t) * 0.8 - 0.08], [0.5, t, 0], [0.7, 1.05, 0.24]); } dome(1.04, 0.2, 1.05); l.add(cyl(0.1, 0.24, 0.6, 12), c, [0, 1.5, -0.1], [-0.1, 0, 0.1]); l.add(cyl(0.11, 0.1, 0.14, 12), '#6a4a2a', [-0.03, 1.84, -0.13], [-0.1, 0, 0.1]); break;
    case 'cowears': for (const s of [-1, 1]) { l.add(sph(0.32), c, [s * 1.12, 0.55, -0.05], [0, 0, s * 0.35], [1.15, 0.6, 0.45]); l.add(sph(0.2), '#ffb0c0', [s * 1.14, 0.54, 0.06], [0, 0, s * 0.35], [1.15, 0.55, 0.4]); l.add(cone(0.13, 0.4, 12), '#e9d6b8', [s * 0.55, 1.18, 0], [0, 0, -s * 0.3]); } dome(1.05, 0.2, 0.9); l.add(sph(0.4), '#23202c', [0.4, 0.95, 0.35], [0, 0, 0.3], [1, 0.45, 0.9]); break;
    case 'shark': dome(1.1, 0.12, 1.02); l.add(cone(0.42, 1.0, 4), c, [0, 1.5, -0.3], [-0.45, 0.78, 0], [1, 1, 1]); for (let i = 0; i < 9; i++) { const t = -1 + i / 4; l.add(cone(0.11, 0.22, 4), '#ffffff', [Math.sin(t) * 1.0, 0.44, Math.cos(t) * 1.0 - 0.02], [Math.PI, -t, 0]); } for (const s of [-1, 1]) l.add(sph(0.1), '#15161f', [s * 0.62, 0.98, 0.55]); break;
    case 'dragon': dome(1.08, 0.16, 1.02); for (let i = 0; i < 5; i++) { const t = -0.35 + i * 0.5; l.add(cone(0.2, 0.42, 4), '#ffe36b', [0, 1.22 * Math.cos(t) + 0.12, -1.18 * Math.sin(t)], [-t, 0.78, 0], [0.6, 1, 1]); } for (const s of [-1, 1]) { l.add(cone(0.14, 0.5, 12), '#fff3d6', [s * 0.62, 1.15, -0.05], [-0.4, 0, -s * 0.35]); l.add(sph(0.2), '#ffffff', [s * 0.42, 0.95, 0.68]); l.add(sph(0.1), '#15161f', [s * 0.44, 0.97, 0.84]); } break;
    case 'fedora': l.add(cyl(0.78, 0.86, 0.72, 26), c, [0, 0.95, -0.06], [-0.06, 0, 0]); l.add(lathe([[0.8, 0], [1.2, -0.03], [1.5, 0.06], [1.5, 0.1], [1.2, 0.03], [0.8, 0.06]], 30), c, [0, 0.62, -0.05], [-0.08, 0, 0]); l.add(cyl(0.875, 0.885, 0.2, 26), '#8a2f3f', [0, 0.74, -0.05], [-0.06, 0, 0]); break;
    default:
  }
}
function glasses(l, type, c) {
  const S = Math.PI / 2, y = 0.12, z = 1.0;
  const arms = col => { for (const s of [-1, 1]) l.add(rbox(0.04, 0.05, 0.95, 0.015), col, [s * 0.86, y + 0.04, 0.45], [0, s * -0.18, 0]); };
  if (type === 'round') { for (const s of [-1, 1]) l.add(tor(0.3, 0.04, 26), '#3a2f3f', [s * 0.36, y, z]); l.add(rbox(0.16, 0.05, 0.05, 0.02), '#3a2f3f', [0, y + 0.05, z + 0.02]); arms('#3a2f3f'); }
  if (type === 'square') { for (const s of [-1, 1]) for (const [w, h2, px, py] of [[0.64, 0.07, 0, 0.24], [0.64, 0.07, 0, -0.24], [0.07, 0.54, 0.3, 0], [0.07, 0.54, -0.3, 0]]) l.add(rbox(w, h2, 0.07, 0.025), '#1f1b2b', [s * 0.38 + px, y + py, z]); arms('#1f1b2b'); }
  if (type === 'shades') { for (const s of [-1, 1]) l.add(rbox(0.66, 0.42, 0.1, 0.045), '#15161f', [s * 0.38, y, z], [0, s * 0.16, 0]); l.add(rbox(0.3, 0.09, 0.08, 0.02), '#15161f', [0, y + 0.12, z + 0.05]); arms('#15161f'); }
  if (type === 'mono') { l.add(tor(0.31, 0.045, 26), '#ffd36b', [-0.36, y, z]); for (let i = 0; i < 7; i++) l.add(sph(0.03, 8, 6), '#ffd36b', [-0.68 - i * 0.02, y - 0.12 - i * 0.12, z - 0.12 - i * 0.05]); }
  if (type === 'patch') { l.add(sph(0.34), '#15161f', [0.36, y, 0.86], [0, 0.3, 0], [1, 1, 0.42]); l.add(tor(0.97, 0.035, 30), '#15161f', [0, 0.22, 0], [S - 0.05, -0.38, 0]); }
  if (type === 'goggles') { for (const s of [-1, 1]) { l.add(cyl(0.34, 0.36, 0.22, 24), '#7a5230', [s * 0.38, 0.72, 0.72], [S - 0.65, 0, 0]); l.add(cyl(0.28, 0.28, 0.24, 24), '#8fe0ff', [s * 0.38, 0.73, 0.735], [S - 0.65, 0, 0]); } l.add(tor(1.0, 0.07, 30), '#3a2418', [0, 0.52, -0.08], [S - 0.32, 0, 0]); }
  if (type === 'sleepmask') { l.add(rbox(1.25, 0.46, 0.14, 0.07), c || '#7a5bd0', [0, 0.72, 0.74], [-0.55, 0, 0]); for (const s of [-1, 1]) l.add(tor(0.13, 0.025, 14, Math.PI), '#fff3a8', [s * 0.3, 0.73, 0.83], [-0.55, 0, Math.PI]); l.add(tor(0.99, 0.05, 30), '#4a3890', [0, 0.5, -0.05], [S - 0.28, 0, 0]); }
}
