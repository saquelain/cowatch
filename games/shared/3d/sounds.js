/* Sound for the models, made in code. Needs the page's AudioContext and an output node (from Synth: Synth.context, Synth.output). */

/** The note of a V8. Call set(rpm, throttle, volume) every frame, it is cheap. */
export function engineSound(ctx, out) {
  const RPM = 900, rate = ctx.sampleRate, turn = 120 / RPM, rounds = 6, n = Math.round(turn * rounds * rate), buf = ctx.createBuffer(1, n, rate), d = buf.getChannelData(0), left = [1, 0, 0, 1, 0, 1, 1, 0]; // which bank fires: the uneven beat of a cross-plane V8
  for (let r = 0; r < rounds; r++) for (let k = 0; k < 8; k++) { const at = Math.round((r + k / 8) * turn * rate + (Math.random() - 0.5) * 30), v = (left[k] ? 1 : 0.62) * (0.92 + Math.random() * 0.16), f = left[k] ? 74 : 88, len = Math.round(0.075 * rate); let lp = 0; for (let i = 0; i < len; i++) { const t = i / rate, e = Math.exp(-t * 46) * Math.min(1, i / 60); lp += ((Math.random() * 2 - 1) - lp) * 0.28; d[(at + i + n) % n] += v * e * (Math.sin(6.283 * f * t) * 0.85 + Math.sin(6.283 * f * 2.02 * t + 0.7) * 0.42 + lp * 0.75); } }
  let max = 0; for (const x of d) max = Math.max(max, Math.abs(x)); for (let i = 0; i < n; i++) d[i] /= max;
  const src = ctx.createBufferSource(), drive = ctx.createWaveShaper(), low = ctx.createBiquadFilter(), body = ctx.createBiquadFilter(), g = ctx.createGain(), c = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.4) / Math.tanh(2.4); } drive.curve = c; src.buffer = buf; src.loop = true; low.type = 'lowpass'; low.Q.value = 0.6; body.type = 'peaking'; body.frequency.value = 170; body.gain.value = 5; g.gain.value = 0; src.connect(drive); drive.connect(body); body.connect(low); low.connect(g); g.connect(out); src.start();
  return { set(rpm, throttle = 0, volume = 1) { const t = ctx.currentTime, k = rpm / 8200; src.playbackRate.setTargetAtTime(Math.max(0.05, rpm / RPM), t, 0.03); low.frequency.setTargetAtTime(320 + 1500 * k + 2600 * throttle * (0.3 + k), t, 0.05); g.gain.setTargetAtTime(rpm < 60 ? 0 : volume * (0.3 + 0.35 * throttle + 0.15 * k) * Math.min(1, rpm / 600), t, 0.05); }, stop() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); src.stop(ctx.currentTime + 0.4); } };
}

/** Servos and footsteps: robotSounds(Synth), then robot.on('step', () => Synth.play('robot-step')). */
export const robotSounds = S => S.define({
  'robot-step': { minGap: 120, play() { S.tone(95, 0.12, { type: 'triangle', vol: 0.32, slide: 52 }); S.noise(0.05, { vol: 0.2, from: 1800, to: 260 }); S.tone(340 + Math.random() * 40, 0.2, { type: 'triangle', vol: 0.035, when: 0.05, slide: 520 }); } },
  'robot-servo': { minGap: 90, play() { const f = 300 + Math.random() * 90; S.tone(f, 0.34, { type: 'triangle', vol: 0.06, slide: f * 1.7 }); S.tone(f * 3.02, 0.3, { vol: 0.015, slide: f * 4.6 }); } },
});

