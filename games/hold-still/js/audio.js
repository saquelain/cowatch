/*
 * Sounds (synthesised with the shared Synth kit) and a sneaky pizzicato bass line that
 * stops dead whenever a guard turns around.
 */
const S = Synth; // global from shared/synth.js (a classic script, so not on window)

S.define({
  step: { minGap: 120, play() { S.tone(900 + Math.random() * 200, 0.04, { type: 'triangle', vol: 0.03 }); } },
  hop() { S.tone(420, 0.08, { type: 'sine', vol: 0.06, slide: 640 }); },
  pose() { S.tone(660, 0.07, { type: 'square', vol: 0.035 }); S.tone(990, 0.12, { type: 'triangle', vol: 0.06, when: 0.05 }); },
  warn() { S.tone(740, 0.09, { type: 'square', vol: 0.05 }); S.tone(560, 0.16, { type: 'square', vol: 0.05, when: 0.1 }); },
  warnSoft() { S.tone(740, 0.08, { type: 'triangle', vol: 0.04 }); },
  turn() { S.noise(0.18, { vol: 0.14, from: 2400, to: 500, type: 'bandpass' }); },
  hmm: { minGap: 300, play() { S.tone(180, 0.22, { type: 'sawtooth', vol: 0.05, slide: 150 }); } },
  sus: { minGap: 260, play() { S.tone(1300, 0.03, { type: 'square', vol: 0.025 }); } },
  coin: { minGap: 40, play() { S.tone(1320, 0.05, { type: 'square', vol: 0.04 }); S.tone(1980, 0.1, { type: 'square', vol: 0.035, when: 0.05 }); } },
  busted() {
    for (let i = 0; i < 4; i++) { S.tone(880, 0.18, { type: 'sawtooth', vol: 0.07, when: i * 0.36, slide: 660 }); S.tone(660, 0.18, { type: 'sawtooth', vol: 0.07, when: i * 0.36 + 0.18, slide: 880 }); }
    S.noise(0.25, { vol: 0.2, from: 900, to: 120 });
  },
  steal() { [523, 659, 784, 1047].forEach((f, i) => S.tone(f, 0.16, { type: 'triangle', vol: 0.08, when: i * 0.08 })); S.tone(1568, 0.4, { type: 'sine', vol: 0.05, when: 0.34 }); },
  huh() { S.tone(300, 0.12, { type: 'triangle', vol: 0.07, slide: 520 }); S.tone(420, 0.16, { type: 'triangle', vol: 0.07, when: 0.2, slide: 700 }); },
  ui() { S.tone(620, 0.05, { type: 'triangle', vol: 0.05 }); },
  buy() { S.tone(880, 0.08, { type: 'square', vol: 0.04 }); S.tone(1320, 0.14, { type: 'triangle', vol: 0.06, when: 0.07 }); },
  star() { S.tone(1046, 0.12, { type: 'triangle', vol: 0.07 }); S.tone(1568, 0.2, { type: 'sine', vol: 0.05, when: 0.06 }); },
});

// ---- music -------------------------------------------------------------------
// A walking bass in E minor with a chromatic creep, plus a soft tick on the off-beats.
const E2 = 82.41, G2 = 98, A2 = 110, Bb2 = 116.54, B2 = 123.47, D2 = 73.42, D3 = 146.83, E3 = 164.81;
const BASS = [E2, 0, G2, 0, A2, 0, Bb2, A2, G2, 0, E2, 0, D2, 0, E2, 0, E2, 0, G2, 0, A2, 0, B2, D3, E3, 0, D3, 0, B2, 0, G2, A2];
const STEP = 60 / 112 / 2; // eighth notes at 112 bpm

let enabled = true, playing = false, tense = false, step = 0, next = 0, timer = null;
function tick() {
  if (!playing) return;
  const now = performance.now() / 1000;
  if (next < now) next = now + 0.02;
  while (next < now + 0.12) {
    if (enabled && !S.silent) {
      const f = BASS[step % BASS.length];
      const when = next - now;
      if (f) S.tone(tense ? f * 1.06 : f, 0.2, { type: 'triangle', vol: 0.12, when });
      if (f) S.tone(f * 2, 0.08, { type: 'sine', vol: 0.03, when });
      if (step % 2 === 1) S.noise(0.03, { vol: 0.03, from: 9000, to: 6000, type: 'highpass', when });
    }
    step++;
    next += STEP;
  }
}

export const music = {
  setEnabled(v) { enabled = !!v; },
  get enabled() { return enabled; },
  start() { if (playing) return; playing = true; tense = false; next = 0; if (!timer) timer = setInterval(tick, 30); },
  stop() { playing = false; tense = false; },
  resume() { tense = false; this.start(); },
  tension(on) { tense = on; },
};

export const audio = { play: n => S.play(n), music };
