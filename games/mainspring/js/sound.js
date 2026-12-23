/* All sound is made in the browser: escapement ticks, crown clicks, gongs and a quiet music box. */
const { tone, noise } = Synth; let beatOn = true, music = true, nextNote = 0, bar = 0, seed = 5; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
/** A small struck metal piece: a few overtones that are not in tune with each other. */
const ping = (f, len, vol, when = 0) => [[1, 1], [2.76, 0.5], [5.4, 0.25], [8.9, 0.12]].forEach(([m, v], i) => f * m < 15000 && tone(f * m, len / (1 + i * 0.7), { vol: vol * v, when }));
const gong = (f, when) => { [[1, 1], [2.01, 0.35], [2.74, 0.4], [5.38, 0.15]].forEach(([m, v], i) => tone(f * m, 3.4 / (1 + i * 0.5), { vol: 0.09 * v, when })); noise(0.02, { vol: 0.05, from: 7000, to: 3000, when, type: 'highpass' }); };
Synth.define({
  tick: () => { noise(0.022, { vol: 0.055, from: 5200, to: 2400, type: 'bandpass' }); tone(3100, 0.03, { vol: 0.012 }); }, tock: () => { noise(0.024, { vol: 0.045, from: 3900, to: 1800, type: 'bandpass' }); tone(2300, 0.03, { vol: 0.012 }); },
  wind: { minGap: 60, play: () => { for (let i = 0; i < 3; i++) { noise(0.014, { vol: 0.13, from: 4200 + i * 500, to: 1800, when: i * 0.026, type: 'bandpass' }); tone(1500 + i * 140, 0.022, { vol: 0.022, when: i * 0.026, type: 'triangle' }); } } },
  lucky: () => { ping(1400, 0.5, 0.07); ping(2100, 0.6, 0.05, 0.07); }, buy: { minGap: 45, play: () => ping(1050 + Math.random() * 160, 0.22, 0.055) }, fit: () => { noise(0.05, { vol: 0.16, from: 1900, to: 500 }); ping(760, 0.5, 0.08); },
  heart: () => { [0, 0.24, 1.15, 1.39].forEach((t, i) => { tone(i % 2 ? 62 : 78, 0.24, { vol: 0.2, when: t }); noise(0.05, { vol: 0.05, from: 420, to: 140, when: t }); }); [523, 784, 1047, 1568].forEach((f, i) => ping(f, 1.6, 0.045, 0.5 + i * 0.16)); },
  no: () => tone(190, 0.09, { vol: 0.05, type: 'triangle' }), ui: { minGap: 40, play: () => { noise(0.012, { vol: 0.09, from: 3000, to: 1500, type: 'bandpass' }); } }, upgrade: () => { ping(880, 0.5, 0.06); ping(1318, 0.7, 0.06, 0.08); },
  jewel: () => [1568, 1976, 2349, 3136].forEach((f, i) => ping(f, 0.7, 0.045, i * 0.06)), order: () => [784, 988, 1175].forEach((f, i) => ping(f, 0.7, 0.06, i * 0.09)), award: () => [1047, 1319, 1568].forEach((f, i) => ping(f, 0.9, 0.05, i * 0.11)),
  chime: () => { [0, 0.5, 1].forEach(t => gong(659, t)); [1.5, 2, 2.5].forEach(t => gong(523, t)); }, turn: () => { noise(1.3, { vol: 0.1, from: 300, to: 2400, type: 'bandpass' }); },
  flip: { minGap: 150, play: () => { const a = Synth.context; if (!a) return; const t = a.currentTime, d = 0.42, n = Math.floor(a.sampleRate * d), buf = a.createBuffer(1, n, a.sampleRate), c = buf.getChannelData(0); for (let i = 0; i < n; i++) c[i] = Math.random() * 2 - 1; const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = buf; f.type = 'bandpass'; f.Q.value = 0.7; f.frequency.setValueAtTime(700, t); f.frequency.exponentialRampToValueAtTime(1600, t + d); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.035, t + 0.14); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(f); f.connect(g); g.connect(Synth.output); s.start(t); s.stop(t + d + 0.05); tone(880, 0.7, { vol: 0.02, when: 0.1 }); tone(1318, 0.6, { vol: 0.01, when: 0.16 }); } }, done: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => ping(f, 1.8, 0.07, i * 0.13)); gong(523, 0.8); }, calibre: () => { [392, 523, 659, 784].forEach((f, i) => ping(f, 1.4, 0.06, i * 0.16)); },
});
export const play = n => Synth.play(n);
export const beat = k => { if (beatOn) Synth.play(k ? 'tock' : 'tick'); };
export const setMusic = v => { music = v; };
const CHORDS = [[0, 4, 7, 11, 14], [-3, 4, 7, 12, 16], [-7, 0, 5, 9, 16], [-5, 2, 7, 11, 14]], F = n => 392 * 2 ** (n / 12);
/** Music box: a slow, never quite repeating phrase over four chords. */
export function musicFrame() {
  if (!music || Synth.silent || !Synth.running()) { nextNote = 0; return; } const now = Synth.context.currentTime; if (nextNote < now - 1) nextNote = now + 0.3; if (nextNote > now + 0.15) return; const c = CHORDS[(bar >> 3) % 4], k = bar % 8, w = nextNote - now;
  if (k === 0) { tone(F(c[0] - 12), 3.6, { vol: 0.028, when: w, type: 'triangle' }); tone(F(c[2] - 12), 3.4, { vol: 0.013, when: w }); } if (k === 0 || rnd() < 0.5) { const n = c[1 + (rnd() * 4 | 0)] + (rnd() < 0.3 ? 12 : 0); tone(F(n), 1.7, { vol: 0.026, when: w }); tone(F(n) * 3.01, 0.5, { vol: 0.006, when: w }); } bar++; nextNote += 0.46;
}
let woke = false; Synth.running = () => woke; addEventListener('pointerdown', () => { woke = true; }, { once: true, capture: true }); addEventListener('keydown', () => { woke = true; }, { once: true, capture: true });
{ const play0 = Synth.play; Synth.play = n => { if (woke) play0(n); }; }