/** Shots, clicks and cooling: rifleSounds(Synth), then for each event e: rifle.on(e, () => Synth.play('rifle-' + e)). */
export const rifleSounds = S => S.define({
  'rifle-fire': { minGap: 50, play() { const k = 0.96 + Math.random() * 0.08; S.noise(0.035, { vol: 0.7, from: 9000, to: 1400 }); S.tone(2300 * k, 0.16, { type: 'sawtooth', vol: 0.1, slide: 130 }); S.tone(150 * k, 0.2, { type: 'triangle', vol: 0.5, slide: 42 }); S.noise(0.28, { vol: 0.16, from: 2600, to: 180, when: 0.02 }); S.tone(5200 * k, 0.12, { vol: 0.02, when: 0.03, slide: 3100 }); } },
  'rifle-empty': { minGap: 90, play() { S.noise(0.025, { vol: 0.3, from: 4000, to: 900 }); S.tone(620, 0.03, { type: 'square', vol: 0.04, slide: 300 }); } },
  'rifle-overheat'() { S.noise(1.1, { vol: 0.22, from: 7000, to: 1500, type: 'highpass' }); for (const t of [0, 0.16]) S.tone(1480, 0.09, { type: 'square', vol: 0.045, when: t }); }, 'rifle-cool'() { S.tone(880, 0.08, { type: 'triangle', vol: 0.09 }); S.tone(1320, 0.12, { type: 'triangle', vol: 0.09, when: 0.08 }); },
  'rifle-eject'() { S.noise(0.05, { vol: 0.45, from: 3400, to: 500 }); S.noise(0.2, { vol: 0.12, from: 2600, to: 900, type: 'bandpass', when: 0.05 }); S.tone(700, 0.22, { type: 'triangle', vol: 0.06, slide: 180, when: 0.03 }); }, 'rifle-insert'() { S.noise(0.05, { vol: 0.6, from: 3000, to: 260 }); S.tone(190, 0.08, { type: 'triangle', vol: 0.3, slide: 90 }); },
  'rifle-bolt'() { for (const t of [0, 0.19]) { S.noise(0.045, { vol: 0.45, from: 4600, to: 600, when: t }); S.tone(1500, 0.05, { type: 'triangle', vol: 0.05, when: t, slide: 700 }); } }, 'rifle-ready'() { S.tone(260, 0.5, { type: 'triangle', vol: 0.09, slide: 1050 }); S.tone(1570, 0.1, { vol: 0.05, when: 0.42 }); },
});

/** A safe: safeSounds(Synth), then for each event e: safe.on(e, () => Synth.play('safe-' + e)). */
export const safeSounds = S => S.define({
  'safe-tick': { minGap: 28, play() { S.tone(1750 + Math.random() * 160, 0.018, { type: 'triangle', vol: 0.05 }); S.noise(0.012, { vol: 0.05, from: 6000, to: 2600, type: 'highpass' }); } }, 'safe-pick': { minGap: 60, play() { S.noise(0.03, { vol: 0.24, from: 2600, to: 700 }); S.tone(520, 0.05, { type: 'triangle', vol: 0.12, slide: 330 }); } },
  'safe-drop'() { S.noise(0.05, { vol: 0.5, from: 3000, to: 400 }); S.tone(300, 0.1, { type: 'triangle', vol: 0.28, slide: 130 }); S.tone(2350, 0.3, { vol: 0.025, when: 0.01 }); }, 'safe-lift'() { S.noise(0.03, { vol: 0.2, from: 2400, to: 600 }); },
  'safe-bolts'() { S.noise(0.07, { vol: 0.7, from: 2600, to: 200 }); S.tone(120, 0.2, { type: 'triangle', vol: 0.45, slide: 52 }); S.tone(1480, 0.4, { vol: 0.025 }); }, 'safe-shot'() { S.noise(0.08, { vol: 0.8, from: 2200, to: 160 }); S.tone(100, 0.24, { type: 'triangle', vol: 0.5, slide: 44 }); },
  'safe-jam'() { for (const t of [0, 0.11, 0.21]) { S.noise(0.04, { vol: 0.45, from: 1700, to: 260, when: t }); S.tone(170, 0.06, { type: 'triangle', vol: 0.25, when: t, slide: 95 }); } }, 'safe-door'() { S.tone(74, 1.1, { type: 'triangle', vol: 0.12, slide: 58 }); S.noise(1, { vol: 0.05, from: 500, to: 200 }); }, 'safe-shut'() { S.noise(0.1, { vol: 0.9, from: 1300, to: 90 }); S.tone(78, 0.36, { type: 'triangle', vol: 0.6, slide: 36 }); },
});

