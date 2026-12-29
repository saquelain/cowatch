'use strict';
/*
 * Thin wrapper around the CrazyGames HTML5 SDK (v3).
 * - On CrazyGames (or its local test environment) it uses real ads, gameplay events and cloud saves.
 * - Anywhere else (your own computer, itch.io, ...) the game still runs: saves go to localStorage and
 *   rewarded ads are replaced by a short placeholder so you can test the flow.
 * - `<html data-ads="off">` in a game's index.html turns every ad off. CrazyGames allows no ads in Basic Launch and
 *   rejects games with ad buttons that do nothing, so games hide those buttons when `Platform.ads` is false.
 */
const Platform = (() => {
  const SDK_URL = 'https://sdk.crazygames.com/crazygames-sdk-v3.js';
  /** Give rewards without an ad when no ad SDK is present (useful for testing / other portals). */
  const FREE_REWARDS_WITHOUT_SDK = true;
  const MIDGAME_MIN_GAP_MS = 3 * 60 * 1000;

  const ADS = document.documentElement.dataset.ads !== 'off';

  let sdk = null;
  let username = '';
  let env = 'none';
  let adBusy = false;
  let lastMidgame = Date.now();
  let inGameplay = false;
  const listeners = { pause: [], resume: [], mute: [] };

  function on(evt, fn) { listeners[evt].push(fn); }
  function emit(evt, arg) { listeners[evt].forEach(fn => { try { fn(arg); } catch (e) { console.error(e); } }); }
  function safe(fn) { try { return fn(); } catch (e) { console.warn('[Platform]', e); return undefined; } }

  function loadScript(src, timeoutMs) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
      s.onload = () => { clearTimeout(timer); resolve(); };
      s.onerror = () => { clearTimeout(timer); reject(new Error('could not load')); };
      document.head.appendChild(s);
    });
  }

  async function init() {
    try {
      await loadScript(SDK_URL, 6000);
      const S = window.CrazyGames && window.CrazyGames.SDK;
      if (S) {
        await S.init();
        sdk = S;
        env = S.environment || 'none';
      }
    } catch (e) {
      console.info('[Platform] CrazyGames SDK not available, running standalone:', e.message);
    }
    if (sdk) {
      safe(() => {
        const settings = sdk.game.settings;
        if (settings) emit('mute', !!settings.muteAudio);
        sdk.game.addSettingsChangeListener(ns => emit('mute', !!(ns && ns.muteAudio)));
      });
    }
    // A signed-in CrazyGames player's name, to suggest it where a game asks for one. Never waited for.
    if (onCrazyGames() && sdk.user) safe(() => sdk.user.getUser().then(u => { username = (u && u.username) || ''; }).catch(() => {}));
    console.info('[Platform] environment:', env);
  }

  const onCrazyGames = () => !!sdk && (env === 'crazygames' || env === 'local');

  // ---- game events -------------------------------------------------------
  function loadingStart() { if (onCrazyGames()) safe(() => sdk.game.loadingStart()); }
  function loadingStop() { if (onCrazyGames()) safe(() => sdk.game.loadingStop()); }
  function gameplayStart() {
    if (inGameplay) return;
    inGameplay = true;
    if (onCrazyGames()) safe(() => sdk.game.gameplayStart());
  }
  function gameplayStop() {
    if (!inGameplay) return;
    inGameplay = false;
    if (onCrazyGames()) safe(() => sdk.game.gameplayStop());
  }
  function happytime() { if (onCrazyGames()) safe(() => sdk.game.happytime()); }

  // ---- ads ---------------------------------------------------------------
  function rewarded() { return showAd('rewarded'); }

  /** Interstitial at a natural break. Rate-limited; resolves true when an ad finished. */
  function midgame() {
    if (!ADS || Date.now() - lastMidgame < MIDGAME_MIN_GAP_MS) return Promise.resolve(false);
    lastMidgame = Date.now();
    if (!onCrazyGames()) return Promise.resolve(false);
    return showAd('midgame');
  }

  function showAd(type) {
    if (!ADS || adBusy) return Promise.resolve(false);
    adBusy = true;
    return new Promise(resolve => {
      let paused = false;
      const pause = () => { if (!paused) { paused = true; gameplayStop(); emit('pause'); } };
      const done = ok => {
        adBusy = false;
        if (paused) { emit('resume'); gameplayStart(); }
        resolve(ok);
      };
      if (onCrazyGames()) {
        try {
          sdk.ad.requestAd(type, {
            adStarted: pause,
            adFinished: () => done(true),
            adError: err => { console.info('[Platform] ad error', err); done(false); },
          });
        } catch (e) {
          done(false);
        }
      } else if (type === 'rewarded' && FREE_REWARDS_WITHOUT_SDK) {
        pause();
        demoAd().then(() => done(true));
      } else {
        done(false);
      }
    });
  }

  /** Placeholder "ad" used when the SDK is not present, so reward flows can be tested. */
  const DEMO_AD_CSS = '#demo-ad{position:fixed;inset:0;z-index:9999;background:rgba(0,0,0,.88);display:grid;' +
    'place-items:center;color:#fff;font:800 16px system-ui,sans-serif}' +
    '.demo-ad-inner{text-align:center;display:flex;flex-direction:column;gap:6px;align-items:center}' +
    '.demo-ad-inner small{opacity:.7;font-weight:500}.demo-ad-tv{font-size:48px}.demo-ad-count{font-size:32px;color:#ffd36b}';

  function demoAd() {
    if (!document.getElementById('demo-ad-style')) {
      const st = document.createElement('style');
      st.id = 'demo-ad-style';
      st.textContent = DEMO_AD_CSS;
      document.head.appendChild(st);
    }
    return new Promise(resolve => {
      const box = document.createElement('div');
      box.id = 'demo-ad';
      box.innerHTML = '<div class="demo-ad-inner"><div class="demo-ad-tv">📺</div>' +
        '<div>Ad placeholder</div><small>On CrazyGames a short video ad plays here.</small>' +
        '<b class="demo-ad-count">2</b></div>';
      document.body.appendChild(box);
      let n = 2;
      const iv = setInterval(() => {
        n -= 1;
        const c = box.querySelector('.demo-ad-count');
        if (c) c.textContent = String(n);
        if (n <= 0) { clearInterval(iv); box.remove(); resolve(); }
      }, 700);
    });
  }

  // ---- storage -----------------------------------------------------------
  // The CrazyGames data module syncs saves to the player's account; localStorage is the fallback.
  function save(key, value) {
    if (onCrazyGames() && sdk.data) {
      const ok = safe(() => { sdk.data.setItem(key, value); return true; });
      if (ok) return;
    }
    try { localStorage.setItem(key, value); } catch (e) { /* storage full or blocked */ }
  }
  function load(key) {
    if (onCrazyGames() && sdk.data) {
      const v = safe(() => sdk.data.getItem(key));
      if (v !== null && v !== undefined) return v;
    }
    try { return localStorage.getItem(key); } catch (e) { return null; }
  }
  function remove(key) {
    if (onCrazyGames() && sdk.data) safe(() => sdk.data.removeItem(key));
    try { localStorage.removeItem(key); } catch (e) { /* ignore */ }
  }

  return {
    init, on, loadingStart, loadingStop, gameplayStart, gameplayStop, happytime,
    rewarded, midgame, save, load, remove,
    ads: ADS,
    get username() { return username; },
    get environment() { return env; },
    get adBusy() { return adBusy; },
  };
})();
