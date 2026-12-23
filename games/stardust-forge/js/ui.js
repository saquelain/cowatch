'use strict';
/* DOM interface: HUD, panel tabs, modals and toasts. */
const UI = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  // Only touch the DOM when the markup changes, so buttons aren't rebuilt under a finger mid-tap.
  function setHTML(e, html) { if (e._html !== html) { e._html = html; e.innerHTML = html; } }

  let buyMode = 1;
  let tab = 'gens';
  const genRows = [];
  let upgKey = null, upcomingKey = null, boughtKey = null;
  const upgCards = new Map();
  const perkRows = [];
  const achTiles = [];
  let unseenAch = 0;
  let modalOpen = false;
  const D = DUST_SVG, DMI = DM_SVG;
  /** Text-only version of a description (for tooltips). */
  const plain = h => h.replace(/<svg class="ico cur"[\s\S]*?<\/svg>/g, '✦').replace(/<[^>]+>/g, '');

  // ======================================================================
  function init() {
    $$('#tabs button').forEach(b => b.addEventListener('click', () => { Sfx.play('ui'); switchTab(b.dataset.tab); }));
    $$('#buy-modes button').forEach(b => b.addEventListener('click', () => {
      buyMode = b.dataset.mode === 'max' ? 'max' : +b.dataset.mode;
      $$('#buy-modes button').forEach(x => x.classList.toggle('active', x === b));
      Sfx.play('ui');
      refresh();
    }));
    buildGens();
    buildPerks();
    buildAchievements();
    buildSettings();
    $('#btn-buy-all').addEventListener('click', buyAllUpgrades);
    $('#btn-nova').addEventListener('click', confirmSupernova);
    $('#btn-warp').addEventListener('click', warp);
    $('#btn-sound').addEventListener('click', () => setSound(!Game.S.settings.sound));
    $('#nova-chip').addEventListener('click', () => switchTab('cosmos'));
    $$('[data-icon]').forEach(e => { e.innerHTML = icon(e.dataset.icon); });
    $$('[data-cur]').forEach(e => { e.innerHTML = e.dataset.cur === 'dm' ? DMI : D; });
    updateSoundButton();
    refresh();
  }

  function switchTab(name) {
    tab = name;
    $$('#tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    $$('.tab').forEach(t => t.classList.toggle('active', t.id === `tab-${name}`));
    if (name === 'ach') unseenAch = 0;
    refresh();
  }

  // ======================================================================
  // Machines
  function buildGens() {
    const list = $('#gen-list');
    GENERATORS.forEach((g, i) => {
      const row = el('div', 'gen-row');
      row.style.setProperty('--c', g.color);
      row.innerHTML = `
        <div class="gen-icon"><span></span></div>
        <div class="gen-main">
          <div class="gen-top"><span class="gen-name"></span><span class="gen-owned">0</span></div>
          <div class="gen-desc"></div>
          <div class="gen-stats"></div>
          <div class="gen-ms"><div class="bar"><i></i></div><span class="ms-text"></span></div>
        </div>
        <button class="buy"><span class="buy-amt"></span><span class="buy-cost"></span></button>`;
      const btn = row.querySelector('.buy');
      btn.addEventListener('click', () => buyGen(i));
      list.appendChild(row);
      genRows.push({
        row, btn, state: null,
        icon: row.querySelector('.gen-icon span'), name: row.querySelector('.gen-name'),
        owned: row.querySelector('.gen-owned'), desc: row.querySelector('.gen-desc'),
        stats: row.querySelector('.gen-stats'), bar: row.querySelector('.gen-ms i'),
        ms: row.querySelector('.ms-text'), amt: row.querySelector('.buy-amt'), cost: row.querySelector('.buy-cost'),
      });
    });
  }

  function genBuyInfo(i) {
    const k = buyMode === 'max' ? Math.max(1, Game.maxAffordable(i)) : buyMode;
    const cost = Game.bulkCost(i, k);
    return { k, cost, ok: Game.S.dust >= cost * (1 - 1e-12) };
  }

  function buyGen(i) {
    const info = genBuyInfo(i);
    const r = info.ok ? Game.buyGen(i, info.k) : { ok: false };
    if (!r.ok) {
      Sfx.play('error');
      shake(genRows[i].btn);
      return;
    }
    Sfx.play('buy');
    FX.machineBought(i);
    if (r.milestone) {
      Sfx.play('milestone');
      toast(icon(GENERATORS[i].icon), `${Game.S.gens[i]} ${GENERATORS[i].name}s!`, 'Milestone reached: their output is doubled.');
    }
    refresh();
  }

  function renderGens() {
    const S = Game.S;
    const total = Game.dps();
    let mysteryShown = false;
    GENERATORS.forEach((g, i) => {
      const r = genRows[i];
      let state;
      if (Game.genVisible(i)) state = 'shown';
      else if (!mysteryShown) { state = 'mystery'; mysteryShown = true; }
      else state = 'hidden';

      if (state !== r.state) {
        r.state = state;
        r.row.classList.toggle('hidden', state === 'hidden');
        r.row.classList.toggle('mystery', state === 'mystery');
        setHTML(r.icon, icon(state === 'mystery' ? 'help' : g.icon));
        r.name.textContent = state === 'mystery' ? '???' : g.name;
        r.desc.textContent = state === 'mystery'
          ? `Buy a ${GENERATORS[i - 1].name} to discover this machine.`
          : g.desc;
      }
      if (state !== 'shown') return;

      const n = S.gens[i];
      r.owned.textContent = n > 0 ? Fmt.num(n) : '';
      const each = Game.genEach(i) * Game.boostMult('prod');
      const tot = Game.genTotal(i);
      setHTML(r.stats, n > 0
        ? `${D}${Fmt.num(each, 2)}/s each · <b>${Fmt.num(tot, 1)}/s</b> total <span class="muted">(${total > 0 ? Fmt.pct(tot / total) : '0%'})</span>`
        : `Each makes ${D}${Fmt.num(each, 2)}/s`);
      const ms = Game.milestoneInfo(n);
      if (ms.next) {
        r.bar.style.width = `${Math.min(100, ((n - ms.prev) / (ms.next - ms.prev)) * 100)}%`;
        r.ms.textContent = `Output ×2 at ${ms.next}`;
      } else {
        r.bar.style.width = '100%';
        r.ms.textContent = 'All milestones reached';
      }
      const info = genBuyInfo(i);
      r.amt.textContent = buyMode === 'max' ? `Max ×${info.k}` : `Buy ×${info.k}`;
      setHTML(r.cost, `${D}${Fmt.num(info.cost)}`);
      r.btn.classList.toggle('ok', info.ok);
      r.btn.classList.toggle('hint-glow', i === 0 && n === 0 && info.ok && S.stats.supernovas === 0);
    });
  }

  // ======================================================================
  // Upgrades
  function renderUpgrades() {
    const S = Game.S;
    const avail = Game.availableUpgrades();
    const key = avail.map(u => u.id).join(',');
    if (key !== upgKey) {
      upgKey = key;
      const box = $('#upg-list');
      box.innerHTML = '';
      upgCards.clear();
      if (!avail.length) box.appendChild(el('div', 'empty', 'No upgrades available yet. Keep forging!'));
      avail.forEach(u => {
        const c = el('button', `upg-card kind-${u.kind}`);
        c.innerHTML = `<div class="upg-icon">${icon(u.icon)}</div>
          <div class="upg-body"><div class="upg-name">${u.name}</div><div class="upg-desc">${u.desc}</div></div>
          <div class="upg-cost">${D}<b>${Fmt.num(u.cost)}</b></div>`;
        c.addEventListener('click', () => buyUpgrade(u.id, c));
        box.appendChild(c);
        upgCards.set(u.id, { c, u });
      });
    }
    upgCards.forEach(({ c, u }) => c.classList.toggle('ok', S.dust >= u.cost));
    $('#btn-buy-all').disabled = !avail.some(u => S.dust >= u.cost);

    const upcoming = Game.upcomingUpgrades(3);
    const uKey = upcoming.map(u => u.id).join(',');
    if (uKey !== upcomingKey) {
      upcomingKey = uKey;
      const box = $('#upg-upcoming');
      box.innerHTML = '';
      if (!upcoming.length) box.appendChild(el('div', 'empty', 'Buy machines to reveal more upgrades.'));
      upcoming.forEach(u => {
        box.appendChild(el('div', 'upg-card locked', `<div class="upg-icon">${icon('padlock')}</div>
          <div class="upg-body"><div class="upg-name">${u.name}</div><div class="upg-desc">${u.reqText}</div></div>
          <div class="upg-cost">${D}<b>${Fmt.num(u.cost)}</b></div>`));
      });
    }

    const bought = Object.keys(S.upg);
    const bKey = bought.join(',');
    if (bKey !== boughtKey) {
      boughtKey = bKey;
      $('#upg-bought-count').textContent = `(${bought.length})`;
      const grid = $('#upg-bought');
      grid.innerHTML = '';
      bought.forEach(id => {
        const u = UPG_BY_ID[id];
        if (!u) return;
        grid.appendChild(el('span', 'icon-chip', icon(u.icon))).title = `${u.name}: ${plain(u.desc)}`;
      });
    }
  }

  function buyUpgrade(id, card) {
    if (!Game.buyUpgrade(id)) {
      Sfx.play('error');
      if (card) shake(card);
      return;
    }
    Sfx.play('upgrade');
    FX.burst(FX.center.x, FX.center.y, 24, '#ffe08a', 240);
    refresh();
  }

  function buyAllUpgrades() {
    let n = 0;
    for (const u of Game.availableUpgrades()) {
      if (Game.S.dust >= u.cost && Game.buyUpgrade(u.id)) n++;
    }
    if (n) {
      Sfx.play('upgrade');
      FX.burst(FX.center.x, FX.center.y, 40, '#ffe08a', 280);
      toast(icon('upgrade'), `Bought ${n} upgrade${n > 1 ? 's' : ''}`);
    } else Sfx.play('error');
    refresh();
  }

  // ======================================================================
  // Cosmos (supernova + perks)
  function buildPerks() {
    const list = $('#perk-list');
    PERKS.filter(p => Platform.ads || !p.ad).forEach(p => {
      const row = el('div', 'perk-row');
      row.innerHTML = `<div class="perk-icon">${icon(p.icon)}</div>
        <div class="perk-main"><div class="perk-top"><b>${p.name}</b><span class="perk-lvl"></span></div>
        <div class="perk-desc">${p.desc}</div><div class="perk-eff"></div></div>
        <button class="buy dm-buy"><span class="buy-amt">Upgrade</span><span class="buy-cost"></span></button>`;
      const btn = row.querySelector('button');
      btn.addEventListener('click', () => {
        if (Game.buyPerk(p.id)) {
          Sfx.play('upgrade');
          toast(icon(p.icon), `${p.name} → level ${Game.perk(p.id)}`);
          refresh();
        } else {
          Sfx.play('error');
          shake(btn);
        }
      });
      list.appendChild(row);
      perkRows.push({ p, row, btn, lvl: row.querySelector('.perk-lvl'), eff: row.querySelector('.perk-eff'),
        cost: row.querySelector('.buy-cost'), amt: row.querySelector('.buy-amt') });
    });
  }

  function renderCosmos() {
    const S = Game.S;
    const pending = Game.pendingDM();
    $('#dm-total').textContent = Fmt.num(S.dmTotal);
    $('#dm-bonus').textContent = `+${Fmt.pct(S.dmTotal * Game.dmPer())}`;
    $('#dm-pending').textContent = `+${Fmt.num(pending)}`;
    $('#dm-avail').textContent = Fmt.num(Game.dmAvailable());
    setHTML($('#dm-next'), pending < 1
      ? `Earn ${D}<b>${Fmt.num(Game.dustForNextDM())}</b> this run to make your first Dark Matter (now ${D}${Fmt.num(S.runEarned)}).`
      : `Next ${DMI} at ${D}${Fmt.num(Game.dustForNextDM())} earned this run.`);
    const nb = $('#btn-nova');
    nb.disabled = pending < 1;
    setHTML(nb, pending < 1 ? 'Not ready yet' : `Go Supernova +${Fmt.num(pending)} ${DMI}`);

    const avail = Game.dmAvailable();
    perkRows.forEach(r => {
      const lvl = Game.perk(r.p.id);
      r.lvl.textContent = `Lv ${lvl}/${r.p.max}`;
      setHTML(r.eff, r.p.effect(lvl));
      if (lvl >= r.p.max) {
        r.amt.textContent = 'Maxed';
        setHTML(r.cost, icon('check-mark'));
        r.btn.classList.remove('ok');
        r.btn.disabled = true;
      } else {
        const c = Game.perkCost(r.p.id);
        r.amt.textContent = lvl ? 'Upgrade' : 'Unlock';
        setHTML(r.cost, `${DMI}${Fmt.num(c)}`);
        r.btn.disabled = false;
        r.btn.classList.toggle('ok', avail >= c);
      }
    });
  }

  function confirmSupernova() {
    const gain = Game.pendingDM();
    if (gain < 1) { Sfx.play('error'); return; }
    const S = Game.S;
    const newBonus = (S.dmTotal + gain) * Game.dmPer();
    modal({
      title: `${icon('bright-explosion')} Go Supernova?`,
      body: `<p>Your star will explode. You will <b>lose</b> your Stardust, machines and upgrades.</p>
        <p class="big-gain dm">+${Fmt.num(gain)} ${DMI} Dark Matter</p>
        <p>Production bonus: <b>+${Fmt.pct(S.dmTotal * Game.dmPer())}</b> → <b class="gold">+${Fmt.pct(newBonus)}</b></p>
        <p class="muted">Awards, perks and Dark Matter are kept forever.${Game.headStartDust() ? ` You'll start with ${D}${Fmt.num(Game.headStartDust())}.` : ''}</p>`,
      buttons: [
        { label: 'Not yet', cls: 'ghost' },
        { label: `${icon('bright-explosion')} Explode!`, cls: 'nova-btn', onClick: doSupernova },
      ],
    });
  }

  function doSupernova() {
    const gain = Game.supernova();
    if (!gain) return;
    Sfx.play('nova');
    FX.supernova();
    Platform.happytime();
    upgKey = upcomingKey = boughtKey = null;
    toast(icon('bright-explosion'), 'SUPERNOVA!', `+${Fmt.num(gain)} Dark Matter. Spend it on Dark Perks.`, 'dm');
    if (window.Main) window.Main.save();
    refresh();
    // A natural break: show an interstitial (rate-limited; only on CrazyGames).
    setTimeout(() => { Platform.midgame(); }, 1800);
  }

  // ======================================================================
  // Achievements
  function buildAchievements() {
    const grid = $('#ach-grid');
    ACHIEVEMENTS.forEach(a => {
      const t = el('div', 'ach', `<div class="ach-icon">${icon(a.icon)}</div><div class="ach-name">${a.name}</div><div class="ach-desc">${a.desc}</div>`);
      t.title = `${a.name}: ${plain(a.desc)}`;
      grid.appendChild(t);
      achTiles.push({ a, t });
    });
  }

  function renderAchievements() {
    const S = Game.S;
    // An award that needs an ad is only listed when ads are on, or when the player already has it.
    const listed = a => Platform.ads || !a.ad || !!S.ach[a.id];
    achTiles.forEach(({ a, t }) => { t.classList.toggle('got', !!S.ach[a.id]); t.classList.toggle('hidden', !listed(a)); });
    $('#ach-count').textContent = `${Game.achCount()} / ${ACHIEVEMENTS.filter(listed).length} · +${Game.achCount()}%`;
  }

  function achievementsUnlocked(list) {
    if (!list.length) return;
    Sfx.play('achieve');
    list.forEach(a => toast(icon(a.icon), `Award: ${a.name}`, `${a.desc} (+1% production)`, 'ach'));
    if (tab !== 'ach') unseenAch += list.length;
    if (list.length >= 1) Platform.happytime();
  }

  // ======================================================================
  // Stats
  function renderStats() {
    const S = Game.S;
    const rows = [
      ['Stardust this run', `${D}${Fmt.num(S.runEarned)}`],
      ['Stardust all time', `${D}${Fmt.num(S.totalEarned)}`],
      ['Production', `${D}${Fmt.num(Game.dps(), 1)} / sec`],
      ['Best production', `${D}${Fmt.num(S.stats.maxDps, 1)} / sec`],
      ['Tap power', `${D}${Fmt.num(Game.clickPower(), 1)}`],
      ['Star taps', Fmt.num(S.stats.clicks)],
      ['Stardust from taps', `${D}${Fmt.num(S.stats.tapDust)}`],
      ['Machines owned', Fmt.num(S.gens.reduce((a, b) => a + b, 0))],
      ['Upgrades bought (all time)', Fmt.num(S.stats.upgrades)],
      ['Comets caught', Fmt.num(S.stats.comets)],
      ['Supernovas', Fmt.num(S.stats.supernovas)],
      ['Best run', `${D}${Fmt.num(Math.max(S.stats.bestRun, S.runEarned))}`],
      ['Star stage', `${STAGES[Game.stageIndex()].name} (+${Game.stageIndex() * 10}%)`],
      ['Total multiplier', `×${Fmt.num(Game.globalMult(), 2)}`],
      ['This run', Fmt.time((Date.now() - S.stats.runStart) / 1000)],
      ['Time played', Fmt.time(S.stats.playTime)],
    ];
    $('#stats-list').innerHTML = rows.map(([k, v]) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`).join('');
  }

  // ======================================================================
  // Settings
  function buildSettings() {
    const box = $('#settings-list');
    const S = Game.S;
    const addToggle = (label, desc, options, get, set) => {
      const row = el('div', 'set-row', `<div><b>${label}</b><small>${desc}</small></div>`);
      const seg = el('div', 'seg');
      options.forEach(([val, text]) => {
        const b = el('button', '', text);
        b.dataset.val = String(val);
        b.addEventListener('click', () => {
          set(val);
          $$('button', seg).forEach(x => x.classList.toggle('active', x.dataset.val === String(get())));
          Sfx.play('ui');
          refresh();
        });
        seg.appendChild(b);
      });
      $$('button', seg).forEach(x => x.classList.toggle('active', x.dataset.val === String(get())));
      row.appendChild(seg);
      box.appendChild(row);
      return seg;
    };
    const soundSeg = addToggle('Sound', 'Tap, purchase and comet sounds', [[true, 'On'], [false, 'Off']],
      () => Game.S.settings.sound, v => setSound(v, true));
    soundSeg.id = 'sound-seg';
    addToggle('Numbers', 'How big numbers are written', [['short', '1.5M'], ['sci', '1.5e6']],
      () => Game.S.settings.notation, v => { Game.S.settings.notation = v; Fmt.setNotation(v); upgKey = upcomingKey = null; });
    addToggle('Effects', 'Lower this on slow devices', [['high', 'High'], ['low', 'Low']],
      () => Game.S.settings.fx, v => { Game.S.settings.fx = v; FX.setQuality(v); });

    const actions = el('div', 'set-actions');
    const mk = (label, cls, fn) => { const b = el('button', `btn ${cls}`, label); b.addEventListener('click', fn); actions.appendChild(b); };
    mk(`${icon('save')} Save now`, '', () => { if (window.Main) window.Main.save(); toast(icon('save'), 'Game saved'); });
    mk(`${icon('cloud-upload')} Export save`, '', exportSave);
    mk(`${icon('cloud-download')} Import save`, '', importSave);
    mk(`${icon('trash-can')} Reset everything`, 'danger', confirmReset);
    box.appendChild(actions);
    void S;
  }

  function setSound(v, fromSettings) {
    Game.S.settings.sound = !!v;
    Sfx.setEnabled(!!v);
    updateSoundButton();
    if (!fromSettings) {
      const seg = $('#sound-seg');
      if (seg) $$('button', seg).forEach(x => x.classList.toggle('active', x.dataset.val === String(!!v)));
    }
    if (v) Sfx.play('ui');
  }
  function updateSoundButton() { $('#btn-sound').innerHTML = icon(Game.S.settings.sound ? 'sound-on' : 'sound-off'); }

  function encodeSave(str) { return btoa(unescape(encodeURIComponent(str))); }
  function decodeSave(str) { return decodeURIComponent(escape(atob(str.trim()))); }

  function exportSave() {
    const code = encodeSave(Game.serialize());
    modal({
      title: `${icon('cloud-upload')} Export save`,
      body: `<p>Copy this code and keep it somewhere safe.</p><textarea id="save-code" readonly>${code}</textarea>`,
      buttons: [
        { label: 'Copy', onClick: () => {
          const ta = $('#save-code');
          ta.select();
          try { navigator.clipboard.writeText(code); } catch (e) { document.execCommand('copy'); }
          toast(icon('check-mark'), 'Save code copied');
          return false;
        } },
        { label: 'Close', cls: 'ghost' },
      ],
    });
  }

  function importSave() {
    modal({
      title: `${icon('cloud-download')} Import save`,
      body: '<p>Paste a save code. <b>This replaces your current progress.</b></p><textarea id="save-code" placeholder="Paste code here"></textarea>',
      buttons: [
        { label: 'Cancel', cls: 'ghost' },
        { label: 'Import', onClick: () => {
          try {
            const json = decodeSave($('#save-code').value);
            JSON.parse(json);
            Game.load(json);
            afterStateReplaced();
            toast(icon('cloud-download'), 'Save imported');
          } catch (e) {
            toast(icon('hazard-sign'), 'That code is not valid');
            return false;
          }
          return true;
        } },
      ],
    });
  }

  function confirmReset() {
    modal({
      title: `${icon('trash-can')} Reset everything?`,
      body: '<p>This deletes <b>all</b> progress: Stardust, Dark Matter, perks and awards. It cannot be undone.</p>',
      buttons: [
        { label: 'Cancel', cls: 'ghost' },
        { label: 'Delete my progress', cls: 'danger', onClick: () => {
          Game.resetAll();
          afterStateReplaced();
          toast(icon('trash-can'), 'Progress reset');
        } },
      ],
    });
  }

  function afterStateReplaced() {
    Fmt.setNotation(Game.S.settings.notation);
    FX.setQuality(Game.S.settings.fx);
    Sfx.setEnabled(Game.S.settings.sound);
    updateSoundButton();
    upgKey = upcomingKey = boughtKey = null;
    genRows.forEach(r => { r.state = null; });
    if (window.Main) { window.Main.resetStageTracking(); window.Main.save(); }
    refresh();
  }

  // ======================================================================
  // Rewarded ads
  function warp() {
    if (Platform.adBusy) return;
    Sfx.play('ui');
    Platform.rewarded().then(ok => {
      if (!ok) { toast(icon('film-strip'), 'No ad available right now', 'Please try again in a little while.'); return; }
      Game.addWarp();
      Sfx.play('evolve');
      toast(icon('rocket'), 'Warp Boost active!', `All production ×2 for ${Game.warpMinutes()} more minutes.`);
      refresh();
    });
  }

  function offlineModal(info) {
    if (info.amount <= 0) return;
    const capNote = info.capped ? `<p class="muted">Offline earnings are capped at ${Fmt.time(info.cap)}. Upgrade <b>Long Sleep</b> in Cosmos for more.</p>` : '';
    modal({
      title: `${icon('moon')} Welcome back!`,
      dismissable: false,
      body: `<p>You were away for <b>${Fmt.time(info.seconds)}</b>. Your machines kept forging at ${Math.round(info.eff * 100)}% speed:</p>
        <p class="big-gain gold">${D}${Fmt.num(info.amount)}</p>${capNote}`,
      buttons: [
        { label: 'Collect', cls: Platform.ads ? 'ghost' : '', onClick: () => { Game.addDust(info.amount); Sfx.play('buy'); refresh(); } },
        ...(Platform.ads ? [{ label: `${icon('film-strip')} Collect ×2`, cls: 'ad', onClick: () => {
          Platform.rewarded().then(ok => {
            Game.addDust(info.amount * (ok ? 2 : 1));
            Sfx.play(ok ? 'upgrade' : 'buy');
            if (!ok) toast(icon('film-strip'), 'No ad available', 'You still got your normal earnings.');
            refresh();
          });
        } }] : []),
      ],
    });
  }

  // ======================================================================
  // HUD
  function renderHud() {
    const S = Game.S;
    $('#dust').textContent = Fmt.num(S.dust);
    $('#dps').textContent = `${Fmt.num(Game.dps(), 1)} per second`;
    $('#click-power').textContent = Fmt.num(Game.clickPower(), 1);
    $('#stage-name').textContent = STAGES[Game.stageIndex()].name;

    const chips = Game.activeBoosts().map(b => `<span class="boost ${b.kind}">${icon(b.kind === 'click' ? 'lightning-storm' : 'flame')} ${b.label} ×${b.mult} · ${Fmt.clock(b.left)}</span>`);
    const wl = Game.warpLeft();
    if (wl > 0) chips.unshift(`<span class="boost warp">${icon('rocket')} Warp ×2 · ${Fmt.clock(wl)}</span>`);
    const html = chips.join('');
    const box = $('#boosts');
    if (box.innerHTML !== html) box.innerHTML = html;

    $('#warp-text').textContent = wl > 0 ? `Add ${Game.warpMinutes()} min of Warp` : `Warp Boost ×2 · ${Game.warpMinutes()} min`;
    $('#btn-warp').classList.toggle('hidden', !Platform.ads || S.totalEarned < 50 && S.stats.supernovas === 0);

    const pending = Game.pendingDM();
    $('#nova-chip').classList.toggle('hidden', pending < 1);
    setHTML($('#nova-chip-dm'), `+${Fmt.num(pending)} ${DMI}`);

    $('#tap-hint').classList.toggle('hidden', S.stats.clicks >= 5);

    // tab badges
    const affordable = Game.availableUpgrades().filter(u => S.dust >= u.cost).length;
    setBadge('upgrades', affordable ? String(affordable) : '');
    const perkReady = PERKS.some(p => (Platform.ads || !p.ad) && Game.perk(p.id) < p.max && Game.dmAvailable() >= Game.perkCost(p.id));
    setBadge('cosmos', pending >= 1 || perkReady ? '!' : '');
    setBadge('ach', unseenAch ? String(unseenAch) : '');
  }

  function setBadge(name, text) {
    const b = $(`#tabs button[data-tab="${name}"] .badge`);
    if (b.textContent !== text) b.textContent = text;
    b.classList.toggle('on', !!text);
  }

  // ======================================================================
  function refresh() {
    renderHud();
    if (tab === 'gens') renderGens();
    else if (tab === 'upgrades') renderUpgrades();
    else if (tab === 'cosmos') renderCosmos();
    else if (tab === 'ach') renderAchievements();
    else if (tab === 'stats') renderStats();
  }

  // ======================================================================
  // Toasts & modals
  function toast(icon, title, text = '', kind = '') {
    const box = $('#toasts');
    const t = el('div', `toast ${kind}`, `<div class="t-icon">${icon}</div><div class="t-body"><b>${title}</b>${text ? `<div>${text}</div>` : ''}</div>`);
    box.appendChild(t);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 3400);
    setTimeout(() => t.remove(), 3900);
  }

  function modal({ title, body, buttons, dismissable = true }) {
    const back = $('#modal-back');
    const m = $('#modal');
    m.innerHTML = `<h2>${title}</h2><div class="modal-body">${body}</div><div class="modal-buttons"></div>`;
    const bar = m.querySelector('.modal-buttons');
    buttons.forEach(b => {
      const btn = el('button', `btn ${b.cls || ''}`, b.label);
      btn.addEventListener('click', () => {
        Sfx.play('ui');
        const r = b.onClick ? b.onClick(m) : undefined;
        if (r === false) return;
        closeModal();
      });
      bar.appendChild(btn);
    });
    back.classList.remove('hidden');
    modalOpen = true;
    back.onclick = e => { if (e.target === back && dismissable) closeModal(); };
  }
  function closeModal() {
    $('#modal-back').classList.add('hidden');
    modalOpen = false;
  }

  function shake(node) {
    node.classList.remove('shake');
    void node.offsetWidth;
    node.classList.add('shake');
  }

  return {
    init, refresh, toast, modal, offlineModal, achievementsUnlocked, switchTab,
    get modalOpen() { return modalOpen; },
  };
})();
