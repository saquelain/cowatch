/*
 * Sounds (synthesised with the shared Synth kit) and the tension score.
 *
 * The music is a heartbeat over a dark drone. The game reports how much danger the thief is in
 * (0 = calm, 1 = chased) and the score creeps after it: the heartbeat speeds up from about 56 to
 * 150 beats a minute and gets louder, the drone opens up, a pulsing two-note figure comes in,
 * then nervous high strings, and in a chase, drums. It rises slowly and calms down even slower,
 * so a close call keeps your pulse up for a while.
 */
const S = Synth; // global from shared/synth.js (a classic script, so not on window)

S.define({
  step: { minGap: 150, play() { S.noise(0.05, { vol: 0.05, from: 1400, to: 300, type: 'bandpass' }); } },
  run: { minGap: 120, play() { S.noise(0.07, { vol: 0.11, from: 1800, to: 250, type: 'bandpass' }); S.tone(90, 0.06, { type: 'sine', vol: 0.05 }); } },
  pose() { S.tone(660, 0.07, { type: 'square', vol: 0.035 }); S.tone(990, 0.12, { type: 'triangle', vol: 0.06, when: 0.05 }); },
  pickup() { S.noise(0.06, { vol: 0.12, from: 3000, to: 1200, type: 'bandpass' }); S.tone(520, 0.08, { type: 'triangle', vol: 0.05, when: 0.04 }); },
  coin: { minGap: 40, play() { S.tone(1320, 0.05, { type: 'square', vol: 0.04 }); S.tone(1980, 0.12, { type: 'square', vol: 0.035, when: 0.05 }); } },
  bonk() {
    // a thud into the wall, a wobble and a groan
    S.noise(0.18, { vol: 0.3, from: 700, to: 60 });
    S.tone(110, 0.25, { type: 'sine', vol: 0.2, slide: 55 });
    S.tone(520, 0.5, { type: 'triangle', vol: 0.05, when: 0.12, slide: 300 });
    S.tone(180, 0.45, { type: 'sawtooth', vol: 0.035, when: 0.5, slide: 120 });
  },
  jump() { S.noise(0.1, { vol: 0.06, from: 900, to: 2200, type: 'bandpass' }); },
  land: { minGap: 120, play() { S.noise(0.09, { vol: 0.1, from: 700, to: 200, type: 'bandpass' }); S.tone(80, 0.08, { type: 'sine', vol: 0.06 }); } },
  grab() { S.tone(330, 0.06, { type: 'square', vol: 0.03 }); S.noise(0.12, { vol: 0.07, from: 3000, to: 1500, type: 'bandpass' }); },
  laser: { minGap: 400, play() { for (let i = 0; i < 4; i++) S.tone(1600, 0.07, { type: 'square', vol: 0.04, when: i * 0.09, slide: 1200 }); } },
  clang() { S.tone(1150, 0.5, { type: 'triangle', vol: 0.09, slide: 1100 }); S.tone(1720, 0.35, { type: 'sine', vol: 0.05 }); S.tone(560, 0.6, { type: 'triangle', vol: 0.06, slide: 540 }); S.noise(0.06, { vol: 0.12, from: 4000, to: 1500, type: 'bandpass' }); },
  glass() { S.tone(2400, 0.12, { type: 'sine', vol: 0.04 }); S.tone(3100, 0.16, { type: 'sine', vol: 0.03, when: 0.05 }); S.noise(0.08, { vol: 0.05, from: 6000, to: 3000, type: 'highpass' }); },
  throw() { S.noise(0.2, { vol: 0.09, from: 600, to: 2400, type: 'bandpass' }); },
  clink() {
    S.tone(2200, 0.06, { type: 'square', vol: 0.05 }); S.tone(1650, 0.09, { type: 'triangle', vol: 0.06, when: 0.07 });
    S.tone(2400, 0.05, { type: 'triangle', vol: 0.035, when: 0.16 });
    S.noise(0.1, { vol: 0.12, from: 5000, to: 1500, type: 'highpass' });
  },
  hmm: { minGap: 900, play() { S.tone(170, 0.28, { type: 'sawtooth', vol: 0.045, slide: 140 }); } },
  huh: { minGap: 500, play() { S.tone(300, 0.12, { type: 'triangle', vol: 0.07, slide: 520 }); S.tone(420, 0.16, { type: 'triangle', vol: 0.07, when: 0.2, slide: 700 }); } },
  spotted() {
    // the "!" stab: a low hit and a screech of strings
    S.noise(0.35, { vol: 0.25, from: 600, to: 60 });
    S.tone(55, 0.5, { type: 'sine', vol: 0.18, slide: 38 });
    [880, 932, 988].forEach(f => S.tone(f, 0.5, { type: 'sawtooth', vol: 0.03, slide: f * 1.06 }));
  },
  camAlarm() { for (let i = 0; i < 3; i++) S.tone(1240, 0.09, { type: 'square', vol: 0.045, when: i * 0.14 }); },
  steal() { [523, 659, 784, 1047].forEach((f, i) => S.tone(f, 0.16, { type: 'triangle', vol: 0.07, when: i * 0.08 })); },
  alarm() { for (let i = 0; i < 3; i++) S.tone(660, 0.55, { type: 'square', vol: 0.04, when: i * 0.6, slide: 990 }); },
  busted() {
    S.noise(0.4, { vol: 0.25, from: 900, to: 80 });
    [392, 370, 349, 330].forEach((f, i) => S.tone(f, 0.3, { type: 'sawtooth', vol: 0.06, when: 0.2 + i * 0.28, slide: f * 0.97 }));
    S.tone(65, 0.9, { type: 'sine', vol: 0.15, when: 1.04, slide: 45 });
  },
  escape() { [392, 494, 587, 784, 988].forEach((f, i) => S.tone(f, 0.22, { type: 'triangle', vol: 0.07, when: i * 0.09 })); S.tone(1568, 0.5, { type: 'sine', vol: 0.04, when: 0.45 }); },
  ui() { S.tone(620, 0.05, { type: 'triangle', vol: 0.05 }); },
  buy() { S.tone(880, 0.08, { type: 'square', vol: 0.04 }); S.tone(1320, 0.14, { type: 'triangle', vol: 0.06, when: 0.07 }); },
  star() { S.tone(1046, 0.12, { type: 'triangle', vol: 0.07 }); S.tone(1568, 0.2, { type: 'sine', vol: 0.05, when: 0.06 }); },
});

