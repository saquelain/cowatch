/*
 * Hold Still! -- Mixamo FBX -> a GLB and a clip file per character (runs in a browser page that has three.js 0.187 loaded,
 * see tools/convert-mixamo.html; tools/convert-mixamo.cjs drives it with Playwright).
 *
 *  - the character (thief.fbx, guard/guard.fbx; see MODELS): its skinned meshes, each with its own
 *    copy of (part of) the skeleton -> one clean skeleton and one geometry with a group per part
 *    (thief: jacket, pants, shoes, hat, skin, cigar, eyes; guard: uniform, helmet, skin), so the game
 *    can recolour or hide parts. Only position/normal/uv/skin attributes are kept; the guard is
 *    simplified to half its triangles (there are up to eight of him).
 *  - every other FBX: one clip named after the file. Scale tracks and non-root position tracks go,
 *    the hips are pinned in x/z (clips that walk off are played in place), long clips are trimmed,
 *    and keys that interpolation can rebuild within a small tolerance are dropped.
 */
/** What each character is made of: mesh (and material) -> part, the part order, texture size, simplification. */
export const MODELS = {
  thief: {
    file: 'thief.fbx', dir: '',
    part: (mesh) => ({ Jacket: 'jacket', Pants: 'pants', Shoes: 'shoes', Hat: 'hat', Head: 'skin', Arms: 'skin', Teeth_Up: 'skin', Teeth_Down: 'skin', Cigar: 'cigar', R_Eye: 'eyes', L_Eye: 'eyes' })[mesh.replace(/^mixamorig/, '').replace(/_Geo$/, '')],
    order: ['jacket', 'pants', 'shoes', 'hat', 'skin', 'cigar', 'eyes'],
    tex: 1024, keep: 1,
    trim: { 'Angry': 8, 'Hip Hop Dancing': 9, 'Terrified': 8, 'Laughing': 8 },
  },
  guard: {
    // the Swat: a head mesh (helmet + face materials) and a body mesh (the uniform)
    file: 'guard.fbx', dir: 'guard/',
    part: (mesh, mat) => mesh === 'Soldier_body' ? 'uniform' : /head/i.test(mat) ? 'skin' : 'helmet',
    order: ['uniform', 'helmet', 'skin'],
    tex: 512, keep: 0.5,
    trim: { 'Texting While Standing': 9, 'Sleeping Idle': 8, 'Angry': 8, 'Laughing': 7 },
  },
};

