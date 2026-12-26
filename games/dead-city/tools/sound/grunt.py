"""Very short, rough grunts of a man (about 0.15 s, mouth nearly closed): a throat model, no recording.  python grunt.py <out folder>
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
# hard start from a closed throat, no breath in front; low, pressed and rough; over at once
def grunt(dur, top, low, f1, f2, seed, rough=.55, nasal=.25):
    d = dur; x = voice(d, T((0, top * .92), (d * .18, top), (d * .5, top * .86), (d, low)), T((0, 0), (.004, .55), (.016, 1), (d * .45, .8), (d * .72, .3), (d * .9, .04), (d, 0)), T((0, .1), (.012, .35), (d * .5, .5), (d * .8, .3), (d, 0)),
        CL(T((0, f1 * .8), (d * .25, f1), (d, f1 * .72)), T((0, f2), (d * .3, f2 * .97), (d, f2 * .85)), 2300), seed, rough=rough, oq=.40, nasal=nasal)
    n = len(x); t = np.arange(n) / SR; rng = np.random.default_rng(seed + 100)
    rasp = np.convolve(rng.normal(0, 1, n), np.hanning(18) / 9, 'same'); rasp -= np.convolve(rasp, np.ones(90) / 90, 'same'); env = np.convolve(np.abs(x), np.hanning(130) / 65, 'same')      # the throat rattles along with the voice
    chest = np.sin(2 * np.pi * (top * .8 * t - 70 * t * t)) * np.exp(-t * 26) * np.minimum(1, t / .006)
    y = np.tanh((x + rasp / np.abs(rasp).max() * env * 1.15 + chest * .34) * 1.9); e = int(.014 * SR); y[-e:] *= np.linspace(1, 0, e); return y / np.abs(y).max() * .92
ALL = { 'huh0': grunt(.155, 112, 78, 500, 1060, 5), 'huh1': grunt(.125, 124, 88, 450, 980, 17, .62), 'huh2': grunt(.170, 104, 70, 540, 1120, 29, .5, .15), 'huh3': grunt(.140, 116, 80, 420, 1010, 41, .68, .4) }
if __name__ == '__main__':
    for k, x in ALL.items():
        L = np.fft.rfft(x); P = np.abs(L) ** 2; h = np.fft.rfftfreq(len(x), 1 / SR); band = lambda a, b: P[(h >= a) & (h < b)].sum() / P.sum() * 100
        a = x[int(.02 * SR):int(.09 * SR)]; a = a - a.mean(); c = np.correlate(a, a, 'full')[len(a):]; lo, hi = int(SR / 160), int(SR / 80); q = lo + c[lo:hi].argmax()
        y = np.interp(np.arange(0, len(x), SR / 24000), np.arange(len(x)), x)
        print(k, f'{len(x)/SR:.2f} s, pitch {SR/q:.0f} Hz, energy under 300 {band(0,300):.0f} %, 300-1500 {band(300,1500):.0f} %, 1500-4000 {band(1500,4000):.0f} %, hiss above 4000 {band(4000,2e4):.2f} %')
        w = wave.open(f'{sys.argv[1]}/{k}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(24000); w.writeframes((np.clip(y, -1, 1) * 32000).astype('<i2').tobytes()); w.close()