// ---- the tension score ----------------------------------------------------------------
const E1 = 41.2, F1 = 43.65, B1 = 61.74;
const PULSE = [82.41, 87.31, 82.41, 87.31, 82.41, 87.31, 77.78, 87.31]; // E2/F2 creeping, D#2 to turn

let enabled = true, playing = false, timer = null;
let target = 0, level = 0, alarm = false;
let nodes = null, nextBeat = 0, beat = 0, lastT = 0;

const ctx = () => S.context;

function build() {
  const ac = ctx();
  if (!ac || nodes) return nodes;
  const out = ac.createGain(); out.gain.value = 0; out.connect(S.output);
  // drone: detuned saws through a lowpass that opens with danger
  const droneF = ac.createBiquadFilter(); droneF.type = 'lowpass'; droneF.frequency.value = 180; droneF.Q.value = 4;
  const droneG = ac.createGain(); droneG.gain.value = 0.06;
  droneF.connect(droneG); droneG.connect(out);
  const oscs = [];
  for (const [f, det] of [[E1, -6], [E1, 7], [B1, 3], [F1 * 2, 0]]) {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
    const g = ac.createGain(); g.gain.value = f === F1 * 2 ? 0 : 0.5; // the F (a nasty minor second) only in danger
    o.connect(g); g.connect(droneF); o.start(); oscs.push({ o, g });
  }
  // slow wobble on the filter
  const lfo = ac.createOscillator(); lfo.frequency.value = 0.13;
  const lfoG = ac.createGain(); lfoG.gain.value = 60; lfo.connect(lfoG); lfoG.connect(droneF.frequency); lfo.start();
  // nervous strings: a high cluster with a fast tremolo
  const strF = ac.createBiquadFilter(); strF.type = 'bandpass'; strF.frequency.value = 1500; strF.Q.value = 0.8;
  const strG = ac.createGain(); strG.gain.value = 0;
  const trem = ac.createGain(); trem.gain.value = 0.5;
  const tremL = ac.createOscillator(); tremL.frequency.value = 11; const tremD = ac.createGain(); tremD.gain.value = 0.5;
  tremL.connect(tremD); tremD.connect(trem.gain); tremL.start();
  strF.connect(trem); trem.connect(strG); strG.connect(out);
  for (const f of [659.3, 698.5, 987.8]) {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = Math.random() * 10 - 5;
    const g = ac.createGain(); g.gain.value = 0.2; o.connect(g); g.connect(strF); o.start(); oscs.push({ o, g });
  }
  // the museum alarm siren (after the steal), far away and dull
  const sir = ac.createOscillator(); sir.type = 'triangle'; sir.frequency.value = 700;
  const sirL = ac.createOscillator(); sirL.frequency.value = 0.45; const sirD = ac.createGain(); sirD.gain.value = 160;
  sirL.connect(sirD); sirD.connect(sir.frequency); sirL.start();
  const sirF = ac.createBiquadFilter(); sirF.type = 'lowpass'; sirF.frequency.value = 1200;
  const sirG = ac.createGain(); sirG.gain.value = 0;
  sir.connect(sirF); sirF.connect(sirG); sirG.connect(out); sir.start();
  nodes = { out, droneF, droneG, oscs, strG, sirG };
  return nodes;
}

