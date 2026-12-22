/*
 * Mixamo characters as fighters. Any GLB with a Mixamo skeleton (converted with hold-still/tools/convert-mixamo)
 * can be driven by the same ragdoll as the made-up people: every bone follows one of the 15 body parts.
 */
import * as THREE from './three-shim.js';
import { GLTFLoader } from './three-shim.js';
import { P, HIPS, CHEST, HEAD, UAL, FAL, HAL, UAR, FAR, HAR, THL, SHL, FTL, THR, SHR, FTR } from './people.js';
import { rimColor, rimPower } from './build.js';

const DRIVE = [ // bone name -> body part(s)
  [/^Hips$/, HIPS], [/^Spine$/, HIPS, CHEST, 0.35], [/^Spine1$/, HIPS, CHEST, 0.7], [/^Spine2$|Shoulder$/, CHEST], [/^Neck1?$/, CHEST, HEAD, 0.5], [/^Head|Eye|Jaw/, HEAD],
  [/^LeftArm$/, UAL], [/^LeftForeArm$/, FAL], [/^LeftHand/, HAL], [/^RightArm$/, UAR], [/^RightForeArm$/, FAR], [/^RightHand/, HAR],
  [/^LeftUpLeg$/, THL], [/^LeftLeg$/, SHL], [/^Left(Foot|Toe)/, FTL], [/^RightUpLeg$/, THR], [/^RightLeg$/, SHR], [/^Right(Foot|Toe)/, FTR],
];
const POINTS = { hip: 'Hips', waist: 'Spine1', neck: 'Neck', head: 'Head', shL: 'LeftArm', elL: 'LeftForeArm', haL: 'LeftHand', shR: 'RightArm', elR: 'RightForeArm', haR: 'RightHand', hpL: 'LeftUpLeg', knL: 'LeftLeg', ftL: 'LeftFoot', hpR: 'RightUpLeg', knR: 'RightLeg', ftR: 'RightFoot' };

/** The rule for a bone; capes, hair, visors and so on follow the nearest bone above them that has one. */
function rule(b) { for (; b; b = b.parent) { const n = b.name.replace(/^mixamorig:?/, ''), d = DRIVE.find(x => x[0].test(n)); if (d) return d; } return [0, HIPS]; }

/*
 * Faces: eyes, mouth and brows are cells of a 10 x 10 picture sheet (stored upside down). Eyes: [pair 0-2, row]; mouth: [column 0-2, row]; brows: row.
 */
const FACES = {
  calm: [[0, 9], [0, 9], 3], fierce: [[1, 2], [0, 4], 0], yell: [[1, 2], [0, 2], 0], ouch: [[1, 1], [2, 4], 2], scared: [[2, 0], [1, 3], 5], sad: [[2, 6], [2, 6], 5],
  smug: [[1, 8], [0, 8], 1], happy: [[1, 4], [0, 6], 4], dizzy: [[2, 7], [2, 0], 2], asleep: [[1, 7], [1, 7], 3], blink: [[1, 7], null, null],
};
const ready = {};
export const getModel = name => ready[name] || null;
/** (window.PB_MODELS: name -> function giving the file, for hosts that only take text files.)
 * Loads assets/models/<name>.glb once; until then (or if it fails) people with this model use their made-up look. */
