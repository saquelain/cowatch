/*
 * Gameplay: the thief, the guards, the cameras and the rules.
 *
 * Rules while someone is watching you:
 *   moving              -> busted right away
 *   standing on floor   -> suspicion rises fast  ("statues stand on pedestals")
 *   wrong pose          -> suspicion rises       (fix it quickly: changing pose costs a little)
 *   right pose          -> safe
 */
import * as THREE from './vendor/three.min.js';
import { Mannequin, OUTFITS, POSES, toon, part, INK } from './rig.js';
import { buildWorld, HALL_W } from './world.js';
import { SNEAK_SPEED } from './levels.js';

const SPOT_R = 0.62;        // how close to a pedestal centre counts as "on it"
const SNAP_R = 1.15;        // let go within this distance and you hop onto it
const GRACE = 0.18;         // seconds after a guard turns before moving counts
const CAM_GRACE = 0.07;     // seconds of moving inside a camera beam before the alarm
const v = new THREE.Vector3();

function sector(radius, half, color, opacity) {
  const g = new THREE.CircleGeometry(radius, 32, -half, half * 2);
  g.rotateX(-Math.PI / 2);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
  m.renderOrder = 2;
  return m;
}
const rnd = ([a, b]) => a + Math.random() * (b - a);
const angleDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d; };

