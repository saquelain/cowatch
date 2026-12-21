/*
 * Hold Still! – boot, saves and the flow between the menu, levels and results.
 */
import * as THREE from './three-shim.js';
import { Mannequin, OUTFITS, STATUE_POSES as MANNEQUIN_POSES, INK } from './rig.js';
import { loadThief, thiefReady, Thief, statueGeometry, STATUE_POSES } from './actor.js';
import { Game } from './game.js';
import { makeLevel, LEVEL_COUNT, INTROS } from './levels.js';
import { UI } from './ui.js';
import { audio } from './audio.js';

const SAVE_KEY = 'hold-still-save-v2';
const DEFAULTS = { unlocked: 1, stars: {}, coins: 0, outfit: 'classic', owned: ['classic'], sound: true, music: true, seen: {}, plays: 0 };

const app = { audio, icons: null, game: null, ui: null, save: null, level: null, paused: false, revived: false };
window.HoldStill = app; // handy for debugging in the console

// ---- renderer ------------------------------------------------------------------
const canvas = document.getElementById('cv');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
const mobile = matchMedia('(pointer: coarse)').matches;
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.6 : 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  if (app.game) app.game.resize(w, h);
}
addEventListener('resize', resize);

// ---- pose silhouettes and outfit portraits (rendered once at start) ---------------
function renderIcons() {
  const W = 192, H = 240;
  const rt = new THREE.WebGLRenderTarget(W, H);
  rt.texture.colorSpace = THREE.SRGBColorSpace;
  const cam = new THREE.OrthographicCamera(-1.15, 1.15, 1.44, -1.44, 0.1, 50);
  const ang = 0.38;
  cam.position.set(Math.sin(ang) * 10, 1.25, Math.cos(ang) * 10);
  cam.lookAt(0, 1.25, 0);
  const scene = new THREE.Scene();
  const pixels = new Uint8Array(W * H * 4);
  const grab = () => {
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(scene, cam);
    renderer.readRenderTargetPixels(rt, 0, 0, W, H, pixels);
    renderer.setRenderTarget(null);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    const img = ctx.createImageData(W, H);
    for (let y = 0; y < H; y++) img.data.set(pixels.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    ctx.putImageData(img, 0, 0);
    // crop to the figure and centre it, so every icon fills its frame
    let x0 = W, y0 = H, x1 = 0, y1 = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      if (img.data[(y * W + x) * 4 + 3] > 20) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    }
    if (x1 < x0) return c;
    const OW = 160, OH = 200, pad = 6;
    const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
    const sc = Math.min((OW - pad * 2) / bw, (OH - pad * 2) / bh);
    const out = document.createElement('canvas'); out.width = OW; out.height = OH;
    const oc = out.getContext('2d');
    oc.imageSmoothingQuality = 'high';
    oc.drawImage(c, x0, y0, bw, bh, (OW - bw * sc) / 2, (OH - bh * sc) / 2, bw * sc, bh * sc);
    return out;
  };
  // silhouettes: the statue drawn flat in ink
  const sil = {}, silURL = {};
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: INK });
  if (thiefReady()) {
    const statue = new THREE.Mesh();
    statue.rotation.y = ang; // face the icon camera: arms read best from the front
    scene.add(statue);
    for (const p of STATUE_POSES) {
      statue.geometry = statueGeometry(p);
      sil[p] = grab();
      silURL[p] = sil[p].toDataURL();
    }
    scene.remove(statue);
  } else {
    const statue = new Mannequin('statue');
    scene.add(statue.root);
    for (const p of [...MANNEQUIN_POSES, ...STATUE_POSES]) {
      statue.setPose(p, true);
      sil[p] = grab();
      silURL[p] = sil[p].toDataURL();
    }
    scene.remove(statue.root);
  }
  scene.overrideMaterial = null;
  // outfit portraits
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a70, 1.8));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 6, 8); scene.add(sun);
  const outfitURL = {};
  for (const o of OUTFITS) {
    const m = thiefReady() ? new Thief(o) : new Mannequin('thief', o);
    m.setPose(thiefReady() ? 'boss' : 'hips', true);
    m.root.scale.setScalar(0.95);
    scene.add(m.root);
    outfitURL[o.id] = grab().toDataURL();
    scene.remove(m.root);
  }
  rt.dispose();
  renderer.setClearColor(0x000000, 1);
  return { sil, silURL, outfitURL };
}

