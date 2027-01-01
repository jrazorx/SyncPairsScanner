# PROTOTYPE, throwaway. The lists of numbers that a ready-made network gives for every reference picture and every tile.
#   python embed.py mnv3 | mnv4 | dinov2
import os, sys, time, numpy as np, torch, torch.nn.functional as F, timm
from safetensors.torch import load_file
from common import *
W = os.environ['WEIGHTS'] + '/'
NAME, FILE, SIDE = {'mnv3': ('mobilenetv3_small_100', 'mnv3', 128), 'mnv4': ('mobilenetv4_conv_small', 'mnv4', 128), 'dinov2': ('vit_small_patch14_dinov2', 'dinov2', 126), 'mnv3-224': ('mobilenetv3_small_100', 'mnv3', 224), 'mnv4-224': ('mobilenetv4_conv_small', 'mnv4', 224), 'dinov2-224': ('vit_small_patch14_dinov2', 'dinov2', 224)}[sys.argv[1]]
net = timm.create_model(NAME, pretrained=False, num_classes=0 if 'vit' in NAME else 1000, **(dict(img_size=SIDE) if 'vit' in NAME else {}))
state = load_file(W + FILE + '.safetensors')
if 'vit' in NAME: state = timm.models.vision_transformer.checkpoint_filter_fn(state, net)
print(net.load_state_dict(state, strict=False)); net = net.to(dev).eval(); cfg = timm.data.resolve_model_data_config(net); mu, sd = [torch.tensor(cfg[k], device=dev)[None, :, None, None] for k in ('mean', 'std')]
def backgrounds():
    """What shows behind a transparent portrait, for each rarity: learned from the clean tiles of the setup pairs."""
    import os
    f = ROOT + 'backgrounds.npy'
    if os.path.exists(f): return np.load(f)
    import json
    box = json.load(open(ROOT + '../issue-11/answers.json', encoding='utf8'))['boxes']['12-25']; T = Tiles('real'); crops = T.crops('trainer'); R = refs('trainer'); out = []
    for stars in ('EX', 5, (3, 4)):
        ids = [i for i, t in enumerate(T.tiles) if SETUP[T.key[i]] and t['series'] == 'fr-720' and t['key'] in box and (box[t['key']]['stars'] == stars or (isinstance(stars, tuple) and box[t['key']]['stars'] in stars)) and len(PAIRS[T.key[i]]['looks']) and box[t['key']]['exRole'] != 'none']
        s = np.zeros((128, 128, 3)); w = np.zeros((128, 128, 1))
        for i in ids:
            looks = PAIRS[T.key[i]]['looks']; clear = (R[looks][..., 3] < 3).all(0)[..., None]; s += crops[i] * clear; w += clear
        mean = s.sum((0, 1)) / w.sum() if w.sum() else np.array([150., 150., 158.]); out.append(np.where(w > 2, s / np.maximum(w, 1), mean)); print('background', stars, len(ids), mean.round())
    np.save(f, np.array(out, np.float32)); return np.load(f)
BG = backgrounds()
@torch.no_grad()
def prepare(rgb, m):
    """Brightness and contrast matched over what is compared, and the rest plain grey."""
    x = torch.as_tensor(rgb, dtype=torch.float32, device=dev).permute(0, 3, 1, 2) / 255; m = torch.as_tensor(m, device=dev)[None, None].float()
    n = m.sum() * 3; mean = (x * m).sum((1, 2, 3), keepdim=True) / n; std = (((x - mean) ** 2 * m).sum((1, 2, 3), keepdim=True) / n).sqrt() + 1e-3
    return ((x - mean) / std * 0.22 + 0.45) * m + 0.45 * (1 - m)
@torch.no_grad()
def embed(x):
    x = F.interpolate((x - mu) / sd, (SIDE, SIDE), mode='bilinear', antialias=True); out = {}
    with torch.autocast('cuda', dtype=torch.float16):
        if 'vit' in NAME:
            f = net.forward_features(x); out['end'] = f[:, 0]; g = f[:, 1:].transpose(1, 2).reshape(len(x), -1, SIDE // 14, SIDE // 14); out['places'] = F.adaptive_avg_pool2d(g, 4).flatten(1)
        else:
            f = net.forward_intermediates(x, intermediates_only=True); out['end'] = f[-1].mean((2, 3)); out['places'] = F.adaptive_avg_pool2d(f[3], 4).flatten(1); out['early'] = F.adaptive_avg_pool2d(f[2], 8).flatten(1)
    return {k: F.normalize(v.float(), dim=1) for k, v in out.items()}
def run(rgb, m, size=128):
    parts = [embed(prepare(rgb[i:i + size], m)) for i in range(0, len(rgb), size)]; return {k: torch.cat([p[k] for p in parts]) for k in parts[0]}
def reference(name):
    r = refs(name).astype(np.float32); m = mask(name); a = r[..., 3:] / 255
    if name == 'trainer': bgs = [b[None] for b in BG]
    else: bgs = [np.float32([200, 200, 210])[None, None, None], np.float32([120, 120, 130])[None, None, None]]
    return [run(r[..., :3] * a + b * (1 - a), m) for b in bgs]
if __name__ == '__main__':
    t0 = time.time(); R = {n: reference(n) for n in SIZES}; pent = [i for i, _ in meta['pentagonOf']]; out = {}
    for s in SETS:
        T = Tiles(s)
        for n in SIZES:
            E = run(T.crops(n), mask(n))
            for kind in E:
                mean = torch.stack([b[kind] for b in R[n]]).mean((0, 1)); c = lambda v: F.normalize(v - mean, dim=1)
                d = torch.stack([1 - c(E[kind]) @ c(b[kind]).T for b in R[n]]).amin(0); d = d[:, pent] if n == 'pentagon' else d
                out[f'{s}|{n}|{kind}'] = d.half().cpu().numpy()
        print(s, T.n, round(time.time() - t0), 's', flush=True)
    np.savez(ROOT + f'dist-{sys.argv[1]}.npz', **out); print({k: v.shape[1] for k, v in R['trainer'][0].items()}, 'numbers;', sum(p.numel() for p in net.parameters()) / 1e6, 'M weights')
