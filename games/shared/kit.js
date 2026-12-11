'use strict';
/*
 * Shared game kit: DOM helpers, toasts, modals, saves and the boot/loop sequence.
 * Needs: format.js, platform.js, synth.js (loaded before this file) and kit.css.
 *
 *   Kit.boot({
 *     init()      // after the SDK is ready: load save, build UI (may be async)
 *     frame(dt)   // every animation frame while not paused (dt in seconds, capped)
 *     save()      // return a string/object to store, called every 10 s and when the page hides
 *     saveKey     // storage key
 *     onAway(sec) // optional: page was hidden / device slept for `sec` seconds
 *   });
 */
const Kit = (() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  function el(tag, cls, html) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }

  // ---- toasts --------------------------------------------------------------
  function toastBox() {
    let box = $('#kit-toasts');
    if (!box) { box = el('div'); box.id = 'kit-toasts'; document.body.appendChild(box); }
    return box;
  }
  function toast(icon, title, text = '', kind = '') {
    const box = toastBox();
    const t = el('div', `kit-toast ${kind}`,
      `<div class="kit-t-icon">${icon}</div><div class="kit-t-body"><b>${title}</b>${text ? `<div>${text}</div>` : ''}</div>`);
    box.appendChild(t);
    while (box.children.length > 3) box.firstChild.remove();
    setTimeout(() => t.classList.add('out'), 3000);
    setTimeout(() => t.remove(), 3500);
  }

  // ---- modals --------------------------------------------------------------
  let modalOpen = false;
  let onModalClose = null;
  function modalEls() {
    let back = $('#kit-modal-back');
    if (!back) {
      back = el('div', 'hidden');
      back.id = 'kit-modal-back';
      back.appendChild(el('div', 'kit-modal'));
      document.body.appendChild(back);
    }
    return { back, m: back.firstChild };
  }
  /**
   * buttons: [{ label, cls, onClick(modalEl) }] – return false from onClick to keep the modal open.
   * cls 'wide' makes the modal wider (for shops / lists).
   */
  function modal({ title, body, buttons = [], dismissable = true, cls = '', onClose = null }) {
    const { back, m } = modalEls();
    m.className = `kit-modal ${cls}`;
    m.innerHTML = `${dismissable ? '<button class="kit-x" aria-label="Close">✕</button>' : ''}
      <h2>${title}</h2><div class="kit-modal-body">${body}</div><div class="kit-modal-buttons"></div>`;
    const bar = m.querySelector('.kit-modal-buttons');
    if (!buttons.length) bar.remove();
    buttons.forEach(b => {
      const btn = el('button', `kit-btn ${b.cls || ''}`, b.label);
      btn.addEventListener('click', () => {
        Synth.play('ui');
        const r = b.onClick ? b.onClick(m) : undefined;
        if (r === false) return;
        closeModal();
      });
      bar.appendChild(btn);
    });
    const x = m.querySelector('.kit-x');
    if (x) x.addEventListener('click', () => { Synth.play('ui'); closeModal(); });
    back.onclick = e => { if (e.target === back && dismissable) closeModal(); };
    back.classList.remove('hidden');
    modalOpen = true;
    onModalClose = onClose;
    return m;
  }
  function closeModal() {
    const back = $('#kit-modal-back');
    if (back) back.classList.add('hidden');
    modalOpen = false;
    const cb = onModalClose;
    onModalClose = null;
    if (cb) cb();
  }

  function shake(node) {
    if (!node) return;
    node.classList.remove('kit-shake');
    void node.offsetWidth;
    node.classList.add('kit-shake');
  }

  // ---- saves ---------------------------------------------------------------
  /** Load JSON from storage and fill in any missing fields from `defaults` (deep for plain objects). */
  function loadSave(key, defaults) {
    const base = JSON.parse(JSON.stringify(defaults));
    const raw = Platform.load(key);
    if (!raw) return base;
    try { return fillDefaults(base, JSON.parse(raw)); } catch (e) { console.warn('Bad save, starting fresh', e); return base; }
  }
  function fillDefaults(base, data) {
    if (!data || typeof data !== 'object') return base;
    for (const k in data) {
      const b = base[k], d = data[k];
      if (b && typeof b === 'object' && !Array.isArray(b) && d && typeof d === 'object' && !Array.isArray(d)) {
        base[k] = fillDefaults(b, d);
      } else if (b === undefined || typeof b === typeof d) {
        base[k] = d;
      }
    }
    return base;
  }

  // ---- boot & loop ---------------------------------------------------------
  let paused = false;
  async function boot(opts) {
    const { init, frame, save, saveKey, onAway } = opts;
    let last = performance.now();
    const doSave = () => {
      try {
        const v = save && save();
        if (v != null) Platform.save(saveKey, typeof v === 'string' ? v : JSON.stringify(v));
      } catch (e) { console.warn('save failed', e); }
    };
    try {
      await Platform.init();
      Platform.loadingStart();
      Platform.on('mute', m => Synth.setPlatformMuted(m));
      Platform.on('pause', () => { paused = true; Synth.suspend(); });
      Platform.on('resume', () => { paused = false; Synth.resume(); last = performance.now(); });
      await init();
      Platform.loadingStop();
    } catch (e) {
      console.error(e);
      const sub = $('#loading .load-sub');
      if (sub) sub.textContent = 'Something went wrong. Please reload.';
      return;
    }
    const loading = $('#loading');
    if (loading) { loading.classList.add('gone'); setTimeout(() => loading.remove(), 700); }
    Platform.gameplayStart();

    document.addEventListener('visibilitychange', () => { if (document.hidden) doSave(); });
    window.addEventListener('pagehide', doSave);
    setInterval(doSave, 10000);
    Kit.save = doSave;

    last = performance.now();
    function loop(now) {
      requestAnimationFrame(loop);
      let dt = (now - last) / 1000;
      last = now;
      if (paused) return;
      if (dt > 3) { if (onAway) onAway(dt); dt = 0; }
      frame(Math.min(dt, 1 / 20));
    }
    requestAnimationFrame(loop);
  }

  return {
    $, $$, el, toast, modal, closeModal, shake, loadSave, boot,
    save() { /* replaced after boot */ },
    get modalOpen() { return modalOpen; },
    get paused() { return paused; },
  };
})();
