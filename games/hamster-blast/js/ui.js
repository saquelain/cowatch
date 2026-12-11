'use strict';
/* HUD, menus (upgrades, missions, balls, settings) and the results screen. */
const UI = (() => {
  const { $, el, toast, modal, closeModal, shake } = Kit;
  const seedIcon = SEED_SVG;
  let hudT = 0;
  let lastRunSeeds = '';
  // icon tile colours for upgrades and missions
  const TINT = {
    power: '#6a7c99', bounce: '#ff8a3a', fuel: '#ff5a4a', wings: '#e0507a', aero: '#4fb0e0', magnet: '#9a6ad8', lucky: '#4fb34a',
    dist: '#4a6fd8', seeds: '#e0a020', height: '#8a6a4a', tramps: '#ff5a6e', rings: '#2ab8d8', bounces: '#ff8a3a',
    birds: '#4f9bff', air: '#7a6ad8', balloons: '#e0507a',
  };
  let freeSeedsReadyAt = 0;

  function init() {
    $('#btn-shop').addEventListener('click', openShop);
    $('#btn-missions').addEventListener('click', openMissions);
    $('#btn-skins').addEventListener('click', openSkins);
    $('#btn-settings').addEventListener('click', openSettings);
    $('#btn-super').addEventListener('click', superLaunch);
    $('#btn-sound').addEventListener('click', () => setSound(!Game.S.settings.sound));
    // keep taps on buttons from reaching the canvas
    ['#menu', '#hud-right', '#btn-super'].forEach(s => $(s).addEventListener('pointerdown', e => e.stopPropagation()));
    Kit.$$('[data-icon]').forEach(e => { e.innerHTML = icon(e.dataset.icon); });
    $('#hud-seed').innerHTML = seedIcon;
    updateSoundBtn();
    refresh();
  }

  // ---- HUD -----------------------------------------------------------------
  function refresh() {
    const S = Game.S;
    const R = Run.R;
    $('#seed-count').textContent = Fmt.num(S.seeds);
    $('#best').textContent = `${Fmt.num(S.best)} m`;
    const pre = R.state === 'aim' || R.state === 'power';
    $('#menu').classList.toggle('hidden', !pre);
    $('#btn-super').classList.toggle('hidden', !pre || R.state !== 'aim');
    $('#btn-super').classList.toggle('armed', R.superLaunch);
    $('#super-text').textContent = R.superLaunch ? 'Super ready!' : 'Super Launch';
    $('#hud-center').classList.toggle('hidden', R.state !== 'flight' && R.state !== 'done');
    $('#power-meter').classList.toggle('hidden', R.state !== 'power');

    const prompt = $('#prompt');
    if (R.state === 'aim') prompt.textContent = S.stats.runs === 0 ? 'Tap to stop the cannon at a good angle!' : 'Tap to aim!';
    else if (R.state === 'power') prompt.textContent = S.stats.runs === 0 ? 'Tap again when the power is high!' : 'Tap for power!';
    prompt.classList.toggle('hidden', !pre);

    $('#goal').classList.toggle('hidden', !pre);
    const g = GOALS[S.goals];
    $('#goal').innerHTML = g ? `${icon('checkered-flag')} Next goal <b>${Fmt.num(g.d)} m</b> · +${Fmt.num(g.reward)} ${seedIcon}` : `${icon('trophy')} All goals reached!`;

    const affordable = UPGRADES.some(u => Game.level(u.id) < u.max && S.seeds >= Game.upgCost(u.id));
    $('#btn-shop .badge').classList.toggle('on', affordable);
  }

  function hud(dt) {
    hudT += dt;
    const R = Run.R;
    if (R.state === 'power') $('#pm-needle').style.left = `${(R.power * 100).toFixed(1)}%`;
    if (hudT < 0.05) return;
    hudT = 0;
    if (R.state === 'flight' || R.state === 'done') {
      const b = R.ball;
      $('#dist').textContent = `${Math.floor(Math.max(0, R.maxX))} m`;
      const h = Math.max(0, b.y - Run.RADIUS - World.ground(b.x));
      $('#sub').textContent = `${Math.floor(h)} m high · ${Math.round(Math.hypot(b.vx, b.vy))} m/s`;
      const rs = `+${Fmt.num(Math.floor(R.seeds))}`;
      if (rs !== lastRunSeeds) { lastRunSeeds = rs; $('#run-seeds').innerHTML = `${seedIcon}${rs}`; }
      const showFuel = R.fuelMax > 0 && R.state === 'flight';
      $('#fuel').classList.toggle('hidden', !showFuel);
      if (showFuel) {
        $('#fuel i').style.width = `${(R.fuel / R.fuelMax) * 100}%`;
        $('#fuel').classList.toggle('active', R.boosting);
      }
      const hint = R.state === 'flight' && !Game.S.tips.boost && R.fuel > 0 && R.flightT > 0.6;
      $('#hold-hint').classList.toggle('hidden', !hint);
      if (R.boosting && !Game.S.tips.boost) Game.S.tips.boost = true;
    } else {
      $('#fuel').classList.add('hidden');
      $('#hold-hint').classList.add('hidden');
    }
  }

  function banner(html) {
    const b = $('#banner');
    b.innerHTML = html;
    b.classList.remove('show');
    void b.offsetWidth;
    b.classList.add('show');
  }

  // ---- sound ---------------------------------------------------------------
  const soundLabel = () => (Game.S.settings.sound ? `${icon('sound-on')} On` : `${icon('sound-off')} Off`);
  function setSound(v) {
    Game.S.settings.sound = !!v;
    Synth.setEnabled(!!v);
    updateSoundBtn();
    if (v) Synth.play('ui');
  }
  function updateSoundBtn() { $('#btn-sound').innerHTML = icon(Game.S.settings.sound ? 'sound-on' : 'sound-off'); }

  // ---- Super Launch (rewarded) ---------------------------------------------
  function superLaunch() {
    const R = Run.R;
    if (R.superLaunch || R.state !== 'aim' || Platform.adBusy) return;
    Synth.play('ui');
    Platform.rewarded().then(ok => {
      if (!ok) { toast(icon('film-strip'), 'No ad available right now', 'Try again in a moment.'); return; }
      R.superLaunch = true;
      Synth.play('perfect');
      toast(icon('cannon-shot'), 'Super Launch ready!', 'Your next launch is 50% stronger.', 'gold');
      refresh();
    });
  }

  // ---- shop ----------------------------------------------------------------
  function openShop() {
    Synth.play('ui');
    const m = modal({ title: `${icon('spanner')} Upgrades`, body: '<div class="shop-top"></div><div class="shop-grid"></div>', cls: 'wide', onClose: refresh });
    renderShop(m);
  }
  function renderShop(m) {
    const S = Game.S;
    const top = m.querySelector('.shop-top');
    const now = Date.now();
    const free = freeSeedsAmount();
    top.innerHTML = `<div class="wallet">${seedIcon} <b>${Fmt.num(S.seeds)}</b></div>
      <button class="kit-btn ad small free-seeds" ${now < freeSeedsReadyAt ? 'disabled' : ''}>${icon('film-strip')} +${Fmt.num(free)} ${seedIcon}${now < freeSeedsReadyAt ? ` (${Math.ceil((freeSeedsReadyAt - now) / 1000)}s)` : ''}</button>`;
    top.querySelector('.free-seeds').addEventListener('click', () => {
      if (Platform.adBusy || Date.now() < freeSeedsReadyAt) return;
      Platform.rewarded().then(ok => {
        if (!ok) { toast(icon('film-strip'), 'No ad available right now'); return; }
        S.seeds += free;
        freeSeedsReadyAt = Date.now() + 90 * 1000;
        Synth.play('coins');
        toast(seedIcon, `+${Fmt.num(free)} seeds`, 'Thanks for watching!', 'gold');
        Kit.save();
        if (Kit.modalOpen && m.querySelector('.shop-grid')) renderShop(m);
      });
    });

    const grid = m.querySelector('.shop-grid');
    grid.innerHTML = '';
    UPGRADES.forEach(u => {
      const lvl = Game.level(u.id);
      const maxed = lvl >= u.max;
      const cost = maxed ? 0 : Game.upgCost(u.id);
      const can = !maxed && S.seeds >= cost;
      const card = el('div', `shop-card${maxed ? ' maxed' : ''}`, `
        <div class="sc-icon" style="--c:${TINT[u.id]}">${icon(u.icon)}</div>
        <div class="sc-main">
          <div class="sc-top"><b>${u.name}</b><span class="sc-lvl">Lv ${lvl}/${u.max}</span></div>
          <div class="sc-desc">${u.desc}</div>
          <div class="sc-pips">${'<i class="on"></i>'.repeat(Math.min(lvl, 25))}${'<i></i>'.repeat(Math.max(0, Math.min(u.max, 25) - lvl))}</div>
          <div class="sc-val">${u.show(u.value(lvl))}${maxed ? '' : ` → <b>${u.show(u.value(lvl + 1))}</b>`}</div>
        </div>
        <button class="sc-buy ${can ? 'ok' : ''}" ${maxed ? 'disabled' : ''}>${maxed ? 'MAX' : `${seedIcon}${Fmt.num(cost)}`}</button>`);
      const btn = card.querySelector('.sc-buy');
      btn.addEventListener('click', () => {
        if (Game.buyUpgrade(u.id)) {
          Synth.play('buy');
          renderShop(m);
        } else {
          Synth.play('error');
          shake(btn);
        }
      });
      grid.appendChild(card);
    });
  }
  function freeSeedsAmount() {
    const S = Game.S;
    return Math.max(50, Math.round((30 + S.best * 0.35) / 10) * 10);
  }

  // ---- missions ------------------------------------------------------------
  function openMissions() {
    Synth.play('ui');
    const S = Game.S;
    const rows = S.missions.active.map(id => {
      const lvl = S.missions.levels[id] || 0;
      const m = MISSION[id];
      return `<div class="mission-row"><div class="mi-icon" style="background:${TINT[id]}">${icon(m.icon)}</div>
        <div class="mi-main"><b>${m.text(missionTarget(id, lvl))}</b><small>Level ${lvl + 1} · all in one launch</small></div>
        <div class="mi-reward">+${Fmt.num(missionReward(lvl))} ${seedIcon}</div></div>`;
    }).join('');
    const done = Object.values(S.missions.levels).reduce((a, b) => a + b, 0);
    modal({
      title: `${icon('scroll-unfurled')} Missions`,
      body: `<p class="muted">Finish a mission during a launch to earn seeds. A new one takes its place.</p>${rows}
        <p class="muted small">Missions completed: <b>${done}</b></p>`,
      onClose: refresh,
    });
  }

  // ---- skins ---------------------------------------------------------------
  function openSkins() {
    Synth.play('ui');
    const m = modal({ title: `${icon('palette')} Hamster Balls`, body: '<div class="wallet"></div><div class="skin-grid"></div>', cls: 'wide', onClose: refresh });
    renderSkins(m);
  }
  function renderSkins(m) {
    const S = Game.S;
    m.querySelector('.wallet').innerHTML = `${seedIcon} <b>${Fmt.num(S.seeds)}</b>`;
    const grid = m.querySelector('.skin-grid');
    grid.innerHTML = '';
    SKINS.forEach(sk => {
      const owned = !!S.skins[sk.id];
      const on = S.skin === sk.id;
      const card = el('button', `skin-card${on ? ' on' : ''}${owned ? ' owned' : ''}`, `
        <canvas class="skin-prev"></canvas>
        <b>${sk.name}</b>
        <small>${on ? `${icon('check-mark')} Selected` : owned ? 'Tap to use' : `${icon('padlock')} ${seedIcon}${Fmt.num(sk.price)}`}</small>`);
      card.addEventListener('click', () => {
        if (owned) {
          S.skin = sk.id;
          Render.setSkin(sk);
          Synth.play('click');
        } else if (S.seeds >= sk.price) {
          S.seeds -= sk.price;
          S.skins[sk.id] = true;
          S.skin = sk.id;
          Render.setSkin(sk);
          Synth.play('buy');
          toast(icon('palette'), `${sk.name} unlocked!`);
          Kit.save();
        } else {
          Synth.play('error');
          shake(card);
          return;
        }
        renderSkins(m);
      });
      grid.appendChild(card);
      Render.drawBallPreview(card.querySelector('.skin-prev'), sk);
    });
  }

  // ---- settings ------------------------------------------------------------
  function openSettings() {
    Synth.play('ui');
    const st = Game.S.stats;
    const rows = [
      ['Best distance', `${Fmt.num(Game.S.best)} m`],
      ['Launches', Fmt.num(st.runs)],
      ['Total distance', `${Fmt.num(st.totalDist)} m`],
      ['Seeds earned', Fmt.num(st.totalSeeds)],
      ['Highest flight', `${Fmt.num(st.maxHeight)} m`],
      ['Bounces', Fmt.num(st.bounces)],
      ['Trampolines', Fmt.num(st.tramps)],
      ['Perfect launches', Fmt.num(st.perfects)],
    ].map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');
    modal({
      title: `${icon('cog')} Settings`,
      body: `<div class="set-row"><span>Sound</span><button class="kit-btn small ghost" id="set-sound">${soundLabel()}</button></div>
        <h3>Your stats</h3><div class="stats">${rows}</div>
        <button class="kit-btn danger small" id="set-reset">${icon('trash-can')} Reset all progress</button>
        <h3>Credits</h3>
        <p class="credits">Icons by Lorc, Delapouite &amp; contributors from game-icons.net, licensed CC BY 3.0.
        Fonts: Fredoka and Lilita One, SIL Open Font License 1.1.</p>`,
      onClose: refresh,
    });
    $('#set-sound').addEventListener('click', e => {
      setSound(!Game.S.settings.sound);
      e.currentTarget.innerHTML = soundLabel();
    });
    $('#set-reset').addEventListener('click', () => {
      modal({
        title: `${icon('trash-can')} Reset everything?`,
        body: '<p>All seeds, upgrades, balls and records will be deleted. This cannot be undone.</p>',
        buttons: [{ label: 'Cancel', cls: 'ghost' }, { label: 'Delete', cls: 'danger', onClick: () => { Game.resetAll(); toast(icon('trash-can'), 'Progress reset'); } }],
      });
    });
  }

  // ---- results -------------------------------------------------------------
  function results(r) {
    const best = r.newBest ? '<span class="new-best">NEW BEST!</span>' : '';
    const lines = [
      [`${icon('sunflower')} Seeds collected`, r.seeds],
      [`${icon('checkered-flag')} Distance bonus`, r.distBonus],
      ...r.goals.map(g => [`${icon('trophy')} Goal: ${Fmt.num(g.d)} m`, g.reward, true]),
      ...r.missions.map(m => [`${icon('scroll-unfurled')} ${m.text}`, m.reward, true]),
    ];
    const total = r.seeds + r.distBonus + r.extra;
    modal({
      title: r.newBest ? `${icon('trophy')} What a flight!` : 'Launch complete',
      dismissable: false,
      cls: 'results',
      body: `<div class="res-dist">${Fmt.num(r.dist)} m ${best}</div>
        <div class="res-sub">Highest point ${Fmt.num(r.height)} m · ${r.bounces} bounces</div>
        <div class="res-lines">${lines.map(([k, v, x]) => `<div class="res-line${x ? ' extra' : ''}"><span>${k}</span><b>+${Fmt.num(v)}</b></div>`).join('')}</div>
        <div class="res-total"><span>Total</span><b>${seedIcon}${Fmt.num(total)}</b></div>`,
      buttons: [
        { label: `Collect ${Fmt.num(total)}`, cls: 'ghost', onClick: () => Game.collect(r, false) },
        { label: `${icon('film-strip')} Collect ${Fmt.num(total + r.seeds + r.distBonus)}`, cls: 'ad', onClick: () => {
          Platform.rewarded().then(ok => {
            if (!ok) toast(icon('film-strip'), 'No ad available', 'You still got your normal seeds.');
            Game.collect(r, ok);
          });
        } },
      ],
    });
  }

  return { init, refresh, hud, banner, results, setSound, toast };
})();