/** a heartbeat thump: a low sine falling in pitch, with a soft click on top */
function thump(when, vol, pitch) {
  const ac = ctx();
  const t0 = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = 'sine';
  o.frequency.setValueAtTime(pitch, t0); o.frequency.exponentialRampToValueAtTime(pitch * 0.55, t0 + 0.16);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
  o.connect(g); g.connect(nodes.out); o.start(t0); o.stop(t0 + 0.3);
}
function pluck(when, f, vol, dur = 0.18) {
  const ac = ctx();
  const t0 = ac.currentTime + when;
  const o = ac.createOscillator(), g = ac.createGain(), fl = ac.createBiquadFilter();
  o.type = 'sawtooth'; o.frequency.value = f;
  fl.type = 'lowpass'; fl.frequency.setValueAtTime(900 + level * 900, t0); fl.frequency.exponentialRampToValueAtTime(200, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(fl); fl.connect(g); g.connect(nodes.out); o.start(t0); o.stop(t0 + dur + 0.05);
}
function drum(when, vol) {
  const ac = ctx();
  const t0 = ac.currentTime + when;
  const len = Math.floor(ac.sampleRate * 0.25);
  const buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 500;
  const g = ac.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(nodes.out); src.start(t0);
  thump(when, vol * 0.8, 110);
}

function tick() {
  const ac = ctx();
  if (!ac || !nodes) return;
  const now = performance.now() / 1000, dt = Math.min(0.2, now - (lastT || now)); lastT = now;
  // creep towards the danger level: up slowly (faster when chased), down slower still
  const rate = target > level ? (target > 0.95 ? 0.7 : 0.15) : 0.08;
  level += Math.max(-rate * dt, Math.min(rate * dt, target - level));
  const L = level, t = ac.currentTime, silent = !enabled || S.silent;
  const vol = !playing || silent ? 0 : 0.55 + L * 0.75;
  nodes.out.gain.setTargetAtTime(vol, t, playing ? 0.4 : 0.6);
  nodes.droneF.frequency.setTargetAtTime(160 + L * L * 1400, t, 0.3);
  nodes.droneG.gain.setTargetAtTime(0.05 + L * 0.06, t, 0.3);
  nodes.oscs[3].g.gain.setTargetAtTime(L > 0.45 ? (L - 0.45) * 0.9 : 0, t, 0.4);
  nodes.strG.gain.setTargetAtTime(L > 0.55 ? (L - 0.55) * 0.07 : 0, t, 0.4);
  nodes.sirG.gain.setTargetAtTime(alarm && playing ? 0.012 : 0, t, 0.5);
  if (!playing || silent) { nextBeat = 0; return; }
  // schedule the next beats a little ahead
  const bpm = 56 + L * 94, gap = 60 / bpm;
  if (nextBeat < now) nextBeat = now + 0.05;
  while (nextBeat < now + 0.15) {
    const w = nextBeat - now;
    const hv = 0.16 + L * 0.3;
    thump(w, hv, 64 + L * 14);           // lub
    thump(w + 0.13 + (1 - L) * 0.05, hv * 0.6, 56 + L * 10); // dub
    if (L > 0.3) {                       // the creeping two-note pulse, twice per beat
      const pv = Math.min(1, (L - 0.3) * 2.5) * 0.07;
      pluck(w, PULSE[(beat * 2) % 8], pv);
      pluck(w + gap / 2, PULSE[(beat * 2 + 1) % 8], pv * 0.8);
    }
    if (L > 0.85) {                      // chase drums
      const dv = (L - 0.85) / 0.15 * 0.22;
      drum(w, dv);
      if (beat % 2) drum(w + gap * 0.75, dv * 0.6);
    }
    beat++;
    nextBeat += gap;
  }
}

export const music = {
  setEnabled(v) { enabled = !!v; },
  get enabled() { return enabled; },
  get level() { return level; },
  start(calm = 0.1) {
    if (!build()) return;
    playing = true; alarm = false; level = Math.min(level, calm); target = calm;
    if (!timer) { lastT = 0; timer = setInterval(tick, 40); }
  },
  stop() { playing = false; alarm = false; target = 0; },
  setTension(v) { target = Math.max(0, Math.min(1, v)); },
  setAlarm(v) { alarm = !!v; },
};

export const audio = { play: n => S.play(n), music };