/** An excavator: 'digger-bite' and 'digger-dump' for its events 'bite' and 'dump', 'digger-stop' when a ram reaches its end. Its diesel can use engineSound at 800 to 1400 rpm. */
export const diggerSounds = S => S.define({
  'digger-bite'() { S.noise(0.9, { vol: 0.34, from: 900, to: 180 }); S.noise(0.12, { vol: 0.4, from: 2600, to: 300 }); S.tone(70, 0.4, { type: 'triangle', vol: 0.3, slide: 40 }); }, 'digger-dump'() { for (let i = 0; i < 7; i++) { S.noise(0.12, { vol: 0.16 + Math.random() * 0.16, from: 1100, to: 140, when: i * 0.075 + Math.random() * 0.04 }); S.tone(95 + Math.random() * 40, 0.1, { type: 'triangle', vol: 0.12, slide: 50, when: i * 0.08 }); } },
  'digger-stop': { minGap: 300, play() { S.noise(0.05, { vol: 0.4, from: 1500, to: 200 }); S.tone(110, 0.14, { type: 'triangle', vol: 0.3, slide: 55 }); } },
});

/** Steam: locoSounds(Synth), then loco.on('chuff', v => locoChuff(Synth, v)) and loco.on('whistle', () => Synth.play('loco-whistle')). */
export const locoSounds = S => S.define({ 'loco-whistle': { minGap: 700, play() { for (const [f, v] of [[587, 0.075], [698, 0.065], [880, 0.05]]) { S.tone(f * 0.94, 0.12, { type: 'triangle', vol: v, slide: f }); S.tone(f, 1.15, { type: 'triangle', vol: v, when: 0.09 }); S.tone(f * 2.01, 1, { vol: v * 0.2, when: 0.09 }); } S.noise(1.25, { vol: 0.07, from: 5200, to: 3000, type: 'bandpass' }); } } });
export function locoChuff(S, speed = 1) { const k = Math.min(1, speed / 14), n = 0.3 - k * 0.19; S.noise(n, { vol: 0.5 - k * 0.2, from: 1500 + k * 900, to: 240 }); S.noise(0.05, { vol: 0.16, from: 4200, to: 1500, type: 'bandpass' }); S.tone(92, n * 0.6, { type: 'triangle', vol: 0.24 - k * 0.1, slide: 48 }); }

