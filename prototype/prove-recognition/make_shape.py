# Throwaway. The points that tell the hexagon from the swirl, from the game's own drawings. The game adds a dark outline
# around them, so what is fitted is the place, the size and the width and colour of this outline.
# The same script as for issue 15. It now also writes the whole drawing of each shape, `pictures`, for a mark that a glint whitens.
#   python -I make_shape.py <sheets folder> <shape-seen.json> <marks.json> <out.json> <look.png>
import json, os, sys
import numpy as np
import cv2
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(sys.argv[2]))) # sprites.py, next to shape-seen.json
from sprites import sprite
folder, seen, source, out, look = sys.argv[1:6]
seen = json.load(open(seen)); known = json.load(open(source, encoding='utf-8'))
w, h, K = seen['w'], seen['h'], 5
uu, vv = np.meshgrid(np.arange(w) + 0.5 + seen['u'], np.arange(h) + 0.5 + seen['v'])
digit = ((uu > 11) & (uu < 34) & (vv > 103)).ravel()
band = (vv > 117).ravel()
grid = lambda a: a.reshape(h, K, w, K, -1).mean(axis=(1, 3)).reshape(h * w, -1)

def draw(im, ratio, x, y, stroke, blur):
    """Colour of the drawing times its coverage, its coverage, and the coverage of the drawing with its outline."""
    a = np.asarray(im, dtype=np.float32) / 255
    a = np.dstack([a[..., :3] * a[..., 3:], a[..., 3]])
    a = cv2.GaussianBlur(a, (0, 0), 0.35 / ratio)
    m = np.float32([[1 / (K * ratio), 0, (0.5 / K - x) / ratio - 0.5], [0, 1 / (K * ratio), (0.5 / K - y) / ratio - 0.5]])
    big = cv2.warpAffine(a, m, (w * K, h * K), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP, borderValue=(0, 0, 0, 0))
    inside = (big[..., 3] > 0.5).astype(np.uint8)
    far = cv2.distanceTransform(1 - inside, cv2.DIST_L2, 5)
    wide = np.clip(stroke * K - far + 0.5, 0, 1).astype(np.float32); wide = np.maximum(wide, big[..., 3])
    all_ = np.dstack([big, wide])
    if blur > 0.02: all_ = cv2.GaussianBlur(all_, (0, 0), blur * K, borderType=cv2.BORDER_REPLICATE)
    g = grid(all_)
    return g[:, :3] * 255, g[:, 3], g[:, 4]

def gap(im, want, ok, p, full=False):
    rgb, a, wide = draw(im, *p)
    use = ok & (wide > 0.97) & ~digit & ~band
    if use.sum() < 110: return (1e9,) * 3 if full else 1e9
    edge = (wide - a)[use]
    colour = ((want[use] - rgb[use]) * edge[:, None]).sum(axis=0) / (edge ** 2).sum()
    colour = np.clip(colour, 0, 255)
    e = float(np.sqrt(((rgb[use] + edge[:, None] * colour - want[use]) ** 2).mean()))
    return (e, colour, use.sum()) if full else e

def fit(im, want, ok, p):
    s, steps = gap(im, want, ok, p), [0.015, 1.5, 1.5, 0.5, 0.2]
    while max(steps) > 0.02:
        moved = False
        for i in range(5):
            for way in (1, -1):
                q = list(p); q[i] += way * steps[i]
                if i == 0: q[1] -= im.size[0] / 2 * way * steps[0]; q[2] -= im.size[1] / 2 * way * steps[0]
                if q[3] < 0.5 or q[4] < 0: continue
                t = gap(im, want, ok, q)
                if t < s - 1e-3: s, p, moved = t, q, True; break
        if not moved: steps = [v / 2 for v in steps]
    return s, p

pictures = {}
sheet, drawn = Image.new('RGB', (w * 24 + 40, h * 16 + 30), (60, 60, 60)), {}
for row, (kind, name) in enumerate((('hexagon', 'icon_syncro.png'), ('swirl', 'icon_special_awaking.png'))):
    im = sprite(folder, 'img_unit_cell', name)
    want = np.asarray(seen[kind]['median'], dtype=np.float32).reshape(-1, 3)
    ok = np.asarray(seen[kind]['spread'], dtype=np.float32).reshape(-1, 3).max(axis=1) < 140
    if kind == 'swirl': ok &= True
    W, H = im.size
    s, p = min((fit(im, want, ok, [r, 22.5 + dx - W * r / 2, 22 + dy - H * r / 2, 2.2, 0.5]) for r in (0.19, 0.225) for dx in (-1, 2) for dy in (-1, 3)), key=lambda t: t[0])
    e, colour, n = gap(im, want, ok, p, True)
    rgb, a, wide = draw(im, *p)
    full = rgb + (wide - a)[:, None] * colour
    print(kind, im.size, f'gap {e:.1f} on {n} cells  x{p[0]:.4f} at {p[1]:.2f},{p[2]:.2f} outline {p[3]:.2f} blur {p[4]:.2f} colour {colour.round()}')
    for col, v in enumerate((want, full + (1 - wide)[:, None] * 60, np.abs(full - want) * (wide > 0.97)[:, None])):
        sheet.paste(Image.fromarray(np.clip(v, 0, 255).astype(np.uint8).reshape(h, w, 3)).resize((w * 8, h * 8), 0), (10 + col * (w * 8 + 10), 10 + row * (h * 8 + 10)))
    cells = np.flatnonzero((wide > 0.97) & ~digit & ~band); pictures[kind] = {'cells': [int(i) for i in cells], 'rgb': [int(round(float(x))) for x in np.clip(full[cells], 0, 255).ravel()]}
    drawn[kind] = np.where(wide > 0.97, full.max(axis=1), np.nan)
sheet.save(look)
hexagon, swirl = drawn['hexagon'], drawn['swirl']
points = [int(i) for i in np.flatnonzero((swirl < 135) & (hexagon > 175) & ~digit)]
old = known['shape']
print('points: from the screenshots', len(old['points']), old['hexagon'], old['swirl'], '| from the drawings', len(points), 'in common', len(set(points) & set(old['points'])))
light = lambda values: int(round(float(np.nanmean(values[points]))))
known['shape'] = {'points': points, 'hexagon': light(hexagon), 'swirl': light(swirl), 'pictures': pictures}
print('brightness at these points: hexagon', known['shape']['hexagon'], 'swirl', known['shape']['swirl'])
json.dump(known, open(out, 'w'), separators=(',', ':'))
