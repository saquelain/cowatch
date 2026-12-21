/*
 * Everything on screen that is not 3D: HUD, pose buttons, guard bubbles, tutorial hints,
 * and the modals (results, busted, levels, disguises, settings).
 */
import * as THREE from './vendor/three.min.js';
import { POSES, OUTFITS } from './rig.js';
import { drawMasterpiece } from './art.js';
import { WINGS, LEVEL_COUNT, INTROS } from './levels.js';

const $ = s => document.querySelector(s);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const fillIcons = root => root.querySelectorAll('[data-icon]').forEach(e => { if (!e.firstChild) e.innerHTML = icon(e.dataset.icon); });
const v = new THREE.Vector3();
const isTouch = matchMedia('(pointer: coarse)').matches;

const BUSTED = {
  moving: ['“Did that statue just… MOVE?”', 'Never move while someone is looking. Let go before the guard finishes turning.'],
  floor: ['“Since when do statues stand on the floor?”', 'Only stop on a pedestal. Wait on one until the guard looks away.'],
  wrong: ['“That is not what the sign says…”', 'Strike the pose shown on the pedestal’s sign, the one at the top of the screen.'],
  camera: ['“Camera 3 here. One of the statues is… walking?”', 'Cameras only see movement. Let go and freeze while the red beam passes over you.'],
  nopose: ['“A statue that just stands there? Suspicious.”', 'On a pedestal, tap the matching pose before the guard turns.'],
};

export class UI {
  constructor(app) {
    this.app = app;
    this.game = null;
    this.bubbleEls = [];
    this.last = {};
    fillIcons(document);
  }