/** The note of an even-firing four, as in a motorbike. Call set(bike.rpm, bike.throttle, volume) every frame. */
export function bikeSound(ctx, out) {
  const RPM = 3000, rate = ctx.sampleRate, turn = 120 / RPM, rounds = 18, n = Math.round(turn * rounds * rate), buf = ctx.createBuffer(1, n, rate), d = buf.getChannelData(0), hit = [1, 0.84, 0.95, 0.8]; let lp = 0, l2 = 0;
  for (let r = 0; r < rounds; r++) for (let k = 0; k < 4; k++) { const at = Math.round((r + k / 4) * turn * rate + (Math.random() - 0.5) * 14), v = hit[k] * (0.92 + Math.random() * 0.16), len = Math.round(0.034 * rate); for (let i = 0; i < len; i++) { const t = i / rate, e = Math.exp(-t * 120) * Math.min(1, i / 26); lp += ((Math.random() * 2 - 1) - lp) * 0.34; d[(at + i + n) % n] += v * e * (Math.sin(6.283 * 165 * t) * 0.8 + Math.sin(6.283 * 338 * t + 0.6) * 0.42 + Math.sin(6.283 * 520 * t) * 0.18 + lp * 0.55); } }
  for (let i = 0; i < n; i++) { l2 += ((Math.random() * 2 - 1) - l2) * 0.2; d[i] += l2 * 0.05; } let max = 0; for (const x of d) max = Math.max(max, Math.abs(x)); for (let i = 0; i < n; i++) d[i] /= max;
  const src = ctx.createBufferSource(), drive = ctx.createWaveShaper(), body = ctx.createBiquadFilter(), low = ctx.createBiquadFilter(), g = ctx.createGain(), c = new Float32Array(257); for (let i = 0; i < 257; i++) { const x = i / 128 - 1; c[i] = Math.tanh(x * 2.1) / Math.tanh(2.1); } drive.curve = c; src.buffer = buf; src.loop = true; body.type = 'peaking'; body.frequency.value = 240; body.gain.value = 5; low.type = 'lowpass'; low.Q.value = 0.5; g.gain.value = 0; src.connect(drive); drive.connect(body); body.connect(low); low.connect(g); g.connect(out); src.start();
  return { set(rpm, throttle = 0, volume = 1) { const t = ctx.currentTime, k = Math.min(1.1, rpm / 10500); src.playbackRate.setTargetAtTime(Math.max(0.04, rpm / RPM), t, 0.025); low.frequency.setTargetAtTime(420 + 1500 * k + 2300 * throttle * (0.25 + k), t, 0.05); g.gain.setTargetAtTime(rpm < 60 ? 0 : volume * (0.26 + 0.28 * throttle + 0.06 * k) * Math.min(1, rpm / 700), t, 0.04); }, stop() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); src.stop(ctx.currentTime + 0.4); } };
}
/** Its short sounds: bikeSounds(Synth), then play 'bike-shift' and 'bike-stand' for its events 'shift' and 'stand'. */
export const bikeSounds = S => S.define({
  'bike-shift': { minGap: 70, play() { S.noise(0.03, { vol: 0.32, from: 3400, to: 700 }); S.tone(240, 0.05, { type: 'triangle', vol: 0.2, slide: 120 }); } }, 'bike-stand'() { S.noise(0.05, { vol: 0.4, from: 2800, to: 400 }); S.tone(520, 0.05, { type: 'triangle', vol: 0.12, slide: 260 }); S.tone(130, 0.12, { type: 'triangle', vol: 0.26, slide: 62, when: 0.03 }); },
});

