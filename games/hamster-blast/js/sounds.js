'use strict';
/* Hamster Blast sound effects (shared Synth engine). */
let seedCombo = 0;
let seedComboT = 0;

Synth.define({
  ui() { Synth.tone(900, 0.05, { type: 'sine', vol: 0.04 }); },
  click() { Synth.tone(520, 0.06, { type: 'square', vol: 0.04 }); },
  error() { Synth.tone(170, 0.14, { type: 'square', vol: 0.04, slide: 120 }); },
  launch() {
    Synth.noise(0.7, { vol: 0.45, from: 2400, to: 90 });
    Synth.tone(110, 0.5, { type: 'sine', vol: 0.35, slide: 45 });
  },
  perfect() {
    [784, 988, 1175, 1568].forEach((f, i) => Synth.tone(f, 0.15, { type: 'triangle', vol: 0.06, when: 0.15 + i * 0.05 }));
  },
  bounce: { minGap: 60, play() { Synth.noise(0.12, { vol: 0.25, from: 900, to: 120 }); Synth.tone(140, 0.12, { vol: 0.15, slide: 80 }); } },
  softBounce: { minGap: 60, play() { Synth.noise(0.08, { vol: 0.12, from: 600, to: 100 }); } },
  mud: { minGap: 120, play() { Synth.noise(0.25, { vol: 0.25, from: 400, to: 60 }); Synth.tone(90, 0.2, { vol: 0.15, slide: 60 }); } },
  boing() {
    Synth.tone(180, 0.35, { type: 'sine', vol: 0.18, slide: 720 });
    Synth.tone(360, 0.25, { type: 'triangle', vol: 0.05, slide: 1100, when: 0.03 });
  },
  seed: {
    minGap: 30,
    play() {
      const now = performance.now();
      seedCombo = now - seedComboT < 600 ? Math.min(seedCombo + 1, 12) : 0;
      seedComboT = now;
      const f = 880 * Math.pow(2, seedCombo / 12);
      Synth.tone(f, 0.08, { type: 'sine', vol: 0.07 });
      Synth.tone(f * 1.5, 0.06, { type: 'triangle', vol: 0.03, when: 0.03 });
    },
  },
  gold() { [1046, 1318, 1568, 2093].forEach((f, i) => Synth.tone(f, 0.12, { type: 'triangle', vol: 0.06, when: i * 0.04 })); },
  ring() {
    Synth.noise(0.4, { vol: 0.2, from: 500, to: 4000, type: 'bandpass' });
    Synth.tone(660, 0.3, { type: 'sine', vol: 0.08, slide: 1320 });
  },
  bird() { Synth.tone(1500, 0.08, { type: 'square', vol: 0.04, slide: 2200 }); Synth.tone(1800, 0.1, { type: 'square', vol: 0.04, slide: 1200, when: 0.08 }); },
  pop() { Synth.noise(0.09, { vol: 0.4, from: 6000, to: 1500, type: 'highpass' }); },
  boost: { minGap: 110, play() { Synth.noise(0.14, { vol: 0.1, from: 1600, to: 300 }); } },
  biome() { [523, 659, 784, 1046, 1318].forEach((f, i) => Synth.tone(f, 0.25, { type: 'triangle', vol: 0.06, when: i * 0.08 })); },
  goal() { [659, 880, 1175].forEach((f, i) => Synth.tone(f, 0.2, { type: 'square', vol: 0.035, when: i * 0.07 })); },
  mission() { [523, 784, 1046].forEach((f, i) => Synth.tone(f, 0.3, { type: 'triangle', vol: 0.07, when: i * 0.09 })); },
  end() { Synth.tone(392, 0.2, { type: 'triangle', vol: 0.06 }); Synth.tone(330, 0.3, { type: 'triangle', vol: 0.06, when: 0.15 }); },
  best() {
    [523, 659, 784, 1046].forEach((f, i) => Synth.tone(f, 0.22, { type: 'square', vol: 0.035, when: i * 0.1 }));
    [784, 1046].forEach(f => Synth.tone(f, 0.6, { type: 'triangle', vol: 0.05, when: 0.42 }));
  },
  buy() { Synth.tone(660, 0.08, { type: 'triangle', vol: 0.08 }); Synth.tone(990, 0.14, { type: 'triangle', vol: 0.08, when: 0.07 }); },
  coins() { [1200, 1500, 1800, 1500, 2000].forEach((f, i) => Synth.tone(f, 0.08, { type: 'sine', vol: 0.05, when: i * 0.045 })); },
});
