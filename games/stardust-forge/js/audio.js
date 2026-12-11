'use strict';
/* Stardust Forge sound effects, built on the shared Synth engine. */
Synth.define({
  tap: {
    minGap: 35,
    play() {
      const f = 480 + Math.random() * 160;
      Synth.tone(f, 0.09, { type: 'sine', vol: 0.09, slide: f * 1.5 });
      Synth.tone(f * 2, 0.05, { type: 'triangle', vol: 0.025 });
    },
  },
  buy() {
    Synth.tone(587, 0.08, { type: 'triangle', vol: 0.08 });
    Synth.tone(880, 0.12, { type: 'triangle', vol: 0.08, when: 0.06 });
  },
  upgrade() {
    [523, 659, 784, 1046].forEach((f, i) => Synth.tone(f, 0.16, { type: 'triangle', vol: 0.07, when: i * 0.055 }));
  },
  comet() {
    [1175, 1397, 1760, 2093, 2637].forEach((f, i) => Synth.tone(f, 0.14, { type: 'sine', vol: 0.06, when: i * 0.04 }));
  },
  achieve() {
    [523, 659, 784].forEach(f => Synth.tone(f, 0.5, { type: 'sine', vol: 0.05 }));
    Synth.tone(1046, 0.6, { type: 'triangle', vol: 0.05, when: 0.12 });
  },
  evolve() {
    Synth.tone(220, 0.9, { type: 'sawtooth', vol: 0.03, slide: 880 });
    [440, 554, 659, 880].forEach((f, i) => Synth.tone(f, 0.4, { type: 'sine', vol: 0.05, when: 0.3 + i * 0.08 }));
  },
  nova() {
    Synth.noise(1.6, { vol: 0.35, from: 5000, to: 80 });
    Synth.tone(90, 1.4, { type: 'sine', vol: 0.25, slide: 30 });
    [262, 330, 392, 523].forEach((f, i) => Synth.tone(f, 0.8, { type: 'triangle', vol: 0.04, when: 0.6 + i * 0.1 }));
  },
  milestone() {
    Synth.tone(784, 0.12, { type: 'square', vol: 0.03 });
    Synth.tone(1175, 0.25, { type: 'square', vol: 0.03, when: 0.08 });
  },
  error() { Synth.tone(160, 0.12, { type: 'square', vol: 0.03, slide: 120 }); },
  ui() { Synth.tone(900, 0.04, { type: 'sine', vol: 0.03 }); },
});

/* The rest of Stardust Forge talks to "Sfx". */
const Sfx = Synth;
