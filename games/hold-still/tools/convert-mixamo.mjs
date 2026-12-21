/*
 * Hold Still! -- Mixamo FBX -> one GLB (runs in a browser page that has three.js 0.187 loaded,
 * see tools/convert-mixamo.html; tools/convert-mixamo.cjs drives it with Playwright).
 *
 *  - thief.fbx: 11 skinned meshes, each with its own copy of the skeleton -> one clean 68-bone
 *    skeleton and one geometry with a group per part (jacket, pants, shoes, hat, skin, cigar, eyes),
 *    so outfits can recolour or hide parts. Only position/normal/uv/skin attributes are kept.
 *  - every other FBX: one clip named after the file. Scale tracks and non-root position tracks go,
 *    the hips are pinned in x/z (clips that walk off are played in place), long clips are trimmed,
 *    and keys that interpolation can rebuild within a small tolerance are dropped.
 */
export async function convert(THREE, FBXLoader, GLTFExporter, BGU, dir, files) {
  const L = new FBXLoader();
  const log = [];
  const g = await L.loadAsync(dir + 'thief.fbx');
  // embedded textures decode asynchronously
  for (let i = 0; i < 100; i++) {
    let ok = true;
    g.traverse(o => { if (o.isMesh && o.material.map && !(o.material.map.image && o.material.map.image.width)) ok = false; });
    if (ok) break;
    await new Promise(r => setTimeout(r, 100));
  }
  g.updateMatrixWorld(true);
  const meshes = []; g.traverse(o => { if (o.isSkinnedMesh) meshes.push(o); });
  const skel0 = meshes[0].skeleton;
  const names = skel0.bones.map(b => b.name);
  const index = new Map(names.map((n, i) => [n, i]));

  // clean bone hierarchy with the bind pose as rest pose
  const bones = names.map(n => { const b = new THREE.Bone(); b.name = n; return b; });
  const world = skel0.boneInverses.map(m => m.clone().invert());
  const parentOf = b => { let p = b.parent; while (p && (!p.isBone || p.name === b.name)) p = p.parent; return p && index.has(p.name) ? index.get(p.name) : -1; };
  let root = null;
  const inv = new THREE.Matrix4(), local = new THREE.Matrix4();
  skel0.bones.forEach((b, i) => {
    const pi = parentOf(b);
    if (pi < 0) { root = bones[i]; local.copy(world[i]); }
    else { bones[pi].add(bones[i]); local.multiplyMatrices(inv.copy(world[pi]).invert(), world[i]); }
    local.decompose(bones[i].position, bones[i].quaternion, bones[i].scale);
  });

  // parts
  const PART = { Jacket: 'jacket', Pants: 'pants', Shoes: 'shoes', Hat: 'hat', Head: 'skin', Arms: 'skin', Teeth_Up: 'skin', Teeth_Down: 'skin', Cigar: 'cigar', R_Eye: 'eyes', L_Eye: 'eyes' };
  const ORDER = ['jacket', 'pants', 'shoes', 'hat', 'skin', 'cigar', 'eyes'];
  const byPart = new Map(ORDER.map(p => [p, []]));
  const texOf = {};
  const shrink = (tex, size) => {
    const c = document.createElement('canvas'); c.width = c.height = size;
    c.getContext('2d').drawImage(tex.image, 0, 0, size, size);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.flipY = tex.flipY;
    t.wrapS = tex.wrapS; t.wrapT = tex.wrapT; t.userData.mimeType = 'image/jpeg'; t.name = tex.name;
    return t;
  };
  for (const m of meshes) {
    const key = m.name.replace(/^mixamorig/, '').replace(/_Geo$/, '');
    const part = PART[key];
    if (!part) { log.push('skip mesh ' + m.name); continue; }
    let geo = new THREE.BufferGeometry();
    const src = m.geometry;
    for (const a of ['position', 'normal', 'uv', 'skinWeight']) geo.setAttribute(a, src.attributes[a].clone());
    const si = src.attributes.skinIndex, out = new Uint16Array(si.count * 4);
    for (let i = 0; i < si.count * 4; i++) out[i] = index.get(m.skeleton.bones[si.array[i]].name);
    geo.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(out, 4));
    if (src.index) geo.setIndex(src.index.clone());
    geo = BGU.mergeVertices(geo, 1e-4);
    byPart.get(part).push(geo);
    if (!texOf[part]) texOf[part] = m.material.map;
  }
  // the parts share one texture atlas (Mixamo exports a copy per material): keep one 1024 copy of each distinct image
  const thumb = tex => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); x.drawImage(tex.image, 0, 0, 32, 32); return x.getImageData(0, 0, 32, 32).data.join(','); };
  const atlas = new Map();
  const geos = [], mats = [];
  for (const p of ORDER) {
    const list = byPart.get(p); if (!list.length) continue;
    geos.push(list.length > 1 ? BGU.mergeGeometries(list) : list[0]);
    const key = thumb(texOf[p]);
    if (!atlas.has(key)) atlas.set(key, shrink(texOf[p], 1024));
    mats.push(new THREE.MeshStandardMaterial({ name: p, roughness: 1, metalness: 0, map: atlas.get(key) }));
  }
  log.push(`distinct textures ${atlas.size}`);
  const geo = BGU.mergeGeometries(geos, true);
  geo.computeBoundingBox(); geo.computeBoundingSphere();
  const mesh = new THREE.SkinnedMesh(geo, mats);
  mesh.name = 'thief';
  const scene = new THREE.Group(); scene.name = 'thief_root';
  scene.add(root); scene.add(mesh);
  scene.updateMatrixWorld(true);
  mesh.bind(new THREE.Skeleton(bones), new THREE.Matrix4());
  log.push(`mesh verts ${geo.attributes.position.count} tris ${geo.index.count / 3} groups ${geo.groups.length} bones ${bones.length}`);

  // clips
  const TRIM = { 'Angry': 8, 'Hip Hop Dancing': 9, 'Terrified': 8, 'Laughing': 8 };
  const clips = [];
  let keysIn = 0, keysOut = 0;
  for (const f of files) {
    const a = await L.loadAsync(dir + encodeURIComponent(f));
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

/*
 * Clip file (assets/models/thief-clips.bin): uint32 header length, JSON header, padding to 4 bytes, then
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
