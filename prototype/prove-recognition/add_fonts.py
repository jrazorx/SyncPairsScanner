# PROTOTYPE, throwaway. Adds the digits of the game's other fonts to the known marks, drawn with the sizes and places of fit_fonts.py.
#   python -I add_fonts.py <private folder> <fonts folder> <fonts.json> <marks.json> <out.json>
import json, sys
import numpy as np
sys.argv, args = [sys.argv[0], sys.argv[1], sys.argv[2]], sys.argv
sys.path.insert(0, args[0].rsplit('add_fonts.py', 1)[0] or '.')
from fit_fonts import draw

fits, known = json.load(open(args[3])), json.load(open(args[4], encoding='utf-8'))


def marks(fit, digits, w, h, x, y, anchor, most):
    out = []
    for d in digits:
        fill, both = draw(fit['font'], fit['size'], str(d), w, h, x, y, fit['stroke'], fit['blur'], anchor); a, b, c = fit['levels']
        out.append({'value': d, 'values': np.clip(a * fill + b * (both - fill) + c * (1 - both), 0, 255).round().astype(int).ravel().tolist(), 'used': [int(i) for i in np.flatnonzero((1 - both).ravel() <= most)], 'from': 0})
    return out


r = lambda v: round(v, 2)
level, energy = fits['hans level'], fits['hans energy']
digit, slash = energy['advance']['5'] * energy['size'], energy['advance']['/'] * energy['size']
digit, slash = energy['advance']['5'] * energy['size'], energy['advance']['/'] * energy['size']
def layout(n):  # the text is centred: `n` digits, the slash, two digits
    left = 44 + energy['x'] - ((n + 2) * digit + slash) / 2
    return {'used': [r(left + i * digit) for i in range(n)], 'cap': [r(left + n * digit + slash + i * digit) for i in range(2)]}
w = 9
known['fonts'] = [{
    'name': 'hans',
    'areas': {'level': {'u': 13, 'v': 105, 'w': 17, 'h': 14, 'white': True}, 'digit': {'v': 121, 'w': w, 'h': 13, 'white': True}},
    'energy': [layout(2), layout(1)],
    'level': marks(level, range(1, 6), 17, 14, 14 + level['x'] - 13, 103 + level['y'] - 105, 'ms', 0.35),
    'digit': marks(energy, range(10), w, 13, 0, 120 + energy['y'] - 121, 'ls', 1.01),
}]
# The header. Its place is measured from the middle of the pale shape, 59.26 px from the corner where the fits were made.
known['counts'] = [{'name': 'latin', 'with': 'latin', 'pitch': 12.6, 'top': 6, 'left': -1.7, 'area': {'w': 12, 'h': 20, 'white': True}, 'marks': known['count']}]
for name, other in (('ja', 'latin'), ('hans', 'hans')):
    f = fits[name + ' count']; pitch = f['advance']['5'] * f['size']; w = int(pitch)
    known['counts'].append({'name': name, 'with': other, 'pitch': r(pitch), 'top': 7, 'left': r(f['x'] - 59.26), 'area': {'w': w, 'h': 20, 'white': True}, 'marks': marks(f, range(10), w, 20, 0, f['y'] - 7, 'ls', 1.01)})
json.dump(known, open(args[5], 'w'), separators=(',', ':'))
print(json.dumps([{k: v for k, v in f.items() if k in ('name', 'areas', 'energy')} for f in known['fonts']]), [(c['name'], c['pitch'], c['left']) for c in known['counts']])
