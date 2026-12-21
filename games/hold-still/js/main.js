/*
 * Hold Still! – boot, saves and the flow between the menu, levels and results.
 */
import * as THREE from './vendor/three.min.js';
import { Mannequin, OUTFITS, STATUE_POSES, POSES, INK } from './rig.js';
import { Game } from './game.js';
import { makeLevel, LEVEL_COUNT, INTROS } from './levels.js';
import { UI } from './ui.js';
import { audio } from './audio.js';

const SAVE_KEY = 'hold-still-save-v1';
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
  // silhouettes: a marble statue drawn flat in ink
  const sil = {}, silURL = {};
  const statue = new Mannequin('statue');
  scene.add(statue.root);
  scene.overrideMaterial = new THREE.MeshBasicMaterial({ color: INK });
  for (const p of STATUE_POSES) {
    statue.setPose(p, true);
    sil[p] = grab();
    silURL[p] = sil[p].toDataURL();
  }
  scene.remove(statue.root);
  scene.overrideMaterial = null;
  // outfit portraits
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a70, 1.8));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(3, 6, 8); scene.add(sun);
  const outfitURL = {};
  for (const o of OUTFITS) {
    const m = new Mannequin('thief', o);
    m.setPose('hips', true);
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
const holds = new Set();
function syncHold() { if (app.game) app.game.setHold(holds.size > 0 && !Kit.modalOpen && !app.paused); }
canvas.addEventListener('pointerdown', e => { holds.add(e.pointerId); syncHold(); });
addEventListener('pointerup', e => { holds.delete(e.pointerId); syncHold(); });
addEventListener('pointercancel', e => { holds.delete(e.pointerId); syncHold(); });
document.getElementById('banner').addEventListener('pointerdown', () => app.game && app.game.start());
addEventListener('keydown', e => {
  if (e.repeat || Kit.modalOpen) return;
  if (['Space', 'ArrowUp', 'KeyW'].includes(e.code)) { e.preventDefault(); holds.add(e.code); syncHold(); }
  const k = parseInt(e.key, 10);
  if (k >= 1 && k <= 5 && app.level && app.level.poses[k - 1]) app.game.pose(app.level.poses[k - 1]);
  if (e.code === 'Escape' && app.game && app.game.state === 'play') pause();
});
addEventListener('keyup', e => { if (holds.delete(e.code)) syncHold(); });
addEventListener('blur', () => { holds.clear(); syncHold(); });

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
  audio.music.stop();
  const go = () => {
    app.level = makeLevel(n);
    app.game.load(app.level, app.save.outfit);
    app.game.resize(innerWidth, innerHeight);
    app.ui.setupLevel(app.level);
    app.save.plays++;
  };
  if (INTROS[n] && !app.save.seen[n] && !skipIntro) {
    app.save.seen[n] = 1;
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
  if (!app.game || app.game.state !== 'play') return;
  app.paused = true;
  holds.clear(); syncHold();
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
    if (!Kit.modalOpen) { clearInterval(watch); if (app.game.state === 'play') { app.paused = false; audio.music.resume(); } }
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
    app.icons = renderIcons();
    app.ui = new UI(app);
    app.game = new Game({ renderer, ui: app.ui, audio, silhouettes: app.icons.sil });
    toMenu();
    app.game.update(0.016);
    app.game.render();
  },
  frame(dt) {
    if (!app.game) return;
    if (!app.paused) app.game.update(dt);
    app.game.render();
  },
  save: () => app.save,
});

export { app };
