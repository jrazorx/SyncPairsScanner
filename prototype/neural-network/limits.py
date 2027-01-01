# PROTOTYPE, throwaway. The points, with limits chosen on the first third of the pairs, then checked on the other two thirds.
import torch
from common import *
import judge
D = judge.load('points'); part = judge.part
tot = lambda L, setup: [sum(x) for x in zip(*[judge.counts(part(D[s], D[s]['setup'] == setup), L) for s in SETS])]
print('first third only, every set together: wrong/silent/doubtful/new')
for La in (20, 25):
    for Lt in (14, 16, 18, 20): print(La, Lt, *[f"{Lp}:{'/'.join(map(str, tot((Lt, Lp, .35, La), True)))}" for Lp in (20, 28, 36, 44, 52)], sep='  ')
i = lambda d: torch.arange(len(d['key']), device=dev)
for s in ('real', 'real@width=720,quality=20', 'real@width=720,quality=31'):
    d = part(D[s], D[s]['setup']); t = d['t'][i(d), d['key']]; t = t[t < 1e6]; p = d['p'][i(d), d['key']]; pl = d['near'][PLAYER[d['key']]]; q = lambda v: [round(float(torch.quantile(v, x)), 1) for x in (.5, .9, .99, 1)]
    print(s, 'trainer gap of the right pair (50, 90, 99, 100%)', q(t), 'Pokemon', q(p), 'closest trainer to the avatar, least', round(float(pl.min()), 1))
for L in ((14, 20, .35, 20), (18, 36, .35, 20), (18, 36, .35, 25)):
    print('other two thirds', L); [print('   ', f'{s:28}', *judge.counts(part(D[s], ~D[s]['setup']), L)) for s in SETS]
