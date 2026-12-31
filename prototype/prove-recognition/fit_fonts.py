# PROTOTYPE, throwaway. Finds the size and the place of the digits in the game's other fonts.
#   python -I fit_fonts.py <private folder> <fonts folder> <out.json>
# Fitted on the Korean screenshots only, on the first third of the pairs, and for Japanese on one number of the header.
# Traditional Chinese and the screenshots found online are never used here: they are the test.
import json, pathlib, sys
from concurrent.futures import ProcessPoolExecutor
import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFont

HOME, FONTS = pathlib.Path(sys.argv[1]), pathlib.Path(sys.argv[2])
FILES = {'hans-bold': 'SourceHanSansTC-Bold.otf', 'hans-medium': 'SourceHanSansTC-Medium.otf', 'latin-bold': 'kenya-NewRodinProN-EB.otf', 'ja-medium': 'kenya-NewRodinProN-B.otf', 'latin-medium': 'kenya-SouthSide.otf'}
BIG = 4


def setup(key):
    h = 2166136261
    for c in key: h = ((h ^ ord(c)) * 16777619) & 0xffffffff
    return h % 3 == 0


PAD = 4


def draw(font, size, text, w, h, x, y, stroke, blur, anchor='ls'):
    """The text on a w by h area, at (x, y) from its corner: how white, and how much the text and its outline cover."""
    f = ImageFont.truetype(str(FONTS / FILES[font]), float(size) * BIG)
    def one(s):
        im = Image.new('L', ((w + 2 * PAD) * BIG, (h + 2 * PAD) * BIG), 0); ImageDraw.Draw(im).text(((float(x) + PAD) * BIG, (float(y) + PAD) * BIG), text, font=f, fill=255, stroke_width=s, anchor=anchor); return np.asarray(im, np.float32) / 255
    s = max(0.0, float(stroke) * BIG); k = int(s); out = []
    for a in (one(0), one(k) * (1 - s + k) + one(k + 1) * (s - k)): # between two whole widths of the outline
        if blur > 0.02: a = cv2.GaussianBlur(a, (0, 0), float(blur) * BIG)
        out.append(a.reshape(h + 2 * PAD, BIG, w + 2 * PAD, BIG).mean(axis=(1, 3))[PAD:-PAD, PAD:-PAD]) # drawn larger, then cut: a blur must not see the edge
    return out[0], np.maximum(out[0], out[1])


def misfit(p, font, samples, w, h, anchor, detail=False):
    size, x, y, stroke, blur = p
    if size < 5 or stroke < 0 or blur < 0: return 1e6
    A, b = [], []
    for text, crop, mask in samples:
        fill, both = draw(font, size, text, w, h, x, y, stroke, blur, anchor)
        A.append(np.stack([fill, both - fill, 1 - both], -1)[mask]); b.append(crop[mask])
    A, b = np.concatenate(A), np.concatenate(b); c = np.linalg.lstsq(A, b, rcond=None)[0]; e = float(np.sqrt(((A @ c - b) ** 2).mean()))
    return (e, c.tolist()) if detail else e


def lowest(f, start, steps, most=140):
    """Nelder and Mead's search."""
    P = [np.array(start, float)] + [np.array(start, float) + np.eye(len(start))[i] * d for i, d in enumerate(steps)]; F = [f(p) for p in P]
    for _ in range(most):
        o = np.argsort(F); P, F = [P[i] for i in o], [F[i] for i in o]
        if F[-1] - F[0] < 0.004: break
        c = np.mean(P[:-1], axis=0); r = 2 * c - P[-1]; fr = f(r)
        if fr < F[0]:
            e = 3 * c - 2 * P[-1]; fe = f(e); P[-1], F[-1] = (e, fe) if fe < fr else (r, fr)
        elif fr < F[-2]: P[-1], F[-1] = r, fr
        else:
            k = (c + (r if fr < F[-1] else P[-1])) / 2; fk = f(k)
            if fk < min(fr, F[-1]): P[-1], F[-1] = k, fk
            else: P = [P[0]] + [(p + P[0]) / 2 for p in P[1:]]; F = [F[0]] + [f(p) for p in P[1:]]
    i = int(np.argmin(F)); return P[i], F[i]


