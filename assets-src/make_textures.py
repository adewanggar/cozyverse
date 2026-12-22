"""Generates every PBR texture set used by Cozyverse (original, CC0).
Usage: python assets-src/make_textures.py [size]
Each set -> <name>_c.webp (albedo), <name>_n.webp (normal), <name>_r.webp (roughness, grey).
All maps tile seamlessly."""
import sys, os
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image

N = int(sys.argv[1]) if len(sys.argv) > 1 else 1024
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'textures')

def rng(s): return np.random.default_rng(s)

def noise(seed, beta=2.0, sx=1.0, sy=1.0, lo=0.0, n=N):
    """Tileable spectral noise 0..1. sx/sy stretch the grain."""
    r = rng(seed)
    fx = np.fft.fftfreq(n)[None, :] * n * sx
    fy = np.fft.fftfreq(n)[:, None] * n * sy
    f = np.sqrt(fx**2 + fy**2); f[0, 0] = 1
    amp = f ** (-beta / 2); amp[f < lo] = 0; amp[0, 0] = 0
    a = np.fft.ifft2(amp * np.exp(2j * np.pi * r.random((n, n)))).real
    lo_, hi_ = np.percentile(a, [0.5, 99.5])
    return np.clip((a - lo_) / (hi_ - lo_), 0, 1)

def blur(a, s):
    f = np.fft.fftfreq(a.shape[0]); g = np.exp(-2 * (np.pi * s) ** 2 * (f[None, :]**2 + f[:, None]**2))
    return np.fft.ifft2(np.fft.fft2(a) * g).real

def sm(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t)

def mix(a, b, t):
    a = np.asarray(a, float); b = np.asarray(b, float)
    return a + (b - a) * t[..., None]

def hexc(h): return np.array([int(h[i:i+2], 16) for i in (0, 2, 4)]) / 255.0

def normal(h, strength):
    k = strength * N / 1024
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.dstack([-dx, dy, np.ones_like(h)])
    return n / np.linalg.norm(n, axis=2, keepdims=True) * .5 + .5

def save(name, c, h, r, strength, q=86):
    os.makedirs(OUT, exist_ok=True)
    f = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    Image.fromarray(f(c)).save(f'{OUT}/{name}_c.webp', quality=q, method=4)
    Image.fromarray(f(normal(h, strength))).save(f'{OUT}/{name}_n.webp', quality=90, method=4)
    Image.fromarray(f(r)).convert('L').save(f'{OUT}/{name}_r.webp', quality=q, method=4)

yy, xx = np.mgrid[0:N, 0:N] / N

def planks(name, seed, dark, light, count, gap=.004, gloss=.45, joints=True, knots=9):
    """Boards running along U with their own grain, tone and end joints."""
    r = rng(seed)
    row = np.floor(yy * count).astype(int); v = yy * count - row
    off = r.random(count)[row]; tone = r.random(count * 4)
    board = (np.floor((xx + off) * (2 if joints else 1)).astype(int) % 2 + row * 2)
    t = tone[board % len(tone)]
    warp = noise(seed + 1, 2.8, 1, 3)
    fine = noise(seed + 2, 1.3, .07, 1)          # long streaks
    med = noise(seed + 3, 2.0, .06, 1)
    rings = np.zeros((N, N))
    for i in range(knots):
        kx, ky = r.random(2)
        dx = (xx - kx + .5) % 1 - .5; dy = (yy - ky + .5) % 1 - .5
        d = np.sqrt((dx * .33) ** 2 + dy ** 2) * count
        rings = np.maximum(rings, np.exp(-(d / .16) ** 2) * (.7 + .3 * np.sin(d * 90)))
    phase = (v * 5 + warp * 9 + t * 40 + rings * 2.2)
    grain = .5 + .5 * np.sin(phase * 2 * np.pi * .55)
    g = np.clip(.38 * med + .34 * fine + .28 * grain, 0, 1)
    c = mix(hexc(dark), hexc(light), np.clip(g * .85 + (t - .5) * .42, 0, 1))
    c = c * (1 - .62 * rings[..., None] ** 1.6)
    edge = np.minimum(v, 1 - v) / count
    seam = sm(gap * .25, gap, edge)
    if joints:
        u2 = ((xx + off) * 2) % 1; seam = seam * sm(gap * .3, gap * 1.2, np.minimum(u2, 1 - u2) / 2)
    c = c * (.22 + .78 * seam)[..., None]
    bevel = sm(0, gap * 3.2, edge)
    h = bevel * .8 + g * .10 - rings * .05 + (fine - .5) * .07
    save(name, c, h, np.clip(gloss + .22 * (1 - g) + .3 * (1 - seam) + .1 * (noise(seed + 9, 2) - .5), 0, 1), 5.5)

