'use strict';
/*
 * Shared synthesised sound engine (Web Audio). No audio files needed.
 * A game registers its own sounds with Synth.define({ name() { Synth.tone(...) } })
 * and plays them with Synth.play('name').
 */
const Synth = (() => {
  let ac = null;
  let master = null;
  let enabled = true;
  let platformMuted = false;
  let suspended = false;
  const sounds = {};
  const lastPlayed = {};

  function ctx() {
    if (!ac) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ac = new AC();
      master = ac.createGain();
      master.gain.value = 0.45;
      master.connect(ac.destination);
    }
    if (ac.state === 'suspended' && !suspended) ac.resume();
    return ac;
  }

  /** One oscillator note. */
  function tone(freq, dur, { type = 'sine', vol = 0.1, when = 0, slide = null } = {}) {
    const a = ctx();
    if (!a) return;
    const t0 = a.currentTime + when;
    const o = a.createOscillator();
    const g = a.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(slide, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  }

  /** A burst of filtered noise (whoosh, explosion, thud). */
  function noise(dur, { vol = 0.2, from = 3000, to = 200, when = 0, type = 'lowpass' } = {}) {
    const a = ctx();
    if (!a) return;
    const t0 = a.currentTime + when;
    const len = Math.max(1, Math.floor(a.sampleRate * dur));
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(from, t0);
    f.frequency.exponentialRampToValueAtTime(Math.max(20, to), t0 + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  /** Register sounds: { name: function } or { name: { play, minGap } } (minGap in ms throttles spam). */
  function define(map) {
    for (const k in map) {
      const v = map[k];
      sounds[k] = typeof v === 'function' ? { play: v, minGap: 0 } : v;
    }
  }

  function play(name) {
    if (!enabled || platformMuted || suspended) return;
    const s = sounds[name];
    if (!s) return;
    const now = performance.now();
    if (s.minGap && now - (lastPlayed[name] || 0) < s.minGap) return;
    lastPlayed[name] = now;
    try { s.play(); } catch (e) { /* audio is optional */ }
  }

  function suspend() { suspended = true; if (ac) ac.suspend(); }
  function resume() { suspended = false; if (ac) ac.resume(); }

  return {
    define, play, tone, noise, suspend, resume,
    setEnabled(v) { enabled = !!v; },
    setPlatformMuted(v) { platformMuted = !!v; },
    get enabled() { return enabled; },
    /** true when nothing should be heard (sound off, muted by the portal, or paused) */
    get silent() { return !enabled || platformMuted || suspended; },
    /** the AudioContext (created on first use) and the master gain, for games that build their own long-running nodes */
    get context() { return ctx(); },
    get output() { ctx(); return master; },
  };
})();
