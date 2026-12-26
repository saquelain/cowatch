/* Makes the small game files from the full model packs.
 *   node tools/pack.mjs <folder with the unpacked packs> <folder with node_modules> [soldiers|moves|guns|arms|small|nades|zombies|all] [only this gun]
 * Needs @gltf-transform/core, extensions, functions, meshoptimizer and sharp. */
import fs from 'fs'; import path from 'path'; import { pathToFileURL } from 'url'; import { createRequire } from 'module';
const [, , IN, MODS, WHAT = 'all', ONLY] = process.argv, mod = p => import(pathToFileURL(path.join(MODS, 'node_modules', p)).href), OUT = path.join(path.dirname(new URL(import.meta.url).pathname), '../assets');
const { NodeIO, Document } = await mod('@gltf-transform/core/dist/index.js'), X = await mod('@gltf-transform/extensions/dist/index.js'), F = await mod('@gltf-transform/functions/dist/index.js'), M = await mod('meshoptimizer/index.js');
const sharp = createRequire(path.join(path.resolve(MODS), 'x.js'))('sharp');
await M.MeshoptEncoder.ready; await M.MeshoptDecoder.ready; await M.MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(X.ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': M.MeshoptEncoder, 'meshopt.decoder': M.MeshoptDecoder });
const on = k => WHAT === 'all' || WHAT === k;

async function pictures(d, max, q = 80) {
  for (const t of d.getRoot().listTextures()) {
    const s = sharp(t.getImage()), m = await s.metadata(), n = t.getName(), w = Math.min(m.width, typeof max === 'function' ? max(n) : max);
    t.setImage(await s.resize(w).webp({ quality: q, effort: 5, smartSubsample: true }).toBuffer()).setMimeType('image/webp').setURI('');
  }
  d.createExtension(X.EXTTextureWebP).setRequired(true);
}
async function out(d, file) {
  await d.transform(F.prune({ keepLeaves: true, keepExtras: true }), F.dedup(), F.resample({ tolerance: 2e-4 }), F.reorder({ encoder: M.MeshoptEncoder, level: 'high' }), F.quantize({ quantizeWeight: 8, quantizeTexcoord: 14, quantizePosition: 14, quantizeNormal: 10 }));
  d.createExtension(X.EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: X.EXTMeshoptCompression.EncoderMethod.FILTER });
  await io.write(path.join(OUT, file), d);
  const tri = d.getRoot().listMeshes().flatMap(m => m.listPrimitives()).reduce((s, p) => s + p.getIndices().getCount() / 3, 0);
  console.log(file, (fs.statSync(path.join(OUT, file)).size / 1e6).toFixed(2), 'MB', tri, 'triangles');
}
const find = n => { const r = []; (function w(p) { for (const e of fs.readdirSync(p, { withFileTypes: true })) e.isDirectory() ? w(path.join(p, e.name)) : e.name === n && r.push(path.join(p, e.name)); })(IN); if (!r[0]) throw new Error('not found: ' + n); return r[0]; };

