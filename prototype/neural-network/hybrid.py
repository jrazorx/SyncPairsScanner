# PROTOTYPE, throwaway. The network only when the points hesitate. python hybrid.py own:new mnv3:early
import sys, torch
from common import *
import judge
part = judge.part; P = judge.load('points')
for m in sys.argv[1:]:
    N = judge.load(m); L, on, _ = judge.tune(N); print('\n' + m, 'limits', [round(x, 3) for x in L], '| wrong/silent/doubtful/new: points today, points with looser limits, network alone, looser points then network, today points then network')
    for s in SETS:
        keep = ~P[s]['setup']; p, n = part(P[s], keep), part(N[s], keep); row = []
        for new in (False, True):
            w = p['key'] if new else None; r = {k: rule(d, l, 'role', without=w) for k, d, l in (('today', p, (14, 20, .35, 20)), ('wide', p, (18, 36, .35, 20)), ('net', n, L))}
            for a in ('wide', 'today'): (k1, s1), (k2, s2) = r[a], r['net']; r[a + '+net'] = (torch.where(s1, k1, k2), s1 | s2)
            row.append({k: (int((v[0] != p['key']).sum()), int(((v[0] != p['key']) & v[1]).sum()), int((~v[1]).sum())) if not new else int(v[1].sum()) for k, v in r.items()})
        print(f'  {s:28} {int(keep.sum()):5}', *['/'.join(map(str, (*row[0][k], row[1][k]))).rjust(14) for k in ('today', 'wide', 'net', 'wide+net', 'today+net')])
