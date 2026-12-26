"""Short effort grunts of a man ("huh", "hup", "hah", "hngh"): a throat model, no recording.  python grunt.py <out folder>
Vocal folds (pulse with fast closing, uneven from pulse to pulse) -> throat and mouth as a chain of resonances that move -> lips."""
import sys, wave, numpy as np
SR = 44100; OS = 2; FS = SR * OS
def curve(pts, t): x, y = zip(*pts); return np.interp(t, x, y)
def smooth(x, sec): n = max(3, int(sec * FS)) | 1; w = np.hanning(n + 2)[1:-1]; return np.convolve(np.pad(x, n // 2, 'edge'), w / w.sum(), 'valid')
def reson(x, f, bw):
    """one resonance whose place moves"""
    r = np.exp(-np.pi * bw / FS); c = 2 * r * np.cos(2 * np.pi * f / FS); g = 1 - c + r * r; y = np.zeros_like(x); a = b = 0.
    for i in range(len(x)): v = g[i] * x[i] + c[i] * a - r[i] ** 2 * b; y[i] = v; b = a; a = v
    return y
def voice(dur, pitch, loud, breath, forms, seed, rough=.22, oq=.52, nasal=0.):
    rng = np.random.default_rng(seed); n = int(dur * FS); t = np.arange(n) / FS; f0 = smooth(curve(pitch, t), .02); A = smooth(curve(loud, t), .010); B = smooth(curve(breath, t), .012)
    flow = np.zeros(n); i = 0.; k = 0; drift = 0.
    while i < n - 1:
        drift = .7 * drift + rng.normal(0, .012); f = f0[int(i)] * (1 + drift + rng.normal(0, .008)) * (1 + rough * .05 * (-1) ** k); T = FS / f; amp = 1 + rng.normal(0, .07) + rough * (-1) ** k * .5  # every second pulse weaker: strain
        o = oq * (1 + rng.normal(0, .03)); m = np.arange(int(np.ceil(i)), min(n, int(i + T))); p = (m - i) / T; up = o * .80; dn = o * .20
        flow[m] = amp * np.where(p < up, .5 * (1 - np.cos(np.pi * p / up)), np.where(p < o, np.cos(np.pi / 2 * (p - up) / dn), 0)); i += T; k += 1
    src = np.diff(flow, prepend=0) * FS / 1500 * A; air = rng.normal(0, 1, n); air = smooth(air, .00012); air *= B * (.45 + .9 * flow * (A > .05) + .55 * (A <= .05)) * .20
    x = src + air; F = [smooth(curve(q, t), .03) for q, _ in forms]
    for f, (_, bw) in zip(F, forms): x = reson(x, f, np.full(n, float(bw)) * (1 + .35 * B))
    if nasal: x = x * (1 - nasal * .4) + nasal * reson(src, np.full(n, 270.), np.full(n, 90.)) * .9
    x = np.diff(x, prepend=0) * 6 + x * 1.1                      # lips
    X = np.fft.rfft(x); h = np.fft.rfftfreq(n, 1 / FS); X *= (1 + 6.5 * (h / 1900) ** 2 / (1 + (h / 1900) ** 2)) / (1 + (h / 4600) ** 6) * (h ** 2 / (h ** 2 + 85 ** 2)); x = np.fft.irfft(X, n)[::OS]   # chest rumble and hiss off
    x = np.tanh(x / np.abs(x).max() * 1.5); e = int(.012 * SR); x[-e:] *= np.linspace(1, 0, e); return x / np.abs(x).max() * .92
T = lambda *v: list(v)
CL = lambda f1, f2, f3=2450: [(f1, 85), (f2, 105), ([(0, f3), (1, f3)], 150), ([(0, 3350), (1, 3350)], 230), ([(0, 4300), (1, 4250)], 320)]
ALL = {
  'huh0': voice(.34, T((0, 118), (.05, 128), (.09, 158), (.15, 146), (.25, 108), (.34, 88)), T((0, 0), (.035, .02), (.06, .7), (.09, 1), (.16, .85), (.23, .32), (.29, .05), (.34, 0)), T((0, 0), (.02, .7), (.05, .55), (.09, .16), (.2, .2), (.26, .4), (.34, 0)), CL(T((0, 560), (.09, 690), (.2, 610), (.34, 500)), T((0, 1260), (.1, 1200), (.34, 1080))), 3),
  'huh1': voice(.27, T((0, 125), (.05, 138), (.085, 172), (.14, 158), (.22, 122), (.27, 110)), T((0, 0), (.028, .03), (.05, .75), (.08, 1), (.14, .8), (.185, .3), (.2, .03), (.27, 0)), T((0, 0), (.018, .6), (.045, .5), (.08, .14), (.17, .16), (.205, .22), (.27, 0)), CL(T((0, 540), (.08, 640), (.17, 520), (.27, 380)), T((0, 1180), (.1, 1110), (.2, 960), (.27, 900))), 11, rough=.3),
  'huh2': voice(.38, T((0, 108), (.05, 118), (.1, 144), (.18, 134), (.28, 100), (.38, 82)), T((0, 0), (.04, .02), (.07, .65), (.11, 1), (.19, .8), (.27, .28), (.33, .05), (.38, 0)), T((0, 0), (.025, .75), (.055, .6), (.1, .2), (.22, .25), (.29, .45), (.38, 0)), CL(T((0, 600), (.1, 740), (.22, 660), (.38, 540)), T((0, 1330), (.1, 1270), (.38, 1160))), 23, rough=.18),
  'huh3': voice(.31, T((0, 122), (.04, 134), (.08, 150), (.16, 140), (.24, 112), (.31, 98)), T((0, 0), (.03, .1), (.055, .8), (.09, 1), (.17, .85), (.23, .3), (.27, .05), (.31, 0)), T((0, 0), (.02, .35), (.05, .3), (.09, .1), (.2, .16), (.25, .35), (.31, 0)), CL(T((0, 420), (.09, 520), (.2, 470), (.31, 420)), T((0, 1280), (.1, 1220), (.31, 1120))), 37, rough=.4, oq=.46, nasal=.35),
}
if __name__ == '__main__':
    for k, x in ALL.items():
        L = np.fft.rfft(x); P = np.abs(L) ** 2; h = np.fft.rfftfreq(len(x), 1 / SR); band = lambda a, b: P[(h >= a) & (h < b)].sum() / P.sum() * 100
        a = x[int(.09 * SR):int(.15 * SR)]; a = a - a.mean(); c = np.correlate(a, a, 'full')[len(a):]; lo, hi = int(SR / 220), int(SR / 75); q = lo + c[lo:hi].argmax()
        y = np.interp(np.arange(0, len(x), SR / 24000), np.arange(len(x)), x)
        print(k, f'{len(x)/SR:.2f} s, pitch {SR/q:.0f} Hz, energy under 300 {band(0,300):.0f} %, 300-1500 {band(300,1500):.0f} %, 1500-4000 {band(1500,4000):.0f} %, hiss above 4000 {band(4000,2e4):.2f} %')
        w = wave.open(f'{sys.argv[1]}/{k}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes((np.clip(y, -1, 1) * 32000).astype('<i2').tobytes()); w.close()