if (on('soldiers')) for (const n of ['ghost', 'spectre', 'wraith', 'vex', 'brick', 'zero']) {
  const d = await io.read(find(['ghost', 'spectre', 'wraith'].includes(n) ? n + '-light.glb' : n + '.glb'));
  await pictures(d, t => /orm/.test(t) ? 512 : 1024, 78); await out(d, `soldiers/${n}.glb`);
}
if (on('soldiers') || on('moves')) await out(await io.read(find('moves.glb')), 'soldiers/moves.glb'); // window vault, made by tools/anim/vault.py
if (on('arms')) {
  for (const n of ['ghost', 'spectre', 'wraith', 'vex', 'brick', 'zero']) { const d = await io.read(find(`arms-${n}.glb`)); await pictures(d, 512, 84); await out(d, `arms/${n}.glb`); }
  for (const n of ['ar', 'smg', 'sniper', 'shotgun', 'pistol', 'gadget']) await out(await io.read(find(`anim-${n}.glb`)), `arms/anim-${n}.glb`);
}
if (on('nades')) for (const n of ['flash', 'frag', 'smoke']) { const d = await io.read(find(`gadget-${n}.glb`)); await pictures(d, 256); await out(d, `guns/${n}.glb`); }
// The dead: one mesh with one picture each. A second list of triangles on the same corners is for those far away.
if (on('zombies')) for (const n of ['walker', 'runner', 'brute']) {
  const d = await io.read(find(n + '.glb')); await pictures(d, t => /normal/.test(t) ? 1024 : /orm/.test(t) ? 512 : 1024, 80);
  const m = d.getRoot().listMeshes()[0], p = m.listPrimitives()[0], ix = new Uint32Array(p.getIndices().getArray()), uv = p.getAttribute('TEXCOORD_0').getArray(), nm = p.getAttribute('NORMAL').getArray(), at = new Float32Array(uv.length / 2 * 5); for (let i = 0; i < uv.length / 2; i++) at.set([uv[i * 2], uv[i * 2 + 1], nm[i * 3], nm[i * 3 + 1], nm[i * 3 + 2]], i * 5);
  const [far, err] = M.MeshoptSimplifier.simplifyWithAttributes(ix, p.getAttribute('POSITION').getArray(), 3, at, 5, [.6, .6, .12, .12, .12], null, 1500 * 3, .06, ['Prune']); console.log(n, 'far', far.length / 3, 'error', err.toFixed(4));
  m.addPrimitive(p.clone().setIndices(d.createAccessor().setType('SCALAR').setArray(new Uint32Array(far)).setBuffer(d.getRoot().listBuffers()[0]))); await out(d, `zombies/${n}.glb`);
}
const GUNS = { ar: 'ar-rifle-light', smg: 'smg-light', sniper: 'sniper-light', scout: 'scout-light', shotgun: 'shotgun-light', pistol: 'pistol-light' };
if (on('guns')) for (const k in GUNS) { if (ONLY && k !== ONLY) continue; const d = await io.read(find(GUNS[k] + '.glb')); await pictures(d, 1024, 84); await out(d, `guns/${k}.glb`); }

