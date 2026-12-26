/* The look of smoke clouds: a few dozen soft, lit puffs on every ball of the cloud (js/sim.js smoke()), and grey air when you stand inside. */
import { THREE, scene, camera, light, touch } from './stage.js';
import { swell, thick } from './sim.js';
const { abs, cos, exp, floor, hypot, max, min, PI, random, sin } = Math, MAX = touch ? 130 : 260, rnd = (a, b) => a + random() * (b - a);
let mesh, haze, aPos, aTone, list = [], fog = null; const clouds = new Map(), sunV = new THREE.Vector3(), up = new THREE.Vector3(), grey = new THREE.Color();

/** two lumpy puffs side by side: red = how far this spot stands out towards you, alpha = how thick */
function picture() {
  const N = 128, c = document.createElement('canvas'); c.width = N * 2; c.height = N; const x = c.getContext('2d'), d = x.createImageData(N * 2, N), h = (i, j) => { const v = sin(i * 127.1 + j * 311.7) * 43758.5; return v - floor(v); };
  const noise = (a, b) => { const i = floor(a), j = floor(b), u = a - i, v = b - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v); return (h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t; };
  const heap = (a, b) => { let v = 0, k = .5; for (let o = 0; o < 5; o++) { v += k * (1 - abs(noise(a, b) * 2 - 1)); a = a * 2.03 + 7; b = b * 2.03 + 3; k *= .52; } return v; };
  for (let q = 0; q < 2; q++) for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const u = i / N * 2 - 1, v = j / N * 2 - 1, r = hypot(u, v), n = heap(u * 1.9 + 11 + q * 23, v * 1.9 + 5 + q * 17), e = 1 - r - (.62 - n) * .75, a = max(0, min(1, e * 2.6)) * max(0, min(1, (1 - r) * 5)), o = (j * N * 2 + q * N + i) * 4; d.data[o] = d.data[o + 1] = d.data[o + 2] = max(0, min(255, (n * .8 + (1 - r) * .35) * 235)); d.data[o + 3] = a * a * (3 - 2 * a) * 255; }
  x.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.minFilter = THREE.LinearMipmapLinearFilter; t.premultiplyAlpha = false; return t;
}
export function init() {
  const g = new THREE.InstancedBufferGeometry(), b = new THREE.PlaneGeometry(1, 1), dyn = n => { const a = new THREE.InstancedBufferAttribute(new Float32Array(MAX * 4), 4); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute(n, a); return a; }; g.index = b.index; g.setAttribute('position', b.attributes.position); g.setAttribute('uv', b.attributes.uv); aPos = dyn('aPos'); aTone = dyn('aTone');
  mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: picture() }, uSun: { value: sunV } },
    vertexShader: `attribute vec4 aPos; attribute vec4 aTone; uniform vec3 uSun; varying vec2 vUv; varying vec3 vTone; varying float vA; varying vec2 vL; varying float vF;
void main(){ float q = floor(aTone.y), t = aTone.x, c = cos(t), s = sin(t); vUv = vec2((uv.x + q) * .5, uv.y); vA = aTone.w; vTone = vec3(aTone.z, 0.0, 0.0); vec4 e = viewMatrix * vec4(aPos.xyz, 1.0); vL = vec2(c * uSun.x + s * uSun.y, -s * uSun.x + c * uSun.y); vF = uSun.z;
vA *= smoothstep(.15, 1.5, -e.z); vec2 p = position.xy * aPos.w; e.xy += vec2(c * p.x - s * p.y, s * p.x + c * p.y); gl_Position = projectionMatrix * e; }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying vec3 vTone; varying float vA; varying vec2 vL; varying float vF;
void main(){ vec4 s = texture2D(map, vUv); float a = s.a * vA; if (a < .01) discard; float dx = texture2D(map, vUv + vec2(.012, 0.0)).r - texture2D(map, vUv - vec2(.012, 0.0)).r, dy = texture2D(map, vUv + vec2(0.0, .024)).r - texture2D(map, vUv - vec2(0.0, .024)).r;
vec2 r = vec2(fract(vUv.x * 2.0), vUv.y) * 2.0 - 1.0; float sun = clamp(.46 + .5 * dot(r, vL) - 2.3 * dot(vec2(dx, dy), vL) + .12 * vF, 0.0, 1.0); vec3 col = mix(vec3(.25, .265, .30), vec3(.93, .87, .78), sun) * (.72 + .42 * s.r) * vTone.x; gl_FragColor = vec4(col, a);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); mesh.frustumCulled = false; mesh.renderOrder = 5.5; mesh.visible = false; scene.add(mesh); for (let i = 0; i < MAX; i++) list.push({ d: 0 });
  // from inside, the sky is gone as well
  haze = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { col: { value: new THREE.Color() }, a: { value: 0 } }, vertexShader: 'void main(){ gl_Position = vec4(position.xy, .99999, 1.0); }', fragmentShader: 'uniform vec3 col; uniform float a; void main(){ gl_FragColor = vec4(col, a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); haze.frustumCulled = false; haze.renderOrder = 5.4; haze.visible = false; scene.add(haze);
}
/** the puffs of one cloud */
function make(c, shade) {
  const per = touch ? 1.6 : 2.6, P = []; for (const [x, y, z, r] of c.balls) for (let i = 0, n = floor(per * min(1.2, r / 1.2) + random()); i < max(1, n); i++) { const a = rnd(0, 2 * PI), k = i ? r * rnd(.25, .5) : 0; P.push({ x: x + cos(a) * k, y: y + rnd(-.3, .35) * r * .6, z: z + sin(a) * k, s: r * rnd(2, 2.45), turn: rnd(0, 6.28), spin: rnd(-.13, .13), q: random() < .5 ? 0 : 1, late: rnd(0, .35), w: rnd(0, 6), keep: random() }); }
  return { P, shade };
}
/** draws all clouds; indoors(x, y, z): how bright it is there. Returns how deep you stand in smoke, 0 to 1. */
export function update(M, bright) {
  const list0 = M ? M.clouds : []; for (const c of clouds.keys()) if (!list0.includes(c)) clouds.delete(c); let n = 0, inside = 0; const E = camera.position, tint = .55;
  for (const c of list0) { const s = swell(c.t), k = thick(c.t); for (const [x, y, z, r] of c.balls) inside += max(0, 1 - hypot(E.x - c.x - (x - c.x) * s, E.y - c.y - (y - c.y) * s, E.z - c.z - (z - c.z) * s) / (r * s + .01)) * k; } inside = min(1, inside * 1.6);
  sunV.copy(light.sunDir).transformDirection(camera.matrixWorldInverse); let shadeHere = 1;
  for (const c of list0) {
    let C = clouds.get(c); if (!C) clouds.set(c, C = make(c, bright(c.x, c.y + .8, c.z))); const k = thick(c.t); if (hypot(E.x - c.x, E.z - c.z) < 5.5) shadeHere = C.shade;
    for (const p of C.P) {
      if (n >= MAX) break; if (p.keep < inside * .5) continue;     // standing inside, the grey air does most of the work
      const g = swell(max(0, c.t - p.late)), o = list[n++], t = c.t, h = (p.y - c.y) / 3; o.x = c.x + (p.x - c.x) * g + sin(t * .31 + p.w) * .16; o.y = c.y + .15 + (p.y - c.y - .15) * g + sin(t * .23 + p.w * 2) * .08 + max(0, t - 13) * .12; o.z = c.z + (p.z - c.z) * g + cos(t * .27 + p.w) * .16; o.s = p.s * (.18 + .82 * g) * (1 + max(0, t - 13) * .06); o.r = p.turn + p.spin * t; o.q = p.q; o.c = C.shade * (.66 + .42 * min(1, max(0, h))); o.a = .93 * min(1, t * 6) * k; o.d = (o.x - E.x) ** 2 + (o.y - E.y) ** 2 + (o.z - E.z) ** 2;
    }
  }
  const L = list.slice(0, n).sort((a, b) => b.d - a.d); L.forEach((o, i) => { aPos.setXYZW(i, o.x, o.y, o.z, o.s); aTone.setXYZW(i, o.r, o.q, o.c, o.a); }); mesh.geometry.instanceCount = n; mesh.visible = n > 0; if (n) aPos.needsUpdate = aTone.needsUpdate = true;
  const F = scene.fog; if (fog?.of !== F) fog = { of: F, near: F.near, far: F.far, color: F.color.clone() }; const e = inside * inside * (3 - 2 * inside); F.near = fog.near + (.1 - fog.near) * e; F.far = fog.far * (1 - e) ** 3 + 3.4 * (1 - (1 - e) ** 3); F.color.copy(fog.color).lerp(grey.setRGB(tint * shadeHere, tint * .97 * shadeHere, tint * .93 * shadeHere), min(1, e * 2)); haze.visible = e > .01; haze.material.uniforms.a.value = min(1, e * 1.4); haze.material.uniforms.col.value.copy(F.color); return inside;
}
