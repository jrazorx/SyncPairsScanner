# PROTOTYPE, throwaway. Real bands of the Korean screenshots (setup pairs only) above the drawn ones.   python -I see_caps.py <private> <fonts> <out.png>
import json, sys
import numpy as np
from PIL import Image
args = list(sys.argv); sys.path.insert(0, args[0].rsplit('see_caps.py', 1)[0] or '.')
from fit_fonts import draw, setup, tiles, white
fit = json.load(open(args[1] + '/issue-11/fonts.json'))['hans energy']; bands = {t['pair']: t['band'] for t in json.load(open(args[1] + '/jra-verified-tiles.json', encoding='utf-8'))['sync-grid']}
seen, out = {}, []
for key, im, x, y, box in tiles('ko', 'sync-grid'):
    b = bands.get(key) or ''; cap = b.split('/')[-1]
    if '/' not in b or str(box[key]['cap']) != cap or seen.get(cap, 0) >= 5: continue
    seen[cap] = seen.get(cap, 0) + 1; crop = white(im, x + 44, y + 120, 70, 20); best = None
    for dx in np.arange(-3, 3.1, 0.25):
        fill, both = draw('hans-bold', fit['size'], b, 70, 20, fit['x'] + dx, fit['y'], fit['stroke'], fit['blur'], 'ms'); c = fit['levels']; d = np.clip(c[0] * fill + c[1] * (both - fill) + c[2] * (1 - both), 0, 255); e = np.sqrt(((d - crop) ** 2).mean())
        if best is None or e < best[0]: best = (e, dx, d)
    print(b, 'best shift', best[1], 'error %.1f' % best[0]); out.append(np.vstack([crop, best[2]]).astype(np.uint8))
sheet = Image.new('L', (5 * 288, (len(out) + 4) // 5 * 168), 128)
for i, a in enumerate(out): im = Image.fromarray(a); sheet.paste(im.resize((280, 160), Image.NEAREST), (i % 5 * 288, i // 5 * 168))
sheet.save(args[3])