/** A helicopter: the beat of three blades, the turbine's whistle and the rush of air. Call set(heli.rotor, heli.turbine, heli.collective, volume) every frame. */
export function rotorSound(ctx, out) {
  const rate = ctx.sampleRate, beat = 1 / 19.75, n = Math.round(beat * 24 * rate), buf = ctx.createBuffer(1, n, rate), d = buf.getChannelData(0); let lp = 0, l2 = 0; for (let k = 0; k < 24; k++) { const at = Math.round(k * beat * rate), v = 0.86 + Math.random() * 0.14, len = Math.round(beat * 1.3 * rate); for (let i = 0; i < len; i++) { const t = i / rate, e = Math.min(1, i / 130) * Math.exp(-t * 62); lp += ((Math.random() * 2 - 1) - lp) * 0.16; d[(at + i) % n] += v * e * (Math.sin(6.283 * (64 * t - 210 * t * t)) + lp * 1.5); } } for (let i = 0; i < n; i++) { l2 += ((Math.random() * 2 - 1) - l2) * 0.05; d[i] += l2 * 0.22; } let max = 0; for (const x of d) max = Math.max(max, Math.abs(x)); for (let i = 0; i < n; i++) d[i] /= max;
  const src = ctx.createBufferSource(), low = ctx.createBiquadFilter(), g = ctx.createGain(), w1 = ctx.createOscillator(), w2 = ctx.createOscillator(), wg = ctx.createGain(), hp = ctx.createBiquadFilter(); src.buffer = buf; src.loop = true; low.type = 'lowpass'; low.frequency.value = 500; g.gain.value = wg.gain.value = 0; src.connect(low); low.connect(g); g.connect(out); w1.type = 'triangle'; w2.type = 'sine'; hp.type = 'bandpass'; hp.Q.value = 0.8; hp.frequency.value = 2400; w1.connect(hp); w2.connect(hp); hp.connect(wg); wg.connect(out); src.start(); w1.start(); w2.start();
  return { set(rotor, turbine = 0, lift = 0, volume = 1) { const t = ctx.currentTime; src.playbackRate.setTargetAtTime(Math.max(0.05, rotor), t, 0.05); low.frequency.setTargetAtTime(260 + 700 * rotor + 900 * lift * rotor, t, 0.08); g.gain.setTargetAtTime(rotor < 0.02 ? 0 : volume * Math.min(1, rotor * 1.6) * (0.3 + 0.34 * lift), t, 0.08); w1.frequency.setTargetAtTime(300 + 2300 * turbine, t, 0.06); w2.frequency.setTargetAtTime(453 + 3470 * turbine, t, 0.06); wg.gain.setTargetAtTime(turbine < 0.02 ? 0 : volume * 0.05 * Math.min(1, turbine * 2), t, 0.08); }, stop() { g.gain.setTargetAtTime(0, ctx.currentTime, 0.04); wg.gain.setTargetAtTime(0, ctx.currentTime, 0.04); for (const o of [src, w1, w2]) o.stop(ctx.currentTime + 0.4); } };
}
/** Its short sounds: heliSounds(Synth), then play 'heli-start', 'heli-open', 'heli-shut' and 'heli-land' for the events of the same name. */
export const heliSounds = S => S.define({
  'heli-start'() { for (let i = 0; i < 9; i++) S.noise(0.018, { vol: 0.16, from: 6000, to: 2500, type: 'highpass', when: i * 0.11 }); S.tone(120, 0.9, { type: 'triangle', vol: 0.1, slide: 260 }); }, 'heli-open'() { S.noise(0.04, { vol: 0.35, from: 3000, to: 600 }); S.tone(420, 0.05, { type: 'triangle', vol: 0.12, slide: 240 }); }, 'heli-shut'() { S.noise(0.07, { vol: 0.55, from: 1900, to: 180 }); S.tone(150, 0.12, { type: 'triangle', vol: 0.3, slide: 70 }); }, 'heli-land'() { S.noise(0.14, { vol: 0.4, from: 1100, to: 120 }); S.tone(88, 0.22, { type: 'triangle', vol: 0.34, slide: 44 }); },
});

/** Clicks for a lock: lockSounds(Synth) defines them, then lock.on('pin', () => Synth.play('lock-pin')) and so on. */
export const lockSounds = S => S.define({
  'lock-pin': { minGap: 25, play() { S.tone(2600 + Math.random() * 500, 0.03, { type: 'triangle', vol: 0.09 }); S.noise(0.02, { vol: 0.14, from: 7000, to: 3000, type: 'highpass' }); } },
  'lock-in'() { S.noise(0.05, { vol: 0.35, from: 2600, to: 500 }); S.tone(420, 0.05, { type: 'triangle', vol: 0.14, slide: 200 }); }, 'lock-out'() { S.noise(0.12, { vol: 0.12, from: 5000, to: 1800, type: 'bandpass' }); },
  'lock-turn'() { S.noise(0.05, { vol: 0.3, from: 3200, to: 700 }); S.tone(900, 0.04, { type: 'square', vol: 0.03, slide: 420 }); }, 'lock-pop'() { S.noise(0.06, { vol: 0.7, from: 4200, to: 300 }); S.tone(180, 0.09, { type: 'triangle', vol: 0.35, slide: 85 }); for (const [f, v] of [[1870, 0.05], [2930, 0.035], [4410, 0.02]]) S.tone(f, 0.5, { vol: v, when: 0.005 }); },
  'lock-shut'() { S.noise(0.07, { vol: 0.8, from: 3600, to: 200 }); S.tone(150, 0.1, { type: 'triangle', vol: 0.4, slide: 70 }); S.tone(2210, 0.25, { vol: 0.03 }); }, 'lock-jam'() { for (const t of [0, 0.09, 0.2]) { S.noise(0.035, { vol: 0.4, from: 2400, to: 400, when: t }); S.tone(260, 0.04, { type: 'square', vol: 0.05, when: t, slide: 170 }); } },
});
