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
      const m = new THREE.MeshStandardMaterial({ map, roughness: 0.68, side: o.material.side });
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
    const big = 1.75, N = pt[P.neck], bob = new THREE.Matrix4().makeTranslation(...N).multiply(new THREE.Matrix4().makeScale(big, big, big)).multiply(new THREE.Matrix4().makeTranslation(-N[0], -N[1], -N[2]));   // comedy heads
    const root = new THREE.Group(), bones = [], inv = [], drive = [], sc = new THREE.Matrix4().makeScale(S, S, S);
    this.sk.bones.forEach((b, i) => {
      const n = b.name.replace(/^mixamorig:?/, ''), d = DRIVE.find(x => x[0].test(n)) || [0, HIPS], nb = new THREE.Bone();
      nb.matrixAutoUpdate = nb.matrixWorldAutoUpdate = false; bones.push(nb); inv.push(this.sk.boneInverses[i].clone());
      drive.push({ a: d[1], b: d[2], k: d[3], rest: (d[1] === HEAD ? bob : new THREE.Matrix4()).clone().multiply(sc).multiply(this.sk.boneInverses[i].clone().invert()) });
    });
    const sk = new THREE.Skeleton(bones, inv), index = new Map(this.sk.bones.map((b, i) => [b.name, i]));
    this.meshes.forEach((o, i) => {
      // every part shares one skeleton: remap its bone numbers if the part had its own
      let geo = o.geometry;
      if (o.skeleton !== this.sk) { geo = o.geometry.clone(); const si = geo.attributes.skinIndex.clone(), map = o.skeleton.bones.map(b => index.get(b.name)); for (let k = 0; k < si.count * 4; k++) si.array[k] = map[si.array[k]] || 0; geo.setAttribute('skinIndex', si); }
      const m = new THREE.SkinnedMesh(geo, this.mats[i]); m.bindMode = 'detached'; m.bind(sk, new THREE.Matrix4()); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; root.add(m);
    });
    const T = new THREE.Matrix4();
    return {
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
