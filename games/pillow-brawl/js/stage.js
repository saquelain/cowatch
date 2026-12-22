/* The show: renderer, camera, bodies and effects around a Match (sim.js). */
import * as THREE from './three-shim.js';
import { Body, hasMove } from './body.js';
import { buildArena, BED_H } from './arena.js';
import { Fx, Dial } from './fx.js';
import { Lump, soft, sph, cap, cone, tor, rimColor } from './build.js';
import { P } from './people.js';
import { ARENAS } from './data.js';
import { sfx, music } from './audio.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), pick = a => a[(Math.random() * a.length) | 0];
const v1 = V(), v2 = V();
const WIN_MOVES = ['silly', 'hiphop', 'chicken', 'salsa', 'pump', 'cheer', 'flex', 'victory', 'laugh', 'swing', 'loser', 'taunt'], TAUNTS = ['taunt', 'loser', 'boxing', 'laugh', 'flex', 'angry', 'yawn', 'silly', 'no', 'pump', 'think', 'yell', 'bow'];

export class Stage {
  constructor(canvas, layer) {
    this.canvas = canvas; this.layer = layer;           // layer: DOM element for pop-up words
    const r = this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; r.toneMapping = THREE.NeutralToneMapping; r.toneMappingExposure = 0.92;
    this.maxPR = Math.min(window.devicePixelRatio || 1, 2); this.pr = this.maxPR; this.slowT = 0; this.fT = 0; this.fN = 0;
    this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x888888, 1); this.key = new THREE.DirectionalLight(0xffffff, 2); this.fill = new THREE.DirectionalLight(0xffffff, 1);
    const k = this.key; k.castShadow = true; k.shadow.mapSize.set(1536, 1536); Object.assign(k.shadow.camera, { left: -5.6, right: 5.6, top: 4.6, bottom: -4, near: 1, far: 22 }); k.shadow.bias = -0.0004; k.shadow.normalBias = 0.035; k.shadow.radius = 4;
    this.scene.add(this.hemi, k, k.target, this.fill);
    this.fx = new Fx(this.scene); this.fx.surface = (x, z) => this.floorAt(x, z).y;
    this.arenas = {}; this.bodies = []; this.dials = []; this.t = 0; this.mode = 'idle'; this.scale = 1; this.freeze = 0; this.slowmo = 0; this.shake = 0; this.zoomK = 0;
    this.camPos = V(0, 1.7, 9); this.camAim = V(0, 0.7, 0); this.words = []; this.pops = []; this.paused = false;
    this.resize(); window.addEventListener('resize', () => this.resize());
  }
  resize() { const w = this.w = window.innerWidth || 1, h = this.h = window.innerHeight || 1; this.r.setPixelRatio(this.pr); this.r.setSize(w, h, false); this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); }

  // ---- setting the scene ----
  setArena(id, W = null) {
    const def = ARENAS.find(a => a.id === id), half = W || def.sim.W || 2.75, key = id + half;
    if (this.arena && this.arenaKey === key) { this.fx.clear(); return; }
    if (this.arena) this.scene.remove(this.arena.group);
    if (!this.arenas[key]) { const ks = Object.keys(this.arenas); if (ks.length > 2) { const o = this.arenas[ks[0]]; o.group.traverse(m => { if (m.isMesh) { m.geometry.dispose(); } }); delete this.arenas[ks[0]]; } this.arenas[key] = buildArena(id, half); }
    const A = this.arena = this.arenas[key], L = A.light; this.arenaKey = key; this.scene.add(A.group);
    this.scene.background = new THREE.Color(A.bg); this.scene.fog = A.fog ? new THREE.Fog(...A.fog) : null;
    this.hemi.color.set(L.sky); this.hemi.groundColor.set(L.ground); this.hemi.intensity = L.hemi; this.key.color.set(L.key); this.key.intensity = L.keyI; this.key.position.set(...L.pos); this.fill.color.set(L.fill); this.fill.intensity = L.fillI; this.fill.position.set(...L.fillPos); rimColor.value.set(L.key);
    this.fx.clear(); this.fx.floorY = A.floorY; this.fx.wind = id === 'truck' ? -5 : 0; A.bed.h.fill(0); A.bed.v.fill(0); A.bed.offset = null;
  }
  /** Bed or floor under a point, for ragdolls and feathers. */
  floorAt(x, z) {
    const A = this.arena; if (!A) return { y: -9, bounce: 0 };
    if (Math.abs(x) < A.W + 0.1 && Math.abs(z) < 0.98) return { y: this.match ? this.match.ground(x) * 1 : 0, bounce: 0.42 };
    return { y: A.splash ? -0.62 : A.floorY, bounce: A.splash ? 0 : 0.22 };
  }
  clearBodies() { this.bodies.forEach(b => b.dispose()); this.bodies = []; this.dials.forEach(d => d.dispose()); this.dials = []; if (this.cat) { this.cat.removeFromParent(); this.cat = null; } }
  addBody(look, pillow, model) { const b = new Body(look, pillow, model); b.floor = (x, z) => this.floorAt(x, z); this.scene.add(b.root); this.bodies.push(b); return b; }

  /** One character alone on the bed: title screen and shop. */
  showcase(look, pillow, { arena = 'bedroom', model, shift = 0, move = null } = {}) {
    this.match = null; this.mode = 'show'; this.setArena(arena); this.clearBodies(); const b = this.addBody(look, pillow, model); b.place(0, 0, 0.1, 1, 0.28); b.reset(); this.show = { t: 2.4, shift, move }; if (move && hasMove(move)) b.play(move); this.freeze = this.slowmo = 0;
  }
  showDress(look, pillow) { const o = this.bodies[0]; this.bodies = []; const b = this.addBody(look, pillow); b.place(0, 0, 0.1, 1, 0.28); b.reset(); b.squashV = -3; if (o) o.dispose(); this.fx.puff(0, 0.7, 0.2, 14, 0.8); this.show.t = 1.6; b.setMood('happy', 1.2); sfx('poof'); }

  /**
   * Run a match. opts: { looks:[{look,pillow,model}], humans:[index], intro: seconds, onEvent(e), onRound(over), onMatch(), need, quick }
   */
  startMatch(match, opts) {
    this.match = match; this.opts = opts; this.after = null; this.koCam = null; this.slowmo = this.freeze = 0; this.mode = 'fight'; this.setArena(opts.arena, match.arena.W); this.clearBodies();
    opts.looks.forEach((l, i) => { const b = this.addBody(l.look, l.pillow, l.model); b.gravity = match.arena.g; this.dials.push(new Dial(this.scene, i ? '#ff6f91' : '#59d0ff')); });
    if (match.arena.waves) this.arena.bed.offset = x => match.ground(x);
    if (match.arena.cat) this.buildCat();
    this.phase = 'intro'; this.pt = 0; this.introLen = opts.intro; this.setPositions(true); this.camCut = true;
    if (opts.intro > 1.5) { const b = this.bodies[1]; const t = opts.looks[1].taunt; b.play(t && hasMove(t) ? t : pick(TAUNTS)); b.setMood('smug', 9); }
  }
  setPositions(drop) {
    this.match.f.forEach((f, i) => { const b = this.bodies[i]; b.place(f.x, f.y, 0, f.face); b.reset(); b.dropY = drop ? 2.6 + i * 0.5 : 1.4 + i * 0.3; b.dropV = 0; b.offDone = false; b.asleep = false; b.zT = 0; });
  }
  nextRound() { this.match.startRound(); this.after = null; this.setPositions(false); this.phase = 'ready'; this.pt = 0; this.readyLen = 1.0; this.slowmo = 0; this.koCam = null; music.setBoost(0); }
  go() { this.phase = 'live'; this.match.live = true; this.pt = 0; }

  // ---- per frame ----
  frame(dt) {
    this.adapt(dt); if (this.paused) { this.r.render(this.scene, this.cam); return; }
    let k = 1; if (this.freeze > 0) { this.freeze -= dt; k = 0.03; } else if (this.slowmo > 0) { this.slowmo -= dt; k = 0.28; }
    this.scale += (k - this.scale) * (k < this.scale ? 1 : Math.min(1, dt * 9)); const d = dt * this.scale; this.t += d;
    if (this.mode === 'fight') this.fight(d, dt); else if (this.mode === 'show') this.showFrame(d);
    if (this.arena) { const feet = []; this.bodies.forEach(b => { if (b.ragdoll) { for (const i of [0, 3, 12, 15]) { const p = b.pos[i]; if (p.y < 0.3 && p.y > -0.2 && Math.abs(p.x) < this.arena.W + 0.1) feet.push({ x: p.x, z: p.z, w: 0.5 }); } } else if (b.onBed) feet.push({ x: b.x, z: 0, w: 0.9 * Math.sqrt(b.look.w || 1) }); }); this.arena.update(d, this.match, this.t); this.arena.bed.update(Math.min(d, 0.033), feet); if (this.arena.raft) this.arena.raft.rotation.z = this.match ? this.match.tilt : Math.sin(this.t) * 0.01; }
    this.fx.update(d); this.camera(dt); this.r.render(this.scene, this.cam); this.placeWords(dt);
  }
  adapt(dt) { // keep the frame rate up: lower the resolution first, then the shadow detail
    if (document.hidden) return; this.fT += dt; this.fN++; if (this.fT < 2) return; const ms = this.fT / this.fN * 1000; this.fT = this.fN = 0;
    if (ms > 23 && this.pr > 0.8) { this.pr = Math.max(0.8, this.pr * 0.82); this.resize(); if (this.pr < 1.2 && this.key.shadow.mapSize.x > 1024) { this.key.shadow.mapSize.set(1024, 1024); if (this.key.shadow.map) { this.key.shadow.map.dispose(); this.key.shadow.map = null; } } } else if (ms < 17.2 && this.pr < this.maxPR && (this.good = (this.good || 0) + 1) > 4) { this.good = 0; this.pr = Math.min(this.maxPR, this.pr * 1.1); this.resize(); }
  }
  showFrame(d) {
    const b = this.bodies[0], s = this.show; if (!b) return; s.t -= d; b.onBed = true;
    if (b.moveDone && b.move) b.stopMove(); if (s.t < 0) { if (b.move) { b.stopMove(); s.t = 1.6; } else { const m = pick(['wave', 'silly', 'chicken', 'yawn', 'pump', 'hiphop', 'drink', 'salsa', 'think', 'swing', 'boxing']); if (hasMove(m)) b.play(m); s.t = 4.2; b.setMood(m === 'yawn' ? 'dizzy' : 'happy', m === 'yawn' ? 3 : 2.5); } }
    b.update(d, { state: 'idle', vx: 0, vy: 0, lookX: 0.2, lookY: 0.1 });
  }
  fight(d, real) {
    const m = this.match, o = this.opts; this.pt += real;
    if (this.phase === 'intro' && this.pt > this.introLen) { this.phase = 'ready'; this.pt = 0; this.readyLen = 0.9; this.bodies.forEach(b => b.stopMove()); o.onReady && o.onReady(m.round); }
    if (this.phase === 'ready' && this.pt > this.readyLen) { this.go(); o.onGo && o.onGo(); }
    if (this.phase === 'over') this.epilogue();
    if (this.phase === 'over' && this.pt > ((this.after && this.after.at) || 1.9) + 2.0) { this.phase = 'wait'; o.onRound(m.over); }
    m.update(d); this.events();
    m.f.forEach((f, i) => {
      const b = this.bodies[i], other = m.f[1 - i];
      if (b.dropY > 0) { b.dropV += 15 * d; b.dropY -= b.dropV * d; if (b.dropY <= 0) { b.dropY = 0; this.landFx(f.x, b.dropV, b); } }
      const dent = this.arena.bed.at(f.x, 0) * 0.8, y = f.y + (f.grounded ? dent : 0) + (b.dropY || 0);
      b.onBed = f.grounded && !b.dropY && f.alive;
      if (!b.ragdoll) b.place(f.x, y, 0, f.face, b.move ? f.face * 0.32 : null);
      const st = f.state === 'ko' || f.state === 'off' ? 'hurt' : b.dropY > 0.05 ? 'air' : f.state === 'idle' ? (!f.grounded ? 'air' : f.teeterT > 0 ? 'teeter' : 'idle') : f.state === 'hurt' && f.whiffed ? 'idle' : f.state;
      const sw = f.sw; b.pWant = sw && sw.sup === 'mega' ? 2.7 : f.state === 'wind' && f.superReady ? 1.25 : sw && sw.sup === 'bomb' && sw.hit ? 0.02 : 1;
      if (b.pLoose || b.ragdoll || (this.phase !== 'live' && this.scale > 0.8)) b.pWant = 1;
      b.update(d, { state: st, charge: f.charge, full: f.charge >= 1, u: sw ? clamp(f.t / sw.dur, 0, 1) : 0, time: f.t, sup: sw && sw.sup, hopV: b.dropY ? -3 : f.vy, vx: b.ragdoll ? 0 : f.vx, vy: b.ragdoll || b.dropY ? 0 : f.vy, tired: 1 - f.frac, lookX: 0.8 * f.face * Math.sign(b.yaw || 1) * (Math.abs(b.yaw) > 0.6 ? 0.5 : 1), lookY: clamp(other.y - f.y, -1, 1) });
      if (sw && sw.sup === 'tornado' && Math.random() < d * 40) this.fx.puff(f.x, f.y + 0.6, 0, 1, 1);
      if (b.ragdoll) { const h = b.pos[P.hip]; if (!b.offDone && h.y < this.arena.floorY + (this.arena.splash ? 0.25 : 0.3) && Math.abs(h.x) > this.arena.W - 0.1) { b.offDone = true; if (this.arena.splash) { this.fx.splash(h.x, this.arena.floorY + 0.02, h.z); sfx('splash'); } else if (this.arena.floorY > -5) { sfx('thud'); this.shake = 0.25; this.fx.puff(h.x, h.y, h.z, 8, 0.7); } } if (this.arena.id === 'truck' && b.offDone) { h.x -= 0; for (const p of b.pos) p.x -= 9 * d; if (b.pGrip) b.pGrip.x -= 9 * d; } }
      if (b.ragdoll && this.arena.floorY > -1 && !this.arena.splash && this.arena.id !== 'truck') for (const p of b.pos) if (Math.abs(p.x) > 5.9) p.x = 5.9 * Math.sign(p.x);   // walls
      if (b.asleep) { b.zT = (b.zT || 0) - d; if (b.zT < 0) { b.zT = 0.55; b.headTop(v1); this.fx.zzz(v1.x, v1.y, v1.z + 0.2); if (Math.random() < 0.34) sfx('snore'); } }
      if (this.dials[i]) { b.headTop(v1); this.dials[i].update(real, f, v1); }
    });
    if (this.cat) this.catFrame(d);
    if (m.live) music.setBoost(m.sudden ? 2.2 : 1 - Math.min(m.f[0].frac, m.f[1].frac));
  }
  landFx(x, v, b, ko) { this.arena.bed.poke(x, 0, clamp(v * 0.5, 0.6, 3.4) * Math.sqrt((b && b.look.w) || 1)); if (b && !b.ragdoll) b.squashV = clamp(v * 0.95, 1, 6); this.fx.gust(x, 0, clamp(v / 5, 0.5, 1.6), 0.9); if (!ko) sfx('land'); if (v > 5.5) this.shake = Math.max(this.shake, 0.12); }
  events() {
    const m = this.match, ev = m.events; if (!ev.length) return; m.events = [];
    for (const e of ev) {
      const i = e.f ? m.f.indexOf(e.f) : -1, b = this.bodies[i], bo = e.o ? this.bodies[m.f.indexOf(e.o)] : null;
      switch (e.type) {
        case 'hop': b.squashV = -4.5; sfx(e.combo ? 'superhop' : 'hop'); this.arena.bed.poke(e.f.x, 0, 1.6 * e.power); if (e.combo > 0) this.word(`BOUNCE x${e.combo + 1}`, e.f.x, e.f.y + 1.9, 'mint'); break;
        case 'land': this.landFx(e.f.x, e.v, b, e.ko); break;
        case 'swing': b.pVel.set(0, 0, 0); if (!e.sup) sfx(e.c > 0.8 ? 'whooshBig' : 'whoosh'); break;
        case 'full': sfx('full'); break;
        case 'tired': this.word('Too tired!', e.f.x, e.f.y + 1.8, 'grey'); break;
        case 'teeter': b.setMood('scared', 0.7); sfx('teeter'); this.word('Whoa!', e.f.x, e.f.y + 1.9, 'grey'); break;
        case 'hit': this.hitFx(e, b, bo); break;
        case 'clash': this.fx.puff(e.x, e.y, 0.1, 26, 1.2); this.fx.hit(e.x, e.y, 0.35, 0.7, 0x9fe0ff, true); sfx('clash'); this.shake = 0.22; this.freeze = 0.08; this.word('CLASH!', e.x, e.y + 0.8, 'sky'); this.bodies.forEach((q, k) => { q.stiff = 0.5; q.pSq = 1; q.kick(m.f[k].vx, 0.6, 0); }); break;
        case 'stomp': sfx('stomp'); this.fx.hit(e.o.x, e.o.y + 1.3, 0.3, 0.4); bo.squashV = 9; bo.setMood('dizzy', 1); this.word('BONK!', e.o.x, e.o.y + 1.9, 'mint'); this.freeze = 0.05; break;
        case 'super': sfx('super'); b.headTop(v1); this.word({ mega: 'MEGA PILLOW!', tornado: 'TORNADO!', meteor: 'BELLY FLOP!', bomb: 'FEATHER BOMB!' }[e.kind], e.f.x, e.f.y + 2.1, 'gold', true); this.fx.ring(e.f.x, e.f.y + 0.7, 0.2, 1.7, 0xffe06b, false, 0.45); this.slowmo = 0.16; b.setMood('yell', 1); break;
        case 'slam': sfx('boom'); this.shake = 0.6; this.freeze = 0.07; this.fx.ring(e.x, 0.05, 0, 2.6, 0xffffff); this.fx.puff(e.x, 0.3, 0, 34, 1.5); this.arena.bed.poke(e.x, 0, 6, 0.8); break;
        case 'bomb': sfx('boom'); this.shake = 0.5; this.freeze = 0.08; this.fx.puff(e.x, e.f.y + 0.9, 0.1, 110, 1.9); this.fx.hit(e.x, e.f.y + 0.9, 0.3, 1.4, 0xffffff, true); this.fx.ring(e.x, e.f.y + 0.9, 0.2, 2.6, 0xffffff, false); break;
        case 'blink': this.fx.puff(e.from, 0.7, 0, 14, 0.8, 0, ['#5a5f7a', '#8a8fb0']); this.fx.puff(e.to, 0.7, 0, 10, 0.6, 0, ['#5a5f7a', '#8a8fb0']); sfx('poof'); b.place(e.to, e.f.y, 0, -e.f.face); b.pos.forEach(p => { p.x += e.to - e.from; }); this.word('Poof!', e.to, 1.9, 'grey'); break;
        case 'miss': this.fx.gust(e.f.x + e.f.face * 0.8, 0, 0.7, 0.6); break;
        case 'bumpwarn': sfx('honk'); this.opts.onNote && this.opts.onNote('BUMP AHEAD!'); break;
        case 'bump': sfx('bump'); this.shake = 0.5; this.arena.bed.poke(0, 0, -4, 3); this.fx.gust(0, 0, 1.6, 4); break;
        case 'cat': sfx('meow'); this.opts.onNote && this.opts.onNote(e.d > 0 ? 'Cat from the left!' : 'Cat from the right!'); break;
        case 'trip': sfx('yowl'); b.setMood('scared', 0.8); b.stiff = 0.35; b.kick(0, 1.5, 0, { upper: -0.6 }); this.word('Meow!', e.f.x, 1.8, 'grey'); break;
        case 'sudden': this.opts.onNote && this.opts.onNote('SUDDEN DEATH! Double hits!', true); sfx('bell'); break;
        case 'off': if (!b.ragdoll) { b.goLimp(e.f.vx * 1.1 + e.side * 0.6, Math.max(0.6, e.f.vy), -e.side * 2.4); b.setMood('scared', 2); } sfx('fall'); break;
        case 'round': this.endRound(e); break;
        default:
      }
      if (this.opts.onEvent) this.opts.onEvent(e, i);
    }
  }
  hitFx(e, b, bo) {
    const k = clamp(e.c * (e.perfect ? 1.25 : 1) * (e.sup ? 1.35 : 1), 0.25, 1.6), x = e.x, y = e.y;
    this.fx.puff(x, y, 0.15, Math.round(6 + k * 15 + (e.ko ? 34 : 0)), 0.8 + k * 0.5, e.dir); this.fx.hit(x, y, 0.4, k * 0.8, e.perfect ? 0xffe06b : e.counter ? 0xff9fb8 : 0xffffff, k > 0.9);
    sfx(k > 0.85 ? 'smackBig' : 'smack'); if (e.perfect) sfx('perfect'); if (e.counter) sfx('counter'); this.shake = Math.max(this.shake, 0.08 + k * 0.24); this.freeze = Math.max(this.freeze, 0.03 + k * 0.055); if (b.pillow) b.pSq = 1;
    bo.stiff = Math.min(bo.stiff, 0.5 - k * 0.28); bo.recover = 1.9; bo.kick(e.dir * (2.5 + k * 3.4), 1 + k * 1.4, (Math.random() - 0.5) * 1.6, { upper: 0.85, spin: -e.dir * k * 1.5 }); bo.setMood('ouch', 0.5 + k * 0.3);
    if (e.perfect) this.word('PERFECT!', x, y + 0.95, 'gold', true); else if (e.counter) this.word('COUNTER!', x, y + 0.95, 'pink', true); else if (e.air) this.word('AIR SMACK!', x, y + 0.95, 'sky');
    this.word(Math.max(1, Math.round(e.dmg)), x + e.dir * 0.5, y + 0.45, e.perfect ? 'num gold' : 'num');
    if (e.ko) { bo.goLimp(e.o.vx * 1.25, e.o.vy * 1.05, -e.dir * 3); bo.asleep = false; bo.koT = 0; this.slowmo = 1.05; this.freeze = 0.14; this.koCam = bo; }
  }
  endRound(e) {
    const w = this.bodies[e.winner], l = this.bodies[1 - e.winner]; this.phase = 'over'; this.pt = 0; if (e.how === 'off') { this.slowmo = 0.55; this.koCam = l; }
    this.after = { w, l, how: e.how, side: e.winner, slept: false, danced: false };
  }
  /** The loser starts to snore, then the winner shows off. */
  epilogue() {
    const a = this.after; if (!a) return;
    if (!a.slept && ((this.pt > 0.9 && a.l.pos[P.hip].y < 0.45) || this.pt > 1.9)) { a.slept = true; a.at = this.pt; if (a.how === 'sleep') { a.l.asleep = true; this.fx.gust(a.l.pos[P.hip].x, 0, 1.2, 0.9); } }
    if (a.slept && !a.danced && this.pt > a.at + 0.45) { a.danced = true; if (!a.w.ragdoll && this.match.f[a.side].alive) { a.w.play(pick(WIN_MOVES)); a.w.setMood('happy', 5); this.koCam = a.w; } }
  }

  // ---- the cat ----
  buildCat() {
    const g = this.cat = new THREE.Group(), l = new Lump(), c = '#f0a04f', d = '#d9843a'; l.add(cap(0.115, 0.26), c, [0, 0.21, 0], [0, 0, Math.PI / 2]); for (let i = 0; i < 4; i++) l.add(tor(0.108, 0.018, 16), d, [-0.13 + i * 0.075, 0.215, 0], [0, Math.PI / 2, 0]); l.add(sph(0.12), c, [0.27, 0.32, 0], [0, 0, 0], [0.95, 0.9, 1.05]); for (const s of [-1, 1]) { l.add(cone(0.05, 0.1, 10), c, [0.25, 0.44, s * 0.07]); l.add(sph(0.026), '#eaffc0', [0.365, 0.345, s * 0.05]); l.add(sph(0.014), '#1d1626', [0.385, 0.345, s * 0.05]); } l.add(sph(0.05), '#fff3e0', [0.365, 0.29, 0], [0, 0, 0], [0.7, 0.7, 1.1]); l.add(sph(0.015), '#ff8f9f', [0.4, 0.305, 0]);
    g.add(l.mesh()); this.legs = []; const lg = new Lump().add(cap(0.032, 0.12), c, [0, -0.08, 0]).add(sph(0.036), '#fff3e0', [0.01, -0.165, 0]).geometry(); for (const [x, z] of [[0.15, 0.06], [0.15, -0.06], [-0.15, 0.06], [-0.15, -0.06]]) { const m = new THREE.Mesh(lg, soft()); m.position.set(x, 0.2, z); m.castShadow = true; g.add(m); this.legs.push(m); } const tl = new Lump(); for (let i = 0; i < 5; i++) tl.add(sph(0.036 - i * 0.002), i % 2 ? d : c, [-0.02 - i * 0.025, 0.04 + i * 0.07, 0], [0, 0, 0], [1, 1.5, 1]); this.tail = tl.mesh(); this.tail.position.set(-0.24, 0.26, 0); g.add(this.tail); g.visible = false; this.scene.add(g);
  }
  catFrame(d) { const c = this.match.cat, g = this.cat; g.visible = !!c; if (!c) return; const t = this.t * 17; g.position.set(c.x, Math.abs(Math.sin(t * 0.5)) * 0.07 + this.match.ground(clamp(c.x, -this.arena.W, this.arena.W)), 0.12); g.rotation.y = c.d > 0 ? 0 : Math.PI; g.rotation.z = Math.sin(t * 0.5) * 0.1; this.legs.forEach((l, i) => { l.rotation.z = Math.sin(t + (i < 2 ? 0 : 2.4) + (i % 2) * 0.6) * 0.95; }); this.tail.rotation.z = Math.sin(t * 0.4) * 0.35; void d; }

  // ---- camera ----
  camera(dt) {
    const a = this.cam.aspect, tan = Math.tan(this.cam.fov * Math.PI / 360); let aim = v1.set(0, 0.62, 0), pos = v2, rate = 4; const fit = (w, h) => Math.max(w / 2 / (tan * a), h / 2 / tan);
    if (this.mode === 'fight' && this.match) {
      const [f, g] = this.match.f, x0 = Math.min(f.x, g.x), x1 = Math.max(f.x, g.x); let mid = clamp((x0 + x1) / 2, -1.6, 1.6), w = clamp(x1 - x0, 1.4, 6) + (a < 1 ? 1.35 : 2.6), h = 3.1 + clamp(Math.max(f.y, g.y), 0, 1.8) * 0.8;
      if (this.phase === 'intro' && this.introLen > 1.5) { const u = this.pt / this.introLen, b = this.bodies[1]; aim.set(b.x * (a < 1 ? 1 : 0.8), 0.85, 0); const D = fit(a < 1 ? 1.7 : 3, 2.5) + 0.6 - u * 0.5; pos.set(b.x + 0.5 - u * 0.9, 1.05 + u * 0.1, D); rate = 5; }
      else if (this.koCam && (this.phase === 'over' || this.phase === 'wait' || this.slowmo > 0)) { const p = this.koCam.pos[P.hip]; aim.set(clamp(p.x, -5, 5), clamp(p.y, -0.5, 1.4) + 0.25, 0); const D = fit(a < 1 ? 2.4 : 3.4, 2.8); pos.set(aim.x * 0.82 + Math.sin(this.t * 0.5) * 0.4, aim.y + 0.85, D); rate = 4.5; }
      else { const D = fit(w, h) + 0.4; aim.set(mid, 0.62 + (h - 3.1) * 0.35 + (a < 1 ? 0.05 : 0), 0); pos.set(mid * 0.86, 1.28 + D * 0.07, D); }
    } else { const s = this.show || { shift: 0 }, land = a > 1.05; const D = land ? 5.6 : fit(2.5, 3.6); aim.set(land ? s.shift * 1.15 : 0, land ? 0.78 : 0.78 + (s.shift ? -0.55 : 0.02), 0); pos.set(aim.x + Math.sin(this.t * 0.35) * 0.25, 1.25, D); rate = 3; }
    const k = this.camCut ? 1 : 1 - Math.exp(-dt * rate); this.camCut = false; this.camPos.lerp(pos, k); this.camAim.lerp(aim, k);
    this.shake *= Math.exp(-dt * 7); const s = this.shake * 0.24, t = this.t * 60; this.cam.position.set(this.camPos.x + Math.sin(t * 1.1) * s, this.camPos.y + Math.sin(t * 1.37 + 1) * s, this.camPos.z); this.cam.lookAt(this.camAim.x + Math.sin(t * 0.9) * s * 0.5, this.camAim.y, 0);
  }

  // ---- words that pop out of the action (DOM) ----
  word(text, x, y, cls = '', big = false) { if (big) this.pops = this.pops.filter(p => { if (p.big) p.n.remove(); return !p.big; }); const n = document.createElement('div'); n.className = `pop ${cls}${big ? ' big' : ''}`; n.innerHTML = `<b>${text}</b>`; n.style.setProperty('--r', `${(Math.random() * 14 - 7).toFixed(1)}deg`); this.layer.appendChild(n); this.pops.push({ n, x, y, big, sub: cls.startsWith('num'), t: 0, life: big ? 1.0 : 0.75 }); if (this.pops.length > 9) this.pops.shift().n.remove(); }
  placeWords(dt) { for (let i = this.pops.length - 1; i >= 0; i--) { const p = this.pops[i]; p.t += dt; if (p.t > p.life) { p.n.remove(); this.pops.splice(i, 1); continue; } v1.set(p.x, p.y + p.t * 0.45, 0.2).project(this.cam); const m = 60, sx = clamp((v1.x * 0.5 + 0.5) * this.w, m, this.w - m), sy = clamp((-v1.y * 0.5 + 0.5) * this.h, Math.min(150, this.h * 0.27) + (p.sub ? 48 : 0), this.h - 40); p.n.style.transform = `translate(${sx.toFixed(1)}px,${sy.toFixed(1)}px)`; p.n.style.opacity = p.t > p.life - 0.2 ? (p.life - p.t) / 0.2 : 1; } }
  screenOf(i) { const b = this.bodies[i]; b.headTop(v1).project(this.cam); return [(v1.x * 0.5 + 0.5) * this.w, (-v1.y * 0.5 + 0.5) * this.h]; }
}
void BED_H;
