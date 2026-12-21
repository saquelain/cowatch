/*
 * Everything on screen that is not 3D: the HUD (objective, coins, stones, radar), the touch
 * controls, the pose bar, guard bubbles, tutorial hints, and the modals (results, busted,
 * levels, disguises, settings).
 */
import * as THREE from './three-shim.js';
import { OUTFITS } from './rig.js';
import { poseLabel } from './actor.js';
import { drawMasterpiece } from './art.js';
import { WINGS, LEVEL_COUNT, INTROS, TILE } from './levels.js';
const PIPE_TILES = '=+';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fillIcons = root => root.querySelectorAll('[data-icon]').forEach(e => { if (!e.firstChild) e.innerHTML = icon(e.dataset.icon); });
const v = new THREE.Vector3();
export const isTouch = matchMedia('(pointer: coarse)').matches;

const BUSTED = {
  caught: ['“Gotcha! Nobody runs around MY museum at night.”', 'Watch the flashlights. Stand still when a guard looks your way, sneak around behind them, or throw a stone to send them somewhere else.'],
  statue: ['“Nice try. I SAW you climb up there.”', 'A statue pose only fools guards who didn’t see you move. Get onto the pedestal before they look your way.'],
  disguise: ['“That’s MY uniform! And it doesn’t even fit you!”', 'In a guard’s uniform, walk, don’t run, and keep your distance. The guard you took it from knows his own clothes.'],
};
const isT = () => matchMedia('(pointer: coarse)').matches;
/** a key on a keyboard, the button name on a touch screen */
const K = (key, touch) => (isT() ? touch : key);

const RADAR = 132, RADAR_M = 15; // radar size in pixels, and how many metres it shows from the centre

export class UI {
  constructor(app) {
    this.app = app;
    this.game = null;
    this.bubbleEls = [];
    this.last = {};
    this.radar = $('#radar').getContext('2d');
    fillIcons(document);
    document.body.classList.toggle('touch', isTouch);
  }

