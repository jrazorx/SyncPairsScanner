# PROTOTYPE, throwaway. Loads the cut tiles, and turns distances into readings with one rule, the same for every technique.
import json, os, subprocess, numpy as np, torch
_git = subprocess.run(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], capture_output=True, text=True, cwd=os.path.dirname(os.path.abspath(__file__))).stdout.strip()
ROOT = os.path.dirname(_git) + '/private/issue-17/'; DUMP = ROOT + 'dump/'
SETS = ['real', 'real@gamma=0.8', 'real@gamma=1.25', 'real@width=360', 'real@width=720,quality=14', 'real@width=720,quality=20', 'real@width=720,quality=31', 'drawn', 'drawn@quality=20', 'drawn@quality=31']
SIZES = dict(trainer=128, circle=48, pentagon=48)
meta = json.load(open(DUMP + 'refs.json', encoding='utf8')); PAIRS = meta['pairs']; NP = len(PAIRS); KEY = {p['key']: i for i, p in enumerate(PAIRS)}
dev = 'cuda' if torch.cuda.is_available() else 'cpu'
TWINS = [i for i, p in enumerate(PAIRS) if p['key'].startswith('001|0869')]
def fnv(key):
    h = 2166136261
    for ch in key: h = ((h ^ ord(ch)) * 16777619) & 0xffffffff
    return h
SETUP = np.array([fnv(p['key']) % 3 == 0 for p in PAIRS])
def refs(name):
    n = SIZES[name]; return np.fromfile(DUMP + 'refs.' + name, np.uint8).reshape(-1, n, n, 4)
def mask(name):
    n = SIZES[name]; return np.array(meta['masks'][name], bool).reshape(n, n)
class Tiles:
    """Every tile of one set, in the order of the files."""
    def __init__(s, which):
        s.dir = DUMP + which + '/'; s.shots = json.load(open(s.dir + 'tiles.json', encoding='utf8')); s.tiles = [dict(t, series=x.get('name'), shot=x['id']) for x in s.shots for t in x['tiles']]
        s.key = np.array([KEY[t['key']] for t in s.tiles]); s.n = len(s.tiles)
    def load(s, part, shape, dtype):
        return np.concatenate([np.fromfile(f"{s.dir}{x['id']}.{part}", dtype).reshape(-1, *shape) for x in s.shots if x['tiles']])
    def crops(s, name): n = SIZES[name]; return s.load(name, (n, n, 3), np.uint8)
    def gaps(s): return [s.load(p, (k,), np.float32) for p, k in (('gt', len(meta['trainers'])), ('gc', len(meta['pokemon'])), ('gp', len(meta['pentagonOf'])))]
    def side(s): return s.load('roles', (len(meta['roles']),), np.float32), s.load('ring', (3,), np.float32)

# ---- from distances to pictures, to distances to pairs
def _pad(lists): w = max(1, max(map(len, lists))); return torch.tensor([l + [-1] * (w - len(l)) for l in lists], device=dev)
LOOKS = _pad([p['looks'] for p in PAIRS]); MON = _pad([p['pokemon'] for p in PAIRS]); _pent = dict(meta['pentagonOf']); PENT = _pad([[_pent[i] for i in p['pokemon'] if i in _pent] for p in PAIRS])
PLAYER = torch.tensor([p['player'] and not p['looks'] for p in PAIRS], device=dev); ROLE = torch.tensor([meta['roles'].index(p['role']) for p in PAIRS], device=dev)
TYPES = list(meta['types']); TYPE = torch.tensor([TYPES.index(p['type']) for p in PAIRS], device=dev); TCOL = torch.tensor([meta['types'][t] for t in TYPES], dtype=torch.float32, device=dev)
def best(d, idx):
    d = torch.cat([d, torch.full((len(d), 1), 1e9, device=dev)], 1); return d[:, idx].amin(2)
def to_pairs(gt, gc, gp, roles, ring):
    gt, gc, gp, roles, ring = [torch.as_tensor(x, dtype=torch.float32, device=dev) for x in (gt, gc, gp, roles, ring)]
    c, p = best(gc, MON), best(gp, PENT); typefit = (torch.cdist(ring, TCOL) <= 40)[:, TYPE] | (p < c)
    top, seen = roles.max(1); gate = (seen[:, None] == ROLE[None]) & (top[:, None] >= 0.6)
    return dict(t=best(gt, LOOKS), p=torch.minimum(c, p), near=gt.amin(1), type=typefit, role=gate, soft=(roles[:, ROLE] >= top[:, None] - 0.1))
def rule(d, L, use='role', without=None):
    """The reading of each tile: the pair, and whether it is sure. `without`: the pair that the scanner pretends not to know."""
    Lt, Lp, M, La = L; t, p = d['t'] / Lt, d['p'] / Lp
    ok_t = torch.where(PLAYER[None], d['near'][:, None] > La, t <= 1); tt = torch.where(PLAYER[None], torch.where(d['near'][:, None] > La, 0.7, 3.), t)
    side = d['type'] & (d[use] if use else True); s = tt.clamp(max=20) + p.clamp(max=20) + (~side) * 1.0; fit = ok_t & (p <= 1) & side
    if without is not None: i = torch.arange(len(s), device=dev); fit[i, without] = False; s[i, without] = 99
    f = torch.where(fit, s, 50.); v, k = f.topk(2, 1, largest=False); n = fit.sum(1)
    sure = (n == 1) | ((n > 1) & (v[:, 1] - v[:, 0] >= M)); return torch.where(n > 0, k[:, 0], s.argmin(1)), sure