def lined_up(p, font, samples, w, h, anchor, base):
    """The game puts each text on whole pixels. So every sample is slid until it fits the drawing, `base` being its place at first."""
    out = []
    for (text, crop, mask), (im, x, y) in zip(samples, base):
        fill, both = draw(font, p[0], text, w, h, p[1], p[2], p[3], p[4], anchor); A = np.stack([fill, both - fill, 1 - both], -1)[mask]; Q = np.linalg.pinv(A); best = None
        for dy in np.arange(-0.8, 0.81, 0.2):
            for dx in np.arange(-0.6, 0.61, 0.2):
                c = white(im, x + dx, y + dy, w, h); b = c[mask]; e = ((A @ (Q @ b) - b) ** 2).mean()
                if best is None or e < best[0]: best = (e, c)
        out.append((text, best[1], mask))
    return out


def fit(job):
    name, font, samples, w, h, start, anchor, base = job; best = None
    for size in (start[0],):
        p, e = lowest(lambda p: misfit(p, font, samples, w, h, anchor), [size, *start[1:]], [0.8, 1, 1, 0.5, 0.2])
        if best is None or e < best[1]: best = (p, e)
    # A pair whose energy changed since it was read by eye does not fit: leave it out, and look once more.
    each = [misfit(best[0], font, [x], w, h, anchor) for x in samples]; samples = [x for x, e in zip(samples, each) if e <= 1.6 * np.median(each)]
    if len(samples) < len(each): best = lowest(lambda p: misfit(p, font, samples, w, h, anchor), best[0], [0.4, 0.4, 0.4, 0.3, 0.1])
    if base:
        base = [b for b, e in zip(base, each) if e <= 1.6 * np.median(each)]
        for steps in ([0.3, 0.3, 0.3, 0.8, 0.3], [0.2, 0.2, 0.2, 0.5, 0.2]):
            samples = lined_up(best[0], font, samples, w, h, anchor, base)
            tries = [lowest(lambda p: misfit(p, font, samples, w, h, anchor), [*best[0][:3], stroke, 0.6], steps) for stroke in (1.2, 2.2)]
            best = min(tries, key=lambda t: t[1])
    e, c = misfit(best[0], font, samples, w, h, anchor, True); f = ImageFont.truetype(str(FONTS / FILES[font]), 100)
    return name, dict(font=font, size=float(best[0][0]), x=float(best[0][1]), y=float(best[0][2]), stroke=float(best[0][3]), blur=float(best[0][4]), levels=c, error=e, samples=len(samples), advance={t: f.getlength(t) / 100 for t in '0123456789/'})


def white(im, x, y, w, h):
    a = cv2.warpAffine(im, np.float32([[1, 0, x], [0, 1, y]]), (w, h), flags=cv2.INTER_LINEAR | cv2.WARP_INVERSE_MAP)
    return a.min(axis=2)


def tiles(lang, tab, only=setup):
    folder = HOME / f'captures/issue-8/s24-720x1560-png-{lang}'; a = json.load(open(HOME / 'issue-11/answers.json', encoding='utf-8')); s = a['answers'][lang]; order = a['order'][s['box']]
    for shot in s['shots']:
        if shot['tab'] != tab: continue
        im = np.asarray(Image.open(folder / shot['file']).convert('RGB'), np.float32)
        for row in range(0, 8):
            y = shot['y'] + row * s['pitch']
            if y - 3 < s['top'] or y + 139 > s['bottom']: continue
            for col in range(4):
                i = (shot['firstRow'] + row) * 4 + col
                if 0 <= i < len(order[tab]) and only(order[tab][i]): yield order[tab][i], im, s['left'] + col * s['pitch'], y, a['boxes'][s['box']]


