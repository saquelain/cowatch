"""Four walls that repeat without a seam: python walls.py out_dir      (numpy, pillow). Colour + a normal picture; one picture is 4 x 4 m."""
import sys, numpy as np
from PIL import Image
N = 1024; out = sys.argv[1]; rng = np.random.default_rng(5)
fx = np.fft.fftfreq(N)[:, None] * N; fy = np.fft.fftfreq(N)[None] * N; F = np.hypot(fx, fy); F[0, 0] = 1
def noise(p, lo=1, hi=512, stretch=(1, 1)):
    f = np.hypot(fx * stretch[0], fy * stretch[1]); f[0, 0] = 1
    s = np.fft.fft2(rng.normal(size=(N, N))) * f ** -p * (f >= lo) * (f <= hi); v = np.fft.ifft2(s).real; return v / v.std()
def blur(a, s): return np.fft.ifft2(np.fft.fft2(a) * np.exp(-2 * (np.pi * s * F / N) ** 2)).real
def hexc(h): return np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)]) / 255
def smooth(a, b, x): t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)
X, Y = np.meshgrid(np.arange(N) / N * 4, np.arange(N) / N * 4)
def save(name, col, h, ao=.9):
    """h: height in metres"""
    m = 4 / N; dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / (2 * m); dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) / (2 * m)
    n = np.stack([-dx, dy, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    Image.fromarray(np.uint8(n * 127.5 + 127.5)).save(f'{out}/{name}-n.webp', quality=88, method=6)
    dark = np.clip((blur(h, 14) - h) / .012, 0, 1)[..., None]; Image.fromarray(np.uint8(np.clip(col * (1 - ao * dark), 0, 1) * 255)).save(f'{out}/{name}.webp', quality=86, method=6)
def cells(w, hh, shift):
    r = np.floor(Y / hh); x = (X + (r % 2) * shift * w) % 4; c = np.floor(x / w); u = np.minimum(x % w, w - x % w); v = np.minimum(Y % hh, hh - Y % hh)
    k = (r * 31 + c * 17).astype(int); t = rng.uniform(-1, 1, 4096); return np.minimum(u, v), t[k % 4096], t[(k * 7 + 5) % 4096]
mul = lambda c, k: c[None, None] * k[..., None]
# 1 plum plaster: smooth, polished with a trowel: broad soft flats with faint edges
a, b, s = noise(2.1, 1, 24), noise(1.0, 60), np.abs(noise(2.0, 2, 90))
save('plaster', mul(hexc('#5a4d78'), 1 + .035 * a + .008 * b - .03 * s), .0016 * a + .00022 * b - .0011 * s, .1)
# 2 teal glazed tiles, 50 cm, no two quite the same
d, t, t2 = cells(.5, .5, 0); e = smooth(.004, .016, d); g = noise(2.2, 2, 40)
c = mul(hexc('#17595a'), 1 + .09 * t + .04 * g); c = c * e[..., None] + mul(hexc('#7f9c97'), .8 + .05 * noise(1, 30)) * (1 - e[..., None])
save('tiles', c, .007 * e + .0008 * g * e + (t * (X % .5 - .25) + t2 * (Y % .5 - .25)) * .006 * e, .5)
# 3 dark slate slabs
d, t, t2 = cells(2, 1, .5); e = smooth(.004, .02, d); q = noise(1.6, 2, 512, (1, 2.6)); g = noise(1.2, 30)
save('slate', mul(hexc('#3a4250'), (1 + .10 * t + .07 * q + .03 * g) * (.35 + .65 * e)), .012 * e + .0022 * q + .0006 * g)
# 4 warm travertine with pits, long bands
d, t, t2 = cells(1, 2, .5); e = smooth(.003, .012, d); q = noise(1.7, 2, 512, (1, 7)); pit = smooth(1.9, 2.7, noise(1.0, 14, 300, (1, 3)))
save('stone', mul(hexc('#b9a892'), (1 + .05 * t + .055 * q) * (.55 + .45 * e) * (1 - .32 * pit)), .008 * e + .0008 * q - .005 * pit)
