/* The picture: town, sky, sun, shadows, cameras. The town's own shadows are drawn once; a second, moving shadow picture holds only the people. */
import { THREE } from '../../shared/3d/three.js';
import { GLTFLoader } from '../../shared/3d/vendor/loaders/GLTFLoader.js';
import { MeshoptDecoder } from '../../shared/3d/vendor/meshopt_decoder.js';
export { THREE };

// Two shadow pictures for one sun: light 0 is the sun with the town's shadows, light 1 only brings the picture with the people.
{ const C = THREE.ShaderChunk, s = C.lights_fragment_begin, a = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )'), b = s.indexOf('#pragma unroll_loop_end', a), e = s.indexOf('#endif', b) + 6, part = s.slice(a, e), call = part.match(/getShadow\([^;]*?\) : 1\.0/)[0].replace(' : 1.0', '');
  const one = i => call.replace(/\[ i \]/g, `[ ${i} ]`).replace(/directionalLightShadow\./g, `directionalLightShadows[ ${i} ].`);
  C.lights_fragment_begin = s.slice(0, a) + `#if ( NUM_DIR_LIGHTS == 2 ) && ( NUM_DIR_LIGHT_SHADOWS == 2 ) && defined( RE_Direct ) && defined( USE_SHADOWMAP )
    { DirectionalLight sunLight = directionalLights[ 0 ]; getDirectionalLightInfo( sunLight, directLight );
      if ( receiveShadow ) { float lit = ${one(0)}; if ( lit > 0.0 ) lit *= ${one(1)}; directLight.color *= lit; }
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight ); }
  #else
  ${part}
  #endif` + s.slice(e); }

