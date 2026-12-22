"""Alpha foliage textures (needles branch + leaf cluster), original, CC0."""
import math, random, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
OUT = os.path.join(os.path.dirname(__file__), '..', 'public', 'textures'); S = 2
def bleed(im):                       # push colour into transparent texels so mips do not fringe
    a = im.split()[3]; base = im.convert('RGB'); acc = Image.new('RGB', im.size, (34, 44, 26)); 
    for r in (16, 8, 4, 2):
        b = Image.composite(base, acc, a).filter(ImageFilter.GaussianBlur(r)); acc = b
    out = Image.composite(base, acc, a); out.putalpha(a); return out
def needles():
    random.seed(3); W, H = 1024 * S, 512 * S; im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    def twig(x, y, an, L, w):
        n = int(L / (3.2 * S)); x1, y1 = x + math.cos(an) * L, y + math.sin(an) * L; d.line((x, y, x1, y1), fill=(62, 44, 28, 255), width=max(2, int(w)))
        for i in range(n):
            t = i / n; px, py = x + (x1 - x) * t, y + (y1 - y) * t
            for s in (-1, 1):
                a = an + s * random.uniform(.55, 1.0); l = random.uniform(16, 27) * S * (1 - .45 * t); c = random.random(); g = (int(28 + 40 * c), int(56 + 58 * c), int(34 + 22 * c), 255)
                d.line((px, py, px + math.cos(a) * l, py + math.sin(a) * l), fill=g, width=S + (random.random() < .5) * S)
    cy = H / 2; twig(0, cy, 0, W * .97, 7 * S)
    for i in range(30):
        t = .04 + i / 30 * .90; s = 1 if i % 2 else -1; L = (H * .55) * (1 - t) ** .7 * random.uniform(.8, 1.05) + 20 * S; twig(W * t, cy, s * random.uniform(.62, .85), L, 3 * S)
    im = im.resize((1024, 512), Image.LANCZOS); bleed(im).save(f'{OUT}/needles.webp', quality=88, alpha_quality=92)
def leaves():
    random.seed(4); W = 512 * S; im = Image.new('RGBA', (W, W), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    for i in range(95):
        r = W * .40 * math.sqrt(random.random()); a = random.random() * 6.28; x, y = W / 2 + r * math.cos(a), W / 2 + r * math.sin(a); L = random.uniform(34, 56) * S; an = a + random.uniform(-.8, .8); c = random.random(); w = L * .27
        p = []; 
        for k in range(13): t = k / 12; q = math.sin(math.pi * t ** .8) * w; p.append((t * L - L / 2, q))
        for k in range(12, -1, -1): t = k / 12; q = math.sin(math.pi * t ** .8) * w; p.append((t * L - L / 2, -q))
        R = lambda u, v: (x + u * math.cos(an) - v * math.sin(an), y + u * math.sin(an) + v * math.cos(an))
        g = (int(44 + 50 * c), int(74 + 56 * c), int(30 + 22 * c), 255); d.polygon([R(*q) for q in p], fill=g); d.line([R(-L / 2, 0), R(L / 2, 0)], fill=tuple(int(v * 1.25) for v in g[:3]) + (255,), width=S)
    im = im.resize((512, 512), Image.LANCZOS); bleed(im).save(f'{OUT}/leaves.webp', quality=88, alpha_quality=92)
needles(); leaves()
