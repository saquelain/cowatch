/* The dead as you see them: one mesh per kind, drawn once for all of them. Their moves are worked out here and put into a small picture that the graphics card reads, so thirty cost as much as three soldiers. */
import { THREE, load, scene } from './stage.js';
import { puff } from './fx.js';
const KINDS = ['walker', 'runner', 'brute'], MAX = 40, NB = 22, { min, max, random, floor, exp, PI, sin, cos } = Math, FILES = {}, H = {}, v = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3(), m4 = new THREE.Matrix4(), UP = new THREE.Vector3(0, 1, 0);
/* colours of their clothes: shirt, trousers (the first is the one in the picture) */
const SHIRT = [[1, 1, 1], [.5, .58, .72], [.72, .55, .4], [.5, .56, .44], [.95, .8, .62], [.38, .38, .42]], PANTS = [[1, 1, 1], [1.5, 1.25, .95], [.7, .72, .8], [1.2, 1.25, 1.1]];

/** every frame of every move as finished bone matrices */
function bake(file) {
  const root = file.scene; root.updateMatrixWorld(true); let mesh = null; const all = []; root.traverse(o => { if (o.isSkinnedMesh) { all.push(o); mesh ||= o; } }); const mixer = new THREE.AnimationMixer(root), sk = mesh.skeleton, clips = {}; let frames = 0;
  for (const c of file.animations) { const n = Math.round(c.duration * 30) + 1; clips[c.name] = { at: frames, n, loop: ['Idle', 'Limp', 'Walk', 'Run'].includes(c.name) }; frames += n; } const D = new Float32Array(frames * NB * 12);
  for (const c of file.animations) { const a = mixer.clipAction(c), C = clips[c.name]; a.play(); for (let i = 0; i < C.n; i++) { mixer.setTime(min(i / 30, c.duration - 1e-4)); root.updateMatrixWorld(true); for (let b = 0; b < NB; b++) { m4.multiplyMatrices(sk.bones[b].matrixWorld, sk.boneInverses[b]).multiply(mesh.bindMatrix); const e = m4.elements, o = ((C.at + i) * NB + b) * 12; for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) D[o + r * 4 + k] = e[k * 4 + r]; } } a.stop(); }
  all.sort((a, b) => b.geometry.index.count - a.geometry.index.count); return { clips, D, near: all[0].geometry, far: all[1].geometry, mat: all[0].material };
}
const HEAD = `attribute vec4 skinIndex; attribute vec4 skinWeight; attribute vec4 aLook; uniform highp sampler2D uPose;
mat4 bone(float j) { int x = int(j) * 3, y = int(aLook.x); return transpose(mat4(texelFetch(uPose, ivec2(x, y), 0), texelFetch(uPose, ivec2(x + 1, y), 0), texelFetch(uPose, ivec2(x + 2, y), 0), vec4(0., 0., 0., 1.))); }
mat4 pose() { return bone(skinIndex.x) * skinWeight.x + bone(skinIndex.y) * skinWeight.y + bone(skinIndex.z) * skinWeight.z + bone(skinIndex.w) * skinWeight.w; }
`;
export async function init() {
  if (FILES.walker) return; await Promise.all(KINDS.map(async k => { FILES[k] = bake(await load(`assets/zombies/${k}.glb`)); }));
  for (const k of KINDS) {
    const F = FILES[k], tex = new THREE.DataTexture(new Float32Array(NB * 3 * MAX * 4), NB * 3, MAX, THREE.RGBAFormat, THREE.FloatType), U = { uPose: { value: tex } }, inst = (geo, name) => {
      const g = new THREE.BufferGeometry(); g.index = geo.index; for (const a of ['position', 'normal', 'tangent', 'uv', 'skinIndex', 'skinWeight']) if (geo.attributes[a]) g.setAttribute(a, geo.attributes[a]); const look = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4), rim = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 2), 2); look.usage = rim.usage = THREE.DynamicDrawUsage; g.setAttribute('aLook', look); g.setAttribute('aCloth', rim);
      const m = F.mat.clone(); m.side = THREE.DoubleSide; m.shadowSide = THREE.DoubleSide; m.metalness = 0;
      m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = HEAD + 'varying float vShade; varying vec3 vShirt; varying vec3 vPants; attribute vec2 aCloth;\nvec3 un(float c) { return vec3(mod(c, 64.), mod(floor(c / 64.), 64.), floor(c / 4096.)) / 40.; }\n' + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n mat4 P0 = pose(); objectNormal = normalize(mat3(P0) * objectNormal);\n #ifdef USE_TANGENT\n objectTangent = normalize(mat3(P0) * objectTangent);\n #endif\n vShade = aLook.y; vShirt = un(aCloth.x); vPants = un(aCloth.y);').replace('#include <begin_vertex>', 'vec3 transformed = (P0 * vec4(position, 1.)).xyz;');
        s.fragmentShader = 'varying float vShade; varying vec3 vShirt; varying vec3 vPants;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\n float cl = texture2D(metalnessMap, vMetalnessMapUv).b; diffuseColor.rgb *= mix(vec3(1.), vPants, smoothstep(.2, .45, cl) * (1. - smoothstep(.6, .85, cl))) * mix(vec3(1.), vShirt, smoothstep(.6, .85, cl));').replace('#include <lights_fragment_maps>', '#include <lights_fragment_maps>\n#if defined( RE_IndirectDiffuse )\n irradiance *= vShade * 1.75; iblIrradiance *= vShade * 1.75;\n#endif\n#if defined( RE_IndirectSpecular )\n radiance *= vShade;\n#endif'); };
      m.customProgramCacheKey = () => 'dead'; const d = new THREE.MeshDepthMaterial({ side: THREE.DoubleSide }); d.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = HEAD + s.vertexShader.replace('#include <begin_vertex>', 'vec3 transformed = (pose() * vec4(position, 1.)).xyz;'); }; d.customProgramCacheKey = () => 'dead-depth';
      const o = new THREE.InstancedMesh(g, m, MAX); o.name = name; o.customDepthMaterial = d; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.count = 0; o.visible = false; o.userData.person = true; o.instanceMatrix.usage = THREE.DynamicDrawUsage; scene.add(o); return { o, look, rim };
    }; H[k] = { tex, near: inst(F.near, k), far: inst(F.far, k + '-far') };
  }
}
const code = c => c.map(x => min(63, floor(x * 40))).reduce((a, x, i) => a + x * [1, 64, 4096][i], 0);
/* what the picture knows about each of them; the dead ones stay for a while */
const A = new Map(); let gone = [];
export const clear = () => { A.clear(); gone.length = 0; for (const k in H) for (const n of ['near', 'far']) { H[k][n].o.count = 0; H[k][n].o.visible = false; } };
const actor = z => { let a = A.get(z.id); if (!a) { const w = z.id * 7919 % 97, r = z.id * 104729 % 89; A.set(z.id, a = { z, clip: '', pose: new Float32Array(NB * 12), from: new Float32Array(NB * 12), w: 1, size: (z.kind === 'brute' ? 1.16 : 1) * (1 + ((w % 9) - 4) * .009), look: [code(SHIRT[z.kind === 'runner' ? [0, 0, 5, 1][w % 4] : z.kind === 'brute' ? [0, 4, 2][w % 3] : w % SHIRT.length]), code(PANTS[r % PANTS.length])], shade: 1, new: true, x: z.x, y: z.y, z_: z.z, yaw: z.yaw }); } return a; };
export const size = kind => kind === 'brute' ? 1.16 : 1;
/** falls over: back is the side away from the shot */
export function fall(z, back) { const a = actor(z); a.dead = 0; a.fall = back ? 'Back' : 'Front'; gone.push(a); A.delete(z.id); while (gone.length > 12) gone.shift(); }
function pose(a, F, clip, ph, dt) {
  const C = F.clips[clip], D = F.D, P = a.pose; if (a.clip !== clip) { if (a.clip) { a.from.set(P); a.w = 0; } a.clip = clip; } a.w = min(1, a.w + dt / (clip === 'Hit' ? .06 : .2));
  let f = C.loop ? ph % (C.n - 1) : min(ph, C.n - 1); if (f < 0) f += C.n - 1; const i = floor(f), k = f - i, o = (C.at + i) * NB * 12, p = (C.at + min(C.n - 1, i + 1)) * NB * 12, w = a.w * a.w * (3 - 2 * a.w); for (let j = 0; j < NB * 12; j++) { const x = D[o + j] + (D[p + j] - D[o + j]) * k; P[j] = w < 1 ? a.from[j] + (x - a.from[j]) * w : x; }
}
/** shade: how light it is at a place (indoors) */
export function update(dt, zeds, eye, shade) {
  if (!FILES.walker) return; const n = {}, put = (a, F, K, x, y, z, yaw) => {
    const c = n[K] ||= { row: 0, near: 0, far: 0 }; if (c.row >= MAX) return; const d = (x - eye.x) ** 2 + (z - eye.z) ** 2, w = d > 26 * 26 ? 'far' : 'near', G = H[K], T = G[w], i = c[w]++, row = c.row++; G.tex.image.data.set(a.pose, row * NB * 12); a.shade += (a.want - a.shade) * (1 - exp(-dt * 6)); T.look.setXYZW(i, row, a.shade, 0, 0); T.rim.setXY(i, a.look[0], a.look[1]); T.o.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromAxisAngle(UP, yaw + PI), s.setScalar(a.size)));
  };
  for (const z of zeds) { const a = actor(z); if (a.new || (a.t = (a.t || 0) - dt) <= 0) { a.t = .2 + random() * .1; a.want = shade(z.x, z.y + .6, z.z); if (a.new) { a.shade = a.want; a.new = false; } } pose(a, FILES[z.kind], z.clip, z.ph, dt); a.seen = true; put(a, FILES[z.kind], z.kind, z.x, z.y - (z.step || 0), z.z, z.yaw); }
  for (const [id, a] of A) if (a.seen) a.seen = false; else A.delete(id);
  for (let i = gone.length - 1; i >= 0; i--) { const a = gone[i], z = a.z; a.dead += dt; const sink = max(0, a.dead - 7); if (sink > 1.6) { gone.splice(i, 1); continue; } if (a.dead > .7 && !a.thud) { a.thud = true; for (let k = 0; k < 5; k++) puff(z.x + sin(z.yaw) * .5 + (random() - .5), z.y + .06, z.z + cos(z.yaw) * .5 + (random() - .5), { vx: random() - .5, vy: .3, vz: random() - .5, life: .9, s0: .15, s1: .6, r: .78, g: .69, b: .54, a: .16, drag: 3 }); } pose(a, FILES[z.kind], a.fall, a.dead * 33, dt); put(a, FILES[z.kind], z.kind, z.x, z.y - sink * .3, z.z, z.yaw); }
  for (const K of KINDS) for (const w of ['near', 'far']) { const T = H[K][w], c = n[K]?.[w] || 0; T.o.count = c; T.o.visible = c > 0; if (c) { T.o.instanceMatrix.needsUpdate = T.look.needsUpdate = T.rim.needsUpdate = true; H[K].tex.needsUpdate = true; } }
}
