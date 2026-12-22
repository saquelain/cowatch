/* Feathers, bursts, splashes, sleepy Zs, the wind-up dial. Everything is pooled and instanced. */
import * as THREE from './three-shim.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), R = (a = 1, b = -a) => b + Math.random() * (a - b);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = V(), c = new THREE.Color();

function featherGeo() {
  const g = new THREE.PlaneGeometry(0.075, 0.2, 2, 7), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const y = Math.max(0, p.getY(i) / 0.2 + 0.5), w = Math.sin(Math.PI * Math.pow(y, 0.62)) * (y > 0.93 ? 0.6 : 1); p.setX(i, p.getX(i) * (0.12 + w)); p.setZ(i, Math.abs(p.getX(i)) * 0.35 + (y - 0.5) ** 2 * 0.09); }
  g.computeVertexNormals(); return g;
}
class Pool {
  constructor(scene, geo, mat, n, cast = false) { this.n = n; this.i = 0; this.p = Array.from({ length: n }, () => ({ life: 0, x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, c: 0, s: 1 })); this.mesh = new THREE.InstancedMesh(geo, mat, n); this.mesh.frustumCulled = false; this.mesh.castShadow = cast; this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); c.set(0xffffff); for (let i = 0; i < n; i++) this.mesh.setColorAt(i, c); scene.add(this.mesh); m.makeScale(0, 0, 0); for (let i = 0; i < n; i++) this.mesh.setMatrixAt(i, m); }
  add(o, color) { const k = this.i; this.i = (k + 1) % this.n; Object.assign(this.p[k], o); if (color) { this.mesh.setColorAt(k, c.set(color)); this.mesh.instanceColor.needsUpdate = true; } return this.p[k]; }
  set(i, o, s) { q.setFromEuler(e.set(o.a, o.b, o.c)); m.compose(sc.set(o.x, o.y, o.z), q, V(s, s, s)); this.mesh.setMatrixAt(i, m); }
  hide(i) { m.makeScale(0, 0, 0); this.mesh.setMatrixAt(i, m); }
  done() { this.mesh.instanceMatrix.needsUpdate = true; }
  clear() { this.p.forEach((o, i) => { o.life = 0; this.hide(i); }); this.done(); }
}
function glowTex(draw, s = 128) { const k = document.createElement('canvas'); k.width = k.height = s; draw(k.getContext('2d'), s); const t = new THREE.CanvasTexture(k); t.colorSpace = THREE.SRGBColorSpace; return t; }