// ---- input -----------------------------------------------------------------------
// Keyboard: WASD / arrows to sneak, Shift to run, C to crouch, Space to jump (and grab / drop
// pipes), the mouse to look, left click or T to aim and throw a stone, E or F for the action
// (steal, open a case, bonk, take a uniform), 1-4 for poses. Touch: a joystick for the left
// thumb, drag anywhere else to look, and buttons for run, crouch, jump, throw and the action.
const keys = new Set();
const stick = { id: null, x0: 0, y0: 0, x: 0, y: 0 };
const looks = new Map(); // pointerId -> last x, y
let runBtn = false;
const playing = () => app.game && app.game.state === 'play' && !app.paused && !Kit.modalOpen;

function syncInput() {
  const g = app.game;
  if (!g || app.bot) return; // app.bot: a test script drives g.input itself
  let x = 0, y = 0;
  if (playing()) {
    if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
    if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
    if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
    if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
    if (stick.id !== null) {
      const R = 46;
      const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy);
      const k = Math.min(1, d / R) / (d || 1);
      x += dx * k; y -= dy * k;
    }
  }
  const run = playing() && (keys.has('ShiftLeft') || keys.has('ShiftRight') || runBtn);
  g.input.x = Math.max(-1, Math.min(1, x)); g.input.y = Math.max(-1, Math.min(1, y)); g.input.run = run;
}
function showStick() {
  const base = document.getElementById('stick'), nub = base.firstElementChild;
  base.classList.toggle('on', stick.id !== null);
  if (stick.id === null) return;
  base.style.left = `${stick.x0}px`; base.style.top = `${stick.y0}px`;
  const dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy), k = Math.min(1, 46 / (d || 1));
  nub.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
}

