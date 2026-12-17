'use strict';
/* Boot sequence and the main loop. */
(function () {
  let paused = false;
  let lastT = performance.now();
  let uiAcc = 0, achAcc = 0, saveAcc = 0;
  let lastStage = 0;
  let started = false;

  function save() {
    if (!Game.S) return;
    Platform.save(SAVE_KEY, Game.serialize());
  }

  function resetStageTracking() { lastStage = Game.stageIndex(); }

  window.Main = { save, resetStageTracking };

  function onTap(x, y) {
    Sfx.play('tap');
    const p = Game.tap();
    FX.tapAt(x, y, `+${Fmt.num(p, 1)}`);
  }

  function onComet(x, y) {
    Sfx.play('comet');
    FX.cometCaught(x, y);
    const r = Game.catchComet();
    if (r.type === 'dust') {
      FX.floatText(x, y - 20, `+${Fmt.num(r.amount)}`, '#fff2b0', 26);
      UI.toast(icon('comet-spark'), 'Comet caught!', `+${DUST_SVG}${Fmt.num(r.amount)} Stardust`);
    } else if (r.type === 'frenzy') {
      FX.floatText(x, y - 20, 'FRENZY ×5', '#ffb36b', 24);
      UI.toast(icon('flame'), 'Stellar Frenzy!', `All production ×5 for ${r.secs} seconds.`);
    } else {
      FX.floatText(x, y - 20, 'STAR STORM', '#8ff3ff', 24);
      UI.toast(icon('lightning-storm'), 'Star Storm!', `Taps are ×12 stronger for ${r.secs} seconds. Tap fast!`);
    }
    UI.refresh();
  }

  /** Time passed while the tab was hidden or the device slept. */
  function catchUp(seconds) {
    if (seconds < 60) {
      Game.addDust(Game.baseDps() * seconds);
      return;
    }
    const info = Game.offlineInfo(seconds);
    if (info.amount > 0) UI.offlineModal(info);
  }

  function loop(now) {
    requestAnimationFrame(loop);
    let dt = (now - lastT) / 1000;
    lastT = now;
    if (paused) { FX.frame(0); return; }
    if (dt > 3) { catchUp(dt); dt = 0; }
    dt = Math.min(dt, 0.25);

    const ev = Game.tick(dt);
    if (ev.spawnComet && !UI.modalOpen) FX.spawnComet();
    if (ev.autoTaps) FX.autoTap(`+${Fmt.num(ev.autoGain, 1)}`);

    FX.frame(dt);

    const st = Game.stageIndex();
    if (st > lastStage) {
      Sfx.play('evolve');
      FX.evolve();
      UI.toast(icon('polar-star'), `Your star became a ${STAGES[st].name}!`, '+10% production', 'ach');
    }
    lastStage = st;

    uiAcc += dt;
    if (uiAcc >= 0.1) { uiAcc = 0; UI.refresh(); }
    achAcc += dt;
    if (achAcc >= 1) { achAcc = 0; UI.achievementsUnlocked(Game.checkAchievements()); }
    saveAcc += dt;
    if (saveAcc >= 10) { saveAcc = 0; save(); }
  }

  const loadStar = document.querySelector('#loading .load-star');
  if (loadStar) FX.drawStarPreview(loadStar);

  async function boot() {
    await Platform.init();
    Platform.loadingStart();

    Game.load(Platform.load(SAVE_KEY));
    const S = Game.S;
    Fmt.setNotation(S.settings.notation);
    Sfx.setEnabled(S.settings.sound);
    lastStage = Game.stageIndex();

    Platform.on('mute', m => Sfx.setPlatformMuted(m));
    Platform.on('pause', () => { paused = true; Sfx.suspend(); });
    Platform.on('resume', () => { paused = false; Sfx.resume(); lastT = performance.now(); });

    FX.init(document.getElementById('fx'), { onTap, onComet });
    FX.setQuality(S.settings.fx);
    UI.init();

    const away = Game.secondsSinceSave();
    const isNew = S.totalEarned === 0 && S.stats.clicks === 0;
    if (!isNew && away >= 60) UI.offlineModal(Game.offlineInfo(away));
    save();

    // Keyboard: Space / Enter taps the star (when no button has focus).
    window.addEventListener('keydown', e => {
      if ((e.code === 'Space' || e.code === 'Enter') && !UI.modalOpen) {
        const tag = document.activeElement && document.activeElement.tagName;
        if (tag === 'BUTTON' || tag === 'TEXTAREA' || tag === 'INPUT') return;
        e.preventDefault();
        if (e.repeat) return;
        const c = FX.center;
        onTap(c.x + (Math.random() - 0.5) * c.r, c.y + (Math.random() - 0.5) * c.r);
      }
    });
    document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
    window.addEventListener('pagehide', save);

    Platform.loadingStop();
    const loading = document.getElementById('loading');
    loading.classList.add('gone');
    setTimeout(() => loading.remove(), 700);
    Platform.gameplayStart();

    lastT = performance.now();
    started = true;
    requestAnimationFrame(loop);
  }

  boot().catch(e => {
    console.error(e);
    const l = document.getElementById('loading');
    if (l && !started) l.querySelector('.load-sub').textContent = 'Something went wrong. Please reload.';
  });
})();