export class Fx {
  constructor(scene) {
    this.scene = scene; this.t = 0; this.surface = () => -9; this.floorY = -9; this.wind = 0;
    this.feathers = new Pool(scene, featherGeo(), new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.9, emissive: 0xcfd6ee, emissiveIntensity: 0.5 }), 420);
    this.drops = new Pool(scene, new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshStandardMaterial({ roughness: 0.15, transparent: true, opacity: 0.85 }), 160);
    this.conf = new Pool(scene, new THREE.PlaneGeometry(0.09, 0.055), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), 170);
    const sm = o => new THREE.SpriteMaterial({ depthWrite: false, transparent: true, ...o });
    const burst = glowTex((x, s) => { x.translate(s / 2, s / 2); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 22; i++) { const r = i % 2 ? s * 0.2 : s * (0.36 + (i * 7 % 5) * 0.03), a = i / 22 * 6.2832; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); });
    const star = glowTex((x, s) => { x.translate(s / 2, s / 2); x.fillStyle = '#fff'; x.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? s * 0.18 : s * 0.42, a = i / 10 * 6.2832 - 1.5708; x.lineTo(Math.cos(a) * r, Math.sin(a) * r); } x.fill(); });
    const zed = glowTex((x, s) => { x.font = `900 ${s * 0.8}px "Lilita One",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = s * 0.09; x.lineJoin = 'round'; x.strokeStyle = '#2a2560'; x.strokeText('Z', s / 2, s * 0.54); x.fillStyle = '#fff'; x.fillText('Z', s / 2, s * 0.54); });
    this.sprites = []; this.free = {};
    this.kinds = { burst: () => sm({ map: burst, blending: THREE.NormalBlending, depthTest: false }), star: () => sm({ map: star, depthTest: false }), z: () => sm({ map: zed, depthTest: false }) };
    this.ringGeo = new THREE.RingGeometry(0.82, 1, 56); this.rings = Array.from({ length: 5 }, () => { const r = new THREE.Mesh(this.ringGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, opacity: 0 })); r.visible = false; r.life = 0; scene.add(r); return r; });
    this.trails = [];
  }
  sprite(kind, x, y, z, { size = 1, grow = 0, life = 0.3, color = 0xffffff, vx = 0, vy = 0, g = 0, rot = 0, spin = 0, wob = 0 } = {}) {
    const pool = this.free[kind] || (this.free[kind] = []); const s = pool.pop() || new THREE.Sprite(this.kinds[kind]()); s.material.color.set(color); s.material.rotation = rot; s.material.opacity = 1; s.position.set(x, y, z); s.renderOrder = 20;
    this.scene.add(s); this.sprites.push({ s, kind, size, grow, life, max: life, vx, vy, g, spin, wob, x0: x }); s.scale.setScalar(size); return s;
  }
  puff(x, y, z, n, power = 1, dir = 0, colors = null) {
    for (let i = 0; i < n; i++) { const a = R(3.14), el = R(1.4, -0.3), sp = (0.8 + Math.random() * 3.4) * power; this.feathers.add({ life: 7 + Math.random() * 6, x: x + R(0.12), y: y + R(0.15), z: z + R(0.12), vx: Math.cos(a) * Math.cos(el) * sp + dir * 2.4 * power * Math.random(), vy: Math.sin(el) * sp + 1.2 * power, vz: Math.sin(a) * Math.cos(el) * sp * 0.7 + 0.3, a: R(3), b: R(3), c: R(3), s: 0.65 + Math.random() * 0.7, o: Math.random() * 9, rest: false }, colors ? colors[i % colors.length] : i % 6 ? '#ffffff' : '#e9eefc'); }
  }
  hit(x, y, z, k, color = 0xffffff, big = false) {
    this.sprite('burst', x, y, z, { size: 0.45 + Math.min(1, k) * 0.45, grow: 5, life: 0.1 + Math.min(1, k) * 0.03, color, rot: R(3) }); if (big) this.sprite('burst', x, y, z - 0.02, { size: 0.8 + Math.min(1, k) * 0.4, grow: 5, life: 0.12, color: 0xffffff, rot: R(3) });
    for (let i = 0; i < 3 + k * 5; i++) { const a = R(3.14), s = 2 + Math.random() * 3; this.sprite('star', x, y, z + 0.1, { size: 0.12 + Math.random() * 0.14, life: 0.35 + Math.random() * 0.3, color: i % 2 ? 0xffd84a : 0xffffff, vx: Math.cos(a) * s, vy: Math.sin(a) * s + 1, g: 7, spin: R(9) }); }
  }
  ring(x, y, z, size, color = 0xffffff, flat = true, life = 0.4) { const r = this.rings.find(o => o.life <= 0) || this.rings[0]; r.visible = true; r.life = r.max = life; r.size = size; r.position.set(x, y, z); r.rotation.set(flat ? -1.5708 : 0, 0, 0); r.material.color.set(color); r.scale.setScalar(0.05); }
  splash(x, y, z) { for (let i = 0; i < 70; i++) { const a = R(3.14), s = 0.6 + Math.random() * 2.2; this.drops.add({ life: 1.6, x: x + R(0.25), y, z: z + R(0.25), vx: Math.cos(a) * s, vy: 2 + Math.random() * 4.6, vz: Math.sin(a) * s, a: 0, b: 0, c: 0, s: 0.6 + Math.random() * 1.3 }, i % 3 ? '#9fe6ff' : '#ffffff'); } this.ring(x, y + 0.03, z, 1.8, 0xe8fbff, true, 0.8); this.ring(x, y + 0.02, z, 1.1, 0xe8fbff, true, 0.55); }
  confetti(x, y, z, n = 70) { const C = ['#ff6f91', '#ffd34f', '#6fd0ff', '#8fe08a', '#c79bff', '#ffffff']; for (let i = 0; i < n; i++) { const a = R(3.14), s = 1 + Math.random() * 3; this.conf.add({ life: 3.4, x: x + R(0.3), y, z: z + R(0.3), vx: Math.cos(a) * s, vy: 3 + Math.random() * 3.5, vz: Math.sin(a) * s * 0.6 + 0.4, a: R(3), b: R(3), c: R(3), s: 0.8 + Math.random() * 0.8, o: Math.random() * 9 }, C[i % 6]); } }
  zzz(x, y, z) { this.sprite('z', x, y, z, { size: 0.16, grow: 0.16, life: 1.7, vy: 0.65, vx: 0.18, wob: 0.12, rot: R(0.3), color: 0xffffff }); }
  update(dt, slow = 1) {
    this.t += dt; const t = this.t;
    const F = this.feathers; F.p.forEach((o, i) => {
      if (o.life <= 0) return; o.life -= dt;
      if (!o.rest) {
        const drag = Math.exp(-dt * 2.6); o.vx *= drag; o.vz *= drag; o.vy = o.vy * Math.exp(-dt * 2.2) - 1.9 * dt; o.vx += (Math.sin(t * 2.3 + o.o) * 0.9 + this.wind) * dt; o.vz += Math.cos(t * 1.9 + o.o * 2) * 0.6 * dt; if (o.vy < -0.55) o.vy = -0.55;
        o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += (1.2 + Math.abs(o.vy)) * dt * 1.4; o.b += dt * 1.1; o.c = Math.sin(t * 2.2 + o.o) * 0.9;
        const y = this.surface(o.x, o.z) + 0.015; if (o.y < y && o.y > y - 0.3) { o.y = y; o.rest = true; o.a = 1.5708 + R(0.15); o.b = R(0.15); o.life = Math.min(o.life, 6); }
      }
      const s = o.s * Math.min(1, o.life * 1.5); if (o.life <= 0) F.hide(i); else F.set(i, o, s);
    }); F.done();
    const D = this.drops; let any = false; D.p.forEach((o, i) => { if (o.life <= 0) return; any = true; o.life -= dt; o.vy -= 10 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt; if (o.y < this.floorY - 0.1) o.life = 0; if (o.life <= 0) D.hide(i); else D.set(i, o, o.s * Math.min(1, o.life * 2)); }); if (any) D.done();
    const C = this.conf; any = false; C.p.forEach((o, i) => { if (o.life <= 0) return; any = true; o.life -= dt; const k = Math.exp(-dt * 1.8); o.vx *= k; o.vz *= k; o.vy = Math.max(-1.2, o.vy * k - 4 * dt); o.x += o.vx * dt + Math.sin(t * 5 + o.o) * 0.2 * dt; o.y += o.vy * dt; o.z += o.vz * dt; o.a += dt * 7; o.c += dt * 4; if (o.life <= 0) C.hide(i); else C.set(i, o, o.s * Math.min(1, o.life * 2)); }); if (any) C.done();
    for (let i = this.sprites.length - 1; i >= 0; i--) { const o = this.sprites[i]; o.life -= dt; if (o.life <= 0) { this.scene.remove(o.s); this.free[o.kind].push(o.s); this.sprites.splice(i, 1); continue; } o.vy -= o.g * dt; o.s.position.x += o.vx * dt; o.s.position.y += o.vy * dt; if (o.wob) o.s.position.x += Math.cos((o.max - o.life) * 4) * o.wob * dt * 4; o.size += o.grow * dt; o.s.scale.setScalar(o.size); o.s.material.rotation += o.spin * dt; o.s.material.opacity = Math.min(1, o.life / o.max * 2.2); }
    for (const r of this.rings) if (r.life > 0) { r.life -= dt; const u = 1 - r.life / r.max; r.scale.setScalar(r.size * (0.15 + 0.85 * (1 - (1 - u) ** 3))); r.material.opacity = (1 - u) * 0.8; if (r.life <= 0) r.visible = false; }
    void slow;
  }
  /** Kick up feathers lying around x (landings, swings). */
  gust(x, z, power = 1, r = 0.7) { for (const o of this.feathers.p) if (o.life > 0.3 && o.rest && Math.hypot(o.x - x, o.z - z) < r) { o.rest = false; o.vy = (0.8 + Math.random() * 1.6) * power; o.vx = (o.x - x) * 2 * power; o.vz = (o.z - z) * 1.5 * power; } }
  clear() { this.feathers.clear(); this.drops.clear(); this.conf.clear(); while (this.sprites.length) { const o = this.sprites.pop(); this.scene.remove(o.s); this.free[o.kind].push(o.s); } this.rings.forEach(r => { r.life = 0; r.visible = false; }); }
}

/** The dial over a fighter's head: fills while winding up, flashes at PERFECT. */
export class Dial {
  constructor(scene, color) {
    this.u = { k: { value: 0 }, hot: { value: 0 }, sup: { value: 0 }, col: { value: new THREE.Color(color) }, a: { value: 0 }, asp: { value: 1 } };
    this.m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ uniforms: this.u, transparent: true, depthTest: false, depthWrite: false,
      vertexShader: 'varying vec2 v; void main(){ v = uv*2.0-1.0; vec4 c = modelViewMatrix*vec4(0.,0.,0.,1.); c.xy += position.xy*0.46; gl_Position = projectionMatrix*c; }',
      fragmentShader: `varying vec2 v; uniform float k, hot, a, sup; uniform vec3 col;
        void main(){ float r = length(v), an = atan(v.x, v.y)/6.28318; an = an<0.0?an+1.0:an; float w = fwidth(r)*1.5;
          float base = smoothstep(0.98,0.98-w,r)*smoothstep(0.5,0.5+w,r), ring = smoothstep(0.9,0.9-w,r)*smoothstep(0.58,0.58+w,r);
          float on = step(an, k); vec3 c = mix(vec3(1.0), mix(col, vec3(1.0,0.86,0.2), hot), on); if (sup>0.5) c = mix(c, 0.6+0.4*cos(6.28*(an+vec3(0.,.33,.67))+k*9.0), on);
          float core = smoothstep(0.42,0.42-w,r)*hot; vec3 o = mix(vec3(0.13,0.1,0.28), c, ring*(on*0.999+0.18*(1.0-on))); o = mix(o, vec3(1.0,0.93,0.55), core);
          gl_FragColor = vec4(pow(o, vec3(1.0)), max(base, core)*a); }` }));
    this.m.renderOrder = 30; this.m.frustumCulled = false; scene.add(this.m);
  }
  update(dt, f, pos) { const on = f.state === 'wind' && f.held > 0.13; this.u.a.value += ((on ? 1 : 0) - this.u.a.value) * Math.min(1, dt * 18); if (on) { this.u.k.value = f.charge; const o = f.held - f.s.wind; this.u.hot.value = o >= 0 && o <= 0.26 ? 1 : 0; this.u.sup.value = f.superReady ? 1 : 0; } else this.u.hot.value = 0; this.m.position.copy(pos); this.m.position.y += 0.16; this.m.visible = this.u.a.value > 0.02; }
  dispose() { this.m.removeFromParent(); }
}
