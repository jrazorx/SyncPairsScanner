# PROTOTYPE, throwaway. A small network made for this game, trained on tiles made up from the reference pictures. No real screenshot is used to train.
#   python train.py <name> [steps] [width]
# Three networks, each one trained without the pictures of a third of the pairs, and only judged on that third: every pair is a new one for it.
import os, sys, time, numpy as np, torch, torch.nn as nn, torch.nn.functional as F
from common import *
sys.argv[1:] = sys.argv[1:] or ['own']; NAME_ = sys.argv[1]; STEPS = int(sys.argv[2]) if len(sys.argv) > 2 else 3000; WIDTH = float(sys.argv[3]) if len(sys.argv) > 3 else 1
BG = torch.tensor(np.load(ROOT + 'backgrounds.npy'), device=dev).permute(0, 3, 1, 2) / 255
IN_SIDE = dict(trainer=64, circle=48, pentagon=48); torch.manual_seed(1); rng = np.random.default_rng(1)
class Small(nn.Module):
    def __init__(s, side, out=64, w=WIDTH):
        super().__init__(); c = [3] + [int(x * w) for x in ((16, 32, 48, 64) if side == 64 else (16, 32, 48))]; layers = []
        for a, b in zip(c, c[1:]): layers += [nn.Conv2d(a, b, 3, 2, 1, bias=False), nn.BatchNorm2d(b), nn.ReLU()]
        s.body = nn.Sequential(*layers); left = side >> (len(c) - 1); s.head = nn.Linear(c[-1] * left * left, out)
    def forward(s, x): return F.normalize(s.head(s.body(x).flatten(1)), dim=1)