def fabric(name, seed, a, b, threads, rough=.92, mottled=.5, strength=3.2):
    u = xx * threads; w = yy * threads
    wob = (noise(seed, 2) - .5) * .5
    over = ((np.floor(u) + np.floor(w)) % 2)
    tu = np.abs(np.sin((u + wob) * np.pi)); tv = np.abs(np.sin((w + wob) * np.pi))
    h = np.where(over > 0, tu * (.6 + .4 * tv), tv * (.6 + .4 * tu))
    fz = noise(seed + 1, .7); m = noise(seed + 2, 2.6)
    slubx = noise(seed + 4, 1.2, .03, 1); sluby = noise(seed + 5, 1.2, 1, .03)
    t = np.clip(.30 * h + .25 * fz + mottled * .4 * m + .22 * np.where(over > 0, sluby, slubx), 0, 1)
    save(name, mix(hexc(a), hexc(b), t), h * .7 + fz * .3, np.clip(rough + .1 * (fz - .5), 0, 1), strength)

def knit(name, seed, a, b, cols):
    u = xx * cols; w = yy * cols * 1.0
    cu = u % 1; side = np.where(cu < .5, 1, -1)
    x = np.abs(cu - .5) * 2                      # 0 centre .. 1 edge
    vv = (w + x * .62) % 1
    strand = np.sqrt(np.clip(1 - ((vv - .5) * 2.05) ** 2, 0, 1)) * np.sqrt(np.clip(1 - ((x - .5) * 2.02) ** 2, 0, 1))
    fib = .5 + .5 * np.sin((vv * 5 + side * x * 3) * 2 * np.pi)
    fz = noise(seed, .8)
    h = strand + .10 * fib * strand + .12 * fz
    t = np.clip(.25 + .5 * strand + .14 * fib + .3 * (fz - .5) + .22 * (noise(seed + 3, 2.4) - .5), 0, 1)
    save(name, mix(hexc(a) * .75, hexc(b), t), h, np.full((N, N), .95), 9)

def leather(name, seed, a, b):
    r = rng(seed); k = 2600
    # periodic worley through a coarse grid
    g = int(np.sqrt(k)); px = r.random((g, g)); py = r.random((g, g))
    gx = xx * g; gy = yy * g; ix = np.floor(gx).astype(int); iy = np.floor(gy).astype(int)
    d1 = np.full((N, N), 9.); d2 = np.full((N, N), 9.)
    for ox in (-1, 0, 1):
        for oy in (-1, 0, 1):
            jx = ix + ox; jy = iy + oy
            d = np.hypot(jx + px[jy % g, jx % g] - gx, jy + py[jy % g, jx % g] - gy)
            d2 = np.where(d < d1, d1, np.minimum(d2, d)); d1 = np.minimum(d1, d)
    cell = sm(0, .32, d2 - d1); m = noise(seed + 1, 2.6); wr = noise(seed + 2, 3.0, 1, 2.4)
    crease = 1 - sm(0, .05, np.abs(wr - .5)) * 1.0
    h = cell * .5 + m * .5 - crease * .25
    t = np.clip(.25 + .35 * cell + .5 * (m - .3), 0, 1)
    save(name, mix(hexc(a), hexc(b), t), h, np.clip(.42 + .18 * (1 - cell) + .16 * (m - .5), 0, 1), 3.0)

def asphalt():
    a = noise(1, .35); b = noise(2, 2.4); c = noise(3, .9, lo=30)
    agg = sm(.55, .85, blur(a, 1.1) * .5 + c * .5)
    cr = np.abs(noise(5, 2.7) - .5); crack = 1 - sm(0, .006, cr)
    crack *= sm(.5, .62, noise(6, 2.6))
    v = .055 + .05 * b + .13 * agg * (.5 + .5 * a) - .04 * crack
    col = np.dstack([v * 1.02, v, v * .98])
    save('asphalt', col ** .8, agg * .5 + b * .8 - crack * .5, np.clip(.86 - .12 * agg - .16 * sm(.45, .75, b), 0, 1), 5)