// Guns in other players' hands: one mesh, one material, colours in the corners, about 4,000 triangles.
if (on('small')) for (const k in GUNS) { if (ONLY && k !== ONLY) continue;
  const d = await io.read(find(GUNS[k] + '.glb')), R = d.getRoot(), P = [], C = [], I = [], pix = new Map(), skip = /^(Round|EmptyCase|EmptyShell|Shell|HandShell|TubeShell|MagazineRounds|RecoilSpring|BufferSpring|Buffer|Hammer)$/;
  for (const t of R.listTextures()) { const r = await sharp(t.getImage()).removeAlpha().raw().toBuffer({ resolveWithObject: true }); pix.set(t, r); }
  const lin = c => c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4, marks = {};
  const walk = (n, hid) => {
    hid ||= skip.test(n.getName()); const W = n.getWorldMatrix(), ap = p => [W[0] * p[0] + W[4] * p[1] + W[8] * p[2] + W[12], W[1] * p[0] + W[5] * p[1] + W[9] * p[2] + W[13], W[2] * p[0] + W[6] * p[1] + W[10] * p[2] + W[14]];
    if (['Muzzle', 'LeftHand', 'CaseEject'].includes(n.getName())) marks[n.getName()] = { t: n.getWorldTranslation(), r: n.getWorldRotation() };
    if (n.getMesh() && !hid) for (const p of n.getMesh().listPrimitives()) {
      const m = p.getMaterial(), pos = p.getAttribute('POSITION'), uv = p.getAttribute('TEXCOORD_0'), vc = p.getAttribute('COLOR_0'), ix = p.getIndices(), t = pix.get(m.getBaseColorTexture()), f = m.getBaseColorFactor(), b = P.length / 3, a = [], u = [], c = [];
      const met = m.getMetallicFactor(), dim = met > .5 ? .55 : 1;              // metal without its shine pictures would look too bright
      for (let i = 0; i < pos.getCount(); i++) {
        P.push(...ap(pos.getElement(i, a))); let q = [f[0], f[1], f[2]];
        if (t && uv) { uv.getElement(i, u); const w = t.info.width, h = t.info.height, x = ((Math.floor(u[0] * w) % w) + w) % w, y = ((Math.floor(u[1] * h) % h) + h) % h, o = (y * w + x) * 3; q = q.map((v, j) => v * lin(t.data[o + j] / 255)); }
        if (vc) { vc.getElement(i, c); q = q.map((v, j) => v * c[j]); }
        C.push(...q.map(v => Math.min(1, v * dim)));
      }
      for (let i = 0; i < ix.getCount(); i++) I.push(b + ix.getScalar(i));
    }
    n.listChildren().forEach(c => walk(c, hid));
  };
  R.getDefaultScene().listChildren().forEach(n => walk(n, false));
  // weld by position and simplify
  const pos = new Float32Array(P), idx = new Uint32Array(I), key = new Map(), map = new Uint32Array(pos.length / 3), VP = [], VC = [], VN = [];
  for (let i = 0; i < map.length; i++) { const s = [0, 1, 2].map(j => Math.round(pos[i * 3 + j] * 5000)).join(); let v = key.get(s); if (v == null) { v = VP.length / 3; key.set(s, v); VP.push(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]); VC.push(0, 0, 0); VN.push(0); } for (let j = 0; j < 3; j++) VC[v * 3 + j] += C[i * 3 + j]; VN[v]++; map[i] = v; }
  for (let i = 0; i < VN.length; i++) for (let j = 0; j < 3; j++) VC[i * 3 + j] /= VN[i];
  const w = idx.map(i => map[i]), tri = []; for (let i = 0; i < w.length; i += 3) if (w[i] !== w[i + 1] && w[i + 1] !== w[i + 2] && w[i] !== w[i + 2]) tri.push(w[i], w[i + 1], w[i + 2]);
  const vp = new Float32Array(VP), [ix, err] = M.MeshoptSimplifier.simplifySloppy ? (() => { let r = M.MeshoptSimplifier.simplify(new Uint32Array(tri), vp, 3, 4000 * 3, .03, ['Prune']); if (r[0].length > 6000 * 3) r = M.MeshoptSimplifier.simplifySloppy(new Uint32Array(tri), vp, 3, null, 4500 * 3, .03); return r; })() : [];
  // flat corners: every face its own normal where edges are sharp, done by the game (computeVertexNormals after toCreasedNormals would cost time), so here: split by angle
  const fn = []; for (let i = 0; i < ix.length; i += 3) { const g = o => [0, 1, 2].map(j => vp[ix[i + o] * 3 + j]), [a, b, c] = [g(0), g(1), g(2)], e = b.map((v, j) => v - a[j]), f = c.map((v, j) => v - a[j]); fn.push([e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]]); }
  const at = new Map(); ix.forEach((v, i) => { (at.get(v) || at.set(v, []).get(v)).push(i / 3 | 0); });
  const NP = [], NN = [], NC = [], seen = new Map(), NI = [], len = a => Math.hypot(...a) || 1;
  ix.forEach((v, i) => { const f = fn[i / 3 | 0], l = len(f), n = [0, 0, 0]; for (const o of at.get(v)) { const g = fn[o], k = len(g); if ((f[0] * g[0] + f[1] * g[1] + f[2] * g[2]) / (l * k) > .7) for (let j = 0; j < 3; j++) n[j] += g[j]; } const L = len(n), u = n.map(x => Math.round(x / L * 60) / 60), s = v + ':' + u; let q = seen.get(s); if (q == null) { q = NP.length / 3; seen.set(s, q); NP.push(vp[v * 3], vp[v * 3 + 1], vp[v * 3 + 2]); const U = len(u); NN.push(...u.map(x => x / U)); NC.push(VC[v * 3], VC[v * 3 + 1], VC[v * 3 + 2]); } NI.push(q); });
  const o = new Document(), B = o.createBuffer(), acc = (t, a) => o.createAccessor().setType(t).setArray(a).setBuffer(B);
  const mat = o.createMaterial('gun').setMetallicFactor(.35).setRoughnessFactor(.5), pr = o.createPrimitive().setMaterial(mat).setIndices(acc('SCALAR', new Uint16Array(NI))).setAttribute('POSITION', acc('VEC3', new Float32Array(NP))).setAttribute('NORMAL', acc('VEC3', new Float32Array(NN))).setAttribute('COLOR_0', acc('VEC4', new Uint8Array(NC.flatMap((v, i) => i % 3 === 2 ? [Math.round(v * 255), 255] : [Math.round(v * 255)]))).setNormalized(true));
  const root = o.createNode(k).setMesh(o.createMesh('gun').addPrimitive(pr)); for (const m in marks) root.addChild(o.createNode(m).setTranslation(marks[m].t).setRotation(marks[m].r)); o.createScene().addChild(root);
  await out(o, `guns/${k}-far.glb`); console.log('   marks', Object.keys(marks).join(' '), 'error', err);
}
