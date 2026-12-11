'use strict';
/* Tiny synthesised sound effects (Web Audio), no audio files needed. */
const Sfx = (() => {
  let ac = null;
  let master = null;
  let enabled = true;
  let platformMuted = false;
  let suspended = false;
  let lastTap = 0;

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

  function noise(dur, { vol = 0.2, from = 3000, to = 200, when = 0 } = {}) {
    const a = ctx();
    if (!a) return;
    const t0 = a.currentTime + when;
    const len = Math.floor(a.sampleRate * dur);
    const buf = a.createBuffer(1, len, a.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = a.createBufferSource();
    src.buffer = buf;
    const f = a.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(from, t0);
    f.frequency.exponentialRampToValueAtTime(to, t0 + dur);
    const g = a.createGain();
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t0);
  }

  const sounds = {
    tap() {
      const now = performance.now();
      if (now - lastTap < 35) return;
      lastTap = now;
      const f = 480 + Math.random() * 160;
      tone(f, 0.09, { type: 'sine', vol: 0.09, slide: f * 1.5 });
      tone(f * 2, 0.05, { type: 'triangle', vol: 0.025 });
    },
    buy() {
      tone(587, 0.08, { type: 'triangle', vol: 0.08 });
      tone(880, 0.12, { type: 'triangle', vol: 0.08, when: 0.06 });
    },
    upgrade() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, { type: 'triangle', vol: 0.07, when: i * 0.055 }));
    },
    comet() {
      [1175, 1397, 1760, 2093, 2637].forEach((f, i) => tone(f, 0.14, { type: 'sine', vol: 0.06, when: i * 0.04 }));
    },
    achieve() {
      [523, 659, 784].forEach(f => tone(f, 0.5, { type: 'sine', vol: 0.05 }));
      tone(1046, 0.6, { type: 'triangle', vol: 0.05, when: 0.12 });
    },
    evolve() {
      tone(220, 0.9, { type: 'sawtooth', vol: 0.03, slide: 880 });
      [440, 554, 659, 880].forEach((f, i) => tone(f, 0.4, { type: 'sine', vol: 0.05, when: 0.3 + i * 0.08 }));
    },
    nova() {
      noise(1.6, { vol: 0.35, from: 5000, to: 80 });
      tone(90, 1.4, { type: 'sine', vol: 0.25, slide: 30 });
      [262, 330, 392, 523].forEach((f, i) => tone(f, 0.8, { type: 'triangle', vol: 0.04, when: 0.6 + i * 0.1 }));
    },
    milestone() {
      tone(784, 0.12, { type: 'square', vol: 0.03 });
      tone(1175, 0.25, { type: 'square', vol: 0.03, when: 0.08 });
    },
    error() { tone(160, 0.12, { type: 'square', vol: 0.03, slide: 120 }); },
    ui() { tone(900, 0.04, { type: 'sine', vol: 0.03 }); },
  };

  function play(name) {
    if (!enabled || platformMuted || suspended) return;
    try { if (sounds[name]) sounds[name](); } catch (e) { /* audio is optional */ }
  }

  function suspend() { suspended = true; if (ac) ac.suspend(); }
  function resume() { suspended = false; if (ac) ac.resume(); }

  return {
    play, suspend, resume,
    setEnabled(v) { enabled = !!v; },
    setPlatformMuted(v) { platformMuted = !!v; },
    get enabled() { return enabled; },
  };
})();