def plaster():
    a = noise(11, 2.2); b = noise(12, 1.2); t = np.clip(.5 * a + .5 * b, 0, 1)
    save('plaster', mix(hexc('b9b2a8'), hexc('d9d3c9'), t), a * .6 + b * .35, .8 + .12 * b, 1.7)

def sand():
    a = noise(21, .25); b = noise(22, 2.6)
    warp = noise(23, 3); rip = .5 + .5 * np.sin((yy * 13 + warp * 3.2) * 2 * np.pi)
    t = np.clip(.4 * a + .35 * b + .25 * rip, 0, 1)
    save('sand', mix(hexc('b08a5e'), hexc('ecd2a6'), t), a * .16 + rip * .9 + b * .9, .88 + .1 * a, 6)

def rug():
    r = 6; u = (xx * r) % 1 - .5; v = (yy * r) % 1 - .5
    pile = noise(31, .3); m = noise(32, 2.2)
    dm = np.abs(u) + np.abs(v)
    ringp = sm(.02, .035, np.abs(dm - .36)); ring2 = sm(.02, .035, np.abs(dm - .2)); dot = sm(.05, .07, dm)
    c = mix(hexc('8c3f2b'), hexc('6e2d22'), m)
    c = np.where((dm > .36)[..., None], mix(hexc('263748'), hexc('31485b'), m), c)
    c = np.where((ringp < .5)[..., None], hexc('d9b98a'), c)
    c = np.where((ring2 < .5)[..., None], hexc('d9a35c'), c)
    c = np.where((dot < .5)[..., None], hexc('ead9bd'), c)
    c = c * (.72 + .5 * pile)[..., None]
    save('rug', c, pile * .8 + blur(pile, 3) * .5, np.full((N, N), .97), 5)

def bark():
    w = noise(41, 2.4); a = noise(42, 1.7, 1, .16); b = noise(43, .9)
    ridge = 1 - np.abs(np.sin((xx * 16 + w * 3 + a * 1.6) * np.pi)) ** .7
    ridge = np.clip(ridge * .6 + a * .55, 0, 1)
    save('bark', mix(hexc('20170f'), hexc('6d5642'), np.clip(1 - ridge + .25 * (b - .5), 0, 1)), 1 - ridge + .1 * b, .85 + .1 * b, 9)

def ground():
    a = noise(51, .6); b = noise(52, 2.3); r = rng(53)
    img = np.zeros((N, N)); tone = np.zeros((N, N))
    for i in range(1500):                      # needles and leaf litter
        x, y, an, L = r.random() * N, r.random() * N, r.random() * np.pi, r.uniform(8, 30) * N / 1024
        n = int(L * 2); s = np.linspace(-L, L, n)
        X = (x + np.cos(an) * s).astype(int) % N; Y = (y + np.sin(an) * s + .004 * s * s).astype(int) % N
        for o in (0, 1): img[(Y + o) % N, X] = 1; tone[(Y + o) % N, X] = r.random()
    c = mix(hexc('1b150e'), hexc('493823'), np.clip(.5 * a + .6 * b - .05, 0, 1))
    moss = sm(.55, .75, noise(54, 2.5)); c = mix(c, c * .4 + hexc('2f3f1c') * .7, moss * .8)
    c = np.where(img[..., None] > 0, mix(hexc('4a331d'), hexc('9a7341'), tone), c)
    save('ground', c, a * .3 + b * 1.0 + img * .22 + moss * .3, .9 + .08 * a, 6)

def snow():
    a = noise(61, 1.0); b = noise(62, 2.8)
    save('snow', mix(hexc('d5dfec'), hexc('fbfdff'), np.clip(.4 * a + .6 * b, 0, 1)), a * .2 + b * 1.4, .72 + .2 * a, 3.5)