class Guard {
  constructor(cfg, game) {
    this.cfg = cfg;
    this.g = game;
    this.ch = new Mannequin('guard', undefined, { scale: cfg.kind === 'end' ? 1.3 : 1.15 });
    this.ch.idlePose = cfg.idle;
    this.ch.root.position.set(cfg.x, 0, cfg.z);
    this.awayYaw = cfg.kind === 'end' ? Math.PI : (cfg.side > 0 ? Math.PI / 2 : -Math.PI / 2);
    this.lookYaw = cfg.kind === 'end' ? 0 : (cfg.side > 0 ? -Math.PI / 2 : Math.PI / 2);
    this.yaw = this.awayYaw;
    this.ch.root.rotation.y = this.yaw;
    this.half = cfg.kind === 'end' ? 0.75 : 0.6;
    this.range = cfg.kind === 'end' ? 200 : cfg.range;
    this.state = 'away';
    this.timer = 1e9; // the Game's director decides who turns next
    this.extra = 0;
    this.bubble = { kind: null, fill: 0 };
    // view cone on the floor while looking
    const rad = cfg.kind === 'end' ? Math.min(-cfg.z + 4, 40) : cfg.range;
    this.cone = sector(rad, this.half, 0xff4a5a, 0.0);
    this.cone.position.set(cfg.x, 0.02, cfg.z);
    game.scene.add(this.cone);
    game.scene.add(this.ch.root);
    this.ch.setMode('idle');
  }
  rand([a, b]) { return a + Math.random() * (b - a); }
  get looking() { return this.state === 'look' || (this.state === 'turn' && this.timer < 0.08); }
  /** Can this guard see the point (x, z) right now? */
  sees(x, z) {
    if (!this.looking) return false;
    const dx = x - this.cfg.x, dz = z - this.cfg.z;
    if (Math.hypot(dx, dz) > this.range) return false;
    return Math.abs(angleDiff(Math.atan2(dx, dz), this.yaw)) < this.half;
  }
  update(dt) {
    const c = this.cfg, ch = this.ch;
    this.timer -= dt;
    const g = this.g;
    switch (this.state) {
      case 'away':
        if (this.timer <= 0) {
          const fake = Math.random() < c.fake;
          this.state = fake ? 'fake' : 'warn';
          this.timer = fake ? c.warn * 0.9 : c.warn;
          g.onWarn(this, fake);
        }
        break;
      case 'warn': case 'fake': {
        // a head twitch towards the hall: the tell that they are about to turn
        const tw = Math.sin(Math.min(1, 1 - this.timer / c.warn) * Math.PI) * 0.35;
        this.yaw = this.awayYaw + (c.kind === 'end' ? tw : -Math.sign(c.side) * tw);
        if (this.timer <= 0) {
          if (this.state === 'fake') { this.state = 'away'; this.timer = 1e9; this.bubble.kind = 'huh'; this.bubbleT = 0.8; g.beatDone(this, true); }
          else { this.state = 'turn'; this.timer = 0.22; this.fromYaw = this.yaw; g.onTurn(this); }
        }
        break;
      }
      case 'turn': {
        const target = this.targetLookYaw();
        const k = 1 - Math.max(0, this.timer) / 0.22;
        this.yaw = this.fromYaw + angleDiff(target, this.fromYaw) * k;
        if (this.timer <= 0) { this.state = 'look'; this.timer = this.extra || this.rand(c.look); this.extra = 0; this.lookStart = g.time; ch.setPose('hips'); }
        break;
      }
      case 'look':
        this.yaw = this.targetLookYaw();
        if (g.suspicion > 0.25 && ch.poseName !== 'squint') ch.setPose('squint');
        if (this.timer <= 0) { this.state = 'back'; this.timer = 0.3; this.fromYaw = this.yaw; g.onLookAway(this); }
        break;
      case 'back': {
        const k = 1 - Math.max(0, this.timer) / 0.3;
        this.yaw = this.fromYaw + angleDiff(this.awayYaw, this.fromYaw) * k;
        if (this.timer <= 0) {
          ch.setMode('idle');
          if (Math.random() < c.double && !this.wasDouble) {
            // double take: spin right back around
            this.wasDouble = true; this.state = 'warn'; this.timer = Math.max(0.35, c.warn * 0.55); this.extra = 1.2; g.onWarn(this, false);
          } else { this.wasDouble = false; this.state = 'away'; this.timer = 1e9; g.beatDone(this, false); }
        }
        break;
      }
      case 'alert':
        this.yaw += angleDiff(this.targetLookYaw(), this.yaw) * Math.min(1, dt * 8);
        break;
      case 'puzzled':
        this.yaw += angleDiff(this.puzzleYaw, this.yaw) * Math.min(1, dt * 6);
        break;
    }
    ch.root.rotation.y = this.yaw;
    ch.update(dt);
    // floor cone
    const want = this.looking || this.state === 'alert' ? 0.2 : 0;
    this.cone.material.opacity += (want - this.cone.material.opacity) * Math.min(1, dt * 12);
    this.cone.rotation.y = this.yaw - Math.PI / 2;
    this.cone.visible = this.cone.material.opacity > 0.01;
    // bubble
    if (this.bubbleT > 0) { this.bubbleT -= dt; if (this.bubbleT <= 0) this.bubble.kind = null; }
    if (this.state === 'warn') this.bubble.kind = 'warn';
    else if (this.state === 'turn' || this.state === 'look') this.bubble.kind = 'eye';
    else if (this.state === 'alert') this.bubble.kind = 'alert';
    else if (this.state === 'puzzled') this.bubble.kind = 'huh';
    else if (!(this.bubbleT > 0)) this.bubble.kind = null;
  }
  targetLookYaw() {
    if (this.cfg.kind === 'side') return this.lookYaw;
    const p = this.g.player;
    return Math.atan2(PATH_X_OF(p) - this.cfg.x, p.z - this.cfg.z);
  }
  reset() { this.state = 'away'; this.timer = 1e9; this.yaw = this.awayYaw; this.wasDouble = false; this.ch.setMode('idle'); this.ch.surprised(false); this.bubble.kind = null; }
}
const PATH_X_OF = () => 0;

