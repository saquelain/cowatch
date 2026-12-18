// Runs on netflix.com. Watches the Netflix player and reports to the CoWatch engine,
// applies the partner's play/pause/seek, places the video call next to the movie (a sidebar
// on the left or right, a floating window, or just the cameras in the black band above or
// below the movie), and draws partner activity over the video.
(() => {
  if (window.__cowatchContent) return;
  window.__cowatchContent = true;

  const TICK_MS = 500;
  const JUMP_MS = 1500; // a position change bigger than this (vs. expected) is a seek
  const FAR_MS = 2000; // when the partner presses play/pause, only seek if further than this
  const EMOJIS = ['❤️', '😂', '😮', '😢', '🔥', '👏'];

  let port = null;
  let video = null;
  const debug = (...a) => { try { if (localStorage.getItem('cowatchDebug')) console.log('[cowatch]', ...a); } catch { /* no storage */ } };
  let session = { connected: false, partnerName: 'Your partner', toasts: true, chat: true, reactions: true };

  // Baseline used to tell the user's own actions apart from normal playback.
  let last = { playing: false, pos: 0, at: Date.now() };
  let dirty = false; // a seek is in progress: don't move the baseline
  let dirtySince = 0;
  let flushTimer = null;
  let suppressUntil = 0; // we are applying the partner's action: ignore the events it causes
  let expecting = null; // which events that action should cause: { seek, play }
  let lastStatusJson = '';
  let lastHref = location.href;

  // ------------------------------------------------------------------ panel connection

  function alive() {
    try {
      return !!chrome.runtime?.id;
    } catch {
      return false;
    }
  }

  let retryTimer = null;
  function connect() {
    clearTimeout(retryTimer);
    if (port || !alive()) return;
    try {
      port = chrome.runtime.connect({ name: 'cowatch-tab' });
    } catch {
      port = null;
      return;
    }
    port.onMessage.addListener(onPanelMessage);
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError; // no panel open right now: that's fine
      port = null;
      if (session.connected) {
        session = { ...session, connected: false };
        renderBar();
        applyLayout();
      }
      if (alive()) retryTimer = setTimeout(connect, 2000);
    });
    lastStatusJson = '';
    sendStatus(true);
  }

  function post(msg) {
    if (!port) return;
    try {
      port.postMessage(msg);
    } catch {
      port = null;
    }
  }

  // The panel pings every Netflix tab when it opens, so we connect right away.
  chrome.runtime.onMessage.addListener((m, _sender, reply) => {
    if (m && m.type === 'cowatch-ping') {
      connect();
      reply({ ok: true });
    }
  });

  // ------------------------------------------------------------------ player watching

  // The on-screen title only exists while Netflix's controls show, so remember the last name
  // seen for this title, and take the player metadata's name (from page-bridge.js) meanwhile.
  const knownTitles = { dom: { id: null, title: '' }, meta: { id: null, title: '' } };
  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.cowatch !== 'meta' || typeof e.data.title !== 'string') return;
    knownTitles.meta = { id: String(e.data.id), title: e.data.title.slice(0, 200) };
  });

  function watchId() {
    return (location.pathname.match(/\/watch\/(\d+)/) || [])[1] || null;
  }

  function readTitle() {
    const id = watchId();
    if (!id) return '';
    const el = document.querySelector('[data-uia="video-title"]');
    if (el) {
      const parts = [...el.querySelectorAll('h4, span')].map((n) => n.textContent.trim()).filter(Boolean);
      const t = (parts.length ? parts.join(' · ') : el.textContent.trim()).slice(0, 200);
      if (t) knownTitles.dom = { id, title: t };
    }
    if (knownTitles.dom.id === id) return knownTitles.dom.title;
    if (knownTitles.meta.id === id) return knownTitles.meta.title;
    return '';
  }

  function positionMs() {
    return video ? Math.round(video.currentTime * 1000) : 0;
  }

  function status() {
    return {
      type: 'status',
      url: location.href,
      title: readTitle(),
      hasVideo: !!video,
      playing: !!video && !video.paused,
      positionMs: positionMs(),
      durationMs: video && Number.isFinite(video.duration) ? Math.round(video.duration * 1000) : 0,
      visible: document.visibilityState === 'visible',
      at: Date.now(),
    };
  }

  function sendStatus(force) {
    const s = status();
    const key = JSON.stringify({ ...s, positionMs: Math.round(s.positionMs / 2000), at: 0 });
    if (force || key !== lastStatusJson || s.playing) {
      lastStatusJson = key;
      post(s);
    }
  }

  const events = ['play', 'pause', 'seeking', 'seeked'];
  function bindVideo(v) {
    if (video) for (const e of events) video.removeEventListener(e, onVideoEvent);
    video = v;
    if (video) for (const e of events) video.addEventListener(e, onVideoEvent);
    resetBaseline();
    sendStatus(true);
  }

  function resetBaseline() {
    last = { playing: !!video && !video.paused, pos: positionMs(), at: Date.now() };
    dirty = false;
  }

  function onVideoEvent(e) {
    const now = Date.now();
    debug('event', e.type, { suppressed: now < suppressUntil, expecting: JSON.stringify(expecting), t: positionMs() });
    if (now < suppressUntil && expecting) {
      // Swallow the events the partner's action causes; anything else is the user's own.
      let expected = false;
      if ((e.type === 'seeking' || e.type === 'seeked') && expecting.seek) {
        expected = true;
        if (e.type === 'seeked') expecting.seek = false;
      } else if (e.type === 'play' && expecting.play === true) {
        expected = true;
        expecting.play = null;
      } else if (e.type === 'pause' && expecting.play === false) {
        expected = true;
        expecting.play = null;
      }
      if (!expecting.seek && expecting.play === null) {
        expecting = null;
        suppressUntil = Math.min(suppressUntil, now + 400);
      }
      if (expected) return;
    }
    if (e.type === 'seeking') {
      dirty = true;
      dirtySince = now;
      return;
    }
    scheduleFlush();
  }

  /** Report after things settle (and after the partner's action has finished applying). */
  function scheduleFlush() {
    clearTimeout(flushTimer);
    flushTimer = setTimeout(flush, Math.max(250, suppressUntil - Date.now() + 50));
  }

  /** Compare the player with the baseline and report what the user did. */
  function flush() {
    flushTimer = null;
    if (!video) return;
    const now = Date.now();
    const playing = !video.paused;
    const pos = positionMs();
    const expected = last.playing ? last.pos + (now - last.at) : last.pos;
    debug('flush', { playing, pos, last, expected });
    if (Math.abs(pos - expected) > JUMP_MS) post({ type: 'user', action: 'seek', positionMs: pos, playing });
    if (playing !== last.playing) post({ type: 'user', action: playing ? 'play' : 'pause', positionMs: pos });
    last = { playing, pos, at: now };
    dirty = false;
    sendStatus(true);
  }

  setInterval(() => {
    const v = document.querySelector('video');
    if (v !== video) bindVideo(v);
    const now = Date.now();
    if (dirty && now - dirtySince > 10000) flush();
    // Keep the baseline current, unless a user action is waiting to be reported.
    if (!flushTimer && !dirty) last = { playing: !!video && !video.paused, pos: positionMs(), at: now };
    sendStatus(false);
    placeOverlay();
    if (location.href !== lastHref) {
      lastHref = location.href;
      applyLayout();
    }
  }, TICK_MS);

  document.addEventListener('visibilitychange', () => sendStatus(true));

  // ------------------------------------------------------------------ applying the partner's actions

  function command(action, ms) {
    window.postMessage({ cowatch: 'cmd', action, positionMs: ms }, '*');
  }

  /** seek: 'always' | 'ifFar' | 'never'. play: true / false / null (leave as is). */
  function apply({ play, positionMs: target, seek, quiet }) {
    if (!video) return;
    // A drift correction never overrides something the user just did and we haven't sent yet.
    debug('apply', { play, target, seek, quiet, pending: !!flushTimer, dirty });
    if (flushTimer || dirty) {
      // The user just did something we haven't sent yet. A drift correction yields to it;
      // the partner's own action is applied after we send the user's, so neither gets lost.
      if (quiet) return;
      clearTimeout(flushTimer);
      flush();
    }
    const cur = positionMs();
    const doSeek = Number.isFinite(target) && (seek === 'always' || (seek === 'ifFar' && Math.abs(cur - target) > FAR_MS));
    const willPause = play === false && !video.paused;
    const willPlay = play === true && video.paused;
    if (!doSeek && !willPause && !willPlay) return;
    suppressUntil = Date.now() + (doSeek ? 5000 : 1500);
    expecting = { seek: doSeek, play: willPlay ? true : willPause ? false : null };
    // Where the player will be once this is applied, so it isn't reported back as the user's.
    last = { playing: willPlay ? true : willPause ? false : !video.paused, pos: doSeek ? target : cur, at: Date.now() };
    clearTimeout(flushTimer);
    flushTimer = null;
    dirty = false;
    if (willPause) command('pause');
    if (doSeek) command('seek', target);
    if (willPlay) command('play');
  }

  function onPanelMessage(m) {
    switch (m?.type) {
      case 'session':
        session = { ...session, ...m.session };
        renderBar();
        applyLayout();
        break;
      case 'apply':
        apply(m);
        break;
      case 'navigate':
        if (m.url && /^https:\/\/www\.netflix\.com\//.test(m.url) && location.href !== m.url) location.assign(m.url);
        break;
      case 'toast':
        if (session.toasts) toast(m.text);
        break;
      case 'chat':
        // In sidebar mode the chat is right there in the sidebar.
        if (session.toasts && session.chat && !isSide(currentMode)) toast(m.text, m.name);
        break;
      case 'react':
        if (session.reactions) floatEmoji(m.emoji);
        break;
      default:
        break;
    }
  }

  // ------------------------------------------------------------------ overlay

  const host = document.createElement('div');
  host.id = 'cowatch-overlay';
  host.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483647;';
  const root = host.attachShadow({ mode: 'open' });
  root.innerHTML = `
    <style>
      :host { all: initial; }
      * { box-sizing: border-box; font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
      .toasts { position: absolute; left: 24px; bottom: 140px; display: flex; flex-direction: column; gap: 8px; max-width: min(420px, 60vw); }
      .toast { background: rgba(20,15,31,.88); color: #fff; padding: 10px 14px; border-radius: 14px; font-size: 15px; line-height: 1.35;
               border: 1px solid rgba(255,255,255,.12); box-shadow: 0 6px 24px rgba(0,0,0,.35); animation: in .25s ease-out; transition: opacity .4s; }
      .toast b { color: #FF5E7E; font-weight: 700; margin-right: 6px; }
      .floats { position: absolute; right: 60px; bottom: 120px; width: 120px; height: 60vh; overflow: visible; }
      .float { position: absolute; bottom: 0; font-size: 44px; animation: rise 3.2s ease-out forwards; }
      .bar { position: absolute; top: 76px; right: 24px; display: flex; gap: 6px; align-items: center; pointer-events: auto;
             background: rgba(20,15,31,.88); border: 1px solid rgba(255,255,255,.12); border-radius: 999px; padding: 6px 8px 6px 12px;
             color: #fff; font-size: 13px; transition: opacity .3s; box-shadow: 0 6px 24px rgba(0,0,0,.35); }
      .bar.hidden { opacity: 0; pointer-events: none; }
      .dot { width: 8px; height: 8px; border-radius: 50%; background: #4BE3B0; box-shadow: 0 0 8px #4BE3B0; }
      .who { margin-right: 4px; white-space: nowrap; color: #B4A9CC; }
      .who b { color: #fff; }
      button { all: unset; cursor: pointer; font-size: 20px; padding: 2px 4px; border-radius: 8px; line-height: 1; }
      button:hover { background: rgba(255,255,255,.12); }
      input { all: unset; width: 170px; background: rgba(255,255,255,.08); border-radius: 999px; padding: 7px 12px; font-size: 13px; color: #fff; }
      input::placeholder { color: #B4A9CC; }
      @keyframes in { from { transform: translateY(8px); opacity: 0; } to { transform: none; opacity: 1; } }
      @keyframes rise { 0% { transform: translateY(0) scale(.6); opacity: 0; } 10% { opacity: 1; transform: translateY(-20px) scale(1.1); }
                        100% { transform: translateY(-55vh) translateX(var(--dx)) scale(1); opacity: 0; } }
    </style>
    <div class="toasts"></div>
    <div class="floats"></div>
    <div class="bar hidden">
      <span class="dot"></span><span class="who">with <b></b></span>
      <span class="emojis"></span>
      <input class="chat" placeholder="Message…" maxlength="500" />
    </div>`;
  const toastsEl = root.querySelector('.toasts');
  const floatsEl = root.querySelector('.floats');
  const bar = root.querySelector('.bar');
  const whoEl = root.querySelector('.who b');
  const chatInput = root.querySelector('.chat');
  const emojisEl = root.querySelector('.emojis');
  for (const e of EMOJIS) {
    const b = document.createElement('button');
    b.textContent = e;
    b.title = 'Send ' + e;
    b.addEventListener('click', () => post({ type: 'react', emoji: e }));
    emojisEl.appendChild(b);
  }
  // Keep Netflix's keyboard shortcuts (space, f, arrows…) out of our chat box.
  for (const t of ['keydown', 'keyup', 'keypress']) host.addEventListener(t, (e) => e.stopPropagation());
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && chatInput.value.trim()) {
      post({ type: 'chat', text: chatInput.value.trim() });
      chatInput.value = '';
    } else if (e.key === 'Escape') {
      chatInput.blur();
    }
  });

  let barTimer = null;
  function renderBar() {
    whoEl.textContent = session.partnerName || 'Your partner';
    emojisEl.style.display = session.reactions ? '' : 'none';
    chatInput.style.display = session.chat ? '' : 'none';
    if (!session.connected || isSide(currentMode)) bar.classList.add('hidden');
  }
  function showBar() {
    if (!session.connected || !onWatchPage() || isSide(currentMode)) return;
    bar.classList.remove('hidden');
    clearTimeout(barTimer);
    barTimer = setTimeout(() => {
      if (root.activeElement !== chatInput) bar.classList.add('hidden');
    }, 3000);
  }
  document.addEventListener('mousemove', showBar, { passive: true });
  chatInput.addEventListener('blur', () => showBar());

  function onWatchPage() {
    return /\/watch\/\d+/.test(location.pathname);
  }

  /** In full screen only the fullscreen element is drawn, so the overlay has to live inside it. */
  function placeOverlay() {
    const fs = document.fullscreenElement;
    const parent = fs && fs !== document.documentElement ? fs : document.body || document.documentElement;
    if (parent && host.parentNode !== parent) parent.appendChild(host);
  }
  document.addEventListener('fullscreenchange', () => {
    placeOverlay();
    applyLayout();
  });

  function toast(text, name) {
    const el = document.createElement('div');
    el.className = 'toast';
    if (name) {
      const b = document.createElement('b');
      b.textContent = name;
      el.appendChild(b);
    }
    el.appendChild(document.createTextNode(text));
    toastsEl.appendChild(el);
    while (toastsEl.children.length > 4) toastsEl.firstChild.remove();
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 450);
    }, name ? 7000 : 3500);
  }

  function floatEmoji(emoji) {
    const el = document.createElement('div');
    el.className = 'float';
    el.textContent = emoji;
    el.style.left = Math.round(Math.random() * 70) + 'px';
    el.style.setProperty('--dx', Math.round(Math.random() * 60 - 30) + 'px');
    floatsEl.appendChild(el);
    setTimeout(() => el.remove(), 3300);
  }


  // ------------------------------------------------------------------ the call next to the movie

  const DOCK_URL = chrome.runtime.getURL('dock.html');
  const DOCK_ORIGIN = new URL(DOCK_URL).origin;
  const FLOAT_W = 300;
  const CAM_RATIO = 4 / 3;
  let dockTiles = 1; // cameras showing in the call: 2 when both are shown side by side / stacked
  // The floating window is just the cameras: one 4:3 picture, or two one above the other.
  const floatH = () => Math.round((FLOAT_W / CAM_RATIO) * dockTiles);
  let dockLayout = 'right'; // from settings: right | left | bars | float | hidden
  let floatPos = null; // {x, y} of the floating window
  // The cameras strip: which edge, and its height if you resized it (null: fit the black band).
  let strip = { edge: 'top', h: null };
  const STRIP_MIN = 72;
  let currentMode = 'none'; // what is on screen: left | right | bars | float | none
  let dock = null;

  const isSide = (m) => m === 'left' || m === 'right';

  const layoutCss = document.createElement('style');
  layoutCss.id = 'cowatch-layout';
  layoutCss.textContent = `
    html.cowatch-side, html.cowatch-side:fullscreen { overflow: hidden !important; background: #000 !important; }
    /* The transform makes Netflix's fixed-position player lay out inside <body>, so shrinking
       <body> leaves room for the call and the movie plays in the space that's left. */
    html.cowatch-side body {
      transform: translateZ(0) !important; width: calc(100vw - var(--cowatch-w)) !important;
      min-width: 0 !important; height: 100vh !important; overflow: hidden !important; position: relative !important;
    }
    html.cowatch-side-left body { margin-left: var(--cowatch-w) !important; }`;

  function sideWidth() {
    return Math.round(Math.min(400, Math.max(260, window.innerWidth * 0.24)));
  }

  function wantedMode() {
    if (!session.connected || !port || dockLayout === 'hidden') return 'none';
    if (dockLayout === 'bars') return onWatchPage() ? 'bars' : 'float';
    const fs = document.fullscreenElement;
    // Netflix went full screen on its own element: the movie can't be shrunk, so float over it.
    if (fs && fs !== document.documentElement) return 'float';
    if (isSide(dockLayout) && onWatchPage()) return dockLayout;
    return 'float'; // on browse pages, or when you picked floating
  }

  function applyLayout() {
    const mode = wantedMode();
    const html = document.documentElement;
    if (!layoutCss.isConnected) (document.head || html).appendChild(layoutCss);
    html.style.setProperty('--cowatch-w', `${sideWidth()}px`);
    html.classList.toggle('cowatch-side', isSide(mode));
    html.classList.toggle('cowatch-side-left', mode === 'left');

    if (mode === 'none') {
      if (dock && !session.connected) {
        dock.remove();
        dock = null;
      } else if (dock) {
        dock.style.display = 'none';
      }
    } else {
      if (!dock) {
        dock = document.createElement('iframe');
        dock.id = 'cowatch-dock';
        dock.title = 'CoWatch video call';
        dock.allow = 'autoplay; picture-in-picture';
        dock.src = DOCK_URL + dockHash(mode);
      }
      const fs = document.fullscreenElement;
      const parent = fs && fs !== html ? fs : html; // outside <body>, so it isn't squeezed
      if (dock.parentNode !== parent) parent.appendChild(dock);
      const hash = dockHash(mode);
      if (!dock.src.endsWith(hash)) dock.src = DOCK_URL + hash; // only the hash changes: no reload
      styleDock(mode);
    }
    if (mode !== currentMode) {
      currentMode = mode;
      renderBar();
      // Let Netflix's player notice it has a new size.
      setTimeout(() => window.dispatchEvent(new Event('resize')), 60);
    }
  }

  function dockHash(mode) {
    if (mode === 'float') return '#float';
    if (mode === 'bars') return `#bars-${strip.edge}`;
    return '#side';
  }

  /** Height of the black band above (or below) the movie picture. */
  function blackBand(edge) {
    const W = window.innerWidth;
    const H = window.innerHeight;
    // A widescreen film (2.39:1) leaves this much black above and below it. Netflix usually
    // puts those bands inside the video itself, so they can't be measured: assume them.
    let band = (H - W / 2.39) / 2;
    // The band the player leaves when the video's shape differs from the window's.
    if (video?.videoWidth && video.videoHeight) {
      const r = video.getBoundingClientRect();
      const picH = getComputedStyle(video).objectFit === 'fill' ? r.height : Math.min(r.height, (r.width * video.videoHeight) / video.videoWidth);
      const top = r.top + (r.height - picH) / 2;
      band = Math.max(band, edge === 'top' ? top : H - (top + picH));
    }
    return band;
  }

  function stripRect() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    const auto = blackBand(strip.edge) - 6; // a little gap above the picture
    const h = Math.round(Math.min(Math.max(strip.h ?? auto, STRIP_MIN), H * 0.35));
    const w = Math.round(Math.min(Math.max(dockTiles * h * CAM_RATIO + (dockTiles - 1) * 2, 200), W - 16));
    return { x: Math.round((W - w) / 2), y: strip.edge === 'top' ? 0 : H - h, w, h };
  }

  function styleDock(mode) {
    const base = 'position:fixed;border:0;z-index:2147483647;display:block;background:#140f1f;color-scheme:dark;';
    bar.style.top = '';
    if (isSide(mode)) {
      dock.style.cssText = `${base}top:0;bottom:0;${mode}:0;width:var(--cowatch-w);height:100vh;`;
    } else if (mode === 'bars') {
      const r = stripRect();
      const radius = strip.edge === 'top' ? '0 0 14px 14px' : '14px 14px 0 0';
      dock.style.cssText = `${base}left:${r.x}px;top:${r.y}px;width:${r.w}px;height:${r.h}px;border-radius:${radius};background:transparent;`;
      if (strip.edge === 'top') bar.style.top = `${Math.max(76, r.h + 14)}px`; // the chat pill goes below the cameras
    } else {
      const p = clampFloat(floatPos || { x: window.innerWidth - FLOAT_W - 24, y: window.innerHeight - floatH() - 110 });
      dock.style.cssText = `${base}left:${p.x}px;top:${p.y}px;width:${FLOAT_W}px;height:${floatH()}px;border-radius:16px;` +
        'box-shadow:0 10px 40px rgba(0,0,0,.55);background:transparent;';
    }
  }

  function clampFloat(p) {
    return {
      x: Math.round(Math.min(Math.max(8, p.x), window.innerWidth - FLOAT_W - 8)),
      y: Math.round(Math.min(Math.max(8, p.y), window.innerHeight - floatH() - 8)),
    };
  }

  // Dragging the floating window: the iframe reports how far the pointer moved.
  window.addEventListener('message', (e) => {
    if (!dock || e.source !== dock.contentWindow || !e.data) return;
    if (e.data.cowatch === 'dock-tiles') {
      dockTiles = e.data.n === 2 ? 2 : 1;
      if (currentMode === 'float' || currentMode === 'bars') styleDock(currentMode);
    } else if (e.data.cowatch === 'dock-resize' && currentMode === 'bars') {
      const r = stripRect();
      strip.h = Math.max(STRIP_MIN, r.h + (strip.edge === 'top' ? e.data.dy : -e.data.dy));
      styleDock('bars');
    } else if (e.data.cowatch === 'dock-resize-end' || e.data.cowatch === 'dock-fit') {
      if (e.data.cowatch === 'dock-fit') strip.h = null;
      else strip.h = stripRect().h; // what's on screen, within the limits
      chrome.storage.local.set({ dockStrip: strip }).catch(() => {});
      if (currentMode === 'bars') styleDock('bars');
    } else if (e.data.cowatch === 'dock-edge') {
      strip = { ...strip, edge: strip.edge === 'top' ? 'bottom' : 'top' };
      chrome.storage.local.set({ dockStrip: strip }).catch(() => {});
      applyLayout();
    } else if (e.data.cowatch === 'dock-drag' && currentMode === 'float') {
      const r = dock.getBoundingClientRect();
      floatPos = clampFloat({ x: r.left + e.data.dx, y: r.top + e.data.dy });
      dock.style.left = `${floatPos.x}px`;
      dock.style.top = `${floatPos.y}px`;
    } else if (e.data.cowatch === 'dock-drag-end' && floatPos) {
      chrome.storage.local.set({ dockFloat: floatPos }).catch(() => {});
    } else if (e.data.cowatch === 'dock-key' && e.data.key === 'f') {
      toggleFullscreen();
    } else if (e.data.cowatch === 'dock-key' && e.data.key === ' ' && video) {
      command(video.paused ? 'play' : 'pause'); // reported to the partner like any play/pause
    }
  });

  window.addEventListener('resize', () => {
    document.documentElement.style.setProperty('--cowatch-w', `${sideWidth()}px`);
    if (dock && (currentMode === 'float' || currentMode === 'bars')) styleDock(currentMode);
  });

  // The call's buttons fade out when the mouse rests; tell it when the mouse moves over the movie.
  let lastActive = 0;
  function pageActive() {
    const now = Date.now();
    if (!dock?.contentWindow || now - lastActive < 250) return;
    lastActive = now;
    dock.contentWindow.postMessage({ cowatch: 'page-active' }, DOCK_ORIGIN);
  }
  document.addEventListener('mousemove', pageActive, { passive: true });

  // Netflix's own full screen would hide the sidebar. In sidebar mode we make the whole page
  // full screen instead, so the call stays next to the movie.
  function toggleFullscreen() {
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    else document.documentElement.requestFullscreen().catch(() => {});
  }
  function editable(t) {
    return t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));
  }
  function interceptFullscreen(e) {
    if (!isSide(currentMode)) return;
    if (e.type === 'keydown') {
      if ((e.key !== 'f' && e.key !== 'F') || e.ctrlKey || e.metaKey || e.altKey || editable(e.target)) return;
    } else if (e.type === 'click') {
      if (!e.target?.closest?.('[data-uia^="control-fullscreen"]')) return;
    } else if (e.type === 'dblclick') {
      if (e.target === host || !e.target?.closest?.('video, [data-uia="player"], .watch-video')) return;
    }
    e.preventDefault();
    e.stopImmediatePropagation();
    toggleFullscreen();
  }
  for (const t of ['keydown', 'click', 'dblclick']) window.addEventListener(t, interceptFullscreen, true);

  function readLayout(settings) {
    const l = settings?.dockLayout;
    dockLayout = ['right', 'left', 'bars', 'float', 'hidden'].includes(l) ? l : 'right';
  }
  chrome.storage.local.get(['settings', 'dockFloat', 'dockStrip']).then((r) => {
    readLayout(r.settings);
    if (r.dockFloat) floatPos = r.dockFloat;
    if (r.dockStrip) strip = { edge: r.dockStrip.edge === 'bottom' ? 'bottom' : 'top', h: Number.isFinite(r.dockStrip.h) ? r.dockStrip.h : null };
    applyLayout();
  }).catch(() => {});
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local' || !changes.settings) return;
    readLayout(changes.settings.newValue);
    applyLayout();
  });

  placeOverlay();
  bindVideo(document.querySelector('video'));
  connect();
})();
