# PROTOTYPE: would a small neural network identify the pairs better than the reference points?

Throwaway code for the ticket [Is a small neural network worth it to identify the pairs?](https://github.com/jrazorx/SyncPairsScanner/issues/17). It is never merged. **No: no network is kept, and the reader does not change.** The figures are in the answer of the ticket.

`LT` and `LP` read with other limits for the trainer and the Pokémon. Without them, the reader is the one of `prototype/prove-recognition`: 14 and 20. `LT=18 LP=36` are the looser limits that are noted but not used.

## Run it

It needs Node 22 or later, ffmpeg, the git-ignored `private/` folder of the owner's main checkout, and for the networks Python with PyTorch, timm, safetensors, ONNX, NumPy and Pillow. `WEIGHTS` is a folder with the files of timm on Hugging Face, renamed `mnv3.safetensors` (`mobilenetv3_small_100.lamb_in1k`), `mnv4.safetensors` (`mobilenetv4_conv_small.e2400_r224_in1k`) and `dinov2.safetensors` (`vit_small_patch14_dinov2.lvd142m`). All three are under Apache 2.0.

```
node dump.mjs refs
node dump.mjs drawn --change "" --change quality=20 --change quality=31
node dump.mjs real
node dump.mjs real --every 5 --change width=720,quality=14 --change width=720,quality=20 --change width=720,quality=31 --change width=360 --change gamma=0.8 --change gamma=1.25
python judge.py points                 the points
python limits.py                       the points with other limits
python embed.py mnv3                   a ready-made network, then python judge.py mnv3:early mnv3:places mnv3:end
python train.py own 2500               the small network, then python judge.py own:new own:all
python hybrid.py own:new mnv3:early    the network only when the points hesitate
cd ../prove-recognition && LT=18 LP=36 node read.mjs wide && node judge.mjs wide
```

One thing at a time on the graphics card: with 8 GB shared with other programs, two of these at once take ten times longer.

## The files

| File | What it does |
|---|---|
| `dump.mjs` | Cuts every tile once, real or drawn, as it is or made harder, with what the points say of it |
| `common.py` | Loads the tiles, and turns distances into readings with the same rule for every technique |
| `embed.py` | The ready-made networks, as they are: the end of the network (`end`), or earlier layers that keep the places (`places`, `early`) |
| `train.py` | The small network, trained on tiles made up from the reference pictures only. `new` is judged on pairs that it never saw, `all` saw every pair |
| `judge.py`, `limits.py`, `hybrid.py` | The figures. The limits come from the first third of the pairs |
| `small.js` | Runs the small network in plain JavaScript |
| `export.py`, `bench.html`, `serve.mjs`, `phone.sh` | Time and memory on a phone. The page needs a `screen.png` of 24 tiles in `private/issue-17/phone/`, and `ORT=<folder>` with the `dist` of onnxruntime-web |
