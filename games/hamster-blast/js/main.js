'use strict';
/* Save data, economy, run hooks, input and boot. */
const Game = (() => {
  let S = null;
  let runGoals = [];
  let runMissions = [];
  let endTimer = null;

  const level = id => S.upg[id] || 0;
  const upgCost = id => Math.ceil(UPG[id].base * Math.pow(UPG[id].growth, level(id)));
  const upgValue = id => UPG[id].value(level(id));

  function buyUpgrade(id) {
    const u = UPG[id];
    if (!u || level(id) >= u.max) return false;
    const c = upgCost(id);
    if (S.seeds < c) return false;
    S.seeds -= c;
    S.upg[id] = level(id) + 1;
    Kit.save();
    return true;
  }

  function stats() {
    return {
      power: upgValue('power'), bounce: upgValue('bounce'), fuel: upgValue('fuel'), wings: upgValue('wings'),
      aero: upgValue('aero'), magnet: upgValue('magnet'), lucky: upgValue('lucky'),
    };
  }

  // ---- missions ------------------------------------------------------------
  function missionValue(id) {
    const R = Run.R;
    switch (id) {
      case 'dist': return Math.floor(R.maxX);
      case 'seeds': return Math.floor(R.seeds);
      case 'height': return Math.floor(R.maxY);
      case 'tramps': return R.tramps;
      case 'rings': return R.rings;
      case 'bounces': return R.bounces;
      case 'birds': return R.birds;
      case 'air': return Math.floor(R.airT);
      case 'balloons': return R.balloons;
      default: return 0;
    }
  }
  function checkMissions() {
    for (const id of S.missions.active) {
      if (runMissions.some(m => m.id === id)) continue;
      const lvl = S.missions.levels[id] || 0;
      if (missionValue(id) >= missionTarget(id, lvl)) {
        const m = { id, lvl, text: MISSION[id].text(missionTarget(id, lvl)), reward: missionReward(lvl) };
        runMissions.push(m);
        Synth.play('mission');
        Kit.toast(icon('scroll-unfurled'), 'Mission complete!', `${m.text} · +${Fmt.num(m.reward)} ${SEED_SVG}`, 'gold');
      }
    }
  }
  function finishMissions() {
    for (const m of runMissions) {
      S.missions.levels[m.id] = (S.missions.levels[m.id] || 0) + 1;
      const others = MISSIONS.map(x => x.id).filter(id => !S.missions.active.includes(id));
      const next = others[Math.floor(Math.random() * others.length)];
      S.missions.active = S.missions.active.map(id => (id === m.id ? next : id));
    }
  }

  function checkGoals() {
    const R = Run.R;
    while (S.goals < GOALS.length && R.maxX >= GOALS[S.goals].d) {
      const g = GOALS[S.goals];
      runGoals.push(g);
      S.goals++;
      Synth.play('goal');
      Kit.toast(icon('checkered-flag'), `${Fmt.num(g.d)} m reached!`, `Goal reward +${Fmt.num(g.reward)} ${SEED_SVG}`, 'gold');
    }
  }

  // ---- end of a run --------------------------------------------------------
  function endRun() {
    const R = Run.R;
    const dist = Math.floor(R.maxX);
    const newBest = dist > S.best;
    const result = {
      dist, newBest,
      height: Math.floor(R.maxY),
      bounces: R.bounces,
      seeds: Math.floor(R.seeds),
      distBonus: Math.floor(R.maxX * 0.25 * R.lucky),
      goals: runGoals.slice(),
      missions: runMissions.slice(),
    };
    result.extra = result.goals.reduce((a, g) => a + g.reward, 0) + result.missions.reduce((a, m) => a + m.reward, 0);

    // records & stats (seeds are added when the player collects)
    if (newBest) S.best = dist;
    const st = S.stats;
    st.runs++;
    st.totalDist += dist;
    st.bounces += R.bounces;
    st.tramps += R.tramps;
    st.rings += R.rings;
    st.birds += R.birds;
    st.maxHeight = Math.max(st.maxHeight, result.height);
    finishMissions();
    Kit.save();

    Synth.play(newBest ? 'best' : 'end');
    if (newBest && st.runs > 1) Platform.happytime();
    endTimer = setTimeout(() => UI.results(result), 700);
  }

  function collect(result, doubled) {
    const base = result.seeds + result.distBonus;
    const total = base * (doubled ? 2 : 1) + result.extra;
    S.seeds += total;
    S.stats.totalSeeds += total;
    Synth.play('coins');
    Kit.save();
    newRun();
    // natural break between launches: interstitial (rate-limited inside Platform, CrazyGames only)
    if (!doubled) Platform.midgame();
  }

  function newRun() {
    runGoals = [];
    runMissions = [];
    Run.reset();
    UI.refresh();
  }

  function resetAll() {
    const sound = S.settings.sound;
    S = defaultSave();
    S.settings.sound = sound;
    Render.setSkin(SKIN[S.skin]);
    Kit.save();
    newRun();
  }

  // ---- hooks from the physics ----------------------------------------------
  function wireHooks() {
    const H = Run.hooks;
    H.stats = stats;
    H.aimLocked = () => { Synth.play('click'); UI.refresh(); };
    H.launch = (speed, perfect) => {
      Synth.play('launch');
      const m = Run.muzzle();
      Render.burst(m.x, m.y, 26, 'rgba(230,230,230,0.9)', 5, 0.35, -2);
      Render.burst(m.x, m.y, 16, '#ffb020', 9, 0.12, 6);
      Render.shake(10);
      if (perfect) {
        Synth.play('perfect');
        Render.floatText(m.x, m.y + 2, 'PERFECT!', '#ffe04a', 28);
        S.stats.perfects++;
      }
      if (Run.R.superLaunch) Render.floatText(m.x, m.y + 3.5, 'SUPER!', '#8ff3ff', 26);
      Run.R.superLaunch = false;
      S.tips.aim = true;
      UI.refresh();
    };
    H.bounce = (impact, mud, x, gy) => {
      const b = World.biomeAt(x);
      if (mud) { Synth.play('mud'); Render.burst(x, gy, 14, '#5b3a1e', 5, 0.18); return; }
      Synth.play(impact > 12 ? 'bounce' : 'softBounce');
      Render.burst(x, gy, Math.min(20, 4 + impact * 0.6), b.grass, 2 + impact * 0.2, 0.14);
      if (impact > 25) Render.shake(Math.min(14, impact * 0.25));
    };
    H.tramp = o => {
      Synth.play('boing');
      Render.floatText(o.x, World.ground(o.x) + 2, 'BOING!', '#ff8fb1', 24);
    };
    H.seed = (o, v) => {
      if (o.gold) {
        Synth.play('gold');
        Render.floatText(o.x, o.y + 0.8, `+${Fmt.num(v, 1)}`, '#ffe04a', 22);
        Render.burst(o.x, o.y, 12, '#ffe04a', 4, 0.12, 2);
      } else {
        Synth.play('seed');
        Render.burst(o.x, o.y, 4, '#fff6b0', 3, 0.08, 2);
      }
    };
    H.ring = o => {
      Synth.play('ring');
      Render.floatText(o.x, o.y + 2.2, 'SPEED UP!', '#8ff3ff', 22);
      Render.burst(o.x, o.y, 22, '#33e0ff', 6, 0.12, 0);
    };
    H.bird = o => {
      Synth.play('bird');
      Render.floatText(o.x, o.y + 1.2, 'BONK!', '#ffffff', 22);
      Render.burst(o.x, o.y, 10, '#ffffff', 4, 0.12, 4);
    };
    H.balloon = o => {
      Synth.play('pop');
      Render.floatText(o.x, o.y + 1.5, 'POP!', o.color, 24);
      Render.burst(o.x, o.y, 18, o.color, 7, 0.15, 6);
    };
    H.biome = b => {
      Synth.play('biome');
      UI.banner(`${icon(b.icon)} ${b.name}`);
      if (b.gravity < 1) Kit.toast(icon('moon'), 'Low gravity!', 'You fall much slower here.');
    };
    H.end = endRun;
  }

  // ---- per-frame -----------------------------------------------------------
  function frame(dt) {
    const R = Run.R;
    Run.update(dt);
    Run.animateObjects(dt);
    if (R.state === 'flight') {
      checkGoals();
      checkMissions();
      if (R.boosting) {
        Synth.play('boost');
        const b = R.ball;
        Render.burst(b.x - 0.8, b.y - 0.5, 2, '#ffb020', 3, 0.12, -1);
      }
    }
    Render.frame(dt, S.best);
    UI.hud(dt);
  }

  // ---- input ---------------------------------------------------------------
  function press() {
    if (Kit.modalOpen || Platform.adBusy) return;
    const R = Run.R;
    if (R.state === 'aim' || R.state === 'power') {
      Run.tapAction();
      UI.refresh();
    } else if (R.state === 'flight') {
      R.holding = true;
    }
  }
  function release() { Run.R.holding = false; }

  function bindInput() {
    const cv = document.getElementById('cv');
    cv.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
    window.addEventListener('pointerup', release);
    window.addEventListener('pointercancel', release);
    cv.addEventListener('contextmenu', e => e.preventDefault());
    window.addEventListener('keydown', e => {
      if (e.code !== 'Space' && e.code !== 'ArrowUp' && e.code !== 'Enter') return;
      const tag = document.activeElement && document.activeElement.tagName;
      if (tag === 'BUTTON' && e.code !== 'ArrowUp') return;
      e.preventDefault();
      if (!e.repeat) press();
    });
    window.addEventListener('keyup', e => { if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'Enter') release(); });
    window.addEventListener('blur', release);
  }

  // ---- boot ----------------------------------------------------------------
  const loadBall = document.querySelector('#loading .load-ball');
  if (loadBall) Render.drawBallPreview(loadBall, SKINS[0]);
  Kit.boot({
    saveKey: SAVE_KEY,
    init() {
      S = Kit.loadSave(SAVE_KEY, defaultSave());
      if (!SKIN[S.skin] || !S.skins[S.skin]) S.skin = 'classic';
      S.missions.active = S.missions.active.filter(id => MISSION[id]);
      while (S.missions.active.length < 3) {
        const free = MISSIONS.map(m => m.id).filter(id => !S.missions.active.includes(id));
        S.missions.active.push(free[0]);
      }
      Synth.setEnabled(S.settings.sound);
      Render.init(document.getElementById('cv'));
      Render.setSkin(SKIN[S.skin]);
      wireHooks();
      bindInput();
      Run.reset();
      UI.init();
    },
    frame,
    save: () => S,
  });

  return {
    get S() { return S; },
    level, upgCost, upgValue, buyUpgrade, collect, resetAll, stats,
    _endTimer: () => endTimer,
  };
})();
