/*
 * Mixamo FBX files in mixamo/ -> assets/models/<name>.glb (fighters) and mixamo/packed/ (animations for bake-moves.mjs).
 *   NODE_PATH=$(npm root -g) node tools/convert-mixamo.cjs [http base of this folder] [name...]
 */
const { chromium } = require('playwright'), fs = require('fs'), path = require('path');
const here = path.join(__dirname, '..'), base = process.argv[2] || 'http://localhost:8777/games/pillow-brawl/', only = process.argv.slice(3);
/** parts: name -> which mesh/material belongs to it; alpha: see-through layers; keep: share of the triangles */
const MODELS = {
  granny: { file: 'Sporty%20Granny.fbx', tex: 1024, keep: 0.85, parts: { body: 'Grandma_MAT', eyes: 'EyesAnim', mouth: 'MouthAnim', brows: 'BrowsAnim' }, alpha: ['eyes', 'mouth', 'brows'] },
  vegas: { file: 'Big%20Vegas.fbx', tex: 1024, keep: 1, parts: { body: 'BodyGeo', eyes: 'Elvis_BrowsAnim', mouth: 'MouthAnim', brows: 'Elvis_EyesAnim' }  /* the file has these two names swapped */, alpha: ['eyes', 'mouth', 'brows'] },
};
const CLIPS = ['Boxing', 'Loser', 'Rejected', 'Swing Dancing', 'Taunt', 'Zombie Idle'];
/** The pictures inside a GLB as webp (a third of the size). */
async function webp(p, glb) {
  const l = glb.readUInt32LE(12), j = JSON.parse(glb.subarray(20, 20 + l)), bin = glb.subarray(28 + l), parts = []; let at = 0;
  const img = new Map((j.images || []).map(i => [i.bufferView, i]));
  for (let i = 0; i < j.bufferViews.length; i++) {
    const v = j.bufferViews[i]; let d = bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength);
    if (img.has(i)) { const u = await p.evaluate(async s => { const m = new Image(); m.src = s; await m.decode(); const c = document.createElement('canvas'); c.width = m.width; c.height = m.height; c.getContext('2d').drawImage(m, 0, 0); return c.toDataURL('image/webp', 0.9); }, `data:${img.get(i).mimeType};base64,${d.toString('base64')}`); d = Buffer.from(u.split(',')[1], 'base64'); img.get(i).mimeType = 'image/webp'; }
    v.byteOffset = at; v.byteLength = d.length; parts.push(d); at += d.length; const pad = (4 - at % 4) % 4; if (pad) { parts.push(Buffer.alloc(pad)); at += pad; }
  }
  j.buffers[0].byteLength = at; let s = JSON.stringify(j); while (Buffer.byteLength(s) % 4) s += ' '; const js = Buffer.from(s), h = Buffer.alloc(20), h2 = Buffer.alloc(8);
  h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + at, 8); h.writeUInt32LE(js.length, 12); h.write('JSON', 16); h2.writeUInt32LE(at, 0); h2.write('BIN\0', 4, 'latin1');
  return Buffer.concat([h, js, h2, ...parts]);
}
(async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader'] }), p = await b.newPage(); p.on('pageerror', e => console.log('page error:', e.message));
  await p.goto(base + 'tools/convert-mixamo.html'); await p.waitForFunction('window.ready');
  const put = (f, s) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, Buffer.from(s, 'base64')); console.log(path.relative(here, f), (fs.statSync(f).size / 1024).toFixed(0) + ' KB'); };
  for (const n of ['boss', ...Object.keys(MODELS)]) {
    if (only.length && !only.includes(n)) continue;
    const r = await p.evaluate(([n, M, f]) => window.run(n, M, f), [n, MODELS[n] || null, n === 'boss' ? CLIPS.map(c => c + '.fbx') : []]); console.log(n + ': ' + r.log.join('; '));
    if (n === 'boss') { put(path.join(here, 'mixamo/packed/boss.glb'), r.glb); put(path.join(here, 'mixamo/packed/boss-clips.bin'), r.anim); } else put(path.join(here, `assets/models/${n}.glb`), (await webp(p, Buffer.from(r.glb, 'base64'))).toString('base64'));
  }
  await b.close();
})();