  // ---- level setup ---------------------------------------------------------
  setupLevel(level) {
    const box = $('#poses');
    box.innerHTML = '';
    this.poseBtns = {};
    level.poses.forEach((name, i) => {
      const b = el('button', 'pose-btn', `<kbd>${i + 1}</kbd><img src="${this.app.icons.silURL[name]}" alt=""><span>${poseLabel(name).replace(/^The /, '')}</span>`);
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.app.game.pose(name); });
      box.appendChild(b);
      this.poseBtns[name] = b;
    });
    $('#lvl-chip').textContent = `Level ${level.n}`;
    $('#jewel-chip').classList.toggle('hidden', !level.loot.length);
    $('#btn-crouch').classList.remove('on');
    $('#coin-count').textContent = '0';
    $('#banner-sub').textContent = `Level ${level.n} · ${level.wing}`;
    $('#banner-title').textContent = `Steal “${level.target.name}”`;
    $('#banner').classList.remove('hidden');
    $('#hud').classList.add('hidden');
    $('#hud').classList.remove('alarm');
    $('#menu').classList.add('hidden');
    this.last = {};
    this.hintT = 0; this.toastHint = null; this.moved = false;
    this.drawMap(level);
    this.clearBubbles();
  }
  showMenu(save) {
    $('#hud').classList.add('hidden');
    $('#banner').classList.add('hidden');
    $('#menu').classList.remove('hidden');
    $('#menu-coins').textContent = Fmt.num(save.coins);
    const n = Math.min(save.unlocked, LEVEL_COUNT);
    $('#play-label').textContent = save.unlocked > LEVEL_COUNT ? 'Play again' : `Play · Level ${n}`;
    this.clearBubbles();
  }

  /** the static part of the radar: floor, walls and furniture, one pixel per 10 cm */
  drawMap(level) {
    const S = 10, c = document.createElement('canvas');
    c.width = level.W * TILE * S; c.height = level.H * TILE * S;
    const x = c.getContext('2d');
    for (let r = 0; r < level.H; r++) for (let q = 0; q < level.W; q++) {
      const ch = level.grid[r][q];
      const X = q * TILE * S, Y = r * TILE * S, Z = TILE * S;
      if (ch === '#') { x.fillStyle = '#e9dcc6'; x.fillRect(X, Y, Z, Z); continue; }
      if (ch === 'V') { x.fillStyle = '#e9dcc6'; x.fillRect(X, Y, Z, Z); x.fillStyle = '#4a3d5e'; x.fillRect(X + 5, Y + 5, Z - 10, Z - 10); continue; }
      x.fillStyle = 'rgba(30, 22, 44, 0.78)'; x.fillRect(X, Y, Z, Z);
      if (ch === '~' || ch === '+' || ch === 'z') { x.fillStyle = 'rgba(255, 50, 70, 0.55)'; x.fillRect(X, Y, Z, Z); }
      if (ch === '=' || ch === '+') { x.fillStyle = '#b8c0cc'; x.fillRect(X + 8, Y + 8, Z - 16, Z - 16); }
      if (ch === 'r') { x.fillStyle = '#d23a52'; x.fillRect(X + 7, Y + 7, Z - 14, Z - 14); }
      if (ch === 'h') { x.fillStyle = '#8a6aa8'; x.fillRect(X + 2, Y + 5, Z - 4, Z - 10); }
      if (ch === 'x') { x.fillStyle = '#a07a4a'; x.fillRect(X + 3, Y + 3, Z - 6, Z - 6); }
      if (ch === 'F') { x.fillStyle = '#ffd23c'; x.beginPath(); x.arc(X + Z / 2, Y + Z / 2, 5, 0, 7); x.fill(); }
      const inset = { O: 4, p: 5, C: 3, b: 6, P: 5, t: 4, J: 4 }[ch];
      if (inset != null) {
        x.fillStyle = ch === 'P' ? '#9a8fb0' : ch === 'J' ? '#7ad7ff' : '#6d6280';
        x.fillRect(X + inset, Y + inset, Z - inset * 2, Z - inset * 2);
      }
    }
    this.map = c; this.mapS = S;
  }

  // ---- hooks from the game -------------------------------------------------
  onPlay() {
    $('#banner').classList.add('hidden');
    $('#hud').classList.remove('hidden', 'ending');
    this.app.audio.music.start();
  }
  onPose(name) {
    for (const k in this.poseBtns) this.poseBtns[k].classList.toggle('active', k === name);
  }
  onBusted() { $('#watched').style.opacity = 0; this.setHint(null); $('#hud').classList.add('ending'); }
  onWin() { $('#watched').style.opacity = 0; this.setHint(null); $('#hud').classList.add('ending'); }
  showBusted(reason) { this.app.busted(reason); }
  showWin(res) { this.app.won(res); }
  onAlarm() {
    $('#hud').classList.add('alarm');
    this.flash(`${icon('siren')} ALARM!`, 'Now get it out of here. Run to the EXIT!');
  }
  onCamera() { this.flash(`${icon('cctv-camera')} Camera!`, 'It saw you. Guards are on their way.'); }
  onLaser() { this.flash(`${icon('siren')} Laser!`, 'You broke a beam. Guards are coming to look.'); }
  onBonk() { if (!this.app.game.flags.bonkedOnce) { this.app.game.flags.bonkedOnce = true; this.toast(`Out cold! ${K('Hold E', 'Hold TAKE')} to take his uniform.`, 3.5); } }
  onDisguise() { this.flash(`${icon('police-badge')} Disguised!`, 'Walk calmly and keep your distance. Don’t run!'); }
  onPan() { if (!this.app.game.flags.panOnce) { this.app.game.flags.panOnce = true; this.toast(`A frying pan! Sneak up BEHIND a guard\nand ${K('press E', 'tap BONK')}.`, 4); } }
  onFirstChase() { if (this.app.level.n <= 2) this.flash('RUN!', 'Break their line of sight to lose them.'); }
  onNoticed() { if (this.app.level.n <= 2) this.toast('A guard noticed something.\nFreeze, or get out of the light!', 3.2); }
  flash(title, sub) {
    const f = $('#flash');
    f.innerHTML = `<b>${title}</b><span>${sub}</span>`;
    f.classList.remove('show'); void f.offsetWidth; f.classList.add('show');
    this.toastHint = null; this.flashT = 2.4;
  }
  toast(text, secs) { this.toastHint = text; this.toastT = secs; }
  floatText(pos, text) {
    const g = this.app.game;
    v.copy(pos).project(g.camera);
    const f = el('div', 'float', text);
    f.style.left = `${(v.x + 1) / 2 * innerWidth}px`;
    f.style.top = `${(1 - v.y) / 2 * innerHeight}px`;
    $('#app').appendChild(f);
    setTimeout(() => f.remove(), 900);
  }

  // ---- per frame -----------------------------------------------------------
  frame(g) {
    if (g.state === 'menu') return;
    const p = g.player, L = this.last;
    if (L.coins !== g.coins) { L.coins = g.coins; $('#coin-count').textContent = g.coins; }
    if (L.stones !== p.stones) { L.stones = p.stones; $('#stone-count').textContent = p.stones; $('#btn-throw').classList.toggle('empty', p.stones <= 0); }
    // objective
    const obj = p.carry ? 'escape' : 'steal';
    if (L.obj !== obj) {
      L.obj = obj;
      $('#objective').innerHTML = obj === 'steal'
        ? `${icon('swap-bag')} <span>Steal “${g.level.target.name}”</span>`
        : `${icon('exit-door')} <span>Escape through the EXIT!</span>`;
      $('#objective').classList.toggle('go', obj === 'escape');
    }
    // the action button: what it does here, and how far along a hold is
    const t = g.actionTarget(), lab = t ? t.label : '';
    if (L.lab !== lab) {
      L.lab = lab;
      const b = $('#btn-steal');
      b.classList.toggle('hidden', !t);
      if (t) b.innerHTML = `${icon({ STEAL: 'swap-bag', OPEN: 'crown', BONK: 'pan', TAKE: 'police-badge' }[lab])}<small>${lab}</small>`;
    }
    if (t) $('#btn-steal').style.setProperty('--k', g.act ? Math.min(1, g.act.t / g.act.dur) : 0);
    const jw = `${g.lootTaken}/${g.world.loot.length}`;
    if (L.jw !== jw) { L.jw = jw; $('#jewel-count').textContent = jw; }
    if (L.pans !== p.pans) { L.pans = p.pans; $('#pan-count').textContent = p.pans; $('#pan-chip').classList.toggle('hidden', !p.pans); }
    if (L.dis !== p.disguise) { L.dis = p.disguise; $('#disguise-chip').classList.toggle('hidden', !p.disguise); }
    if (L.cr !== p.crouch) { L.cr = p.crouch; $('#btn-crouch').classList.toggle('on', p.crouch); }
    const jl = p.hang ? 'DROP' : 'JUMP';
    if (L.jl !== jl) { L.jl = jl; $('#btn-jump small').textContent = jl; }
    // pose bar only on a pedestal; the right pose glows
    const sp = g.state === 'play' && p.spot >= 0 ? g.world.spots[p.spot] : null;
    const key = sp ? sp.pose : '';
    if (L.spot !== key) {
      L.spot = key;
      $('#poses').classList.toggle('hidden', !sp);
      for (const k in this.poseBtns) this.poseBtns[k].classList.toggle('glow', k === key);
    }
    // statue / danger state
    const hidden = g.state === 'play' && g.hidden;
    if (L.hidden !== hidden) { L.hidden = hidden; $('#hidden-chip').classList.toggle('hidden', !hidden); }
    let danger = 0;
    if (g.state === 'play') {
      for (const gd of g.guards) if (gd.seesThief) danger = Math.max(danger, 0.35 + gd.meter * 0.65);
      for (const c of g.cams) if (c.seesThief) danger = Math.max(danger, 0.5);
      if (g.guards.some(gd => gd.state === 'chase')) danger = Math.max(danger, 0.7 + Math.sin(g.time * 9) * 0.3);
    }
    const dk = Math.round(danger * 20) / 20;
    if (L.danger !== dk) { L.danger = dk; $('#watched').style.opacity = dk; }
    // heartbeat pulse on the screen edge, synced loosely to the music's level
    const lvl = this.app.audio.music.level || 0;
    $('#hud').style.setProperty('--beat', (0.5 + 0.5 * Math.sin(g.time * (2 * Math.PI) * (56 + lvl * 94) / 60)) * lvl);
    this.drawRadar(g);
    this.bubbles(g);
    this.hints(g);
  }

  drawRadar(g) {
    const x = this.radar, R = RADAR / 2, s = R / RADAR_M, p = g.player;
    const cy = Math.cos(g.cam.yaw), sy = Math.sin(g.cam.yaw);
    const dpr = Math.min(2, devicePixelRatio || 1);
    const cv = x.canvas;
    if (cv.width !== RADAR * dpr) { cv.width = cv.height = RADAR * dpr; }
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.clearRect(0, 0, RADAR, RADAR);
    x.save();
    x.beginPath(); x.arc(R, R, R - 2, 0, Math.PI * 2); x.clip();
    x.fillStyle = '#e9dcc6'; x.fillRect(0, 0, RADAR, RADAR);
    // world -> radar: the camera's forward points up
    const a = cy * s, b = sy * s, c = -sy * s, d = cy * s;
    x.setTransform(a * dpr, b * dpr, c * dpr, d * dpr, (R - (a * p.x + c * p.z)) * dpr, (R - (b * p.x + d * p.z)) * dpr);
    x.drawImage(this.map, 0, 0, g.level.W * TILE, g.level.H * TILE);
    // view cones
    for (const gd of g.guards) {
      if (gd.out) continue;
      const pos = gd.fan.geometry.attributes.position;
      const m = gd.state === 'chase' ? 1 : gd.meter;
      x.fillStyle = `rgba(255, ${Math.round(236 - m * 180)}, ${Math.round(140 - m * 100)}, ${0.42 + m * 0.3})`;
      x.beginPath(); x.moveTo(pos.getX(0), pos.getZ(0));
      for (let i = 1; i < pos.count; i++) x.lineTo(pos.getX(i), pos.getZ(i));
      x.fill();
    }
    for (const cm of g.cams) {
      const pos = cm.fan.geometry.attributes.position;
      x.fillStyle = 'rgba(255, 60, 80, 0.45)';
      x.beginPath(); x.moveTo(pos.getX(0), pos.getZ(0));
      for (let i = 1; i < pos.count; i++) x.lineTo(pos.getX(i), pos.getZ(i));
      x.fill();
    }
    const dot = (px, pz, r, fill, stroke = '#231a33') => { x.beginPath(); x.arc(px, pz, r, 0, Math.PI * 2); x.fillStyle = fill; x.fill(); x.lineWidth = 0.25; x.strokeStyle = stroke; x.stroke(); };
    for (const st of g.world.stones) if (!st.taken) dot(st.x, st.z, 0.3, '#bfe6ff');
    for (const l of g.world.loot) if (!l.taken) dot(l.x, l.z, 0.42, '#7ad7ff');
    for (const f of g.world.pans) if (!f.taken) dot(f.x, f.z, 0.42, '#ffd23c');
    const tp = g.world.targetPos, ex = g.world.exitPos;
    if (!p.carry) { x.fillStyle = '#ffc93c'; x.strokeStyle = '#231a33'; x.lineWidth = 0.3; x.fillRect(tp.x - 0.6, tp.z - 1.6, 1.2, 1.2); x.strokeRect(tp.x - 0.6, tp.z - 1.6, 1.2, 1.2); }
    dot(ex.x, ex.z, p.carry ? 0.9 + Math.sin(g.time * 6) * 0.2 : 0.6, '#3fbf6a');
    for (const gd of g.guards) dot(gd.x, gd.z, 0.45, gd.state === 'chase' ? '#e0444f' : gd.out ? '#9a9aa8' : gd.stripped ? '#ff7fa8' : '#4a7dff', '#fff');
    x.restore();
    // the thief in the middle, facing where they walk
    x.setTransform(dpr, 0, 0, dpr, 0, 0);
    x.save();
    x.translate(R, R);
    x.rotate(-(p.yaw - g.cam.yaw) + Math.PI);
    x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 5); x.lineTo(0, 2.5); x.lineTo(-5, 5); x.closePath();
    x.fillStyle = '#fff'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#231a33'; x.stroke();
    x.restore();
    // where the goal is, when it is off the radar
    const goal = p.carry ? ex : tp;
    const gx = goal.x - p.x, gz = goal.z - p.z;
    const rx = (a * gx + c * gz), ry = (b * gx + d * gz);
    const dist = Math.hypot(rx, ry);
    if (dist > R - 12) {
      const k = (R - 9) / dist;
      x.save(); x.translate(R + rx * k, R + ry * k); x.rotate(Math.atan2(ry, rx));
      x.beginPath(); x.moveTo(7, 0); x.lineTo(-4, -6); x.lineTo(-4, 6); x.closePath();
      x.fillStyle = p.carry ? '#3fbf6a' : '#ffc93c'; x.fill(); x.lineWidth = 2; x.strokeStyle = '#231a33'; x.stroke();
      x.restore();
    }
  }

  bubbles(g) {
    const box = $('#bubbles');
    const W = innerWidth, H = innerHeight;
    g.guards.forEach((gd, i) => {
      let b = this.bubbleEls[i];
      if (!b) { b = this.bubbleEls[i] = el('div', 'bubble', '<b></b><i></i>'); box.appendChild(b); }
      const kind = g.state === 'menu' || g.state === 'intro' ? null : gd.bubble.kind;
      if (!kind) { b.style.display = 'none'; b.dataset.kind = ''; return; }
      gd.ch.headWorld(v);
      v.y += 0.5;
      v.project(g.camera);
      let sx = (v.x + 1) / 2 * W, sy = (1 - v.y) / 2 * H;
      // behind the camera or off screen: pin it to the edge so you know where the danger is
      const off = v.z > 1 || sx < 30 || sx > W - 30 || sy < 60 || sy > H - 20;
      if (v.z > 1) { sx = W - sx; sy = H - 40; }
      b.classList.toggle('edge', off);
      sx = Math.max(30, Math.min(W - 30, sx)); sy = Math.max(70, Math.min(H - 20, sy));
      b.style.display = 'grid';
      b.style.left = `${sx}px`;
      b.style.top = `${sy}px`;
      if (b.dataset.kind !== kind) {
        b.dataset.kind = kind;
        b.className = `bubble ${kind}${off ? ' edge' : ''}`;
        b.firstChild.textContent = kind === 'alert' ? '!' : kind === 'ko' ? 'z' : kind === 'mad' ? '!?' : '?';
      }
      if (kind === 'sus' || kind === 'ko') b.lastChild.style.height = `${Math.round(gd.bubble.fill * 100)}%`;
    });
  }
  clearBubbles() { this.bubbleEls.forEach(b => b.remove()); this.bubbleEls = []; }

  setHint(html) {
    if (this.last.hint === html) return;
    this.last.hint = html;
    const h = $('#hint');
    h.classList.toggle('hidden', !html);
    if (html) h.innerHTML = html;
  }

  hints(g) {
    if (g.state !== 'play') { this.setHint(null); return; }
    const dt = 1 / 60;
    if (this.flashT > 0) { this.flashT -= dt; return this.setHint(null); }
    // desktop: until the mouse is captured, say how (after a pause too)
    if (!isTouch && !document.pointerLockElement && !this.app.noLock && this.app.game.state === 'play') return this.setHint('Click the game to look around with the mouse');
    if (this.toastHint) {
      this.toastT -= dt;
      if (this.toastT > 0) return this.setHint(this.toastHint);
      this.toastHint = null;
    }
    const p = g.player, lv = g.level, G = g.grid, F = g.flags;
    if (!this.moved) {
      if (p.moving) { this.moved = true; this.hintT = 0; }
      else if (lv.n === 1) return this.setHint(isTouch ? 'Left thumb: sneak\nDrag on the right: look around' : (document.pointerLockElement ? 'WASD: sneak · Shift: run · C: crouch\nMove the mouse: look around' : 'Click to look around with the mouse\nWASD: sneak · Shift: run'));
    }
    const near = (chs, d = 1.3) => [[d, 0], [-d, 0], [0, d], [0, -d], [0, 0]].some(([dx, dz]) => chs.includes(G.tileAt(p.x + dx, p.z + dz)));
    // what the action key does right here
    const t = g.actionTarget();
    if (t) {
      if (t.kind === 'bonk') return this.setHint(`${K('E', 'BONK')}: knock him out with the pan!`);
      if (t.kind === 'uniform') return this.setHint(`${K('Hold E', 'Hold TAKE')}: put on his uniform`);
      if (t.kind === 'steal') return this.setHint(isTouch ? 'Hold STEAL to grab the painting' : 'Hold E to grab the painting');
      if (t.kind === 'jewel' && (g.lootTaken < 2 || lv.n === 1)) return this.setHint(`${K('Hold E', 'Hold OPEN')}: open the case`);
    }
    if (p.hang) return this.setHint(g.world.laserAt(p.x, p.z, true) ? 'Lasers below! Move along the pipe' : `Move along the pipe · ${K('Space', 'DROP')}: let go`);
    if (g.inVent()) return this.setHint('Crawling through the vent…');
    if (p.spot >= 0 && !g.hidden) {
      const pose = poseLabel(g.world.spots[p.spot].pose).toUpperCase();
      return this.setHint(isTouch ? `Tap ${pose} to become a statue` : `Press ${g.level.poses.indexOf(g.world.spots[p.spot].pose) + 1} (${pose}) to become a statue`);
    }
    if (g.hidden) return this.setHint('You are a statue. Don’t move!');
    if (PIPE_TILES.includes(G.tileAt(p.x, p.z)) && !p.carry && !F.hung) return this.setHint(`${K('Space', 'JUMP')}: grab the pipe`);
    if (near('V') && !p.crouch && !F.crawled) return this.setHint(`${K('C', 'CROUCH')}: crouch to crawl through the vent`);
    if (near('r', 1.1) && (F.jumps || 0) < 3) return this.setHint(`${K('Space', 'JUMP')}: hop over the rope`);
    if (near('hx', 1.4) && !p.crouch && (F.crouched || 0) < 2 && !p.carry) return this.setHint(`${K('C', 'CROUCH')}: hide behind it`);
    if (p.carry) return this.setHint(null);
    if (lv.n <= 2 && !F.thrown && p.stones > 0) {
      const nearG = g.guards.some(gd => Math.hypot(gd.x - p.x, gd.z - p.z) < 10);
      if (nearG) return this.setHint(isTouch ? 'Hold the stone button, aim, let go:\nthe noise pulls guards away' : 'Hold the left mouse button (or T), aim, let go:\nthe noise pulls guards away');
    }
    this.setHint(null);
  }

  // ---- modals --------------------------------------------------------------
  results(level, res, onCollect, onDouble, onReplay) {
    const art = drawMasterpiece(level.target.id, 160, 200);
    const total = res.reward + res.coins;
    const starRow = [0, 1, 2].map(i => `<span>${icon('round-star', i < res.stars ? 'on' : '')}</span>`).join('');
    const m = Kit.modal({
      title: `${icon('trophy')} Stolen!`, dismissable: false, cls: 'results',
      body: `<div class="res-art"><div class="art-slot"></div><div class="res-lines">
          <p style="margin:0 0 4px">You got away with <b>“${level.target.name}”</b> in ${res.time.toFixed(0)}s.</p>
          <div class="stars">${starRow}</div>
          <div><span>Masterpiece stolen</span><b>+${res.reward}</b></div>
          <div class="${res.allLoot ? '' : 'miss'}"><span>Jewels ${res.loot} / ${res.lootTotal}</span><b>+${res.coins}${res.allLoot ? ` ${icon('round-star')}` : ''}</b></div>
          <div class="${res.ghost ? '' : 'miss'}"><span>${res.ghost ? 'Ghost: never chased' : 'You were chased'}</span><b>${res.ghost ? icon('round-star') : '–'}</b></div>
        </div></div>
        <div class="total">${icon('two-coins')} ${total}</div>`,
      buttons: [
        { label: `${icon('film-strip')} Collect ×2`, cls: 'ad', onClick: () => { onDouble(total); return false; } },
        { label: `Collect ${icon('play-button')}`, cls: 'ok', onClick: () => onCollect(total) },
      ],
    });
    m.querySelector('.art-slot').appendChild(art);
    m.querySelectorAll('.stars .ico.on').forEach((s, i) => { s.style.animationDelay = `${0.15 + i * 0.18}s`; setTimeout(() => this.app.audio.play('star'), 150 + i * 180); });
    const replay = el('button', 'kit-btn ghost small', `${icon('cycle')} Replay`);
    replay.style.marginTop = '8px';
    replay.addEventListener('click', () => { Kit.closeModal(); onReplay(); });
    m.appendChild(replay);
    return m;
  }

  busted(reason, canRevive, onRetry, onRevive, onMenu) {
    const [quote, tip] = BUSTED[reason] || BUSTED.caught;
    const buttons = [];
    if (canRevive) buttons.push({ label: `${icon('film-strip')} Second chance`, cls: 'ad', onClick: () => { onRevive(); return false; } });
    buttons.push({ label: `${icon('cycle')} Try again`, cls: 'ok', onClick: onRetry });
    const m = Kit.modal({
      title: `${icon('siren')} BUSTED!`, dismissable: false,
      body: `<p class="busted-quote">${quote}</p><p class="busted-tip">${tip}</p>`,
      buttons,
    });
    const menu = el('button', 'kit-btn ghost small', `${icon('return-arrow')} Menu`);
    menu.style.marginTop = '8px';
    menu.addEventListener('click', () => { Kit.closeModal(); onMenu(); });
    m.appendChild(menu);
  }

  intro(n, onGo) {
    const it = INTROS[n];
    const keys = isTouch
      ? '<b>Left thumb</b> sneak · <b>drag</b> look · <b>RUN</b> run · <b>stone</b> hold, aim, let go'
      : '<b>WASD</b> sneak · <b>Shift</b> run · <b>C</b> crouch · <b>Space</b> jump · <b>mouse</b> look (click first) · <b>hold left click</b> or <b>T</b> to aim a stone · <b>E</b> action · <b>1–4</b> poses';
    const teach = (it.teach || []).map(([key, touch, text]) => `<div class="teach"><kbd>${isTouch ? touch : key}</kbd><span>${text}</span></div>`).join('');
    Kit.modal({
      title: `${icon('info')} ${it.title}`, dismissable: false,
      body: `<div class="intro-card"><span class="big-ico">${icon(it.icon || 'domino-mask')}</span><p>${it.text}</p></div>${teach ? `<div class="teach-list"><h4>New this level</h4>${teach}</div>` : ''}${n <= 1 ? `<p class="keys">${keys}</p>` : ''}`,
      buttons: [{ label: `Let’s go ${icon('play-button')}`, cls: 'ok', onClick: onGo }],
    });
  }

  levels(save, onPick) {
    const body = el('div', 'levels');
    WINGS.forEach(w => {
      let stars = 0;
      for (let n = w.from; n <= w.to; n++) stars += save.stars[n] || 0;
      const sec = el('div', 'wing', `<h3>${w.name}<small>${stars} / ${(w.to - w.from + 1) * 3} ${icon('round-star')}</small></h3>`);
      const grid = el('div', 'lv-grid');
      for (let n = w.from; n <= w.to; n++) {
        const locked = n > save.unlocked;
        const s = save.stars[n] || 0;
        const b = el('button', `lv${locked ? ' locked' : ''}${n === Math.min(save.unlocked, LEVEL_COUNT) ? ' current' : ''}`,
          locked ? icon('padlock') : `${n}<small>${[0, 1, 2].map(i => icon('round-star', i < s ? '' : 'off')).join('')}</small>`);
        if (!locked) b.addEventListener('click', () => { Kit.closeModal(); onPick(n); });
        grid.appendChild(b);
      }
      sec.appendChild(grid);
      body.appendChild(sec);
    });
    const m = Kit.modal({ title: `${icon('greek-temple')} Levels`, body: '', cls: 'wide' });
    m.querySelector('.kit-modal-body').appendChild(body);
  }

  shop(save, onBuy) {
    const render = m => {
      const grid = m.querySelector('.shop-grid');
      grid.innerHTML = '';
      OUTFITS.forEach(o => {
        const owned = save.owned.includes(o.id), on = save.outfit === o.id;
        const c = el('button', `outfit${on ? ' on' : ''}${owned ? '' : ' locked'}`,
          `<img src="${this.app.icons.outfitURL[o.id]}" alt=""><b>${o.name}</b><small>${on ? `${icon('check-mark')} Wearing` : owned ? 'Wear' : `${icon('two-coins')} ${Fmt.num(o.price)}`}</small>`);
        c.addEventListener('click', () => { if (onBuy(o, c)) render(m); });
        grid.appendChild(c);
      });
      m.querySelector('.wallet b').textContent = Fmt.num(save.coins);
    };
    const m = Kit.modal({
      title: `${icon('domino-mask')} Disguises`, cls: 'wide',
      body: `<p style="margin:0 0 10px">A thief needs a good disguise. <span class="wallet">${icon('two-coins')}<b></b></span></p><div class="shop-grid"></div>`,
    });
    render(m);
  }

  settings(save, { onToggle, extra = [] }) {
    const row = (label, key) => `<div class="set-row"><span>${label}</span><button class="kit-btn small ${save[key] ? 'ok' : 'ghost'}" data-k="${key}">${save[key] ? 'On' : 'Off'}</button></div>`;
    const m = Kit.modal({
      title: `${icon('cog')} Settings`,
      body: `<div class="settings-list">${row('Sound effects', 'sound')}${row('Music', 'music')}</div>
        <p class="credits">Fonts: Fredoka and Lilita One (SIL Open Font License). Icons: game-icons.net by Lorc, Delapouite and contributors (CC BY 3.0). 3D: three.js (MIT).</p>`,
      buttons: extra,
    });
    m.querySelectorAll('[data-k]').forEach(b => b.addEventListener('click', () => {
      const k = b.dataset.k;
      onToggle(k);
      b.className = `kit-btn small ${save[k] ? 'ok' : 'ghost'}`;
      b.textContent = save[k] ? 'On' : 'Off';
    }));
  }
}
