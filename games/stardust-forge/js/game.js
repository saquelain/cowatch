'use strict';
/* Game state and rules. No DOM access here. */
const SAVE_KEY = 'stardust-forge-save-v1';

const Game = (() => {
  const GROWTH = 1.15;
  let S = null;
  const rt = { autoAcc: 0, cometTimer: 30 };

  function fresh() {
    const now = Date.now();
    return {
      v: 1,
      dust: 0, runEarned: 0, totalEarned: 0,
      gens: GENERATORS.map(() => 0),
      upg: {}, ach: {}, perks: {},
      dmTotal: 0, dmSpent: 0,
      boosts: [], warpUntil: 0,
      stats: {
        clicks: 0, tapDust: 0, comets: 0, supernovas: 0, upgrades: 0, warps: 0,
        playTime: 0, bestRun: 0, maxDps: 0, started: now, runStart: now,
      },
      settings: { sound: true, notation: 'short', fx: 'high' },
      lastSave: now,
    };
  }

  function load(raw) {
    S = fresh();
    if (raw) {
      try {
        const d = JSON.parse(raw);
        const f = fresh();
        S = Object.assign(f, d);
        S.stats = Object.assign(fresh().stats, d.stats || {});
        S.settings = Object.assign(fresh().settings, d.settings || {});
        S.gens = GENERATORS.map((_, i) => Math.max(0, Math.floor((d.gens && +d.gens[i]) || 0)));
        ['upg', 'ach', 'perks'].forEach(k => {
          if (!S[k] || typeof S[k] !== 'object' || Array.isArray(S[k])) S[k] = {};
        });
        if (!Array.isArray(S.boosts)) S.boosts = [];
        ['dust', 'runEarned', 'totalEarned', 'dmTotal', 'dmSpent', 'warpUntil', 'lastSave'].forEach(k => {
          if (typeof S[k] !== 'number' || !isFinite(S[k]) || S[k] < 0) S[k] = 0;
        });
      } catch (e) {
        console.warn('Could not read save, starting fresh.', e);
        S = fresh();
      }
    }
    rt.cometTimer = Math.min(40, nextCometDelay());
  }

  function serialize() {
    S.lastSave = Date.now();
    return JSON.stringify(S);
  }

  // ---- helpers -------------------------------------------------------------
  const perk = id => S.perks[id] || 0;
  const has = id => !!S.upg[id];

  function addDust(x) {
    if (!(x > 0) || !isFinite(x)) return;
    S.dust += x;
    S.runEarned += x;
    S.totalEarned += x;
  }

  // ---- multipliers ---------------------------------------------------------
  function milestoneMult(n) {
    let m = 1;
    for (const x of MILESTONES) { if (n >= x) m *= 2; else break; }
    return m;
  }
  function milestoneInfo(n) {
    let prev = 0;
    for (const x of MILESTONES) {
      if (n < x) return { prev, next: x };
      prev = x;
    }
    return { prev, next: null };
  }
  function genTierCount(i) {
    let c = 0;
    for (let k = 0; k < GEN_TIERS.length; k++) if (S.upg[`g${i}_${k}`]) c++;
    return c;
  }
  function stageIndex() {
    let idx = 0;
    for (let i = 0; i < STAGES.length; i++) if (S.runEarned >= STAGES[i].at) idx = i;
    return idx;
  }
  const achCount = () => Object.keys(S.ach).length;
  const achMult = () => 1 + 0.01 * achCount();
  const dmPer = () => 0.03 + 0.01 * perk('resonance');
  const dmMult = () => 1 + S.dmTotal * dmPer();
  const stageMult = () => 1 + 0.1 * stageIndex();
  function upgGlobalMult() {
    let m = 1;
    GLOBAL_UPGRADES.forEach((u, k) => { if (has(`u${k}`)) m *= u.mult; });
    return m;
  }
  const globalMult = () => achMult() * dmMult() * upgGlobalMult() * stageMult();

  function boostMult(kind) {
    const now = Date.now();
    let m = 1;
    for (const b of S.boosts) if (b.kind === kind && b.until > now) m *= b.mult;
    if (kind === 'prod' && S.warpUntil > now) m *= 2;
    return m;
  }

  // ---- production ----------------------------------------------------------
  /** Output of one machine of type i, before temporary boosts. */
  function genEach(i) {
    return GENERATORS[i].prod * Math.pow(2, genTierCount(i)) * milestoneMult(S.gens[i]) * globalMult();
  }
  function genTotal(i) { return genEach(i) * S.gens[i] * boostMult('prod'); }
  function baseDps() {
    let s = 0;
    const g = globalMult();
    for (let i = 0; i < GENERATORS.length; i++) {
      if (S.gens[i] > 0) s += GENERATORS[i].prod * S.gens[i] * Math.pow(2, genTierCount(i)) * milestoneMult(S.gens[i]);
    }
    return s * g;
  }
  const dps = () => baseDps() * boostMult('prod');

  function clickPower() {
    let mult = 1;
    let pct = 0;
    CLICK_UPGRADES.forEach((u, k) => {
      if (has(`c${k}`)) { if (u.mult) mult *= u.mult; if (u.pct) pct += u.pct; }
    });
    mult *= Math.pow(2, perk('touch'));
    return (mult * achMult() * dmMult() * stageMult() + baseDps() * pct) * boostMult('click');
  }

  // ---- machines ------------------------------------------------------------
  const discount = () => 1 - 0.02 * perk('thrift');
  function unitCost(i) { return GENERATORS[i].cost * Math.pow(GROWTH, S.gens[i]) * discount(); }
  function bulkCost(i, k) { return unitCost(i) * (Math.pow(GROWTH, k) - 1) / (GROWTH - 1); }
  function maxAffordable(i) {
    const c = unitCost(i);
    if (S.dust < c) return 0;
    let k = Math.floor(Math.log(S.dust * (GROWTH - 1) / c + 1) / Math.log(GROWTH));
    while (k > 0 && bulkCost(i, k) > S.dust * (1 + 1e-12)) k--;
    return Math.max(0, k);
  }
  /** Returns { ok, milestone } */
  function buyGen(i, k) {
    if (k < 1) return { ok: false };
    const cost = bulkCost(i, k);
    if (S.dust < cost * (1 - 1e-12)) return { ok: false };
    const before = milestoneMult(S.gens[i]);
    S.dust = Math.max(0, S.dust - cost);
    S.gens[i] += k;
    return { ok: true, milestone: milestoneMult(S.gens[i]) > before };
  }
  /** A machine type is shown once the previous one is owned. */
  function genVisible(i) { return i === 0 || S.gens[i] > 0 || S.gens[i - 1] > 0; }

  // ---- upgrades ------------------------------------------------------------
  function availableUpgrades() {
    return UPGRADES.filter(u => !S.upg[u.id] && u.req(S)).sort((a, b) => a.cost - b.cost);
  }
  function upcomingUpgrades(n) {
    const list = [];
    GENERATORS.forEach((g, i) => {
      if (S.gens[i] <= 0) return;
      for (let k = 0; k < GEN_TIERS.length; k++) {
        const u = UPG_BY_ID[`g${i}_${k}`];
        if (S.upg[u.id]) continue;
        if (!u.req(S)) list.push(u);
        break;
      }
    });
    return list.sort((a, b) => a.cost - b.cost).slice(0, n);
  }
  function buyUpgrade(id) {
    const u = UPG_BY_ID[id];
    if (!u || S.upg[id] || !u.req(S) || S.dust < u.cost) return false;
    S.dust -= u.cost;
    S.upg[id] = 1;
    S.stats.upgrades++;
    return true;
  }

  // ---- taps ----------------------------------------------------------------
  function tap() {
    const p = clickPower();
    addDust(p);
    S.stats.clicks++;
    S.stats.tapDust += p;
    return p;
  }

  // ---- comets & boosts -----------------------------------------------------
  function cometFreq() { return 1 + (has('cm0') ? 0.2 : 0) + (has('cm2') ? 0.2 : 0) + 0.15 * perk('magnet'); }
  function nextCometDelay() { return (55 + Math.random() * 95) / cometFreq(); }
  const cometRewardMult = () => (has('cm1') ? 1.5 : 1) * (1 + 0.25 * perk('orbit'));
  const cometDurMult = () => (has('cm3') ? 1.3 : 1);

  function addBoost(kind, mult, seconds, label, icon) {
    const now = Date.now();
    const existing = S.boosts.find(b => b.label === label && b.until > now);
    if (existing) existing.until += seconds * 1000;
    else S.boosts.push({ kind, mult, until: now + seconds * 1000, label, icon });
  }

  /** Called when the player catches a comet. */
  function catchComet() {
    S.stats.comets++;
    const r = Math.random();
    const dur = cometDurMult();
    if (r < 0.5) {
      const amount = Math.max(baseDps() * 480, clickPower() * 30, 15) * cometRewardMult();
      addDust(amount);
      return { type: 'dust', amount };
    }
    if (r < 0.8) {
      const secs = Math.round(30 * dur * (1 + 0.25 * perk('orbit')));
      addBoost('prod', 5, secs, 'Stellar Frenzy', 'flame');
      return { type: 'frenzy', secs };
    }
    const secs = Math.round(15 * dur * (1 + 0.25 * perk('orbit')));
    addBoost('click', 12, secs, 'Star Storm', 'lightning-storm');
    return { type: 'storm', secs };
  }

  function warpMinutes() { return 10 + 5 * perk('warp'); }
  function addWarp() {
    const now = Date.now();
    const cap = now + 2 * 3600 * 1000;
    S.warpUntil = Math.min(cap, Math.max(now, S.warpUntil) + warpMinutes() * 60 * 1000);
    S.stats.warps++;
  }
  const warpLeft = () => Math.max(0, (S.warpUntil - Date.now()) / 1000);
  function activeBoosts() {
    const now = Date.now();
    return S.boosts.filter(b => b.until > now).map(b => ({ ...b, left: (b.until - now) / 1000 }));
  }

  // ---- tick ----------------------------------------------------------------
  function tick(dt) {
    const out = { spawnComet: false, autoTaps: 0, autoGain: 0 };
    addDust(dps() * dt);

    const at = perk('autotap');
    if (at > 0) {
      rt.autoAcc += at * dt;
      let guard = 0;
      while (rt.autoAcc >= 1 && guard++ < 50) {
        rt.autoAcc -= 1;
        const p = clickPower();
        addDust(p);
        S.stats.tapDust += p;
        out.autoTaps++;
        out.autoGain += p;
      }
    }

    S.stats.playTime += dt;
    rt.cometTimer -= dt;
    if (rt.cometTimer <= 0) {
      rt.cometTimer = nextCometDelay();
      out.spawnComet = true;
    }
    if (S.boosts.length) {
      const now = Date.now();
      S.boosts = S.boosts.filter(b => b.until > now);
    }
    const b = baseDps();
    if (b > S.stats.maxDps) S.stats.maxDps = b;
    return out;
  }

  // ---- offline -------------------------------------------------------------
  function offlineInfo(seconds) {
    const sl = perk('sleep');
    const cap = (2 + 2 * sl) * 3600;
    const eff = 0.5 + 0.05 * sl;
    const used = Math.min(seconds, cap);
    return { seconds, used, cap, eff, amount: baseDps() * used * eff, capped: seconds > cap };
  }
  const secondsSinceSave = () => Math.max(0, (Date.now() - (S.lastSave || Date.now())) / 1000);

  // ---- supernova & perks ---------------------------------------------------
  const pendingDM = () => Math.floor(2 * Math.sqrt(S.runEarned / 1e9));
  function dustForNextDM() {
    const n = pendingDM() + 1;
    return 1e9 * Math.pow(n / 2, 2);
  }
  const dmAvailable = () => Math.max(0, S.dmTotal - S.dmSpent);
  const headStartDust = () => (perk('headstart') ? Math.pow(10, 2 + perk('headstart')) : 0);

  function supernova() {
    const gain = pendingDM();
    if (gain < 1) return 0;
    S.dmTotal += gain;
    S.stats.supernovas++;
    S.stats.bestRun = Math.max(S.stats.bestRun, S.runEarned);
    S.dust = headStartDust();
    S.runEarned = 0;
    S.gens = GENERATORS.map(() => 0);
    S.upg = {};
    S.boosts = [];
    S.stats.runStart = Date.now();
    rt.cometTimer = Math.min(40, nextCometDelay());
    return gain;
  }

  function perkCost(id) {
    const p = PERK_BY_ID[id];
    return Math.ceil(p.base * Math.pow(p.growth, perk(id)));
  }
  function buyPerk(id) {
    const p = PERK_BY_ID[id];
    if (!p || perk(id) >= p.max) return false;
    const c = perkCost(id);
    if (dmAvailable() < c) return false;
    S.dmSpent += c;
    S.perks[id] = perk(id) + 1;
    return true;
  }

  // ---- achievements --------------------------------------------------------
  function checkAchievements() {
    const C = { dps: baseDps(), totalGens: S.gens.reduce((a, b) => a + b, 0), stage: stageIndex() };
    const unlocked = [];
    for (const a of ACHIEVEMENTS) {
      if (!S.ach[a.id] && a.check(S, C)) { S.ach[a.id] = 1; unlocked.push(a); }
    }
    return unlocked;
  }

  function resetAll() {
    const settings = S.settings;
    S = fresh();
    S.settings = settings;
    rt.cometTimer = 30;
  }

  return {
    get S() { return S; },
    load, serialize, resetAll, addDust, tick, tap,
    perk, has, milestoneMult, milestoneInfo, genTierCount, stageIndex, stageMult,
    achCount, achMult, dmPer, dmMult, globalMult, boostMult,
    genEach, genTotal, baseDps, dps, clickPower,
    unitCost, bulkCost, maxAffordable, buyGen, genVisible,
    availableUpgrades, upcomingUpgrades, buyUpgrade,
    catchComet, addWarp, warpLeft, warpMinutes, activeBoosts, cometFreq,
    offlineInfo, secondsSinceSave,
    pendingDM, dustForNextDM, dmAvailable, supernova, perkCost, buyPerk, headStartDust,
    checkAchievements,
  };
})();