// Mouse: the first click in the game captures the cursor (pointer lock), then plain mouse
// movement turns the camera and the left button aims and throws a stone. Esc frees the cursor
// and pauses. Where pointer lock is not allowed (some embeds), click-and-drag still works.
const locked = () => document.pointerLockElement === canvas;
function lockMouse() {
  if (locked() || !canvas.requestPointerLock) return;
  try { const r = canvas.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch (err) { /* not allowed here */ }
}
document.addEventListener('pointerlockerror', () => { app.noLock = true; });
document.addEventListener('pointerlockchange', () => {
  document.body.classList.toggle('mouse-locked', locked());
  if (locked()) app.everLocked = true;
  // the browser frees the cursor on Esc: treat that as pause
  if (!locked() && app.game && app.game.state === 'play' && !app.paused && !Kit.modalOpen) pause();
});
canvas.addEventListener('mousedown', e => {
  if (!locked() || e.button !== 0) return;
  if (playing()) app.game.aim(true);
});
addEventListener('mouseup', e => { if (locked() && e.button === 0 && app.game) app.game.aim(false); });
addEventListener('mousemove', e => {
  if (!locked() || !app.game) return;
  // some browsers report one huge jump right after locking: ignore it
  if (Math.abs(e.movementX) > 250 || Math.abs(e.movementY) > 250) return;
  if (app.game.state === 'play' || app.game.state === 'intro') app.game.rotateCam(-e.movementX * 0.0028, e.movementY * 0.0022);
});

canvas.addEventListener('pointerdown', e => {
  if (!app.game) return;
  if (app.game.state === 'intro') { app.game.start(); if (e.pointerType === 'mouse') lockMouse(); return; }
  if (e.pointerType === 'mouse') {
    if (locked()) return;
    if (app.game.state === 'play') lockMouse();
  }
  if (e.pointerType !== 'mouse' && e.clientX < innerWidth * 0.45 && stick.id === null) {
    Object.assign(stick, { id: e.pointerId, x0: e.clientX, y0: e.clientY, x: e.clientX, y: e.clientY });
    showStick();
  } else looks.set(e.pointerId, [e.clientX, e.clientY]);
  try { canvas.setPointerCapture?.(e.pointerId); } catch (err) { /* not while the mouse is locked */ }
  syncInput();
});
addEventListener('pointermove', e => {
  if (e.pointerId === stick.id) { stick.x = e.clientX; stick.y = e.clientY; showStick(); syncInput(); return; }
  const l = looks.get(e.pointerId);
  if (!l || !app.game || locked()) return;
  const dx = e.clientX - l[0], dy = e.clientY - l[1];
  l[0] = e.clientX; l[1] = e.clientY;
  const k = e.pointerType === 'mouse' ? 0.006 : 0.008;
  if (app.game.state === 'play' || app.game.state === 'intro') app.game.rotateCam(-dx * k, dy * k * 0.8);
});
function release(e) {
  if (e.pointerId === stick.id) { stick.id = null; showStick(); }
  looks.delete(e.pointerId);
  syncInput();
}
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
canvas.addEventListener('wheel', e => { e.preventDefault(); app.game && app.game.zoomCam(Math.sign(e.deltaY) * 0.08); }, { passive: false });
canvas.addEventListener('contextmenu', e => e.preventDefault());
document.getElementById('banner').addEventListener('pointerdown', () => app.game && app.game.start());

// on-screen buttons; a finger that starts on the throw button can also drag to aim
function holdButton(id, on, off, aimDrag = false) {
  const b = document.getElementById(id);
  b.addEventListener('pointerdown', e => {
    e.preventDefault(); e.stopPropagation();
    try { b.setPointerCapture?.(e.pointerId); } catch (err) { /* fine */ }
    b.classList.add('down');
    if (aimDrag) looks.set(e.pointerId, [e.clientX, e.clientY]);
    on();
    const up = ev => {
      if (ev.pointerId !== e.pointerId) return;
      b.classList.remove('down');
      looks.delete(e.pointerId);
      removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
      off();
    };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}
holdButton('btn-run', () => { runBtn = true; syncInput(); }, () => { runBtn = false; syncInput(); });
holdButton('btn-throw', () => playing() && app.game.aim(true), () => app.game && app.game.aim(false), true);
holdButton('btn-steal', () => playing() && app.game.action(true), () => app.game && app.game.action(false));
holdButton('btn-jump', () => playing() && app.game.jump(), () => {});
holdButton('btn-crouch', () => playing() && app.game.crouch(), () => {});

addEventListener('keydown', e => {
  if (Kit.modalOpen) return;
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
  if (e.repeat) return;
  keys.add(e.code);
  const g = app.game;
  if (g && g.state === 'intro' && ['Space', 'Enter', 'KeyW', 'ArrowUp'].includes(e.code)) g.start();
  else if (playing()) {
    if (e.code === 'KeyT') g.aim(true);
    if (e.code === 'Space') g.jump();
    if (e.code === 'KeyC' || e.code === 'ControlLeft' || e.code === 'ControlRight') g.crouch();
    if (e.code === 'KeyE' || e.code === 'KeyF') g.action(true);
    if (e.code === 'KeyQ') g.rotateCam(0.5, 0);
    const k = parseInt(e.key, 10);
    if (k >= 1 && k <= 5 && app.level && app.level.poses[k - 1]) g.pose(app.level.poses[k - 1]);
  }
  if ((e.code === 'Escape' || e.code === 'KeyP') && g && g.state === 'play') pause();
  syncInput();
});
addEventListener('keyup', e => {
  keys.delete(e.code);
  const g = app.game;
  if (g) {
    if (e.code === 'KeyT') g.aim(false);
    if (e.code === 'KeyE' || e.code === 'KeyF') g.action(false);
  }
  syncInput();
});
function releaseAll() {
  keys.clear(); looks.clear(); stick.id = null; runBtn = false; showStick();
  if (app.game) { app.game.action(false); app.game.aiming = false; }
  syncInput();
}
addEventListener('blur', releaseAll);

// ---- flow ----------------------------------------------------------------------------
function persist() { Kit.save(); }

function toMenu() {
  Kit.closeModal();
  app.paused = false;
  audio.music.stop();
  const n = Math.min(app.save.unlocked, LEVEL_COUNT);
  app.level = null;
  app.game.load(makeLevel(n), app.save.outfit, { menu: true });
  app.game.resize(innerWidth, innerHeight);
  app.ui.showMenu(app.save);
}

function startLevel(n, { skipIntro = false } = {}) {
  Kit.closeModal();
  app.paused = false;
  app.revived = false;
  releaseAll();
  audio.music.stop();
  const go = () => {
    app.level = makeLevel(n);
    app.game.load(app.level, app.save.outfit);
    app.game.resize(innerWidth, innerHeight);
    app.ui.setupLevel(app.level);
    app.save.plays++;
  };
  if (INTROS[n] && !(app.save.tips ||= {})[n] && !skipIntro) {
    app.save.tips[n] = 1; // (tips, not seen: the levels were rebuilt, so everyone sees the new briefings)
    persist();
    go();
    app.paused = true;
    app.ui.intro(n, () => { app.paused = false; });
  } else go();
}

app.startLevel = startLevel; // used by tests and the console

app.busted = reason => {
  app.ui.busted(reason, !app.revived,
    () => startLevel(app.level.n, { skipIntro: true }),
    async () => {
      const ok = await Platform.rewarded();
      if (!ok) { Kit.toast(icon('film-strip'), 'No ad right now', 'Try again in a moment.'); return; }
      Kit.closeModal();
      app.revived = true;
      app.game.revive();
    },
    toMenu);
};

app.won = res => {
  const L = app.level;
  const best = app.save.stars[L.n] || 0;
  app.save.stars[L.n] = Math.max(best, res.stars);
  app.save.unlocked = Math.max(app.save.unlocked, L.n + 1);
  persist();
  const next = async total => {
    app.save.coins += total;
    persist();
    if (L.n >= LEVEL_COUNT) {
      Kit.modal({ title: `${icon('crown')} Master Thief!`, body: '<p>You emptied the whole museum. The guards are still looking for you.</p>', buttons: [{ label: 'Menu', cls: 'ok', onClick: toMenu }] });
      return;
    }
    await Platform.midgame();
    startLevel(L.n + 1);
  };
  app.ui.results(L, res,
    total => next(total),
    async total => {
      const ok = await Platform.rewarded();
      if (!ok) { Kit.toast(icon('film-strip'), 'No ad right now', 'Your coins are still waiting.'); return; }
      Kit.closeModal();
      next(total * 2);
    },
    () => { app.save.coins += res.reward + res.coins; persist(); startLevel(L.n, { skipIntro: true }); });
  if (res.stars === 3) Platform.happytime();
};

function pause() {
  if (!app.game || app.game.state !== 'play' || app.paused) return;
  app.paused = true;
  releaseAll();
  audio.music.stop();
  app.ui.settings(app.save, {
    onToggle: toggleSetting,
    extra: [
      { label: `${icon('return-arrow')} Menu`, cls: 'ghost', onClick: toMenu },
      { label: `${icon('cycle')} Restart`, cls: 'ghost', onClick: () => startLevel(app.level.n, { skipIntro: true }) },
      { label: `${icon('play-button')} Resume`, cls: 'ok', onClick: () => {} },
    ],
  });
  // closing the modal any way resumes the game
  const back = document.getElementById('kit-modal-back');
  const watch = setInterval(() => {
    if (!Kit.modalOpen) { clearInterval(watch); if (app.game.state === 'play') { app.paused = false; audio.music.start(app.game.tension); } }
  }, 100);
  back.dataset.watch = watch;
}

function toggleSetting(k) {
  app.save[k] = !app.save[k];
  if (k === 'sound') Synth.setEnabled(app.save.sound);
  if (k === 'music') audio.music.setEnabled(app.save.music);
  persist();
}

function buy(outfit, card) {
  const s = app.save;
  if (s.owned.includes(outfit.id)) { s.outfit = outfit.id; }
  else if (s.coins >= outfit.price) { s.coins -= outfit.price; s.owned.push(outfit.id); s.outfit = outfit.id; audio.play('buy'); }
  else { Kit.shake(card); Kit.toast(icon('two-coins'), 'Not enough coins', `You need ${Fmt.num(outfit.price - s.coins)} more.`); return false; }
  persist();
  toMenuKeepModal();
  return true;
}
function toMenuKeepModal() {
  const n = Math.min(app.save.unlocked, LEVEL_COUNT);
  app.game.load(makeLevel(n), app.save.outfit, { menu: true });
  app.game.resize(innerWidth, innerHeight);
  app.ui.showMenu(app.save);
}

document.getElementById('btn-play').addEventListener('click', () => { audio.play('ui'); startLevel(Math.min(app.save.unlocked, LEVEL_COUNT)); });
document.getElementById('btn-levels').addEventListener('click', () => { audio.play('ui'); app.ui.levels(app.save, n => startLevel(n)); });
document.getElementById('btn-shop').addEventListener('click', () => { audio.play('ui'); app.ui.shop(app.save, buy); });
document.getElementById('btn-settings').addEventListener('click', () => { audio.play('ui'); app.ui.settings(app.save, { onToggle: toggleSetting }); });
document.getElementById('btn-pause').addEventListener('click', () => { audio.play('ui'); pause(); });

// ---- boot ----------------------------------------------------------------------------
Kit.boot({
  saveKey: SAVE_KEY,
  async init() {
    app.save = Kit.loadSave(SAVE_KEY, DEFAULTS);
    if (!app.save.owned.includes('classic')) app.save.owned.push('classic');
    Synth.setEnabled(app.save.sound);
    audio.music.setEnabled(app.save.music);
    // plaques use the display font, so wait for it before drawing them
    try { await Promise.all([document.fonts.load('30px "Lilita One"'), document.fonts.load('600 16px "Fredoka"')]); } catch (e) { /* fall back */ }
    resize();
    await loadThief(); // the Mixamo thief (falls back to the mannequin if it cannot load)
    app.icons = renderIcons();
    app.ui = new UI(app);
    app.game = new Game({ renderer, ui: app.ui, audio, silhouettes: app.icons.sil });
    toMenu();
    app.game.update(0.016);
    app.game.render();
  },
  frame(dt) {
    if (!app.game) return;
    syncInput();
    // give the cursor back for menus, results and the busted screen
    if (locked() && (app.game.state !== 'play' || Kit.modalOpen)) document.exitPointerLock();
    if (!app.paused) app.game.update(dt);
    app.game.render();
  },
  save: () => app.save,
});

export { app };
