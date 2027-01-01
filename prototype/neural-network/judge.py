# PROTOTYPE, throwaway. Every technique on the same tiles, with the same rule and limits set on the first third of the pairs only.
#   python judge.py points mnv3:end mnv3:places ... [--role role|soft|none]
import sys, time, itertools, numpy as np, torch
from common import *
args = sys.argv[1:]; use = 'role'
if '--role' in args: i = args.index('--role'); use = args[i + 1]; del args[i:i + 2]
use = None if use == 'none' else use
SKIP = torch.tensor(TWINS, device=dev); TUNE = ['real', 'real@width=720,quality=14', 'real@width=720,quality=20', 'real@width=720,quality=31']
look = lambda p: ({l for l in p['looks']}, set(p['pokemon']))
CH = [({meta['trainers'][l][:6] for l in p['looks']}, set(p['pokemon'])) for p in PAIRS]
ALIKE = [(i, j) for i in range(NP) for j in range(i + 1, NP) if CH[i][0] & CH[j][0] and CH[i][1] & CH[j][1]]
IN = np.zeros(NP, bool); IN[[x for c in ALIKE for x in c]] = True
def load(method):
    out = {}; name, _, kind = method.partition(':'); z = None if name == 'points' else np.load(ROOT + f'dist-{name}.npz')
    for s in SETS:
        T = Tiles(s); g = T.gaps() if z is None else [z[f'{s}|{n}|{kind}'] for n in SIZES]; d = to_pairs(*g, *T.side()); keep = ~np.isin(T.key, TWINS)
        d = {k: v[torch.tensor(keep, device=dev)] for k, v in d.items()}; d['key'] = torch.tensor(T.key[keep], device=dev); d['setup'] = torch.tensor(SETUP[T.key[keep]], device=dev); d['alike'] = torch.tensor(IN[T.key[keep]], device=dev); out[s] = d
    return out
part = lambda d, m: {k: v[m] for k, v in d.items()}
def counts(d, L, use=use, new=True):
    k, sure = rule(d, L, use); bad = k != d['key']; r = [bad.sum(), (bad & sure).sum(), (~sure).sum()]
    if new: k2, s2 = rule(d, L, use, without=d['key']); r.append(s2.sum())
    return [int(x) for x in r]
def tune(D):
    """No silent error on the setup pairs, a new pair included, then the fewest doubts."""
    S = [part(D[s], D[s]['setup']) for s in TUNE]; all_ = {k: torch.cat([d[k] for d in S]) for k in S[0]}
    i = torch.arange(len(all_['key']), device=dev); right = all_['t'][i, all_['key']]; right = right[right < 1e6]; mon = all_['p'][i, all_['key']]
    qs = [.9, .95, .98, .99, .995, .999, 1.]; Q = lambda v: sorted({round(float(np.quantile(v.cpu().numpy(), q)) * m, 4) for q in qs for m in (1, 1.15)}); best_ = None
    for Lt, Lp, M, a in itertools.product(Q(right), Q(mon), (.1, .2, .35, .5), (.6, .75, .9, 1.05, 1.4)):
        L = (Lt, Lp, M, Lt * a); w, silent, doubt, new = counts(all_, L); cost = (silent * 50 + new * 10 + doubt, M)
        if best_ is None or cost < best_[0]: best_ = (cost, L, (w, silent, doubt, new))
    return best_[1], best_[2], len(right)
if __name__ == '__main__':
    print('role:', use, '| each cell: wrong/silent/doubtful, new = a pair pretended unknown and read as another one without a flag'); print(len(ALIKE), 'couples alike')
    for m in args:
        t0 = time.time(); D = load(m)
        for title, L in ([('points, limits as today', (14, 20, .35, 20))] if m == 'points' else []) + [(m + ', tuned', None)]:
            if L is None: L, on, n = tune(D); title += f' {tuple(round(x, 3) for x in L)} setup {on}'
            print('\n' + title)
            for s in SETS:
                d = part(D[s], ~D[s]['setup']); c = counts(d, L); a = part(D[s], D[s]['alike']); h = counts(a, L, None, False); n = len(d['key'])
                first = rule(d, (L[0], L[1], 0, L[3]), None)[0]  # the closest pair, role and limits ignored
                print(f"  {s:28} {n:5} tiles | {c[0]:3} {c[1]:3} {c[2]:4} ({100 * c[2] / n:5.2f}%) | new {c[3]:3} ({100 * c[3] / n:4.2f}%) | alike, role hidden {len(a['key']):4}: {h[0]:3} {h[1]:3} {h[2]:3} | closest without the role wrong {int((first != d['key']).sum())}, without the Player {int(((first != d['key']) & ~PLAYER[d['key']]).sum())} | Player wrong {counts(part(d, PLAYER[d['key']]), L, new=False)}")
        print('  ', round(time.time() - t0), 's', flush=True)