export async function fetchModel(name) { const s = (window.PB_MODELS || {})[name]; return loadModel(name, s ? await s().catch(() => new ArrayBuffer(0)) : new URL(`../assets/models/${name}.glb`, import.meta.url).href).then(m => { if (m) ready[name] = m; return m; }); }
const loaded = {};
export function loadModel(name, src) {
  if (!loaded[name]) loaded[name] = (src instanceof ArrayBuffer ? new GLTFLoader().parseAsync(src, '') : new GLTFLoader().loadAsync(src)).then(g => new Model(g)).catch(e => { console.warn('model ' + name, e); return null; });
  return loaded[name];
}
class Model {
  constructor(gltf) {
    this.meshes = []; let sk = null;
    gltf.scene.traverse(o => { if (o.isSkinnedMesh && !/cigar|gun|weapon/i.test(o.name + o.material.name)) { this.meshes.push(o); if (!sk || o.skeleton.bones.length > sk.bones.length) sk = o.skeleton; } });
    this.sk = sk;
    this.mats = this.meshes.map(o => {
      const map = o.material.map; if (map) { map.colorSpace = THREE.SRGBColorSpace; map.anisotropy = 4; }
      const m = new THREE.MeshStandardMaterial({ map, roughness: 0.72, side: o.material.side });
      if (o.material.transparent) { m.transparent = true; m.alphaTest = 0.35; m.depthWrite = false; m.polygonOffset = true; m.polygonOffsetFactor = -2; }
      m.name = o.material.name;
      m.onBeforeCompile = sh => { sh.uniforms.uRim = rimColor; sh.uniforms.uRimP = rimPower; sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim; uniform float uRimP;').replace('#include <opaque_fragment>', 'outgoingLight += uRim * pow(1.0 - saturate(dot(normalize(vViewPosition), normal)), 3.0) * uRimP;\n#include <opaque_fragment>'); };
      return m;
    });
    const bind = {}; sk.bones.forEach((b, i) => { bind[b.name.replace(/^mixamorig:?/, '')] = sk.boneInverses[i].clone().invert(); });
    this.bind = bind;
    const v = new THREE.Vector3(); this.raw = {}; for (const [k, n] of Object.entries(POINTS)) this.raw[k] = v.setFromMatrixPosition(bind[n]).toArray();
    this.top = bind.HeadTop_End ? v.setFromMatrixPosition(bind.HeadTop_End).y : this.raw.head[1] * 1.12;
  }
  instance(look) {
    const height = 1.36 * (look.h || 1), S = height / this.top, pt = [];
    for (const k of Object.keys(POINTS)) pt[P[k]] = this.raw[k].map(c => c * S);
    const hr = (this.top - this.raw.head[1]) * S * 0.9; pt[P.head][1] += hr * 0.8;
    const big = look.bigHead || 1.75, N = pt[P.neck], bob = new THREE.Matrix4().makeTranslation(...N).multiply(new THREE.Matrix4().makeScale(big, big, big)).multiply(new THREE.Matrix4().makeTranslation(-N[0], -N[1], -N[2]));   // comedy heads
    const root = new THREE.Group(), bones = [], inv = [], drive = [], sc = new THREE.Matrix4().makeScale(S, S, S);
    this.sk.bones.forEach((b, i) => {
      const d = rule(b), nb = new THREE.Bone();
      nb.matrixAutoUpdate = nb.matrixWorldAutoUpdate = false; bones.push(nb); inv.push(this.sk.boneInverses[i].clone());
      drive.push({ a: d[1], b: d[2], k: d[3], rest: (d[1] === HEAD ? bob : new THREE.Matrix4()).clone().multiply(sc).multiply(this.sk.boneInverses[i].clone().invert()) });
    });
    const sk = new THREE.Skeleton(bones, inv), index = new Map(this.sk.bones.map((b, i) => [b.name, i]));
    this.meshes.forEach((o, i) => {
      // every part shares one skeleton: remap its bone numbers if the part had its own
      let geo = o.geometry;
      if (o.skeleton !== this.sk) { geo = o.geometry.clone(); const si = geo.attributes.skinIndex.clone(), map = o.skeleton.bones.map(b => index.get(b.name)); for (let k = 0; k < si.count * 4; k++) si.array[k] = map[si.array[k]] || 0; geo.setAttribute('skinIndex', si); }
      const m = new THREE.SkinnedMesh(geo, this.mats[i]); m.bindMode = 'detached'; m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = !this.mats[i].transparent; m.receiveShadow = true; root.add(m);
    });
    // the face layers get their own copy of the sheet's offset
    const layers = {}; this.mats.forEach((m, i) => { if (m.transparent) { const c = m.clone(); c.onBeforeCompile = m.onBeforeCompile; c.map = m.map.clone(); layers[m.name] = c; root.children[i].material = c; } });
    let shown = '';
    const T = new THREE.Matrix4();
    return {
      face(mood, shut) {
        const k = mood + (shut ? 1 : 0); if (k === shown || !layers.eyes) return; shown = k;
        const f = FACES[mood] || FACES.calm, e = shut && mood !== 'ouch' && mood !== 'dizzy' ? FACES.blink[0] : f[0];
        layers.eyes.map.offset.set(e[0] * 0.2, (e[1] - 9) / 10); layers.mouth.map.offset.set(f[1][0] * 0.1, (f[1][1] - 9) / 10); layers.brows.map.offset.set(0, (f[2] - 9) / 10);
      },
      dispose() { for (const c of Object.values(layers)) { c.map.dispose(); c.dispose(); } sk.dispose(); },
      root, R: { pt, hr, h: height / 1.42, w: look.w || 1 },
      apply(body) {
        drive.forEach((d, i) => {
          const A = body.mats[d.a];
          if (d.b === undefined) bones[i].matrixWorld.multiplyMatrices(A, d.rest);
          else { const B = body.mats[d.b].elements, e = T.elements; for (let k = 0; k < 16; k++) e[k] = A.elements[k] + (B[k] - A.elements[k]) * d.k; bones[i].matrixWorld.multiplyMatrices(T, d.rest); }
        });
      },
    };
  }
}