class SecurityCam {
  constructor(cfg, game) {
    this.cfg = cfg;
    this.base = cfg.side > 0 ? -Math.PI / 2 : Math.PI / 2;
    this.t = cfg.phase;
    const grp = new THREE.Group();
    grp.position.set(cfg.x, 4.3, cfg.z);
    const mount = part(new THREE.BoxGeometry(0.16, 0.16, 0.3), toon(0x3a3550), { outline: 0.015 });
    mount.position.x = cfg.side * 0.1; grp.add(mount);
    this.head = new THREE.Group(); grp.add(this.head);
    const body = part(new THREE.BoxGeometry(0.3, 0.26, 0.55), toon(0xe9e6f0), { outline: 0.02 });
    body.position.z = 0.15; this.head.add(body);
    const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 14).rotateX(Math.PI / 2), toon(INK)); lens.position.z = 0.45; this.head.add(lens);
    this.led = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: 0xff3040 }));
    this.led.position.set(0.1, 0.1, 0.42); this.head.add(this.led);
    game.scene.add(grp);
    this.group = grp;
    this.range = 7.5;
    this.cone = sector(this.range, cfg.half, 0xff3a4a, 0.16);
    this.cone.position.set(cfg.x, 0.025, cfg.z);
    game.scene.add(this.cone);
    this.yaw = this.base;
  }
  update(dt) {
    this.t += dt;
    const c = this.cfg;
    this.yaw = this.base + Math.sin(this.t * Math.PI * 2 / c.period) * c.sweep;
    this.head.rotation.set(0.55, this.yaw, 0, 'YXZ');
    this.cone.rotation.y = this.yaw - Math.PI / 2;
    this.led.visible = (this.t % 1) < 0.6;
  }
  sees(x, z) {
    const dx = x - this.cfg.x, dz = z - this.cfg.z;
    if (Math.hypot(dx, dz) > this.range) return false;
    return Math.abs(angleDiff(Math.atan2(dx, dz), this.yaw)) < this.cfg.half;
  }
}

