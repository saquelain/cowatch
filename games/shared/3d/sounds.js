/* Sound for the models, made in code. Needs the page's AudioContext and an output node (from Synth: Synth.context, Synth.output). */

/** The note of a V8. Call set(rpm, throttle, volume) every frame, it is cheap. */
export function engineSound(ctx, out) {
  const RPM = 900, rate = ctx.sampleRate, turn = 120 / RPM, rounds = 6, n = Math.round(turn * rounds * rate), buf = ctx.createBuffer(1, n, rate), d = buf.getChannelData(0), left = [1, 0, 0, 1, 0, 1, 1, 0]; // which bank fires: the uneven beat of a cross-plane V8
  for (let r = 0; r < rounds; r++) for (let k = 0; k < 8; k++) { const at = Math.round((r + k / 8) * turn * rate + (Math.random() - 0.5) * 30), v = (left[k] ? 1 : 0.62) * (0.92 + Math.random() * 0.16), f = left[k] ? 74 : 88, len = Math.round(0.075 * rate); let lp = 0; for (let i = 0; i < len; i++) { const t = i / rate, e = Math.exp(-t * 46) * Math.min(1, i / 60); lp += ((Math.random() * 2 - 1) - lp) * 0.28; d[(at + i + n) % n] += v * e * (Math.sin(6.283 * f * t) * 0.85 + Math.sin(6.283 * f * 2.02 * t + 0.7) * 0.42 + lp * 0.75); } }
  let max = 0; for (const x of d) max = Math.max(max, Math.abs(x)); for (let i = 0; i < n; i++) d[i] /= max;
  const src = ctx.createBufferSource(), drive = ctx.createWaveShaper(), low = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), g = ctx.createGain(), c = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.4) / Math.tanh(2.4); } drive.curve = c; src.buffer = buf; src.loop = true; low.type = 'lowpass'; low.Q.value = 0.6; body.type = 'peaking'; body.frequency.value = 170; body.gain.value = 5; g.gain.value = 0; src.connect(drive); drive.connect(body); body.connect(low); low.connect(g); g.connect(out); src.start();
  return { set(rpm, throttle = 0, volume = 1) { const t = ctx.currentTime, k = rpm / 8200; src.playbackRate.setTargetAtTime(Math.max(0.05, rpm / RPM), t, 0.03); low.frequency.setTargetAtTime(320 + 1500 * k + 2600 * throttle * (0.3 + k), t, 0.05); g.gain.setTargetAtTime(rpm < 60 ? 0 : volume * (0.3 + 0.35 * throttle + 0.15 * k) * Math.min(1, rpm / 600), t, 0.05); }, stop() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); src.stop(ctx.currentTime + 0.4); } };
}

/** Clicks for a lock: lockSounds(Synth) defines them, then lock.on('pin', () => Synth.play('lock-pin')) and so on. */
export const lockSounds = S => S.define({
  'lock-pin': { minGap: 25, play() { S.tone(2600 + Math.random() * 500, 0.03, { type: 'triangle', vol: 0.09 }); S.noise(0.02, { vol: 0.14, from: 7000, to: 3000, type: 'highpass' }); } },
  'lock-in'() { S.noise(0.05, { vol: 0.35, from: 2600, to: 500 }); S.tone(420, 0.05, { type: 'triangle', vol: 0.14, slide: 200 }); }, 'lock-out'() { S.noise(0.12, { vol: 0.12, from: 5000, to: 1800, type: 'bandpass' }); },
  'lock-turn'() { S.noise(0.05, { vol: 0.3, from: 3200, to: 700 }); S.tone(900, 0.04, { type: 'square', vol: 0.03, slide: 420 }); }, 'lock-pop'() { S.noise(0.06, { vol: 0.7, from: 4200, to: 300 }); S.tone(180, 0.09, { type: 'triangle', vol: 0.35, slide: 85 }); for (const [f, v] of [[1870, 0.05], [2930, 0.035], [4410, 0.02]]) S.tone(f, 0.5, { vol: v, when: 0.005 }); },
  'lock-shut'() { S.noise(0.07, { vol: 0.8, from: 3600, to: 200 }); S.tone(150, 0.1, { type: 'triangle', vol: 0.4, slide: 70 }); S.tone(2210, 0.25, { vol: 0.03 }); }, 'lock-jam'() { for (const t of [0, 0.09, 0.2]) { S.noise(0.035, { vol: 0.4, from: 2400, to: 400, when: t }); S.tone(260, 0.04, { type: 'square', vol: 0.05, when: t, slide: 170 }); } },
});
