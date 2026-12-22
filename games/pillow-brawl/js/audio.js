/* Sounds and the bouncy bedtime band, all synthesised with the shared Synth kit. */
const S = Synth; // global (classic script)
const boing = (f, v = 0.09, w = 0) => { S.tone(f, 0.16, { type: 'sine', vol: v, slide: f * 2.1, when: w }); S.tone(f * 2.02, 0.12, { type: 'triangle', vol: v * 0.35, slide: f * 3.8, when: w }); };
S.define({
  hop: { minGap: 50, play() { boing(150 + Math.random() * 25); } }, superhop() { boing(200, 0.11); boing(300, 0.07, 0.07); },
  land: { minGap: 70, play() { S.noise(0.12, { vol: 0.13, from: 500, to: 90 }); S.tone(95, 0.12, { vol: 0.09, slide: 60 }); } },
  whoosh: { minGap: 40, play() { S.noise(0.2, { vol: 0.11, from: 500, to: 2600, type: 'bandpass' }); } },
  whooshBig() { S.noise(0.34, { vol: 0.2, from: 260, to: 3000, type: 'bandpass' }); S.tone(120, 0.3, { type: 'sawtooth', vol: 0.03, slide: 320 }); },
  wind: { minGap: 80, play() { S.tone(190, 0.5, { type: 'triangle', vol: 0.028, slide: 400 }); } },
  full: { minGap: 60, play() { S.tone(1320, 0.07, { type: 'triangle', vol: 0.07 }); S.tone(1980, 0.12, { vol: 0.05, when: 0.04 }); } },
  smack: { minGap: 30, play() { S.noise(0.13, { vol: 0.34, from: 1700, to: 120 }); S.tone(150, 0.16, { vol: 0.2, slide: 62 }); S.noise(0.3, { vol: 0.05, from: 5000, to: 1800, type: 'highpass', when: 0.03 }); } },
  smackBig() { S.noise(0.24, { vol: 0.46, from: 2400, to: 80 }); S.tone(170, 0.3, { vol: 0.32, slide: 42 }); S.noise(0.5, { vol: 0.07, from: 6000, to: 1600, type: 'highpass', when: 0.04 }); S.tone(700, 0.1, { type: 'square', vol: 0.03, slide: 240 }); },
  perfect() { [1047, 1319, 1568, 2093].forEach((f, i) => S.tone(f, 0.14, { type: 'triangle', vol: 0.07, when: i * 0.045 })); },
  counter() { S.tone(880, 0.09, { type: 'square', vol: 0.05 }); S.tone(1175, 0.16, { type: 'square', vol: 0.045, when: 0.08 }); },
  clash() { S.noise(0.25, { vol: 0.32, from: 1200, to: 200 }); S.tone(260, 0.2, { type: 'triangle', vol: 0.1, slide: 520 }); S.tone(330, 0.2, { type: 'triangle', vol: 0.08, slide: 660, when: 0.02 }); },
  stomp() { boing(330, 0.13); S.noise(0.1, { vol: 0.18, from: 900, to: 150 }); }, teeter: { minGap: 500, play() { for (let i = 0; i < 4; i++) S.tone(560 + (i % 2) * 90, 0.09, { type: 'triangle', vol: 0.055, when: i * 0.1 }); } },
  super() { for (let i = 0; i < 7; i++) S.tone(262 * Math.pow(2, i / 6 * 1.5), 0.12, { type: 'sawtooth', vol: 0.035, when: i * 0.035 }); S.noise(0.5, { vol: 0.1, from: 300, to: 4500, type: 'bandpass' }); },
  boom() { S.noise(0.7, { vol: 0.5, from: 1500, to: 40 }); S.tone(90, 0.6, { vol: 0.35, slide: 30 }); }, bump() { S.noise(0.22, { vol: 0.24, from: 600, to: 60 }); boing(120, 0.12, 0.04); }, honk() { S.tone(349, 0.2, { type: 'sawtooth', vol: 0.05 }); S.tone(440, 0.2, { type: 'sawtooth', vol: 0.045 }); S.tone(349, 0.3, { type: 'sawtooth', vol: 0.05, when: 0.26 }); S.tone(440, 0.3, { type: 'sawtooth', vol: 0.045, when: 0.26 }); },
  meow() { S.tone(620, 0.18, { type: 'sawtooth', vol: 0.045, slide: 980 }); S.tone(980, 0.3, { type: 'sawtooth', vol: 0.04, slide: 480, when: 0.17 }); }, yowl() { S.tone(900, 0.35, { type: 'sawtooth', vol: 0.06, slide: 1500 }); S.noise(0.2, { vol: 0.08, from: 5000, to: 2500, type: 'highpass', when: 0.2 }); },
  splash() { S.noise(0.9, { vol: 0.42, from: 3200, to: 250 }); S.noise(0.5, { vol: 0.15, from: 900, to: 4000, type: 'bandpass', when: 0.1 }); for (let i = 0; i < 5; i++) S.tone(420 + i * 130, 0.08, { vol: 0.05, slide: 900 + i * 90, when: 0.35 + i * 0.08 }); }, fall() { S.tone(1200, 0.9, { type: 'triangle', vol: 0.07, slide: 170 }); }, thud() { S.noise(0.3, { vol: 0.42, from: 420, to: 40 }); S.tone(75, 0.3, { vol: 0.28, slide: 38 }); },
  poof() { S.noise(0.3, { vol: 0.16, from: 3500, to: 700, type: 'bandpass' }); }, snore() { S.noise(0.75, { vol: 0.09, from: 190, to: 420, type: 'bandpass' }); S.tone(82, 0.7, { type: 'sawtooth', vol: 0.028, slide: 118 }); S.tone(900, 0.5, { vol: 0.02, slide: 520, when: 0.85 }); },
  bell() { [1568, 2093, 3136].forEach(f => S.tone(f, 0.9, { vol: 0.05 })); S.tone(1568, 0.9, { vol: 0.05, when: 0.16 }); }, tick() { S.tone(784, 0.09, { type: 'square', vol: 0.04 }); },
  roundwin() { [523, 659, 784, 1047].forEach((f, i) => S.tone(f, 0.2, { type: 'triangle', vol: 0.09, when: i * 0.09 })); }, roundlose() { [440, 415, 392, 330].forEach((f, i) => S.tone(f, 0.26, { type: 'triangle', vol: 0.08, when: i * 0.15, slide: f * 0.95 })); },
  victory() { [[523, 0], [523, 0.13], [523, 0.26], [659, 0.4], [587, 0.62], [659, 0.75], [784, 0.95]].forEach(([f, w]) => { S.tone(f, 0.22, { type: 'square', vol: 0.045, when: w }); S.tone(f * 1.5, 0.22, { type: 'triangle', vol: 0.05, when: w }); }); }, defeat() { [392, 370, 349, 262].forEach((f, i) => S.tone(f, i === 3 ? 0.9 : 0.3, { type: 'sawtooth', vol: 0.045, when: i * 0.32, slide: f * 0.94 })); },
  dodge() { S.noise(0.16, { vol: 0.09, from: 900, to: 4200, type: 'bandpass' }); S.tone(988, 0.08, { type: 'triangle', vol: 0.06, when: 0.03 }); S.tone(1480, 0.13, { type: 'triangle', vol: 0.06, when: 0.09 }); },
  chute() { S.tone(1568, 0.5, { type: 'triangle', vol: 0.045, slide: 880 }); S.tone(2093, 0.4, { vol: 0.02, slide: 1175, when: 0.05 }); }, plop: { minGap: 60, play() { S.tone(420, 0.09, { vol: 0.09, slide: 900 }); } },
  munch() { for (let i = 0; i < 3; i++) S.noise(0.08, { vol: 0.2, from: 2600, to: 700, when: i * 0.11, type: 'bandpass' }); S.tone(784, 0.14, { type: 'triangle', vol: 0.06, when: 0.34 }); S.tone(1047, 0.2, { type: 'triangle', vol: 0.06, when: 0.42 }); },
  slurp() { S.noise(0.42, { vol: 0.13, from: 500, to: 3200, type: 'bandpass' }); for (let i = 0; i < 4; i++) S.tone(880 + i * 180, 0.06, { type: 'square', vol: 0.028, when: 0.38 + i * 0.05 }); },
  clonk() { S.tone(196, 0.3, { type: 'square', vol: 0.06, slide: 150 }); S.tone(523, 0.18, { type: 'triangle', vol: 0.09, slide: 392 }); S.noise(0.1, { vol: 0.2, from: 2200, to: 400 }); },
  ring() { for (let i = 0; i < 12; i++) S.tone(i % 2 ? 2093 : 2637, 0.05, { type: 'square', vol: 0.035, when: i * 0.05 }); }, fizz() { S.noise(0.55, { vol: 0.12, from: 7000, to: 3500, type: 'highpass' }); for (let i = 0; i < 6; i++) S.tone(500 + i * 170, 0.07, { vol: 0.05, slide: 900 + i * 200, when: 0.05 + i * 0.06 }); },
  splat() { S.noise(0.2, { vol: 0.5, from: 1400, to: 90 }); S.tone(180, 0.18, { vol: 0.28, slide: 60 }); S.tone(1500, 0.09, { type: 'square', vol: 0.03, slide: 500, when: 0.02 }); }, squeak() { for (let i = 0; i < 3; i++) S.tone(1250 - i * 130, 0.24, { type: 'triangle', vol: 0.05, slide: 860 - i * 130, when: i * 0.3 }); },
  honkduck() { S.tone(620, 0.1, { type: 'sawtooth', vol: 0.05, slide: 460 }); S.tone(560, 0.14, { type: 'sawtooth', vol: 0.05, slide: 380, when: 0.1 }); }, chickensqueak: { minGap: 90, play() { S.tone(1500, 0.07, { type: 'square', vol: 0.03, slide: 2300 }); S.tone(2200, 0.16, { type: 'square', vol: 0.03, slide: 1100, when: 0.07 }); } },
  ooh: { minGap: 900, play() { crowd([392, 494, 587], 0.55, 0.035, 0.85); } }, cheer: { minGap: 1200, play() { crowd([523, 659, 784, 880], 0.9, 0.03, 1.25); S.noise(1.3, { vol: 0.07, from: 1800, to: 3200, type: 'bandpass' }); for (let i = 0; i < 14; i++) S.noise(0.035, { vol: 0.09, from: 2600, to: 1500, type: 'bandpass', when: 0.15 + i * 0.075 + Math.random() * 0.03 }); } },
  star() { [1047, 1568, 2093].forEach((f, i) => S.tone(f, 0.16, { type: 'triangle', vol: 0.08, when: i * 0.055 })); }, count: { minGap: 40, play() { S.tone(1175, 0.035, { type: 'triangle', vol: 0.045 }); } }, blanket() { S.noise(0.34, { vol: 0.12, from: 400, to: 1800, type: 'bandpass' }); }, giggle() { for (let i = 0; i < 4; i++) S.tone(620 + (i % 2) * 120, 0.07, { type: 'triangle', vol: 0.07, slide: 820, when: i * 0.09 }); },
  coin: { minGap: 45, play() { S.tone(1319, 0.05, { type: 'square', vol: 0.03 }); S.tone(1976, 0.12, { type: 'square', vol: 0.028, when: 0.045 }); } }, buy() { S.tone(784, 0.08, { type: 'triangle', vol: 0.08 }); S.tone(1175, 0.1, { type: 'triangle', vol: 0.08, when: 0.07 }); S.tone(1568, 0.22, { type: 'triangle', vol: 0.08, when: 0.14 }); }, ui() { S.tone(520, 0.05, { type: 'triangle', vol: 0.06, slide: 700 }); }, nope() { S.tone(220, 0.12, { type: 'square', vol: 0.03 }); S.tone(185, 0.16, { type: 'square', vol: 0.03, when: 0.1 }); },
});