export class Game {
  constructor({ renderer, ui, audio, silhouettes }) {
    this.renderer = renderer;
    this.ui = ui;
    this.audio = audio;
    this.silhouettes = silhouettes;
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 120);
    this.camPos = new THREE.Vector3(0, 3, 6);
    this.camLook = new THREE.Vector3(0, 1, -5);
    this.scene = null;
    this.state = 'none';
    this.hold = false;
    this.time = 0;
    this.timeScale = 1;
  }

  // ---- level lifecycle -----------------------------------------------------
  load(level, outfitId, { menu = false } = {}) {
    this.unload();
    this.level = level;
    const scene = this.scene = new THREE.Scene();
    this.world = buildWorld(level, { silhouettes: this.silhouettes });
    scene.add(this.world.root);
    scene.background = new THREE.Color(this.world.theme.fog);
    scene.fog = new THREE.Fog(this.world.theme.fog, 26, 70);

    const outfit = OUTFITS.find(o => o.id === outfitId) || OUTFITS[0];
    const ch = new Mannequin('thief', outfit);
    scene.add(ch.root);
    this.player = { ch, z: 2.2, y: 0, yaw: Math.PI, faceYaw: Math.PI, posing: null, spot: -1, moving: false, stepT: 0, lastSpot: -1 };
    ch.root.position.set(0, 0, this.player.z);
    ch.setMode('idle');
    this.guards = level.guards.map(c => new Guard(c, this));
    this.beat = rnd(level.beat) + 0.6;
    this.cams = level.cams.map(c => new SecurityCam(c, this));
    this.suspicion = 0;
    this.coins = 0;
    this.time = 0;
    this.playTime = 0;
    this.closeCalls = 0;
    this.tutorialStep = 0;
    this.hold = false;
    this.timeScale = 1;
    this.watchers = [];
    this.endT = 0;
    this.ended = false;
    this.puzzled = false;
    if (menu) {
      this.state = 'menu';
      const p = this.player, sp = this.world.spots[0];
      p.z = sp.z; p.y = 0.22; p.yaw = p.faceYaw = 0; ch.setPose('thinker', true);
      ch.root.position.set(0, p.y, p.z); ch.root.rotation.y = 0;
      this.guards.forEach(g => { g.timer = 1e9; });
    } else {
      this.state = 'intro';
      this.introT = 0;
    }
    this.snapCamera();
  }
  unload() {
    if (this.world) this.world.dispose();
    // characters, view cones and cameras live outside the world group; free their GPU buffers too
    // (shared geometries are simply uploaded again the next time something uses them)
    if (this.scene) this.scene.traverse(o => { if (o.geometry) o.geometry.dispose(); });
    this.world = null; this.scene = null; this.guards = []; this.cams = [];
  }
  start() { if (this.state === 'intro') { this.state = 'play'; this.ui.onPlay(); } }

  // ---- input ---------------------------------------------------------------
  setHold(on) {
    if (on && this.state === 'intro') { this.start(); }
    this.hold = on && this.state === 'play';
    if (this.hold && this.player.posing) this.unpose();
  }
  pose(name) {
    if (this.state !== 'play') return;
    const p = this.player;
    if (p.posing === name) return;
    const watched = this.watchers.some(w => w instanceof Guard);
    if (watched && p.posing) { this.suspicion += 0.28; this.audio.play('hmm'); }
    p.posing = name;
    this.hold = false;
    p.ch.setPose(name);
    p.ch.snap = 20;
    this.audio.play('pose');
    this.ui.onPose(name);
    if (this.level.tutorial && this.tutorialStep === 2 && p.spot >= 0) this.tutorialStep = 3;
  }
  unpose() {
    const p = this.player;
    p.posing = null;
    this.ui.onPose(null);
  }

  // ---- events from guards --------------------------------------------------
  onWarn(guard, fake) {
    this.audio.play(fake ? 'warnSoft' : 'warn');
    this.audio.music.tension(true);
  }
  onTurn() { this.audio.play('turn'); this.audio.music.stop(); }
  onLookAway() {
    if (this.state !== 'play') return;
    if (!this.guards.some(g => g.looking || g.state === 'warn' || g.state === 'turn')) this.audio.music.resume();
    if (this.suspicion > 0.35) this.closeCalls++;
  }

  // ---- main update ---------------------------------------------------------
  update(rawDt) {
    if (!this.scene) return;
    const dt = rawDt * this.timeScale;
    this.time += dt;
    const p = this.player;
    if (this.state === 'intro') {
      this.introT += rawDt;
      if (this.introT > 2.6) this.start();
    }
    if (this.state === 'play') this.updatePlayer(dt);
    else if (this.state === 'menu') { p.ch.update(dt); }
    else p.ch.update(dt);

    if (this.state === 'play') this.direct(dt);
    this.guards.forEach(g => (this.state === 'play' || this.state === 'caught' || this.state === 'won' ? g.update(dt) : g.ch.update(dt)));
    if (this.state === 'menu' || this.state === 'intro') this.guards.forEach(g => { g.ch.root.rotation.y = g.yaw; });
    this.cams.forEach(c => c.update(dt));
    if (this.state === 'play') this.checkWatchers(dt);
    if (this.state === 'caught' || this.state === 'won') this.updateEnding(rawDt);
    this.world.update(dt, this.time);
    this.world.follow(p.z);
    this.updateCamera(rawDt);
    this.ui.frame(this);
  }

  updatePlayer(dt) {
    const p = this.player, ch = p.ch;
    this.playTime += dt;
    const spots = this.world.spots;
    const prevZ = p.z;
    if (this.hold) {
      p.z -= SNEAK_SPEED * dt;
      ch.setMode('sneak', SNEAK_SPEED);
      p.faceYaw = Math.PI;
      p.stepT -= dt;
      if (p.stepT <= 0) { p.stepT = 0.24; this.audio.play('step'); }
    } else {
      // hop onto the nearest pedestal when you let go close to one
      const near = this.nearestSpot(p.z);
      if (near && Math.abs(near.z - p.z) < SNAP_R && Math.abs(near.z - p.z) > 0.01) {
        p.z += Math.sign(near.z - p.z) * Math.min(Math.abs(near.z - p.z), dt * 6);
      }
      if (!p.posing) { ch.setMode('idle'); }
      // statues face the visitors
      p.faceYaw = p.posing ? 0 : Math.PI;
    }
    p.moving = this.hold && Math.abs(p.z - prevZ) > 1e-4;
    // which pedestal are we on?
    const prevSpot = p.spot;
    p.spot = -1;
    spots.forEach((s, i) => { if (Math.abs(s.z - p.z) < SPOT_R) p.spot = i; });
    if (p.spot !== prevSpot && p.spot >= 0) { this.audio.play('hop'); p.lastSpot = p.spot; }
    const targetY = p.spot >= 0 ? 0.22 : 0;
    p.y += (targetY - p.y) * Math.min(1, dt * 18);
    p.yaw += angleDiff(p.faceYaw, p.yaw) * Math.min(1, dt * 16);
    ch.root.position.set(0, p.y, p.z);
    ch.root.rotation.y = p.yaw;
    ch.update(dt);

    // coins
    for (const c of this.world.coins) {
      if (!c.taken && Math.abs(c.z - p.z) < 0.45) {
        c.taken = true; c.mesh.visible = false; this.coins += 5; this.audio.play('coin');
        this.ui.coinPop(c.mesh.position);
      }
    }
    // tutorial steps: 0 sneak, 1 stop on the pedestal, 2 strike the pose, 3 survive, 4 done
    if (this.level.tutorial) {
      if (this.tutorialStep === 0 && p.z < 0.8) this.tutorialStep = 1;
      if (this.tutorialStep === 1 && p.spot >= 0 && !this.hold) this.tutorialStep = 2;
      if (this.tutorialStep === 2 && this.hold) this.tutorialStep = 1;
      this.timeScale = this.tutorialStep >= 2 && this.tutorialStep < 4 && this.guards[0].state !== 'away' && !p.posing ? 0.35 : 1;
      if (this.tutorialStep === 3 && this.guards[0].state === 'back') this.tutorialStep = 4;
    }
    // reached the masterpiece
    if (p.z <= this.world.stealZ) this.win();
  }

  /**
   * The director: guards take turns, one look at a time. After every look (or fake-out) everyone
   * stays turned away for a beat, so "he just looked away" always means "go now".
   */
  direct(dt) {
    if (!this.guards.every(g => g.state === 'away')) return;
    // tutorial: wait until the player has stopped on the first pedestal
    if (this.level.tutorial && this.tutorialStep < 2) this.beat = Math.max(this.beat, 0.5);
    this.beat -= dt;
    if (this.beat > 0) return;
    let total = 0;
    for (const g of this.guards) total += g.cfg.weight || 1;
    let pick = Math.random() * total, who = this.guards[0];
    for (const g of this.guards) { pick -= g.cfg.weight || 1; if (pick <= 0) { who = g; break; } }
    who.timer = 0;
    this.beat = 1e9;
  }
  beatDone(guard, fake) {
    this.beat = rnd(this.level.beat) * (fake ? 0.6 : 1);
  }

  nearestSpot(z) {
    let best = null;
    for (const s of this.world.spots) if (!best || Math.abs(s.z - z) < Math.abs(best.z - z)) best = s;
    return best;
  }
  currentSpot() { return this.player.spot >= 0 ? this.world.spots[this.player.spot] : null; }
  /** The pedestal you are on, or the next one ahead within reach. */
  upcomingSpot() {
    const p = this.player;
    if (p.spot >= 0) return this.world.spots[p.spot];
    return this.world.spots.find(s => s.z < p.z && p.z - s.z < 4.5) || null;
  }

  checkWatchers(dt) {
    const p = this.player;
    this.watchers = [];
    for (const g of this.guards) if (g.sees(0, p.z)) this.watchers.push(g);
    // cameras only detect movement: freeze in the beam (anywhere) and they see nothing odd
    let camHit = null;
    for (const c of this.cams) if (c.sees(0, p.z)) { this.watchers.push(c); camHit = c; }
    if (camHit && p.moving) {
      this.camT = (this.camT || 0) + dt;
      if (this.camT > CAM_GRACE) return this.bust(camHit, 'camera');
    } else this.camT = 0;
    const guards = this.watchers.filter(w => w instanceof Guard);
    if (!guards.length) { this.suspicion = Math.max(0, this.suspicion - dt * 0.6); return; }
    const spot = this.currentSpot();
    const fresh = guards.every(w => this.time - (w.lookStart || 0) < GRACE);
    if (p.moving && !fresh) return this.bust(guards[0], 'moving');
    if (!spot) { this.suspicion += dt * 2.4; if (this.suspicion >= 1) return this.bust(guards[0], 'floor'); }
    else if (p.posing !== spot.pose) { this.suspicion += dt * (p.posing ? 1.35 : 1.8); if (this.suspicion >= 1) return this.bust(guards[0], p.posing ? 'wrong' : 'nopose'); }
    else this.suspicion = Math.max(0, this.suspicion - dt * 0.4);
    if (this.suspicion > 0.05) this.audio.play('sus');
  }

  // ---- endings -------------------------------------------------------------
  bust(watcher, reason) {
    if (this.state !== 'play') return;
    this.state = 'caught';
    this.endT = 0;
    this.bustReason = reason;
    this.hold = false;
    this.timeScale = 1;
    const p = this.player;
    p.posing = null;
    p.faceYaw = 0;
    p.ch.setPose('handsup');
    p.ch.surprised(true);
    this.guards.forEach(g => {
      if (g === watcher || g.looking) { g.state = 'alert'; g.ch.setPose('point'); g.ch.surprised(true); }
    });
    if (watcher instanceof SecurityCam) this.guards[0].state = 'alert', this.guards[0].ch.setPose('point');
    this.audio.music.stop();
    this.audio.play('busted');
    this.ui.onBusted(reason);
  }
  revive() {
    // second chance: everyone looks away again and the thief keeps their spot
    const p = this.player;
    p.ch.surprised(false);
    p.ch.setMode('idle');
    p.posing = null;
    this.suspicion = 0;
    this.guards.forEach(g => { g.reset(); g.ch.surprised(false); });
    this.beat = 2.4;
    this.state = 'play';
    this.ended = false;
    this.endT = 0;
    this.audio.music.resume();
    this.ui.onPlay();
  }
  win() {
    if (this.state !== 'play') return;
    this.state = 'won';
    this.endT = 0;
    this.hold = false;
    const p = this.player;
    p.posing = null;
    p.faceYaw = Math.PI;
    p.ch.setPose('carry');
    this.audio.music.stop();
    this.audio.play('steal');
    this.ui.onWin();
    const t = this.world.target;
    this.stealFrom = t.position.clone();
    this.world.ghost.visible = true;
    this.guards.forEach(g => { if (g.state !== 'alert') { g.state = 'away'; g.timer = 1e9; } });
  }
  updateEnding(dt) {
    this.endT += dt;
    const p = this.player;
    if (this.state === 'won') {
      // the painting floats into the thief's hands, then everyone stares at the empty wall
      const t = this.world.target;
      const k = Math.min(1, this.endT / 0.7);
      const e = 1 - Math.pow(1 - k, 3);
      v.set(0, p.y + 2.5, p.z + 0.02);
      t.position.lerpVectors(this.stealFrom, v, e);
      t.scale.setScalar(1 - 0.6 * e);
      t.rotation.y = Math.PI * 2 * e; // one happy twirl, ending face out
      // held overhead it bobs and tilts with the thief's little victory dance
      t.rotation.z = k < 1 ? 0 : Math.sin(this.endT * 7) * 0.1;
      if (k >= 1) t.position.y = v.y + Math.abs(Math.sin(this.endT * 7)) * 0.06;
      if (this.endT > 0.8) p.faceYaw = 0;
      p.yaw += angleDiff(p.faceYaw, p.yaw) * Math.min(1, dt * 8);
      p.ch.root.rotation.y = p.yaw;
      if (this.endT > 1.1 && !this.puzzled) {
        this.puzzled = true;
        this.guards.forEach(g => { g.state = 'puzzled'; g.puzzleYaw = Math.atan2(0 - g.cfg.x, this.world.zEnd - g.cfg.z); g.ch.setPose('squint'); g.ch.surprised(true); });
        this.audio.play('huh');
      }
      if (this.endT > 2.6 && !this.ended) { this.ended = true; this.ui.showWin(this.results()); }
    } else {
      if (this.endT > 1.5 && !this.ended) { this.ended = true; this.ui.showBusted(this.bustReason); }
    }
  }
  results() {
    const L = this.level;
    const allCoins = this.world.coins.every(c => c.taken);
    const fast = this.playTime <= L.par;
    const stars = 1 + (allCoins ? 1 : 0) + (fast ? 1 : 0);
    return { stars, allCoins, fast, time: this.playTime, par: L.par, coins: this.coins, reward: L.reward, closeCalls: this.closeCalls };
  }

  // ---- camera --------------------------------------------------------------
  camTargets(outPos, outLook) {
    const p = this.player, aspect = this.camera.aspect;
    const portrait = aspect < 0.9;
    if (this.state === 'menu') {
      const a = this.time * 0.15;
      outPos.set(Math.sin(a) * 1.2 + 1.6, 1.9, p.z + 4.2);
      outLook.set(0, 1.35, p.z);
      return;
    }
    if (this.state === 'intro' && this.introT < 2.2) {
      const k = Math.min(1, this.introT / 2.2), e = k * k * (3 - 2 * k);
      const zE = this.world.zEnd;
      outPos.set(1.5 * (1 - e), 2.2 + e * 0.9, lerp(zE + 7.5, p.z + 5.6, e));
      outLook.set(0, lerp(2.4, 1.3, e), lerp(zE, p.z - 5, e));
      return;
    }
    if (this.state === 'caught' || this.state === 'won') {
      const z = p.z;
      if (this.state === 'won') {
        // from the side, so the empty wall and the painting in the thief's hands read at a glance
        outPos.set(portrait ? 2.6 : 3.1, 2.1, z + (portrait ? 4.6 : 3.4));
        outLook.set(-0.3, 2.0, z - 1.1);
        return;
      }
      outPos.set(1.3, 2.0, z + (portrait ? 4.2 : 3.2));
      outLook.set(0, 1.4, z);
      return;
    }
    const back = portrait ? 7.4 : 5.6, up = portrait ? 3.7 : 3.0;
    outPos.set(0.9, up, p.z + back);
    outLook.set(0, 1.2, p.z - (portrait ? 6 : 5));
  }
  snapCamera() { this.camTargets(this.camPos, this.camLook); }
  updateCamera(dt) {
    const pos = v.clone(), look = new THREE.Vector3();
    this.camTargets(pos, look);
    const k = this.state === 'intro' ? 1 : 1 - Math.exp(-dt * (this.state === 'play' ? 7 : 3.5));
    this.camPos.lerp(pos, k);
    this.camLook.lerp(look, k);
    this.camera.position.copy(this.camPos);
    // a little shake while busted
    if (this.state === 'caught' && this.endT < 0.4) this.camera.position.x += (Math.random() - 0.5) * 0.08;
    this.camera.lookAt(this.camLook);
  }
  resize(w, h) {
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.9 ? 66 : 55;
    this.camera.updateProjectionMatrix();
  }
  render() { if (this.scene) this.renderer.render(this.scene, this.camera); }
}
const lerp = (a, b, t) => a + (b - a) * t;
export { POSES };