export async function convert(THREE, FBXLoader, GLTFExporter, BGU, Simplifier, base, which, files) {
  const M = MODELS[which], dir = base + M.dir;
  const L = new FBXLoader();
  const log = [];
  const g = await L.loadAsync(dir + M.file);
  // embedded textures decode asynchronously
  for (let i = 0; i < 100; i++) {
    let ok = true;
    g.traverse(o => { if (o.isMesh) [].concat(o.material).forEach(m => { if (m.map && !(m.map.image && m.map.image.width)) ok = false; }); });
    if (ok) break;
    await new Promise(r => setTimeout(r, 100));
  }
  g.updateMatrixWorld(true);
  const meshes = []; g.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });

  // one skeleton: every bone any mesh is skinned to (meshes can carry only part of it), parents first
  const found = new Map();
  for (const m of meshes) m.skeleton.bones.forEach((b, i) => { if (!found.has(b.name)) found.set(b.name, { b, inv: m.skeleton.boneInverses[i] }); });
  const names = [];
  g.traverse(o => { if (o.isBone && found.has(o.name) && !names.includes(o.name)) names.push(o.name); });
  const index = new Map(names.map((n, i) => [n, i]));
  const bones = names.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
  const world = names.map(n => found.get(n).inv.clone().invert());
  const parentOf = b => { let p = b.parent; while (p && (!p.isBone || p.name === b.name || !index.has(p.name))) p = p.parent; return p ? index.get(p.name) : -1; };
  let root = null;
  const inv = new THREE.Matrix4(), local = new THREE.Matrix4();
  names.forEach((n, i) => {
    const pi = parentOf(found.get(n).b);
    if (pi < 0) { if (root) throw new Error('two root bones: ' + root.name + ', ' + n); root = bones[i]; local.copy(world[i]); }
    else { bones[pi].add(bones[i]); local.multiplyMatrices(inv.copy(world[pi]).invert(), world[i]); }
    local.decompose(bones[i].position, bones[i].quaternion, bones[i].scale);
  });

  // parts: each mesh (and each material group of a mesh) goes to a part
  const byPart = new Map(M.order.map(p => [p, []]));
  const texOf = {}, alphaOf = {};
  /** alpha: a second texture whose brightness is the transparency, or true to keep the transparency the picture already has */
  const shrink = (tex, size, alpha) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(tex.image, 0, 0, size, size);
    if (alpha && alpha.image) {
      const k = document.createElement('canvas'); k.width = k.height = size; const y = k.getContext('2d'); y.drawImage(alpha.image, 0, 0, size, size);
      const a = y.getImageData(0, 0, size, size).data, d = x.getImageData(0, 0, size, size);
      let flat = true; for (let i = 3; i < a.length; i += 4) if (a[i] < 250) { flat = false; break; }
      for (let i = 0; i < a.length; i += 4) d.data[i + 3] = flat ? a[i] : a[i + 3];
      x.putImageData(d, 0, 0);
    }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = tex.flipY;
    t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.userData.mimeType = alpha ? 'image/png' : 'image/jpeg'; t.name = tex.name;
    return t;
  };
  for (const m of meshes) {
    const src = m.geometry, mats = [].concat(m.material);
    const groups = src.groups.length ? src.groups : [{ start: 0, count: src.index ? src.index.count : src.attributes.position.count, materialIndex: 0 }];
    for (const gr of groups) {
      const mat = mats[gr.materialIndex];
      const part = M.part(m.name, mat.name);
      if (!part) { log.push('skip mesh ' + m.name + ' / ' + mat.name); continue; }
      let geo = new THREE.BufferGeometry();
      const pick = src.index ? null : [gr.start, gr.start + gr.count];
      for (const a of ['position', 'normal', 'uv', 'skinWeight']) {
        const at = src.attributes[a];
        geo.setAttribute(a, pick ? new THREE.BufferAttribute(at.array.slice(pick[0] * at.itemSize, pick[1] * at.itemSize), at.itemSize) : at.clone());
      }
      const si = src.attributes.skinIndex, n = pick ? gr.count : si.count, off = pick ? gr.start : 0, out = new Uint16Array(n * 4);
      for (let i = 0; i < n * 4; i++) out[i] = index.get(m.skeleton.bones[si.array[off * 4 + i]].name);
      geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out, 4));
      if (src.index) geo.setIndex(Array.from(src.index.array.slice(gr.start, gr.start + gr.count)));
      geo = BGU.mergeVertices(geo, 1e-4);
      byPart.get(part).push(geo);
      if (!texOf[part]) { texOf[part] = mat.map; if (M.alpha && M.alpha.includes(part)) alphaOf[part] = mat.alphaMap || true; }
    }
  }
  // Mixamo exports a copy of a texture per material: keep one copy of each distinct image
  const thumb = tex => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(tex.image, 0, 0, 32, 32); return x.getImageData(0, 0, 32, 32).data.join(','); };
  const atlas = new Map();
  const geos = [], mats = [];
  let trisIn = 0, trisOut = 0;
  for (const p of M.order) {
    const list = byPart.get(p); if (!list.length) continue;
    let geo = list.length > 1 ? BGU.mergeGeometries(list) : list[0];
    trisIn += geo.index.count / 3;
    if (M.keep < 1) geo = simplify(THREE, Simplifier, geo, M.keep);
    trisOut += geo.index.count / 3;
    geos.push(geo);
    const key = thumb(texOf[p]);
    if (!atlas.has(key)) atlas.set(key, shrink(texOf[p], M.tex, alphaOf[p]));
    mats.push(new THREE.MeshStandardMaterial({ name: p, roughness: 1, metalness: 0, map: atlas.get(key), ...(alphaOf[p] ? { transparent: true } : {}) }));
  }
  log.push(`distinct textures ${atlas.size}, triangles ${trisIn} -> ${trisOut}`);
  const geo = BGU.mergeGeometries(geos, true);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  const mesh = new THREE.SkinnedMesh(geo, mats);
  mesh.name = which;
  const scene = new THREE.Group(); scene.name = which + '_root';
  scene.add(root); scene.add(mesh);
  scene.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  log.push(`mesh verts ${geo.attributes.position.count} tris ${geo.index.count / 3} groups ${geo.groups.length} bones ${bones.length}`);

  // clips
  const TRIM = M.trim;
  const clips = [];
  let keysIn = 0, keysOut = 0;
  for (const f of files) {
    const a = await L.loadAsync(dir + encodeURIComponent(f));
    if (!a.animations.length) { log.push('no animation in ' + f); continue; }
    const name = f.replace(/\.fbx$/i, '').replace(/\s*\(\d+\)$/, '');
    const c = a.animations[0];
    const tracks = [];
    const end = TRIM[name] || c.duration;
    for (const t of c.tracks) {
      const [bn, prop] = t.name.split('.');
      if (!index.has(bn) || prop === 'scale') continue;
      if (prop === 'position' && bn !== root.name) continue;
      let times = Array.from(t.times), vals = Array.from(t.values);
      const n = prop === 'quaternion' ? 4 : 3;
      let cnt = times.findIndex(x => x > end + 1e-4); if (cnt < 0) cnt = times.length;
      times = times.slice(0, cnt); vals = vals.slice(0, cnt * n);
      if (prop === 'position') for (let k = 0; k < cnt; k++) { vals[k * 3] = vals[0]; vals[k * 3 + 2] = vals[2]; }
      if (prop === 'quaternion') for (let k = 1; k < cnt; k++) {
        let d = 0; for (let j = 0; j < 4; j++) d += vals[k * 4 + j] * vals[(k - 1) * 4 + j];
        if (d < 0) for (let j = 0; j < 4; j++) vals[k * 4 + j] *= -1;
      }
      keysIn += cnt;
      const keep = reduce(times, vals, n, prop === 'quaternion' ? 0.002 : 0.3);
      keysOut += keep.length;
      tracks.push({ bone: index.get(bn), q: n === 4, frames: keep.map(k => Math.round(times[k] * FPS)), vals: keep.flatMap(k => vals.slice(k * n, k * n + n)) });
    }
    clips.push({ name, duration: Math.min(end, c.duration), tracks });
  }
  log.push(`clips ${clips.length} keys ${keysIn} -> ${keysOut}`);

  const glb = await new GLTFExporter().parseAsync(scene, { binary: true, onlyVisible: false });
  return { glb, anim: packClips(names, clips), log };
}