def standard(x, m, side):
    n = m.sum() * 3; mean = (x * m).sum((1, 2, 3), keepdim=True) / n; std = (((x - mean) ** 2 * m).sum((1, 2, 3), keepdim=True) / n).sqrt() + 1e-3
    x = (x - mean) / std * m; return F.avg_pool2d(x, x.shape[-1] // side) if x.shape[-1] != side else x
# ---- JPEG, made on the graphics card: colours at half the size, then 8 by 8 blocks with rounded frequencies
k = torch.arange(8, device=dev).float(); DCT = torch.cos((2 * k[None] + 1) * k[:, None] * np.pi / 16) * 0.5; DCT[0] /= 2 ** .5
LUMA = torch.tensor([16,11,10,16,24,40,51,61,12,12,14,19,26,58,60,55,14,13,16,24,40,57,69,56,14,17,22,29,51,87,80,62,18,22,37,56,68,109,103,77,24,35,55,64,81,104,113,92,49,64,78,87,103,121,120,101,72,92,95,98,112,100,103,99.], device=dev).view(8, 8)
CHROMA = torch.full((8, 8), 99., device=dev); CHROMA[:4, :4] = torch.tensor([[17,18,24,47],[18,21,26,66],[24,26,56,99],[47,66,99,99.]], device=dev)
def blocks(x, q):
    b, c, h, w = x.shape; y = x.view(b, c, h // 8, 8, w // 8, 8).permute(0, 1, 2, 4, 3, 5); f = DCT @ (y * 255 - 128) @ DCT.T; f = torch.round(f / q) * q
    return ((DCT.T @ f @ DCT + 128) / 255).permute(0, 1, 2, 4, 3, 5).reshape(b, c, h, w)
def jpeg(x, scale):
    r, g, b = x.unbind(1); y = .299 * r + .587 * g + .114 * b; c = torch.stack([(b - y) * .564 + .5, (r - y) * .713 + .5], 1); s = scale[:, None, None, None, None, None]
    y = blocks(y[:, None], (LUMA * s).clamp(1, 255)); c = F.interpolate(blocks(F.avg_pool2d(c, 2), (CHROMA * s).clamp(1, 255)), scale_factor=2, mode='bilinear'); cb, cr = c[:, 0] - .5, c[:, 1] - .5; y = y[:, 0]
    return torch.stack([y + 1.403 * cr, y - .344 * cb - .714 * cr, y + 1.773 * cb], 1).clamp(0, 1)
def view(rgba, name):
    """The picture as a screenshot could show it: moved, on any background, darker, blurred, compressed."""
    b, _, n, _ = rgba.shape; u = lambda *s, lo=0., hi=1.: torch.rand(*s, device=dev) * (hi - lo) + lo
    px = 2 / n; z = u(b, lo=.98, hi=1.02); th = torch.zeros(b, 2, 3, device=dev); th[:, 0, 0] = z; th[:, 1, 1] = z; move = 1.6 if name == 'trainer' else 1.0; th[:, :, 2] = u(b, 2, lo=-move, hi=move) * px
    x = F.grid_sample(torch.cat([rgba[:, :3] * rgba[:, 3:], rgba[:, 3:]], 1), F.affine_grid(th, rgba.shape, align_corners=False), align_corners=False); a = x[:, 3:]
    if name == 'trainer': bg = BG[torch.randint(len(BG), (b,), device=dev)] * u(b, 3, 1, 1, lo=.8, hi=1.2)
    else: bg = u(b, 3, 1, 1, lo=.25, hi=1.).expand(-1, -1, n, n)
    bg = (bg + F.interpolate(u(b, 3, 3, 3, lo=-.15, hi=.15), (n, n), mode='bicubic')).clamp(0, 1); x = x[:, :3] + bg * (1 - a)
    x = x.clamp(0, 1) ** torch.exp(u(b, 1, 1, 1, lo=-.3, hi=.3)) * torch.where(u(b, 1, 1, 1) < .25, .5, 1.) * u(b, 3, 1, 1, lo=.94, hi=1.06)
    if rng.random() < .5: k_ = int(n * rng.uniform(.5, 1)); x = F.interpolate(F.interpolate(x, (k_, k_), mode='bilinear', antialias=True), (n, n), mode='bilinear')
    x = x.clamp(0, 1)
    if rng.random() < .7:
        dx, dy = rng.integers(0, 16, 2); pad = F.pad(x, (int(dx), 16 - int(dx), int(dy), 16 - int(dy)), mode='replicate'); x = jpeg(pad, torch.exp(u(b, lo=np.log(.3), hi=np.log(6.))))[:, :, dy:dy + n, dx:dx + n]
    return (x + torch.randn_like(x) * .01).clamp(0, 1)
def clean(rgba, name):
    bg = BG.mean((0, 2, 3)).view(1, 3, 1, 1) if name == 'trainer' else .65; return rgba[:, :3] * rgba[:, 3:] + bg * (1 - rgba[:, 3:])
def train(name, pictures, groups, steps=STEPS):
    """Each made-up tile has to be closer to its own picture than to the others, those of the same trainer above all."""
    R = torch.tensor(refs(name), device=dev).permute(0, 3, 1, 2).half() / 255; M = torch.tensor(mask(name), device=dev)[None, None].float(); side = IN_SIDE[name]
    net = Small(side).to(dev); opt = torch.optim.AdamW(net.parameters(), 3e-3, weight_decay=1e-3); plan = torch.optim.lr_scheduler.OneCycleLR(opt, 6e-3, total_steps=steps); by = {}
    for i in pictures: by.setdefault(groups[i], []).append(i)
    lists = list(by.values())
    for step in range(steps):
        ids = []
        while len(ids) < 192: ids += lists[rng.integers(len(lists))] if rng.random() < .6 else [int(rng.choice(pictures))]
        ids = torch.tensor(sorted(set(ids)), device=dev); r = R[ids].float(); z = net(torch.cat([standard(view(r, name), M, side), standard(view(r, name), M, side), standard(clean(r, name), M, side)])); n = len(ids); t = torch.arange(n, device=dev)
        logits = z[:2 * n] @ z[2 * n:].T / .06; loss = F.cross_entropy(logits, t.repeat(2)) + .5 * F.cross_entropy(z[:n] @ z[n:2 * n].T / .06, t)
        opt.zero_grad(); loss.backward(); opt.step(); plan.step()
        if step % 1000 == 999: print(name, step + 1, round(loss.item(), 3), flush=True)
    return net.eval()
@torch.no_grad()
def embed(net, rgb, name):
    m = torch.tensor(mask(name), device=dev)[None, None].float(); return torch.cat([net(standard(torch.as_tensor(rgb[i:i + 1024], device=dev).permute(0, 3, 1, 2).float() / 255, m, IN_SIDE[name])) for i in range(0, len(rgb), 1024)])
GROUP = np.array([fnv(p['key']) % 3 for p in PAIRS])
if __name__ == '__main__':
    t0 = time.time(); pent = [i for i, _ in meta['pentagonOf']]; out = {}; tiles = {s: Tiles(s) for s in SETS}; crops = {}
    chars = [f[:6] for f in meta['trainers']]; mons = [f[:6] for f in meta['pokemon']]
    for fold in ((None,) if os.environ.get('LAST') else (0, 1, 2, None)):  # the last one sees everything: the one to publish
        hide = lambda part: set() if fold is None else {i for p, g in zip(PAIRS, GROUP) if g == fold for i in p[part]}
        nets = {}
        for name in SIZES:
            part = 'looks' if name == 'trainer' else 'pokemon'; total = len(meta['trainers'] if name == 'trainer' else meta['pokemon']); keep = [i for i in range(total) if i not in hide(part)]
            nets[name] = net = train(name, keep, chars if name == 'trainer' else mons, STEPS if name == 'trainer' else STEPS // 2); torch.save(net.state_dict(), ROOT + f'{NAME_}-{fold}-{name}.pt')
            with torch.no_grad():
                r = torch.tensor(refs(name), device=dev).permute(0, 3, 1, 2).float() / 255; rr = []
                for bg in (BG if name == 'trainer' else [.8, .5]): rr.append(torch.cat([net(standard(x[:, :3] * x[:, 3:] + bg * (1 - x[:, 3:]), torch.tensor(mask(name), device=dev)[None, None].float(), IN_SIDE[name])) for x in r.split(512)]))
                E = F.normalize(torch.stack(rr).mean(0), dim=1); E = E[pent] if name == 'pentagon' else E
            for s in SETS:
                T = tiles[s]; c = crops.get((s, name)); c = crops[(s, name)] = T.crops(name) if c is None else c
                who = np.arange(T.n) if fold is None else np.flatnonzero(GROUP[T.key] == fold); d = (1 - embed(net, c[who], name) @ E.T).half().cpu().numpy(); tag = f'{s}|{name}|' + ('all' if fold is None else 'new')
                out.setdefault(tag, np.zeros((T.n, d.shape[1]), np.float16))[who] = d
        print('fold', fold, round(time.time() - t0), 's', {n: sum(p.numel() for p in net.parameters()) for n, net in nets.items()}, flush=True)
    np.savez(ROOT + f'dist-{NAME_}.npz', **out)