def stone():
    r = rng(71); g = 5
    px = r.random((g, g)) * .7 + .15; py = r.random((g, g)) * .7 + .15; tone = r.random((g, g))
    w1 = (noise(72, 2.4) - .5) * .5; w2 = (noise(73, 2.4) - .5) * .5
    gx = xx * g + w1; gy = yy * g + w2; ix = np.floor(gx).astype(int); iy = np.floor(gy).astype(int)
    d1 = np.full((N, N), 9.); d2 = d1.copy(); tt = np.zeros((N, N))
    for ox in range(-2, 3):
        for oy in range(-2, 3):
            jx = ix + ox; jy = iy + oy
            d = np.hypot((jx + px[jy % g, jx % g] - gx), (jy + py[jy % g, jx % g] - gy) * 1.35)
            near = d < d1; d2 = np.where(near, d1, np.minimum(d2, d)); tt = np.where(near, tone[jy % g, jx % g], tt); d1 = np.minimum(d1, d)
    e = d2 - d1; body = sm(.04, .16, e); a = noise(74, 1.5); b = noise(75, 2.2)
    c = mix(hexc('4b4640'), hexc('958a7c'), np.clip(.45 * tt + .4 * b + .3 * (a - .3), 0, 1))
    c = mix(hexc('2b2723'), c, body)
    save('stone', c, sm(.02, .34, e) * 1.6 + b * .5 + a * .2, .8 + .15 * a, 8)

def metal():
    a = noise(81, .9, .02, 1); b = noise(82, 2.2)
    save('brushed', mix(hexc('b8b6b2'), hexc('dedbd6'), a), a * .5, np.clip(.28 + .2 * a + .12 * b, 0, 1), 1.2)

def concrete():
    a = noise(91, 1.8); b = noise(92, .8); pits = 1 - sm(.93, .985, noise(93, .9, lo=20))
    save('concrete', mix(hexc('5d5c5b'), hexc('8f8c88'), np.clip(.6 * a + .3 * b, 0, 1)) * (.75 + .25 * pits)[..., None], a * .4 + b * .2 + pits * .3, .78 + .16 * b, 3)

def water():                                      # tiling ripple normals
    h = noise(101, 2.6, lo=3) + .5 * noise(102, 2.0, lo=10)
    f = lambda a: (np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)
    os.makedirs(OUT, exist_ok=True)
    Image.fromarray(f(normal(blur(h, 1.5), 14))).save(f'{OUT}/water_n.webp', quality=92)

def noise_tex():                                  # packed RGBA noise used by shaders
    n = 256; ch = [noise(110 + i, b, n=n) for i, b in enumerate((1.6, 2.2, .3, 3.0))]
    Image.fromarray((np.dstack(ch[:3]) * 255).astype(np.uint8)).save(f'{OUT}/noise.png')

JOBS = [
    ('planks', ('wood_floor', 200, '3a2113', '9a6638', 6)), ('planks', ('wood_wall', 230, '4a2b17', 'b07a45', 4, .007, .58, False, 3)),
    ('planks', ('wood_dark', 260, '1c0f08', '57331c', 1, .0001, .34, False, 0)), ('planks', ('wood_light', 290, '8f6a45', 'd8b48a', 1, .0001, .46, False, 0)),
    ('planks', ('deck', 310, '5c4c3d', 'a8937a', 8, .006, .66, False, 6)),
    ('fabric', ('linen', 300, 'a89a86', 'e6dccb', 96)), ('fabric', ('canvas', 320, '9b8b6b', 'd8c8a4', 128, .9, .7, 2.4)),
    ('fabric', ('upholstery', 340, '77706a', 'c9c2b8', 72, .95, .35, 4.5)), ('fabric', ('nylon', 360, '9a9a9a', 'e8e8e8', 160, .55, .3, 1.4)),
    ('knit', ('knit', 380, 'a89c8c', 'f1e8da', 18)), ('leather', ('leather', 400, '8a8a8a', 'e2e2e2')),
    ('asphalt', ()), ('plaster', ()), ('sand', ()), ('rug', ()), ('bark', ()), ('ground', ()), ('snow', ()), ('stone', ()), ('metal', ()), ('concrete', ()), ('water', ()), ('noise_tex', ()),
]
def run(j): globals()[j[0]](*j[1]); return j[0]
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(6) as ex:
        list(ex.map(run, JOBS))
    print('ok', len(os.listdir(OUT)))