/** Fewer triangles (meshoptimizer), keeping UV seams; vertices that are no longer used are dropped. */
function simplify(THREE, S, geo, keep) {
  const pos = geo.attributes.position, idx = new Uint32Array(geo.index.array);
  const [out] = S.simplify(idx, new Float32Array(pos.array), 3, Math.floor(idx.length * keep / 3) * 3, 0.01, []);
  const remap = new Int32Array(pos.count).fill(-1); let n = 0;
  for (const i of out) if (remap[i] < 0) remap[i] = n++;
  const g = new THREE.BufferGeometry();
  for (const [name, at] of Object.entries(geo.attributes)) {
    const arr = new at.array.constructor(n * at.itemSize);
    for (let i = 0; i < pos.count; i++) if (remap[i] >= 0) for (let k = 0; k < at.itemSize; k++) arr[remap[i] * at.itemSize + k] = at.array[i * at.itemSize + k];
    g.setAttribute(name, new THREE.BufferAttribute(arr, at.itemSize, at.normalized));
  }
  g.setIndex(Array.from(out, i => remap[i]));
  return g;
}

/*
 * Clip file (assets/models/<name>-clips.bin): uint32 header length, JSON header, padding to 4 bytes, then
 * all key frames as uint16 (frame numbers at FPS) followed by all values as int16
 * (quaternions x 32767, hip positions x 10). Header: { fps, bones, clips: [{ n, d, t: [[bone, isQuat, keys]] }] },
 * tracks laid out one after the other in that order.
 */
const FPS = 30;
function packClips(bones, clips) {
  const head = { fps: FPS, bones, clips: clips.map(c => ({ n: c.name, d: +c.duration.toFixed(4), t: c.tracks.map(t => [t.bone, t.q ? 1 : 0, t.frames.length]) })) };
  const frames = [], vals = [];
  for (const c of clips) for (const t of c.tracks) {
    frames.push(...t.frames);
    for (const v of t.vals) vals.push(Math.max(-32767, Math.min(32767, Math.round(t.q ? v * 32767 : v * 10))));
  }
  const json = new TextEncoder().encode(JSON.stringify(head));
  const pad = (4 - ((4 + json.length) % 4)) % 4;
  const start = 4 + json.length + pad;
  const buf = new ArrayBuffer(start + frames.length * 2 + vals.length * 2);
  new DataView(buf).setUint32(0, json.length + pad, true);
  const u8 = new Uint8Array(buf); u8.set(json, 4); u8.fill(32, 4 + json.length, start);
  new Uint16Array(buf, start, frames.length).set(frames);
  new Int16Array(buf, start + frames.length * 2, vals.length).set(vals);
  return buf;
}

/** Indices of the keys to keep so that linear interpolation stays within `tol` of every dropped key. */
function reduce(times, vals, n, tol) {
  const cnt = times.length;
  if (cnt <= 2) return cnt === 2 && same(vals, 0, 1, n, tol) ? [0] : [...Array(cnt).keys()];
  const keep = [0];
  let a = 0;
  for (let i = 2; i < cnt; i++) {
    // can the segment a -> i stand in for every key between them?
    let ok = true;
    for (let j = a + 1; j < i && ok; j++) {
      const u = (times[j] - times[a]) / (times[i] - times[a]);
      let len = 0; const v = [];
      for (let k = 0; k < n; k++) { v[k] = vals[a * n + k] + (vals[i * n + k] - vals[a * n + k]) * u; len += v[k] * v[k]; }
      len = n === 4 ? Math.sqrt(len) : 1;
      for (let k = 0; k < n; k++) if (Math.abs(v[k] / len - vals[j * n + k]) > tol) { ok = false; break; }
    }
    if (!ok) { keep.push(i - 1); a = i - 1; }
  }
  keep.push(cnt - 1);
  // a track that never moves needs one key
  if (keep.length === 2 && same(vals, 0, cnt - 1, n, tol)) {
    let flat = true;
    for (let j = 1; j < cnt - 1 && flat; j++) flat = same(vals, 0, j, n, tol);
    if (flat) return [0];
  }
  return keep;
}
function same(vals, a, b, n, tol) { for (let k = 0; k < n; k++) if (Math.abs(vals[a * n + k] - vals[b * n + k]) > tol) return false; return true; }
