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
let got = 0; const EXPECT = 14.1e6; export const progress = { on: null };
async function grab(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} for ${url}`);
  if (!r.body?.getReader) { const b = await r.arrayBuffer(); got += b.byteLength; progress.on?.(Math.min(1, got / EXPECT)); return b; }
  const rd = r.body.getReader(), parts = []; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; progress.on?.(Math.min(1, got / EXPECT)); } return new Blob(parts).arrayBuffer();
}
/** one file, loaded once: { scene, animations } */
export const load = url => { if (!cache.has(url)) cache.set(url, grab(url).then(b => gltf.parseAsync(b, ''))); return cache.get(url); };
export const picture = async (url, srgb = true) => { const t = await new THREE.TextureLoader().loadAsync(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; };

export async function init(canvas) {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: !touch, powerPreference: 'high-performance', preserveDrawingBuffer: /[?&]shot/.test(location.search) });
  renderer.toneMapping = THREE.AgXToneMapping; renderer.toneMappingExposure = 1.25; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false; renderer.info.autoReset = false;
  const [data, file, sky] = await Promise.all([fetch('assets/map/town.json').then(r => r.json()), load('assets/map/town.glb'), picture('assets/map/sky.jpg')]);
  const L = data.light; sky.mapping = THREE.EquirectangularReflectionMapping; scene.background = sky; scene.fog = new THREE.Fog(0xffffff, data.fog.near, data.fog.far); scene.fog.color.setRGB(...data.fog.color);
  const pm = new THREE.PMREMGenerator(renderer), env = pm.fromEquirectangular(sky).texture; pm.dispose(); scene.environment = hands.environment = env; scene.environmentIntensity = .3; hands.environmentIntensity = .34;
  const root = file.scene, gates = {}, done = new Set(), aniso = Math.min(touch ? 4 : 8, renderer.capabilities.getMaxAnisotropy()); let lm = null;
  root.traverse(o => {
    if (/^gate-[AB]-/.test(o.name)) gates[o.name] = o; if (!o.isMesh) return; o.matrixAutoUpdate = false; o.updateMatrix();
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
  const mk = (size, cam) => { const l = new THREE.DirectionalLight(0xffffff, L.sun.intensity); l.color.setRGB(...L.sun.color); l.position.set(...L.sun.position); l.castShadow = true; l.shadow.mapSize.setScalar(size); Object.assign(l.shadow.camera, cam); l.shadow.bias = -.0004; l.shadow.normalBias = .03; l.shadow.autoUpdate = false; scene.add(l, l.target); return l; };
  sun = mk(touch ? 2048 : 4096, L.sun.shadowCamera); moving = mk(touch ? 1024 : 2048, { left: -31, right: 31, top: 20, bottom: -20, near: 60, far: 190 }); moving.shadow.bias = -.0012; moving.shadow.normalBias = .02;
  const sky2 = new THREE.HemisphereLight(0xffffff, 0xffffff, .95); sky2.color.setRGB(.6, .66, .8); sky2.groundColor.setRGB(.78, .57, .36);   // warm light comes back from the sand scene.add(sky2);
  light = { sunDir: new THREE.Vector3(...L.sun.position).normalize(), data: L };
  const hs = new THREE.DirectionalLight(0xffffff, L.sun.intensity * .9); hs.color.copy(sun.color); hs.position.copy(light.sunDir); const ha = sky2.clone(); ha.intensity = .95; ha.color.setRGB(.74, .7, .68); hands.add(hs, hs.target, ha); light.handSun = hs; light.handSky = ha;
  town = { data, root, gates }; resize(); addEventListener('resize', resize); return town;
}
/** shows the closed gates and draws the town's shadows again */
export function setGates(closed) {
  for (const g in town.gates) town.gates[g].visible = closed.includes(g); const hide = []; for (const o of scene.children) if (o.userData.person && o.visible) { o.visible = false; hide.push(o); }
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
export function draw(withHands) {
  renderer.info.reset(); moving.shadow.needsUpdate = true; renderer.shadowMap.needsUpdate = true; renderer.clear(); renderer.render(scene, camera);
  if (withHands) { handCam.quaternion.copy(camera.quaternion); renderer.clearDepth(); renderer.render(hands, handCam); }
}