if __name__ == '__main__':
    bands = {t['pair']: t['band'] for t in json.load(open(HOME / 'jra-verified-tiles.json', encoding='utf-8'))['sync-grid']}
    level, energy, seen, at = [], [], {}, {'level': [], 'energy': []}
    U, V, W, H = 14, 103, 18, 18; everything = np.ones((H, W), bool)
    for key, im, x, y, box in tiles('ko', 'sync-grid'):
        d = (box[key]['level'] - 1) % 5 + 1
        if box[key]['level'] <= 5 and seen.get(d, 0) < 4:
            seen[d] = seen.get(d, 0) + 1; crop = white(im, x + U, y + V, W, H); m = everything.copy(); m[15:] = False; m[:3] = False; m[:, 14:] = False
            level.append((str(d), crop, m)); at['level'].append((im, x + U, y + V))
        b = bands.get(key) or ''
        if '/' in b and len(energy) < 14: energy.append((b, white(im, x + 44, y + 120, 70, 20), np.ones((20, 70), bool))); at['energy'].append((im, x + 44, y + 120))
    header = {}
    for lang in ('ko', 'ja', 'fr'):
        im = np.asarray(Image.open(HOME / f'captures/issue-8/s24-720x1560-png-{lang}/ex-role-01.png').convert('RGB'), np.float32)
        r = np.clip((222 - im[148:180, 180:299, 0]) * 255 / 172, 0, 255); m = np.zeros(r.shape, bool); m[6:27, 25:94] = True
        header[lang] = [('547', r, m)]
    jobs = [('hans level', 'hans-bold', level, W, H, [18.3, 6.8, 19.5, 2.2, 0.6], 'ms', at['level']), ('hans energy', 'hans-bold', energy, 70, 20, [15, 35, 15, 1.5, 0.7], 'ms', at['energy']),
            ('hans count', 'hans-medium', header['ko'], 119, 32, [23, 59, 24, 0, 1.0], 'ms', None), ('ja count', 'ja-medium', header['ja'], 119, 32, [21, 59, 24, 0, 1.0], 'ms', None), ('latin count', 'latin-medium', header['fr'], 119, 32, [22.6, 59, 24, 0, 1.0], 'ms', None)]
    with ProcessPoolExecutor(5) as pool: found = dict(pool.map(fit, jobs))
    json.dump(found, open(sys.argv[3], 'w'), indent=1)
    # Real ones and drawn ones, one above the other, to look at.
    strips = []
    for name, font, samples, w, h, start, anchor, base in jobs:
        r = found[name]
        for text, crop, _ in samples[:: max(1, len(samples) // 6)][:6]:
            fill, both = draw(font, r['size'], text, w, h, r['x'], r['y'], r['stroke'], r['blur'], anchor); c = r['levels']
            strips.append(np.clip(np.vstack([crop, c[0] * fill + c[1] * (both - fill) + c[2] * (1 - both)]), 0, 255).astype(np.uint8))
    sheet = Image.new('L', (1300, 1000), 128); x = y = line = 0
    for a in strips:
        im = Image.fromarray(a); im = im.resize((im.width * 4, im.height * 4), Image.NEAREST)
        if x + im.width > 1300: x, y, line = 0, y + line + 8, 0
        sheet.paste(im, (x, y)); x += im.width + 8; line = max(line, im.height)
    sheet.crop((0, 0, 1300, min(1000, y + line))).save(sys.argv[4]) if len(sys.argv) > 4 else None
    for k, r in found.items(): print(f"{k:12} error {r['error']:5.1f}  size {r['size']:.2f} at {r['x']:.2f},{r['y']:.2f} outline {r['stroke']:.2f} blur {r['blur']:.2f} colours {[round(c) for c in r['levels']]} from {r['samples']} samples, digit width {r['advance']['5']:.3f}, slash {r['advance']['/']:.3f}")
