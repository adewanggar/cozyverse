"""Phone tier: simplified GLBs + half resolution textures. python assets-src/make_lite.py
Run after build.sh / make_textures.py / make_foliage.py. Output: public/models/lite, public/textures/lite."""
import json, os, subprocess, sys
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'); RAW = os.path.join(R, 'assets-src/raw'); PACK = os.path.join(R, 'node_modules/gltfpack/cli.js')
# share of triangles kept (soft upholstery simplifies very well, thin shapes do not)
KEEP = dict(bed=.12, sleeping_bag=.14, sofa=.16, blanket=.14, bench=.16, throw=.16, lounger=.18, armchair=.24, campfire=.25, backpack=.3, palm=.45, pothos=.35, pine=.45, rock=.3, sedan=.6, car_interior=.25, monstera=.6, pillow=.4)
def model(f):
    n = f[:-4]; o = os.path.join(R, 'public/models/lite', f)
    p = subprocess.run(['node', PACK, '-i', os.path.join(RAW, f), '-o', o, '-cc', '-km', '-kn', '-kv', '-vtf', '-vp', '14', '-si', str(KEEP.get(n, 1))], capture_output=True, text=True)
    return f if p.returncode else None
def tex(f):
    s = os.path.join(R, 'public/textures', f); im = Image.open(s); d = os.path.join(R, 'public/textures/lite', f)
    if f.endswith('_r.webp'): return            # phones use a constant roughness instead
    if f.endswith('.png'): im.resize((256, 256), Image.LANCZOS).save(d, optimize=True); return
    im.resize((im.width // 2, im.height // 2), Image.LANCZOS).save(d, 'WEBP', quality=78, method=5)
for d in ('models', 'textures'): os.makedirs(os.path.join(R, 'public', d, 'lite'), exist_ok=True)
with ThreadPoolExecutor(6) as ex:
    bad = [b for b in ex.map(model, sorted(x for x in os.listdir(RAW) if x.endswith('.glb'))) if b]
    list(ex.map(tex, sorted(x for x in os.listdir(os.path.join(R, 'public/textures')) if x.endswith(('.webp', '.png')))))
means = {f[:-7]: round(sum(i * c for i, c in enumerate(Image.open(os.path.join(R, 'public/textures', f)).convert('RGB').getchannel('G').histogram())) / 255 / (lambda s: s[0] * s[1])(Image.open(os.path.join(R, 'public/textures', f)).size), 3) for f in sorted(os.listdir(os.path.join(R, 'public/textures'))) if f.endswith('_r.webp')}
json.dump(means, open(os.path.join(R, 'src/engine/roughness.json'), 'w'), indent=1)
print('failed:', bad) if bad else print('ok'); sys.exit(bool(bad))
