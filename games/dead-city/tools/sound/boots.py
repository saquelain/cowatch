"""Boot steps, built in layers: the heel strikes, the weight comes down, the sole slaps, grit crunches under it.
python boots.py <out folder>   ->  boot0-5.wav on stone and sand, plank0-5.wav on boards, deck0-5.wav on steel plate (even = left foot, odd = right foot)"""
import sys, wave, numpy as np
SR = 44100; N = int(.30 * SR); t = np.arange(N) / SR
def band(x, lo, hi, p=2): X = np.fft.rfft(x); h = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / np.sqrt(1 + (lo / np.maximum(h, 1)) ** (2 * p)) / np.sqrt(1 + (h / hi) ** (2 * p)), len(x))
def at(sec, x): o = np.zeros(N); i = int(sec * SR); o[i:] = x[:N - i]; return o
def modes(rng, F, damp, spread=.06):
    y = np.zeros(N)
    for f, g in F: f *= 1 + rng.uniform(-spread, spread); y += g * np.sin(2 * np.pi * f * t + rng.uniform(0, .6)) * np.exp(-t * damp * (.6 + f / 420) * rng.uniform(.85, 1.15))
    return y * np.minimum(1, t / .0012)
def thump(f0, f1, damp): return np.sin(2 * np.pi * (f1 * t + (f0 - f1) / 55 * (1 - np.exp(-55 * t)))) * np.exp(-t * damp) * np.minimum(1, t / .003)
def knock(rng, lo, hi, damp): x = band(rng.normal(0, 1, N) * np.exp(-t * damp), lo, hi); return x / np.abs(x).max()
def grit(rng, dens, lo, hi):
    """many small stones, each one a tiny click"""
    y = np.zeros(N + 2000); k = 0; T = 0.
    while T < .27:
        d = np.interp(T, *zip(*dens)); T += rng.exponential(1 / max(d, 20)); i = int(T * SR)
        if i >= N: break
        f = np.exp(rng.uniform(np.log(lo), np.log(hi))); m = np.arange(int(.006 * SR)) / SR; a = min(4, rng.lognormal(-.5, .85)) * np.interp(T, *zip(*dens)) ** .35; y[i:i + len(m)] += a * np.sin(2 * np.pi * f * m + rng.uniform(0, 6)) * np.exp(-m * rng.uniform(700, 2200))
    y = y[:N]; return y / np.abs(y).max()
def step(seed, wood, deck=False):
    r = np.random.default_rng(seed); toe = r.uniform(.050, .068); k = r.uniform(.92, 1.08)
    if deck: x = thump(140 * k, 74 * k, 34) * .42 + modes(r, [(163 * k, .7), (271 * k, .8), (418 * k, .55), (655 * k, .42), (1010 * k, .26), (1540 * k, .14)], 15) * .72 + knock(r, 900, 4600, 380) * .75 + at(toe, modes(r, [(236 * k, .5), (498 * k, .45), (905 * k, .25)], 20) * .30 + knock(r, 900, 4200, 380) * .28) + grit(r, [(0, 700), (.02, 200), (toe, 420), (.13, 70), (.3, 10)], 1500, 5600) * .14
    elif wood: x = thump(150 * k, 82 * k, 32) * .42 + modes(r, [(118 * k, .8), (196 * k, .75), (287 * k, .5), (432 * k, .32), (690 * k, .16)], 21) * .80 + knock(r, 500, 3200, 300) * .85 + at(toe, modes(r, [(150 * k, .5), (260 * k, .5), (520 * k, .3)], 30) * .32 + knock(r, 700, 3000, 420) * .22) + grit(r, [(0, 500), (.02, 160), (toe, 300), (.13, 60), (.3, 10)], 1600, 5200) * .16
    else: x = thump(135 * k, 64 * k, 38) * .50 + modes(r, [(176 * k, .8), (243 * k, .7), (352 * k, .5), (540 * k, .34), (860 * k, .2)], 46) * .95 + knock(r, 900, 4800, 420) * .80 + at(toe, modes(r, [(205 * k, .6), (330 * k, .5), (610 * k, .35)], 62) * .38 + knock(r, 900, 4200, 330) * .34) + grit(r, [(0, 2600), (.012, 1500), (.035, 700), (toe, 2300), (toe + .02, 1000), (.14, 380), (.2, 120), (.3, 15)], 1300, 6000) * .52
    x = np.tanh(band(x, 45, 9000) * 1.7); x *= np.minimum(1, (t[-1] - t) / .03); return x / np.abs(x).max() * .93
if __name__ == '__main__':
    for name in ('boot', 'plank', 'deck'):
        wood = name == 'plank'
        for i in range(6):
            x = step({'boot': 0, 'plank': 100, 'deck': 200}[name] + 7 * i + 3, wood, name == 'deck'); P = np.abs(np.fft.rfft(x)) ** 2; h = np.fft.rfftfreq(N, 1 / SR); b = lambda a, c: round(P[(h >= a) & (h < c)].sum() / P.sum() * 100)
            print(name + str(i), 'under 150 Hz', b(0, 150), '| 150-500', b(150, 500), '| 500-2000', b(500, 2000), '| 2000-6000', b(2000, 6000), '| above', b(6000, 3e4), '%  loudness by 20 ms', [round(float(np.sqrt((x[j:j + 882] ** 2).mean())), 2) for j in range(0, 8820, 882)])
            y = band(x, 1, 10500, 4)[:N // 2 * 2]; y = np.interp(np.arange(0, N, 2), np.arange(N), y); w = wave.open(f"{sys.argv[1]}/{name}{i}.wav", 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR // 2); w.writeframes((np.clip(y, -1, 1) * 32000).astype('<i2').tobytes()); w.close()
