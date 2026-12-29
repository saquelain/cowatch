/* The six instruments. Every note is worked out from the way such a body really rings: a few pure tones that die away at their own pace,
   and the short knock of the marble. No recordings. */
const hz = m => 440 * 2 ** ((m - 69) / 12);
// [how high above the note, how loud, how long it rings in s]
const BODY = {
  glass: { t: [[1, 1, .95], [2.01, .42, .6], [3.02, .2, .34], [5.43, .16, .12]], knock: [.10, 5200, .006], len: 2.2, vol: .8 },
  xylo: { t: [[1, 1, .42], [3.98, .4, .13], [9.2, .16, .05]], knock: [.34, 1900, .011], len: 1.5, vol: 1.05 },
  bell: { t: [[1, 1, 1.25], [2, .5, .8], [2.41, .2, .6], [3.02, .3, .42], [4.23, .2, .22], [5.45, .12, .12]], knock: [.12, 3800, .006], len: 2.6, vol: .66 },
  drum: { t: [[1, 1, .2], [1.59, .5, .11], [2.14, .32, .08], [2.92, .16, .05]], knock: [.55, 1300, .018], len: .8, vol: 1.25, bend: .16 },
  tongue: { t: [[1, 1, 1.05], [2, .34, .55], [3, .13, .3], [4.97, .05, .1]], knock: [.14, 900, .012], len: 2.4, vol: .95 },
  crystal: { t: [[1, .8, 1.3], [1.0035, .5, 1.3], [2.004, .3, .9], [4.1, .2, .34], [6.75, .12, .12]], knock: [.08, 6800, .004], len: 2.6, vol: .72 },
};
const cache = new Map(); let ac, bus, wet, live = [];
function ready() {
  const c = Synth.context; if (!c || c === ac) return c; ac = c; bus = c.createGain(); const lim = c.createDynamicsCompressor(); lim.threshold.value = -12; lim.ratio.value = 6; lim.attack.value = .003; lim.release.value = .16;
  bus.gain.value = 1.35; bus.connect(lim); lim.connect(Synth.output);
  const n = Math.round(c.sampleRate * 1.9), ir = c.createBuffer(2, n, c.sampleRate); // a small hall
  for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < n; i++) { const t = i / c.sampleRate, k = .5 * Math.exp(-t * 1.9); y += (1 - k * 0.9) * 0 + (Math.random() * 2 - 1 - y) * (.18 + .6 * Math.exp(-t * 3)); d[i] = y * Math.exp(-t * 3.4) * Math.min(1, t / .012); } }
  const conv = c.createConvolver(); conv.buffer = ir; wet = c.createGain(); wet.gain.value = .3; wet.connect(conv); conv.connect(lim); return c;
}
function buffer(kind, midi) {
  const id = kind + midi; if (cache.has(id)) return cache.get(id); const b = BODY[kind], sr = ac.sampleRate, n = Math.round(b.len * sr), out = ac.createBuffer(1, n, sr), d = out.getChannelData(0), f = hz(midi), hi = (f / 520) ** -.35;
  for (const [r, v, l] of b.t) { const w = 2 * Math.PI * f * r / sr; if (f * r > sr * .45) continue; const k = Math.exp(-1 / (l * hi * sr)), m = Math.min(n, Math.round(l * hi * 7 * sr)); let e = v, p = 0; for (let i = 0; i < m; i++) { p += w * (b.bend ? 1 + b.bend * Math.exp(-i / sr * 26) : 1); d[i] += Math.sin(p) * e; e *= k; } }
  const [kv, kf, kl] = b.knock, a = 1 - Math.exp(-2 * Math.PI * kf / sr); let y = 0, q = 0; for (let i = 0; i < kl * 7 * sr; i++) { y += (Math.random() * 2 - 1 - y) * a; q += (y - q) * .08; d[i] += (y - q) * kv * 1.8 * Math.exp(-i / sr / kl); }
  const at = Math.round(.0012 * sr), fade = Math.round(.05 * sr); let top = 0; for (let i = 0; i < n; i++) { if (i < at) d[i] *= i / at; if (i > n - fade) d[i] *= (n - i) / fade; top = Math.max(top, Math.abs(d[i])); } for (let i = 0; i < n; i++) d[i] *= b.vol * .5 / top; cache.set(id, out); return out;
}
export const Sound = {
  /** Seconds the ear is behind the clock of the sound card. */
  get late() { return ac ? Math.min(.2, (ac.baseLatency || 0) + (ac.outputLatency || 0)) : 0; },
  warm(list) { if (!ready()) return; for (const [k, m] of list) buffer(k, m); },
  note(kind, midi, { when = 0, vol = 1, pan = 0 } = {}) {
    if (Synth.silent || !ready()) return; const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null; s.buffer = buffer(kind, midi); g.gain.value = vol; s.connect(g);
    if (p) { p.pan.value = Math.max(-.7, Math.min(.7, pan)); g.connect(p); p.connect(bus); p.connect(wet); } else { g.connect(bus); g.connect(wet); }
    s.start(ac.currentTime + when); live.push([s, g]); s.onended = () => { live = live.filter(q => q[0] !== s); };
  },
  /** The dull touch of the side rail, or of a piece that is put down. */
  thud(vol = .3, when = 0, f = 150) {
    if (Synth.silent || !ready()) return; const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + when; o.frequency.setValueAtTime(f * 1.6, t); o.frequency.exponentialRampToValueAtTime(f, t + .05); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0005, t + .13); o.connect(g); g.connect(bus); o.start(t); o.stop(t + .15); live.push([o, g]); o.onended = () => { live = live.filter(q => q[0] !== o); };
  },
  hush() { for (const [s, g] of live) try { const t = ac.currentTime; g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .03); s.stop(t + .15); } catch (e) { /* already over */ } live = []; },
};