/** A little choir of toys: voices gliding together. */
function crowd(notes, len, vol, bend) { for (const f of notes) for (let i = 0; i < 2; i++) { const d = 0.98 + Math.random() * 0.05; S.tone(f * d, len * (0.8 + Math.random() * 0.4), { type: 'triangle', vol, slide: f * d * bend, when: Math.random() * 0.08 }); } }

// ---- voices: everyone mumbles in their own pitch (two formants over a buzz) --------------------------------------------
const VOWELS = [[730, 1090], [530, 1840], [300, 2250], [570, 840], [320, 870], [640, 1190]];
/** kind: 'talk' | 'hit' (ouch) | 'yell' | 'fall' | 'laugh'; pitch in Hz */
export function voice(pitch, kind = 'talk', len = 1) {
  if (S.silent) return; const c = S.context; if (!c || c.state !== 'running') return; let t = c.currentTime + 0.01;
  const say = (f0, f1, d, vow, vol) => {
    const o = c.createOscillator(), g = c.createGain(), v = VOWELS[vow % 6]; o.type = 'sawtooth'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.018); g.gain.setValueAtTime(vol, t + d * 0.6); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    v.forEach((F, i) => { const b = c.createBiquadFilter(), k = c.createGain(); b.type = 'bandpass'; b.frequency.value = F * (pitch > 260 ? 1.18 : 1); b.Q.value = 6; k.gain.value = i ? 0.55 : 1; o.connect(b); b.connect(k); k.connect(g); }); g.connect(S.output); o.start(t); o.stop(t + d + 0.03);
  };
  const r = () => 0.92 + Math.random() * 0.18;
  if (kind === 'talk') for (let i = 0; i < clamp(Math.round(3 * len), 2, 9); i++) { const d = 0.075 + Math.random() * 0.05; say(pitch * r(), pitch * r() * 0.96, d, (Math.random() * 6) | 0, 0.3); t += d + 0.018 + (Math.random() < 0.2 ? 0.06 : 0); }
  if (kind === 'hit') say(pitch * 1.5 * r(), pitch * 0.85, 0.2, 5, 0.42); if (kind === 'yell') say(pitch * 1.05, pitch * 1.6 * r(), 0.34, 0, 0.42); if (kind === 'fall') say(pitch * 2.1, pitch * 0.75, 0.85, 0, 0.36);
  if (kind === 'laugh') for (let i = 0; i < 5; i++) { say(pitch * (1.35 - i * 0.05), pitch * 1.1, 0.085, 0, 0.32); t += 0.12; }
}
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---- the band: tuba, pizzicato chords, a clarinet-ish tune and brushes, swung ------------------------------------------
const N = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
const hz = s => { const k = /^([A-G])(#|b)?(\d)$/.exec(s); return 440 * Math.pow(2, (N[k[1]] + (k[2] === '#' ? 1 : k[2] === 'b' ? -1 : 0) + (k[3] - 4) * 12 - 9) / 12); };
// eight steps a bar; '.' rest, '-' hold
const SONGS = {
  menu: { bpm: 92, swing: 0.16, ch: ['C', 'Am', 'Dm', 'G', 'C', 'A7', 'Dm', 'G'], tune: ['E5 . G5 . E5 . C5 -', 'E5 . A5 . E5 - . .', 'F5 . A5 . F5 . D5 -', 'B4 . D5 . G5 - . .', 'E5 . G5 . C6 . G5 -', 'E5 . C#5 . E5 - . .', 'F5 E5 D5 . A4 . B4 .', 'C5 - - . . . . .'], drum: 0.5 },
  fight: { bpm: 138, swing: 0.13, ch: ['Am', 'Am', 'Dm', 'Am', 'F', 'C', 'E7', 'E7', 'Am', 'Am', 'Dm', 'Am', 'F', 'E7', 'Am', 'E7'], tune: ['A4 . C5 . E5 . C5 .', 'A4 C5 E5 A5 . G5 E5 .', 'D5 . F5 . A5 . F5 .', 'E5 - C5 . A4 . . .', 'F5 . A5 . F5 . C5 .', 'E5 . G5 . E5 . C5 .', 'B4 . E5 . G#5 . B5 .', 'A5 G#5 E5 . B4 . . .', 'A5 . E5 . C5 . E5 .', 'A5 . B5 . C6 - . .', 'D6 . A5 . F5 . A5 .', 'C6 B5 A5 . E5 . . .', 'F5 . . F5 A5 . C6 .', 'B5 . G#5 . E5 . G#5 .', 'A5 - . E5 A5 - . .', '. . . . E5 E5 E5 .'], drum: 1 },
  boss: { bpm: 152, swing: 0.05, ch: ['Em', 'Em', 'C', 'B7', 'Em', 'Em', 'Am', 'B7', 'Am', 'Em', 'B7', 'Em', 'C', 'Am', 'B7', 'B7'], tune: ['E5 . E5 F#5 G5 . E5 .', 'B4 . E5 . B4 - . .', 'C5 . C5 D5 E5 . C5 .', 'D#5 . F#5 . B4 - . .', 'E5 . E5 F#5 G5 . B5 .', 'E5 . G5 . B5 - . .', 'A5 . G5 . F#5 . E5 .', 'D#5 E5 F#5 . B4 . . .', 'A5 . . A5 C6 . A5 .', 'G5 . . G5 B5 . G5 .', 'F#5 . A5 . F#5 . D#5 .', 'E5 - B4 . E4 . . .', 'E5 G5 . E5 G5 . C6 .', 'A5 . E5 . C5 . E5 .', 'D#5 . F#5 . A5 . F#5 .', 'B5 . B5 . B5 B5 B5 .'], drum: 1 },
};
const CH = { Em: ['E2', 'B2', 'E4', 'G4', 'B4'], B7: ['B2', 'F#2', 'D#4', 'F#4', 'A4'], C: ['C3', 'G2', 'E4', 'G4', 'C5'], Am: ['A2', 'E2', 'E4', 'A4', 'C5'], Dm: ['D3', 'A2', 'F4', 'A4', 'D5'], G: ['G2', 'D3', 'D4', 'G4', 'B4'], A7: ['A2', 'E3', 'E4', 'G4', 'C#5'], F: ['F2', 'C3', 'F4', 'A4', 'C5'], E7: ['E2', 'B2', 'D4', 'G#4', 'B4'] };
let key = 1, duck = 1; // key: transposition of this room, duck: quieter for a moment
let song = null, step = 0, next = 0, timer = null, on = true, out = null, boost = 0;
function note(f, t, d, type, vol, { a = 0.008, cut = 0, bend = 0 } = {}) {
  const c = S.context, o = c.createOscillator(), g = c.createGain(); o.type = type; o.frequency.setValueAtTime(f * (bend ? 1 - bend : 1), t); if (bend) o.frequency.exponentialRampToValueAtTime(f, t + 0.05);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol, t + Math.max(a, d * 0.5)); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
  if (cut) { const f2 = c.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = cut; o.connect(f2); f2.connect(g); } else o.connect(g); g.connect(out); o.start(t); o.stop(t + d + 0.03);
}
let nb = null;
function brush(t, vol, d, hp) { const c = S.context; if (!nb) { nb = c.createBuffer(1, c.sampleRate * 0.3, c.sampleRate); const k = nb.getChannelData(0); for (let i = 0; i < k.length; i++) k[i] = Math.random() * 2 - 1; } const s = c.createBufferSource(), g = c.createGain(), f = c.createBiquadFilter(); s.buffer = nb; f.type = 'highpass'; f.frequency.value = hp; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); g.connect(out); s.start(t); s.stop(t + d + 0.02); }
function tickBand() {
  const c = S.context; if (!song || !c || !out) return;
  out.gain.setTargetAtTime(on && !S.silent ? 0.5 * duck : 0, c.currentTime, 0.12); if (!on || S.silent || c.state !== 'running') { next = 0; return; }
  const M = SONGS[song], len = 60 / (M.bpm * (1 + boost * 0.12)) / 2; if (next < c.currentTime) next = c.currentTime + 0.06;
  while (next < c.currentTime + 0.2) {
    const bar = Math.floor(step / 8) % M.ch.length, i = step % 8, t = next + (i % 2 ? len * M.swing : 0), k = CH[M.ch[bar]].map(q => hz(q) * key);
    if (i === 0) note(k[0], t, len * 1.6, 'triangle', 0.2, { cut: 500, bend: 0.06 }); if (i === 4) note(k[1], t, len * 1.6, 'triangle', 0.17, { cut: 500, bend: 0.06 });
    if (i === 2 || i === 6) for (const f of k.slice(2)) note(f, t, 0.13, 'triangle', 0.05, { a: 0.004 }); if (song !== 'menu' && i === 7) for (const f of k.slice(2)) note(f, t, 0.07, 'triangle', 0.028, { a: 0.004 });
    const tn = M.tune[bar % M.tune.length].split(' '), n = tn[i]; if (n !== '.' && n !== '-') { const hold = tn[i + 1] === '-' ? (tn[i + 2] === '-' ? 2.8 : 1.9) : 0.85; note(hz(n) * key, t, len * hold, 'square', 0.028, { cut: 1500, a: 0.015, bend: 0.03 }); note(hz(n) * key * 2, t, len * hold * 0.6, 'sine', 0.02, { a: 0.006 }); }
    brush(t, (i % 2 ? 0.02 : 0.035) * M.drum, 0.05, 7000); if (i === 2 || i === 6) brush(t, 0.075 * M.drum, 0.12, 2200); if (M.drum === 1 && (song === 'boss' ? i % 2 === 0 : i === 0 || i === 4 || (i === 5 && bar % 2))) note(120, t, 0.12, 'sine', 0.2, { bend: -0.6 });
    step++; next += len;
  }
}
export const music = {
  /** semi: how many half tones higher or lower this room plays */
  play(name, semi = 0) { key = Math.pow(2, semi / 12); duck = 1; if (song === name) return; song = name; step = 0; next = 0; if (!timer) timer = setInterval(tickBand, 50); this.wake(); },
  /** Browsers only allow sound after the first tap or key. */
  wake() { const c = S.context; if (c && !out) { out = c.createGain(); out.gain.value = 0; out.connect(S.output); } },
  setEnabled(v) { on = !!v; }, setBoost(v) { boost = v; }, setDuck(v) { duck = v; }, get enabled() { return on; },
};
export const sfx = n => S.play(n);