export const touch = matchMedia('(pointer:coarse)').matches && !matchMedia('(any-pointer:fine)').matches || /[?&]touch/.test(location.search);
export const scene = new THREE.Scene(), hands = new THREE.Scene(), camera = new THREE.PerspectiveCamera(75, 1, .07, 480), handCam = new THREE.PerspectiveCamera(58, 1, .01, 10);
camera.rotation.order = 'YXZ'; scene.add(camera);
export let renderer, sun, moving, town, light;
const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), cache = new Map();
let got = 0, EXPECT = 14.1e6; export const progress = { on: null };
async function grab(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} for ${url}`);
  if (!r.body?.getReader) { const b = await r.arrayBuffer(); got += b.byteLength; progress.on?.(Math.min(1, got / EXPECT)); return b; }
  const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; progress.on?.(Math.min(1, got / EXPECT)); } return new Blob(parts).arrayBuffer();
}
/** one file, loaded once: { scene, animations } */
export const load = url => { if (!cache.has(url)) cache.set(url, grab(url).then(b => gltf.parseAsync(b, ''))); return cache.get(url); };
export const picture = async (url, srgb = true) => { const t = await new THREE.TextureLoader().loadAsync(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

export async function init(canvas, map) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]shot/.test(location.search) });
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.25; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.info.autoReset = false;
  const mk = size => { const l = new THREE.DirectionalLight(0xffffff, 1); l.castShadow = true; l.shadow.mapSize.setScalar(size); l.shadow.bias = -.0004; l.shadow.normalBias = .03; l.shadow.autoUpdate = false; scene.add(l, l.target); return l; };
  sun = mk(touch ? 2048 : 4096); moving = mk(touch ? 1024 : 2048); moving.shadow.bias = -.0012; moving.shadow.normalBias = .02;
  const hs = new THREE.DirectionalLight(0xffffff, 1), ha = new THREE.HemisphereLight(0xffffff, 0xffffff, .95); ha.color.setRGB(.74, .7, .68); hands.add(hs, hs.target, ha); light = { handSun: hs, handSky: ha };
  await loadMap(map); addEventListener('resize', resize); return town;
}
/** brings a map in and takes the old one out; nothing changes when a file cannot be loaded */
export async function loadMap(map) {
  got = 0; EXPECT = map.size; const [data, file, sky] = await Promise.all([fetch(map.dir + 'town.json').then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }), grab(map.dir + 'town.glb').then(b => gltf.parseAsync(b, '')), picture(map.dir + 'sky.jpg')]);
  if (town) { const mats = new Set(); town.root.traverse(o => { if (o.isMesh) { o.geometry.dispose(); mats.add(o.material); } }); for (const m of mats) { for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'lightMap', 'emissiveMap']) m[k]?.dispose(); m.dispose(); } scene.remove(town.root); for (const k in town.signs) { scene.remove(town.signs[k]); town.signs[k].traverse(o => o.geometry?.dispose()); } scene.background.dispose(); town.env.dispose(); }
  const L = data.light; sky.mapping = THREE.EquirectangularReflectionMapping; scene.background = sky; scene.fog = new THREE.Fog(0xffffff, data.fog.near, data.fog.far); scene.fog.color.setRGB(...data.fog.color);
  const pm = new THREE.PMREMGenerator(renderer), envTarget = pm.fromEquirectangular(sky), env = envTarget.texture; pm.dispose(); scene.environment = hands.environment = env; scene.environmentIntensity = .3; hands.environmentIntensity = .34;
  const root = file.scene, gates = {}, done = new Set(), aniso = Math.min(touch ? 4 : 8, renderer.capabilities.getMaxAnisotropy()); let lm = null;
  root.traverse(o => {
    if (data.gates.some(g => g.name === o.name)) gates[o.name] = o; if (!o.isMesh) return; o.matrixAutoUpdate = false; o.updateMatrix();
    const m = o.material, far = o.name.startsWith('far'), flat = m.name === 'decals'; o.receiveShadow = !far; o.userData.caster = !far && !flat; m.shadowSide = THREE.DoubleSide; if (done.has(m)) return; done.add(m);
    if (m.aoMap) { if (!lm) { lm = m.aoMap; lm.colorSpace = THREE.SRGBColorSpace; lm.channel = 1; lm.anisotropy = 1; lm.needsUpdate = true; } m.lightMap = lm; m.lightMapIntensity = L.lightMapIntensity; m.aoMap = null; }
    for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = aniso;
    if (flat) { m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -2; m.depthWrite = false; }
    // the light map already holds sky and ambient light: those lights are only for people
    m.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_maps>', `
      #if defined( RE_IndirectDiffuse )
        irradiance = vec3( 0.0 );
      #endif
      #include <lights_fragment_maps>
      #if defined( RE_IndirectDiffuse )
        iblIrradiance = vec3( 0.0 );
        #if defined( RE_IndirectSpecular )
          radiance *= min( 1.0, dot( irradiance, vec3( 0.4 ) ) );
        #endif
      #endif`); }; m.customProgramCacheKey = () => 'town';
  });
  root.updateMatrixWorld(true); scene.add(root);
  sun.color.setRGB(...L.sun.color); sun.intensity = L.sun.intensity; sun.position.set(...L.sun.position); Object.assign(sun.shadow.camera, L.sun.shadowCamera); sun.shadow.camera.updateProjectionMatrix(); moving.color.copy(sun.color); moving.intensity = sun.intensity;
  light.sunDir = sun.position.clone().normalize(); light.data = L; light.handSun.color.copy(sun.color); light.handSun.intensity = L.sun.intensity * .9; light.handSun.position.copy(light.sunDir); light.handSky.groundColor.setRGB(...map.ground);
  const signs = {}; for (const g of data.gates) if (gates[g.name] || /^window/.test(g.name)) scene.add(signs[g.name] = /^window/.test(g.name) ? boarded(g) : barrier(g));
  const big = data.bounds.max[0] > 32; Object.assign(moving.shadow.camera, { left: -31, right: 31, top: 20, bottom: -20, near: big ? 40 : 60, far: big ? 170 : 190 }); moving.shadow.camera.updateProjectionMatrix(); moving.position.copy(sun.position); moving.target.position.set(0, 0, 0);
  town = { data, root, gates, signs, env: envTarget, map, follow: big }; resize(); return town;
}
/** red and white boards and a sign, so that nobody takes a closed gate for a way through */
let paint = null;
function paints() {
  if (!paint) {
    const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); f(x, w, h); const r = i => { const v = Math.sin(i * 91.7) * 4375.5; return v - Math.floor(v); }; for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(92,66,42,${.1 + r(i) * .3})`; x.fillRect(r(i + .3) * w, r(i + .6) * h, 2 + r(i + .1) * w * .05, 1 + r(i + .8) * 3); } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    const stripes = cv(1024, 64, (x, w, h) => { x.fillStyle = '#ded5c4'; x.fillRect(0, 0, w, h); x.fillStyle = '#a92317'; for (let i = -1; i < 9; i++) { x.beginPath(); x.moveTo(i * 128, h); x.lineTo(i * 128 + 64, h); x.lineTo(i * 128 + 108, 0); x.lineTo(i * 128 + 44, 0); x.fill(); } });
    const words = cv(1024, 400, (x, w, h) => { x.fillStyle = '#a92317'; x.fillRect(0, 0, w, h); x.strokeStyle = '#e9e0cf'; x.lineWidth = 12; x.strokeRect(20, 20, w - 40, h - 40); x.fillStyle = '#e9e0cf'; x.beginPath(); x.arc(196, h / 2, 112, 0, 7); x.fill(); x.fillStyle = '#a92317'; x.fillRect(118, h / 2 - 24, 156, 48); x.fillStyle = '#e9e0cf'; x.font = '800 150px Archivo, sans-serif'; x.textBaseline = 'middle'; x.fillText('Closed', 352, h / 2 + 8, 610); });
    const m = map => new THREE.MeshStandardMaterial({ map, roughness: .82 }); paint = { stripes: m(stripes), words: m(words), wood: new THREE.MeshStandardMaterial({ color: 0x6d5137, roughness: .95 }), old: [0, 1, 2].map(k => m(cv(512, 64, (x, w, h) => { x.fillStyle = ['#8a6a48', '#7b5c3d', '#95775a'][k]; x.fillRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const y = Math.abs(Math.sin(i * 12.9 + k * 5) * 4375.5) % 1 * h, a = Math.abs(Math.sin(i * 7.3 + k)) * w * .6; x.fillStyle = i % 3 ? 'rgba(48,30,16,.34)' : 'rgba(205,175,138,.26)'; x.fillRect(a, y, w * (.2 + Math.abs(Math.cos(i * 3.1)) * .5), .8 + i % 2); } for (const e of [18, w - 18]) for (const y of [18, 46]) { x.fillStyle = '#2b2119'; x.beginPath(); x.arc(e, y, 3.4, 0, 7); x.fill(); } }))) };
  }
}
/** a window that leads out of a small match: old planks nailed over it, with the same boards and sign as the gates */
function boarded(g) {
  paints(); const G = new THREE.Group(), w = g.max[2] - g.min[2], h = g.max[1] - g.min[1], side = g.min[0] < 0 ? 1 : -1, box = (l, t, d, mat, both) => { const e = paint.wood, o = new THREE.Mesh(new THREE.BoxGeometry(l, t, d), [e, e, e, e, mat, both ? mat : e]); o.receiveShadow = true; G.add(o); return o; }, n = 6;
  for (let i = 0; i < n; i++) { const o = box(w + .24, h / n - .022, .034, paint.old[i % 3], true); o.position.set((i % 2 ? .012 : -.014), h * (i + .5) / n, (i * 7 % 3) * .004); o.rotation.z = [.012, -.016, .02, -.008, .015, -.02][i]; }
  const len = Math.hypot(w, h) * .93, a = Math.atan2(h, w); for (const [k, z] of [[1, .042], [-1, .072]]) { const o = box(len, .15, .028, paint.stripes); o.position.set(0, h / 2, z); o.rotation.z = a * k; }
  const s = box(1.02, .4, .03, paint.words); s.position.set(0, h * .52, .108); s.rotation.z = -.025;
  G.position.set((side > 0 ? g.max[0] : g.min[0]) + side * .045, g.min[1], (g.min[2] + g.max[2]) / 2); G.rotation.y = side * Math.PI / 2; G.visible = false; return G;
}
function barrier(g) {
  paints();
  const G = new THREE.Group(), w = g.max[2] - g.min[2], h = Math.min(2.5, g.max[1] - g.min[1] - .1), k = Math.min(1, w / 1.75), side = g.min[0] < 0 ? 1 : -1, box = (l, t, d, mat) => { const e = paint.wood, o = new THREE.Mesh(new THREE.BoxGeometry(l, t, d), [e, e, e, e, mat, e]); o.receiveShadow = true; G.add(o); return o; };
  const len = Math.hypot(w, h) * .97, a = Math.atan2(h, w); const p = box(len, .2, .035, paint.stripes), q = box(len, .2, .035, paint.stripes); p.position.set(0, h * .54, .03); p.rotation.z = a; q.position.set(0, h * .54, .068); q.rotation.z = -a;
  const s = box(1.5 * k, .586 * k, .04, paint.words); s.position.set(0, h * .65, .115); s.rotation.z = .022;
  G.position.set((side > 0 ? g.max[0] : g.min[0]) + side * .05, g.min[1], (g.min[2] + g.max[2]) / 2); G.rotation.y = side * Math.PI / 2; G.visible = false; return G;
}
/** shows the closed gates and draws the town's shadows again */
export function setGates(closed) {
  for (const g in town.signs) { town.signs[g].visible = closed.includes(g); if (town.gates[g]) town.gates[g].visible = closed.includes(g); } const hide = []; for (const o of scene.children) if (o.userData.person && o.visible) { o.visible = false; hide.push(o); }
  town.root.traverse(o => { if (o.isMesh) o.castShadow = o.userData.caster; }); scene.updateMatrixWorld(true);
  sun.shadow.needsUpdate = true; moving.shadow.needsUpdate = false; camera.updateMatrixWorld(true); renderer.shadowMap.needsUpdate = true; renderer.setViewport(0, 0, 2, 2); renderer.render(scene, camera); renderer.setViewport(0, 0, W, HH);
  town.root.traverse(o => { if (o.isMesh) o.castShadow = false; }); hide.forEach(o => o.visible = true);
}
let scale = 1, W = 1, HH = 1; export const view = { fov: 75, zoom: 1, get scale() { return scale; } };
export function resize() { W = innerWidth; HH = innerHeight; const cap = touch ? 1.6 : 1.75; renderer.setPixelRatio(Math.max(.5, Math.min(devicePixelRatio || 1, cap) * scale)); renderer.setSize(W, HH, false); camera.aspect = handCam.aspect = W / HH; lens(camera.userData.fov || 75); }
export const setScale = s => { s = Math.max(.45, Math.min(1, s)); if (Math.abs(s - scale) > .01) { scale = s; resize(); } };
/** fov is meant for a 16:9 picture; tall phones get the same width of view as far as that looks right */
export function lens(fov, handFov = 58) {
  camera.userData.fov = fov; const a = W / HH, fit = f => { const v = f * Math.PI / 180; if (a >= 1.5) return f; const h = 2 * Math.atan(Math.tan(v / 2) * 1.5); return Math.min(f * 1.32, 2 * Math.atan(Math.tan(h / 2) / a) * 180 / Math.PI); };
  camera.fov = fit(fov); camera.updateProjectionMatrix(); handCam.fov = Math.min(68, fit(handFov)); handCam.updateProjectionMatrix();
}
const sideways = new THREE.Vector3(), upward = new THREE.Vector3(), spot = new THREE.Vector3();
/** on a big map the picture with the people's shadows goes along with you, in whole pixels so that nothing shimmers */
function follow() {
  const d = light.sunDir, px = 62 / moving.shadow.mapSize.x, py = 40 / moving.shadow.mapSize.y; sideways.set(0, 1, 0).cross(d).normalize(); upward.copy(d).cross(sideways); camera.getWorldDirection(spot).setY(0).normalize().multiplyScalar(8).add(camera.position).setY(0);
  const a = Math.round(spot.dot(sideways) / px) * px, b = Math.round(spot.dot(upward) / py) * py; moving.target.position.copy(sideways).multiplyScalar(a).addScaledVector(upward, b); moving.position.copy(sun.position).add(moving.target.position);
}
export function draw(withHands) {
  if (town.follow) follow();
  renderer.info.reset(); moving.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true; renderer.clear(); renderer.render(scene, camera);
  if (withHands) { handCam.quaternion.copy(camera.quaternion); renderer.clearDepth(); renderer.render(hands, handCam); }
}
