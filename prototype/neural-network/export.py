# PROTOTYPE, throwaway. Writes what the timing page needs into private/issue-17/phone/.
#   python export.py own-None mnv3 128 early|places|end
import sys, os, json, subprocess, numpy as np, torch, torch.nn.functional as F, timm, onnx
from safetensors.torch import load_file
own, big, side, layer = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4]; 
_git = subprocess.run(['git', 'rev-parse', '--path-format=absolute', '--git-common-dir'], capture_output=True, text=True, cwd=os.path.dirname(os.path.abspath(__file__))).stdout.strip()
ROOT = os.path.dirname(_git) + '/private/issue-17/'; OUT = ROOT + 'phone/'; os.makedirs(OUT, exist_ok=True)
W = os.environ['WEIGHTS'] + '/'
# The ready-made network, cut after the layer that is used
net = timm.create_model({'mnv3': 'mobilenetv3_small_100', 'mnv4': 'mobilenetv4_conv_small', 'dinov2': 'vit_small_patch14_dinov2'}[big], pretrained=False, **(dict(img_size=side, num_classes=0) if big == 'dinov2' else {}))
state = load_file(W + big + '.safetensors'); state = timm.models.vision_transformer.checkpoint_filter_fn(state, net) if big == 'dinov2' else state; net.load_state_dict(state, strict=False); net.eval()
class Cut(torch.nn.Module):
    def __init__(s, n): super().__init__(); s.n = n
    def forward(s, x):
        if big == 'dinov2': return s.n(x)
        at, n = dict(early=(2, 8), places=(3, 4), end=(4, 1))[layer]; f = s.n.forward_intermediates(x, indices=[at], intermediates_only=True, stop_early=True)[0]; return F.avg_pool2d(f, f.shape[-1] // n if f.shape[-1] % n == 0 else 1).flatten(1)
m = Cut(net).eval(); file = f'{OUT}{big}-{side}-{layer}.onnx'
torch.onnx.export(m, torch.zeros(24, 3, side, side), file, input_names=['x'], output_names=['z'], opset_version=17, dynamo=False)
used = sum(np.prod(t.dims) for t in onnx.load(file).graph.initializer); print(file, round(os.path.getsize(file) / 1e6, 2), 'MB,', int(used), 'weights')
# The small one: weights on one byte each, with a scale for each plane, as they would be published
def pack(state):
    layers = []; convs = [k for k in state if k.startswith('body') and state[k].ndim == 4]; size = 0
    for k in convs:
        i = int(k.split('.')[1]); w, g, b, mu, var = state[k], *[state[f'body.{i + 1}.{n}'] for n in ('weight', 'bias', 'running_mean', 'running_var')]; s = g / (var + 1e-5).sqrt()
        w = (w * s[:, None, None, None]).numpy(); sc = np.abs(w).reshape(len(w), -1).max(1) / 127; q = np.round(w / sc[:, None, None, None]); size += q.size + 8 * len(w)
        layers.append(dict(weights=(q * sc[:, None, None, None]).round(6).ravel().tolist(), bias=(b - mu * s).numpy().round(6).tolist(), to=w.shape[0], **{'from': w.shape[1]}))
    w = state['head.weight'].numpy(); sc = np.abs(w).max(1, keepdims=True) / 127; size += w.size + 8 * len(w)
    return dict(layers=layers, head=dict(weights=(np.round(w / sc) * sc).round(6).ravel().tolist(), bias=state['head.bias'].numpy().round(6).tolist(), out=len(w))), size
nets = {}; total = 0
for name, s in (('trainer', 64), ('circle', 48), ('pentagon', 48)): nets[name], n = pack(torch.load(f'{ROOT}{own}-{name}.pt', map_location='cpu')); nets[name]['side'] = s; total += n
json.dump(nets, open(OUT + 'small.json', 'w')); print('small networks:', total, 'bytes with one byte per weight')