  // ---- level setup ---------------------------------------------------------
  setupLevel(level) {
    const box = $('#poses');
    box.innerHTML = '';
    this.poseBtns = {};
    level.poses.forEach((name, i) => {
      const b = el('button', 'pose-btn', `<kbd>${i + 1}</kbd><img src="${this.app.icons.silURL[name]}" alt=""><span>${POSES[name].label.replace(/^The /, '')}</span>`);
      b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.app.game.pose(name); });
      box.appendChild(b);
      this.poseBtns[name] = b;
    });
    $('#lvl-chip').textContent = `Level ${level.n}`;
    $('#coin-count').textContent = '0';
    $('#banner-sub').textContent = `Level ${level.n} · ${level.wing}`;
    $('#banner-title').textContent = `Steal “${level.target.name}”`;
    $('#banner').classList.remove('hidden');
    $('#hud').classList.add('hidden');
    $('#menu').classList.add('hidden');
    this.last = {};
    this.hintTimer = 0;
    this.moved = false;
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
  onWin() { $('#watched').style.opacity = 0; this.setHint(null); $('#sus').classList.add('hidden'); $('#hud').classList.add('ending'); }
  showBusted(reason) { this.app.busted(reason); }
  showWin(res) { this.app.won(res); }
  coinPop(pos) { this.floatText(pos, '+5'); }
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
    // progress
    const f = Math.max(0, Math.min(1, (2.2 - p.z) / (2.2 - g.world.stealZ)));
    const fp = Math.round(f * 200) / 2;
    if (L.prog !== fp) { L.prog = fp; $('#prog-fill').style.width = `${fp}%`; $('#prog-thief').style.left = `${fp}%`; }
    if (L.coins !== g.coins) { L.coins = g.coins; $('#coin-count').textContent = g.coins; }
    // the pedestal card
    const sp = g.state === 'play' ? g.upcomingSpot() : null;
    const on = sp && p.spot >= 0;
    const good = on && p.posing === sp.pose;
    const key = sp ? `${sp.pose}|${on}|${good}` : '';
    if (L.card !== key) {
      L.card = key;
      const card = $('#spot-card');
      card.classList.toggle('hidden', !sp);
      if (sp) {
        card.querySelector('img').src = this.app.icons.silURL[sp.pose];
        $('#spot-name').textContent = POSES[sp.pose].label;
        $('#spot-when').textContent = on ? 'Strike this pose' : 'Next pedestal';
        card.classList.toggle('on', on && !good);
        card.classList.toggle('good', !!good);
      }
    }
    // suspicion meter and the red "being watched" glow
    const sus = g.state === 'play' ? g.suspicion : 0;
    const showSus = sus > 0.02;
    if (L.showSus !== showSus) { L.showSus = showSus; $('#sus').classList.toggle('hidden', !showSus); }
    if (showSus) $('#sus .meter i').style.width = `${Math.min(100, sus * 100)}%`;
    const watched = g.state === 'play' && g.watchers.length > 0;
    if (L.watched !== watched) { L.watched = watched; $('#watched').style.opacity = watched ? 1 : 0; }
    this.bubbles(g);
    this.hints(g);
  }

  bubbles(g) {
    const box = $('#bubbles');
    g.guards.forEach((gd, i) => {
      let b = this.bubbleEls[i];
      if (!b) { b = this.bubbleEls[i] = el('div', 'bubble'); box.appendChild(b); }
      const kind = g.state === 'menu' || g.state === 'intro' ? null : gd.bubble.kind;
      if (!kind) { b.style.display = 'none'; b.dataset.kind = ''; return; }
      gd.ch.headWorld(v);
      v.project(g.camera);
      if (v.z > 1) { b.style.display = 'none'; return; }
      b.style.display = 'grid';
      b.style.left = `${(v.x + 1) / 2 * innerWidth}px`;
      b.style.top = `${(1 - v.y) / 2 * innerHeight}px`;
      if (b.dataset.kind !== kind) {
        b.dataset.kind = kind;
        b.className = `bubble ${kind}`;
        b.innerHTML = kind === 'warn' ? '!' : kind === 'alert' ? '!!' : kind === 'huh' ? '?' : icon('eye-target');
      }
    });
  }
  clearBubbles() { this.bubbleEls.forEach(b => b.remove()); this.bubbleEls = []; }

  setHint(html, glowPose = null) {
    if (this.last.hint !== html) {
      this.last.hint = html;
      const h = $('#hint');
      h.classList.toggle('hidden', !html);
      if (html) h.innerHTML = html;
    }
    if (this.last.glow !== glowPose) {
      this.last.glow = glowPose;
      for (const k in this.poseBtns) this.poseBtns[k].classList.toggle('glow', k === glowPose);
    }
  }

  hints(g) {
    if (g.state !== 'play') { this.setHint(null); return; }
    const p = g.player, lv = g.level;
    const hold = isTouch ? `${icon('hand')} Hold anywhere to sneak` : `${icon('hand')} Hold the mouse or Space to sneak`;
    if (p.moving) this.moved = true;
    if (lv.tutorial) {
      const guard = g.guards[0];
      const sp = g.upcomingSpot();
      const s = g.tutorialStep;
      if (s === 0) return this.setHint(hold);
      if (s === 1) return this.setHint(sp && sp.z < p.z ? 'Let go on the pedestal' : hold);
      if (s === 2) {
        if (guard.state === 'away') return this.setHint('Wait for it… the guard is about to turn!');
        const name = g.currentSpot() ? g.currentSpot().pose : sp && sp.pose;
        return this.setHint(`He’s turning!\nTap ${POSES[name].label.toUpperCase()}!`, name);
      }
      if (s === 3) return this.setHint('Hold still… don’t move!');
      if (s === 4) {
        this.hintTimer += 1 / 60;
        return this.setHint(this.hintTimer < 3.5 ? 'Nice! Sneak on while he’s not looking' : null);
      }
    }
    if (!this.moved && lv.n <= 2) return this.setHint(hold);
    // gentle reminder in the first levels: a guard is turning and you are not posed correctly
    const turning = g.guards.some(gd => gd.state === 'warn');
    const spot = g.currentSpot();
    if (lv.n <= 4 && turning && spot && p.posing !== spot.pose) return this.setHint(`Tap ${POSES[spot.pose].label.toUpperCase()}!`, spot.pose);
    if (lv.n <= 4 && turning && !spot) return this.setHint('Get to a pedestal!');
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
          <p style="margin:0 0 4px">You stole <b>“${level.target.name}”</b>.</p>
          <div class="stars">${starRow}</div>
          <div><span>Masterpiece stolen</span><b>+${res.reward}</b></div>
          <div class="${res.allCoins ? '' : 'miss'}"><span>${res.allCoins ? 'Every coin collected' : 'Coins collected'}</span><b>+${res.coins}</b></div>
          <div class="${res.fast ? '' : 'miss'}"><span>${res.fast ? 'Speedy thief' : 'Time'} (${res.time.toFixed(1)}s / ${res.par}s)</span><b>${res.fast ? icon('round-star') : '–'}</b></div>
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
    const [quote, tip] = BUSTED[reason] || BUSTED.moving;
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
    Kit.modal({
      title: `${icon('info')} ${it.title}`, dismissable: false,
      body: `<div class="intro-card"><span class="big-ico">${icon(n === 8 ? 'cctv-camera' : n === 5 || n === 7 ? 'police-badge' : 'domino-mask')}</span><p>${it.text}</p></div>`,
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
