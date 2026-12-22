# Which techniques can recognise tiles in a phone browser?

Research for [ticket #2][t2], read on 2026-12-22. This is reading only: no recognition code was run, and no real screenshot was opened.

- A **link** is the source I read for that claim. Code links point to a fixed commit.
- *Deduced* marks my own reasoning or arithmetic.
- *Not verified* marks what I could not check.
- Sizes are gzip downloads, with 1 MB = 1,000,000 bytes. The [annex](#annex-versions-and-sizes) says why.

## The answer

**Prototype plain code first: fit a grid to find the tiles, then compare each tile with the reference icons by normalised correlation.** It needs no library and no training. A tile is a drawing rendered by the game, not a photo, so there is no perspective or lighting to correct. Tools for other games already work this way in a browser ([see below](#what-existing-tools-do)).

| Rank | Approach | 1. Find the tiles | 2. Identify the pair | 3. Read the marks | Download |
|---|---|---|---|---|---|
| 1 | Plain TypeScript, no library | Edges added up per row and per column, fitted to a regular four-column grid | Normalised correlation, with the trainer and the Pokémon scored apart | Nearest known colour, small reference digits | 1 to 5 MB of reference data (*deduced*) |
| 2 | The same steps with OpenCV.js | Same, plus ready-made outlines and lines | Same, ready made | Same | 3.8 MB more, or about 0.8 MB with a custom build |
| 3 | Approach 1, with a small neural network for step 2 | As approach 1 | Distance between two lists of numbers that the network computes from two pictures | As approach 1 | About 8 MB more |

| Rank | Main risk | Measure first |
|---|---|---|
| 1 | The portrait on the tile is not the one on the reference icon: another look, another background, or a picture redrawn by the game | On each real tile, for the trainer and for the Pokémon: the score of the right pair minus the score of the best wrong pair |
| 2 | Weight on a phone, for functions that are short to write. It reserves [128 MB of memory][cv-mem] at the start | Whole tiles found on the screenshots where approach 1 fails, then peak memory |
| 3 | The network learned from photos. Two pairs with the same trainer may look the same to it | The same score gap as approach 1, on the same tiles |

**When to move on**

- Tiles are missed: try approach 2.
- It is too slow: move the comparison loop to WebAssembly, then try approach 2.
- Looks cause the doubtful readings: add pictures first ([ticket #3][t3]), then try approach 3.
- Otherwise, stop at approach 1.

## Approach 1 in detail

### Find the tiles

1. Shrink the screenshot and keep only the edges.
2. Add up the edges per column and per row. Tile borders give regular peaks.
3. Fit four evenly spaced columns and evenly spaced rows to the peaks.
4. Keep only whole rows. A row cut on one screenshot must be whole on another one. The number of pairs in the header tells when some are missing.

arkntools does this in [plain JavaScript][ark-grid] for Arknights, on a picture of 960 × 540 at most. Cocogoat uses the same [sums per row and column][coco-grid] for Genshin Impact.

Four columns is what phones show so far ([map][t1]). A tablet may differ (*not verified*).

Measure: whole tiles found out of whole tiles visible, and the position error in pixels.

### Identify the pair

**Normalised correlation** compares two pictures after removing the average brightness and the contrast of each. The score goes from -1 to 1. It resists [changes in lighting][lewis], and [OpenCV's formula][cv-formula] shows why: a tile that is evenly darker keeps the same score (*deduced*). It does not resist [a change of scale][lewis], but the grid gives the exact size of each tile, so the scanner can resize it first.

- **Score the trainer and the Pokémon apart.** 321 pairs share their trainer and outfit with another pair ([ticket #2][t2]). For example, Aaron's reference icons with [Dustox][icon-a] and with [Vespiquen][icon-b] look the same outside the Pokémon's circle (compared by eye). One score for the whole tile would hide that small difference.
- **Ignore the parts that change.** Leave the stars, the marks and the band out of both pictures. OpenCV accepts [a mask][cv-match] for this, and Penguin Statistics only compares [a disc][peng-id] inside each item. In one published example, which compared colours, the score of the right picture rose [from 0.59 to 0.92][sekai-hsv] once the marks were left out.
- **Work in two stages.** Compare a tiny grey version with every reference icon, keep the best 20, then compare those in colour at a larger size. The author of a One Piece box tool found pictures [10 px wide][optc-wiki] enough to tell almost 4,000 characters apart, in manual tests.
- **Check the Pokémon's colour separately.** The formula removes the average of [each colour channel][cv-match], so an even change of colour disappears too (*deduced*). [Ticket #9][t9] lists pairs that differ only by the Pokémon's form, and some forms may differ mostly by colour.
- **Resize with our own code**, the same for tiles and for reference data. The canvas standard [does not impose a resizing method][html-smooth]. The Pokémon TCG Pocket tracker saw [small differences between machines][tcg-640], and resizing was one of the suspects.

### Read the marks

- **Stars and band:** take the nearest of a few known colours. Penguin reads the type of a drop from [its hue][peng-hue], and Cocogoat reads stars from [the nearest colour][coco-stars].
- **Sync level digit:** compare it with small reference digits. Penguin turns each digit into [16 × 16 black or white dots][peng-hash] and warns when [more than 64 of the 256 dots][peng-warn] differ. The band hides the bottom of our digit, except on dimmed tiles ([ticket #10][t10]), so compare only the part that is always visible.
- **Numbers such as `65/66`:** cut them into single characters, then do the same.

Digits may be drawn differently in each language. Penguin keeps [one set of digits per game server][peng-digits]. [Ticket #11][t11] should check this.

### Tell a sure reading from a doubtful one

A reading is sure only when all of these hold (*my proposal*):

1. **Floor:** the best pair's score is high enough, for the trainer and for the Pokémon.
2. **Gap:** the best pair is clearly ahead of the best *other* pair.
3. **Agreement:** the trainer and the Pokémon point to the same pair.
4. **Marks:** the digit, the stars and the band pass their own floor and gap, and the combination is possible.
5. **Cross-checks:** the number of pairs equals the header, and a pair read twice gives the same values.

The floor and the gap are both needed. With a floor alone, look-alikes pass. With a gap alone, a pair that is missing from the list can pass as its nearest neighbour (*deduced*).

- arkntools uses both: a difference [under 0.2, and at least 0.005 away from the second][ark-doubt].
- Penguin only has a floor, [0.6][peng-floor].
- Lowe's paper on image matching explains why the gap matters: a floor alone works poorly, while a gap test removed [90% of the false matches and lost under 5% of the right ones][lowe] on his data.

Set the floors and gaps on one set of real tiles, then check them on another without changing them. Zero missed mistakes on 550 tiles only shows that the true rate is probably below 0.54% (*deduced, at 95% confidence*).

## What would break it

| What happens | Why it hurts | What to do |
|---|---|---|
| The player picked a look that has no reference icon | The trainer scores low, or another pair scores higher | The Pokémon must agree, or the reading is doubtful. Add pictures ([ticket #3][t3]) |
| The tile's background is gold, silver or rainbow, and the reference icon's is the type colour ([ticket #3][t3]) | Background pixels count in the score | Leave the background out. Better: find bare portraits and paste them on the game's background, as [Penguin does][peng-paste] |
| The game redraws its pictures | Penguin had to [stop recognition][peng-june] for the Chinese version in June 2022, for [five days][peng-back]: the new pictures looked the same, but their pixels were different | Make the reference data quick to rebuild. The floor should turn these into doubtful readings |
| The game changes its screens | Penguin also [stopped in April 2022][peng-april] for this reason | Check the grid before reading. Tell the player when it does not fit |
| The screen has an unusual shape | Penguin has open reports for [an iPad Pro][peng-ipad] and [a 2780 × 1264 screenshot][peng-android] | Test on the second device ([ticket #8][t8]) |
| A golden glow or a moving outline ([ticket #9][t9], [ticket #10][t10]) | It is not even, so the formula does not cancel it (*deduced*) | Leave the border out of the comparison |
| The pair is newer than the reference data | The nearest known pair comes first | The floor makes it doubtful. Name it "unknown pair" |
| The Player's 12 pairs show a customised avatar ([ticket #9][t9]) | No reference icon shows that trainer | For these pairs, rely on the Pokémon and the rest of the tile |

## Comparison

### Cost

New pairs cost the same with every candidate in this table: add their pictures and rebuild one data file. No retraining.

| Candidate | Download | Licence | Last release | Maintained? |
|---|---|---|---|---|
| Plain code | 1 to 5 MB of reference data (*deduced*) | Ours | - | By us |
| OpenCV.js ([`@techstark/opencv-js`][npm-cv]) | 3.8 MB. [Penguin's whole custom build][peng-rel] is a 0.8 MB zip | Apache-2.0 | 2026-06-24 | Yes |
| [MediaPipe][npm-mp] with its small image model | 3.9 MB + [4.1 MB][mp-model] | Apache-2.0 (model: *not verified*) | 2026-12-18 | Yes |
| [ONNX Runtime Web][npm-ort] | 3.8 MB + a model | MIT | 2026-10-26 | Yes |
| [LiteRT.js][npm-litert] | 3.1 MB + a model | Apache-2.0 | 2026-10-22 | Yes |
| [Transformers.js][npm-hf] with [DINOv2 small][dino-files] | 0.1 MB + ONNX Runtime Web + 13 to 24 MB | Apache-2.0 | 2026-10-27 | Yes |
| [TensorFlow.js][npm-tf] | 0.5 MB + a model | Apache-2.0 | 2024-10-21 | Barely: no stable release for two years |
| [Tesseract.js][npm-tess] with English | 4.5 MB | Apache-2.0 | 2025-12-15 | Yes |

### Behaviour

| Method | Scaling and JPEG | Dimmed tile | Marks over the portrait | Sure or doubtful |
|---|---|---|---|---|
| Normalised correlation | Resize first. Penguin's reference pictures are [JPEG at quality 10][peng-paste] and still work | Even dimming cancels out (*deduced*) | Mask | Score from -1 to 1, plus the gap |
| Pixel difference, as in arkntools | [Both pictures resized to 100 × 100][ark-mask]. Three of its [twelve test screenshots][ark-tests] are JPEG | Many pixels count as different (*deduced*) | [White box][ark-mask] over both pictures | Share of differing pixels, plus the gap |
| Perceptual hash (a very short fingerprint) | Very good for the two usual kinds: average distance [0.001 after JPEG at quality 80, 0.01 to 0.08 after resizing][zauner] (0.5 means unrelated) | [Brightness and contrast][dhash] change little | Crop only | Few steps, so small gaps |
| Small neural network | Resizes to [224 × 224][mp-doc] | *Not verified* | Crop only | Similarity from -1 to 1 |
| Tesseract.js, for digits | Wants [large, dark text on a light background][tess-quality] | Needs cleaning first | Needs cleaning first | Gives [a confidence per character][tess-api] |

### Ways to find the tiles

| Method | Used by | Weak point |
|---|---|---|
| Fixed proportions, scaled to the width | [One Piece box tool][optc-wiki] | Tablets and unusual screens. Good as a first guess |
| Edge sums and a regular grid | [arkntools][ark-grid], [Cocogoat][coco-grid] | Weak edges on dimmed rows (*deduced*) |
| Outlines of shapes (OpenCV.js) | [One Piece box tool][optc-wiki], for other screens | Its author says it failed on the box screen: too much noise |
| Trained detector (YOLO) | [Pokémon TCG Pocket tracker][tcg-model] | 10.7 MB, and the model is under AGPL-3.0 |

### Not worth a prototype now

- **Perceptual hash alone.** On three foil cards, the Pokémon TCG Pocket tracker got gaps of only [2 to 5 points, then 5 to 8 after tuning][tcg-683]. That is thin when no silent error is allowed. It could still serve as the quick first stage.
- **Trained classifier** (a network with one output per pair). It must be retrained for new items. One Arknights project does it with [a scheduled job][ml-job], and its model file changed [41 times in 2026][ml-commits].
- **Trained detector.** It helps with photos and free layouts. Our tiles sit on a regular grid.
- **Tesseract.js.** Heavy for a few digits, and a coloured mark needs cleaning first. Keep it in reserve for `65/66`.
- **ORB feature points.** With OpenCV's default settings, no point is found within [31 px of the edge][cv-orb]. The Pokémon's circle is only about 50 px wide on the smallest tiles (*deduced*).
- **CLIP-style networks.** Researchers found pairs of clearly different pictures that CLIP scored [above 0.95][mmvp]. DINOv2 scored the same pairs under 0.6, so it should suit approach 3 better (*deduced*).

## Speed and memory

**I found no published phone figure for plain-code correlation, OpenCV.js, LiteRT.js or Tesseract.js.** The OpenCV.js paper measured [a desktop computer][cv-paper], and the LiteRT.js post [a laptop][litert-blog]. The One Piece box tool reports [about 0.3 s per tile][optc-wiki], without naming the machine.

Published phone figures, for one picture:

| Network | iPhone X | iPhone XS | Pixel 4 | Pixel 6 |
|---|---|---|---|---|
| MobileNet V2, WebAssembly | 147 ms | 140 ms | 82 ms (with SIMD) | - |
| MobileNet V2, WebGL | 20 ms | 18 ms | 76 ms | - |
| MobileNet V2, plain JavaScript | 941 ms | 426 ms | 1,628 ms | - |
| MobileNetV3 small, MediaPipe | - | - | - | 3.9 ms |

The first three rows come from [TensorFlow.js][tfjs-bench], measured with Chrome 79 (about 2020). The last row comes from [MediaPipe][mp-doc], which does not say whether it ran in a browser.

**What this means for 550 tiles** (*deduced, not measured*):

| Method | Work | Time at the rates above |
|---|---|---|
| Approach 1, in two stages | 2.3 billion multiplications | 3 s (iPhone XS) to 13 s (Pixel 4) |
| Approach 1, in one stage | 24 billion | 34 s to 131 s |
| MobileNet V2 | 165 billion | 10 s (iPhone XS, WebGL) to 81 s (iPhone X, WebAssembly) |

- The first two rows borrow the speed of TensorFlow.js in plain JavaScript, which is another program. They only give an order of size. The prototype must replace them.
- They assume 1,590 reference icons, 9 small shifts, 16 × 16 grey for the first stage, and 32 × 32 colour for the 20 best.
- They show that the two stages matter. If it is still too slow, move only the comparison loop to WebAssembly: TensorFlow.js ran [3 to 11.5 times faster][tfjs-bench] that way than in plain JavaScript.

**Memory:** the reference data takes 1.2 MB (one 24 × 24 colour picture per pair) to 4.9 MB (1,590 pictures of 32 × 32), before compression. A decoded screenshot takes 4.5 MB at 720 × 1560 and 14.4 MB at 1290 × 2796 (*deduced*). So read one screenshot at a time. The [reference icons themselves][tracker-icons] weigh about 36 MB, so a phone should not load them all.

## What existing tools do

All of these read game pictures. I found no such tool for Pokémon Masters EX (web and GitHub search).

| Tool | Finds the tiles | Identifies | Digits | Sure or doubtful | New items |
|---|---|---|---|---|---|
| [arkntools][ark-repo] (Arknights, MIT). Used by the live [toolbox][ark-toolbox] | Edge sums, regular grid | Pixel difference at 100 × 100 | OCRAD | Floor and gap | Pictures only |
| [Penguin Statistics][peng-repo] (Arknights, MIT) | Bright bar as an anchor | Normalised correlation at about 50 px, with a disc mask | 16 × 16 dots | Floor only, plus warnings | Pictures only |
| [Cocogoat][coco-repo] (Genshin Impact, BSD-3-Clause) | Edge sums | Reads the text, not the pictures | Small neural networks | Corrects text against a known list | - |
| [One Piece box tool][optc-repo] (GPL-3.0) | Fixed proportions, then lines to find the first row | Normalised correlation inside one big mosaic of all characters | - | Floor only, [0.8 by default][optc-code] | Pictures only |
| [Pokémon TCG Pocket tracker][tcg-repo] (GPL-3.0, model AGPL-3.0) | Trained detector | [Colour hash of 189 bits][tcg-hash] | - | Shows a percentage, the player confirms | Pictures only |
| [Project Sekai notes][sekai-repo] (no licence) | - | Hash after cropping the marks | - | - | Pictures only |

What they teach us:

- **Simple comparisons run in production**, in two independent Arknights tools.
- **Two tools moved away from per-picture `matchTemplate`.** The One Piece tool went to a mosaic for [speed][optc-wiki]. The author of the TCG Pocket scanner found it [inaccurate and slow][vcian] as the list of cards grew. So compare small pictures first, and only a few at full size (*deduced*).
- **I found no published error rate for any of them.** Our own measurements are the only proof we will have.
- Ideas can be reused from all of them. Code can only be reused under its licence, and copying GPL or AGPL code would impose that licence on the scanner.

## Side finding: some browsers change the pixels they give back

Some browsers alter pictures read from a canvas, to stop tracking. I read this in their current code, except for Chrome.

- **Firefox**: no change when reading pixels, in its current code. Since [version 145][ff-145], a newer protection [comes first][ff-order], and the function that reads pixels only reacts to [the older one][ff-read]. That older one changes [20 to 255 values][ff-noise] per read, by 1 or 2 out of 255. It may come back: [the bug][ff-bug] was reopened.
- **Brave**: [each read][brave-read] changes at most [512 values][brave-noise], by 1 out of 255. I did not check when it is on.
- **Safari**: it adds [noise to drawings][wk-blog], but its current code [leaves out pictures loaded from a file][wk-image], since [a fix in 2023][wk-bug].
- **Chrome**: noise in Incognito was [proposed in March 2025][chrome-noise]. The press later reported [a test that makes the read fail][chrome-block], which I only saw as a search extract. I could not check whether either one shipped (*not verified*).

Such small changes should not matter for a score computed on averages (*deduced*). They break any method that expects identical pixels. A read that fails would stop the scanner completely, so [ticket #4][t4] should test Incognito.

## What I could not verify

- **How close a real tile is to its reference icon:** same crop, same pose, same drawing? This decides everything, and only [ticket #9][t9] can tell.
- Time and memory of approaches 1 and 2 on a phone.
- The real error rate of any existing tool.
- Whether small neural networks can tell our look-alikes apart. The sources I read are about photos.
- The licence of MediaPipe's image model.
- What Chrome does today in Incognito.

## New questions

1. **Which reference icons look too much alike?** Compare all reference icons with each other, for the trainer and for the Pokémon. This needs no private screenshot, and lists the pairs at risk before the first prototype. The same pictures can build made-up tiles for automated tests, which the [map][t1] still lacks.
2. **What proves "no silent error"?** Decide how many tiles, from how many boxes, and which set is kept only for the final check.
3. **Where do the reference digits and marks come from?** They must be cut from real screenshots, which are private. The owner must decide whether such tiny cut-outs can be published.

## Sources

**Methods**

- [OpenCV 4.13.0, `matchTemplate` and its mask][cv-match], [formulas][cv-formula], [ORB settings][cv-orb], [OpenCV.js memory][cv-mem], [how to build OpenCV.js][cv-build]
- [J. P. Lewis, Fast Normalized Cross-Correlation][lewis]
- [D. Lowe, Distinctive Image Features from Scale-Invariant Keypoints][lowe], section 7.1, pages 19 and 20
- [C. Zauner, Implementation and Benchmarking of Perceptual Image Hash Functions][zauner], tables 6.7 and 6.8, pages 64 and 65
- [N. Krawetz, Kind of Like That][dhash]
- [Tong and others, Eyes Wide Shut?][mmvp], section 2.1
- [HTML standard, image smoothing][html-smooth]

**Libraries**

- [TensorFlow.js WebAssembly benchmarks][tfjs-bench], [MediaPipe Image Embedder][mp-doc], [LiteRT.js announcement][litert-blog], [OpenCV.js paper][cv-paper], [Tesseract, improving quality][tess-quality], [DINOv2 small files][dino-files]

**Existing tools**

- [arkntools][ark-repo], [Penguin Statistics][peng-repo], [Cocogoat][coco-repo], [One Piece box tool][optc-repo], [Pokémon TCG Pocket tracker][tcg-repo] and [its scanner's origin][vcian], [Project Sekai notes][sekai-repo], [Arknights classifier][ml-job]

**Browsers**

- [WebKit][wk-image], [Firefox][ff-read], [Brave][brave-noise], [Chrome proposal][chrome-noise]

## Annex: versions and sizes

Read on 2026-12-22 from the npm registry, jsDelivr and GitHub. Sizes in bytes.

GitHub Pages is the likely host ([ticket #14][t14]). On that day it sent gzip for [a `.wasm` file][ghp-test], and ignored a request for brotli. So gzip is the size to count there. A CDN such as jsDelivr also sends brotli.

| Package | Version | File | Raw | gzip | brotli |
|---|---|---|---|---|---|
| `@techstark/opencv-js` | 5.0.0-release.1 | `opencv.js` | 13,298,869 | 3,759,377 | 3,500,927 |
| `@techstark/opencv-js` | 4.12.0-release.1 | `opencv.js` | 10,872,779 | 3,511,426 | 3,170,870 |
| `onnxruntime-web` | 1.31.1 | `ort-wasm-simd-threaded.wasm` | 14,848,852 | 3,825,011 | 2,798,035 |
| `@mediapipe/tasks-vision` | 1.5.0 | `vision_wasm_internal.wasm` | 13,793,926 | 3,839,592 | 3,495,740 |
| MediaPipe model | MobileNetV3 small | `mobilenet_v3_small.tflite` | 4,117,670 | - | - |
| `@litertjs/core` | 2.6.0 | `litert_wasm_internal.wasm` | 11,131,135 | 3,108,971 | 2,465,099 |
| `@tensorflow/tfjs` | 4.22.0 | `tf.min.js` | 1,469,843 | 368,163 | 291,305 |
| `@tensorflow/tfjs-backend-wasm` | 4.22.0 | `tfjs-backend-wasm-simd.wasm` | 424,594 | 136,771 | 106,504 |
| `tesseract.js-core` | 7.0.0 | `simd-lstm` build | 3,899,472 | 1,456,576 | 1,121,440 |
| Tesseract English data | 4.0.0_best_int | `eng.traineddata.gz` | - | 2,952,873 | - |

OpenCV itself is at 5.1.0 (2026-11-06) and 4.14.0 (2026-07-19).

[t1]: https://github.com/jrazorx/SyncPairsScanner/issues/1
[t2]: https://github.com/jrazorx/SyncPairsScanner/issues/2
[t3]: https://github.com/jrazorx/SyncPairsScanner/issues/3
[t4]: https://github.com/jrazorx/SyncPairsScanner/issues/4
[t8]: https://github.com/jrazorx/SyncPairsScanner/issues/8
[t9]: https://github.com/jrazorx/SyncPairsScanner/issues/9
[t10]: https://github.com/jrazorx/SyncPairsScanner/issues/10
[t11]: https://github.com/jrazorx/SyncPairsScanner/issues/11
[t14]: https://github.com/jrazorx/SyncPairsScanner/issues/14
[icon-a]: https://github.com/pomasters/SyncPairsTracker/blob/5a58e93ddaca6dddf4fb71127691c8ea409b2085/icons/Aaron_0269_EX.png
[icon-b]: https://github.com/pomasters/SyncPairsTracker/blob/5a58e93ddaca6dddf4fb71127691c8ea409b2085/icons/Aaron_0416_EX.png
[tracker-icons]: https://github.com/pomasters/SyncPairsTracker/tree/5a58e93ddaca6dddf4fb71127691c8ea409b2085/icons
[cv-match]: https://github.com/opencv/opencv/blob/4.13.0/modules/imgproc/include/opencv2/imgproc.hpp#L3970-L3998
[cv-formula]: https://github.com/opencv/opencv/blob/4.13.0/modules/imgproc/include/opencv2/imgproc.hpp#L3946-L3962
[cv-orb]: https://github.com/opencv/opencv/blob/4.13.0/modules/features2d/include/opencv2/features2d.hpp#L439-L461
[cv-mem]: https://github.com/opencv/opencv/blob/4.13.0/modules/js/CMakeLists.txt#L123
[cv-build]: https://github.com/opencv/opencv/blob/4.13.0/doc/js_tutorials/js_setup/js_setup/js_setup.markdown
[cv-paper]: https://sajjadt.github.io/assets/opencvjs-paper.pdf
[lewis]: https://www.scribblethink.org/Work/nvisionInterface/nip.html
[lowe]: https://www.cs.ubc.ca/~lowe/papers/ijcv04.pdf
[zauner]: https://phash.org/docs/pubs/thesis_zauner.pdf
[dhash]: https://www.hackerfactor.com/blog/index.php?/archives/529-Kind-of-Like-That.html
[mmvp]: https://arxiv.org/html/2401.06209v2
[html-smooth]: https://html.spec.whatwg.org/multipage/canvas.html#image-smoothing
[tfjs-bench]: https://github.com/tensorflow/tfjs/blob/9f67a8b1fd07e0c63fc01e8901143002b44d6146/tfjs-backend-wasm/README.md#benchmarks
[mp-doc]: https://developers.google.com/edge/mediapipe/solutions/vision/image_embedder
[mp-model]: https://storage.googleapis.com/mediapipe-models/image_embedder/mobilenet_v3_small/float32/latest/mobilenet_v3_small.tflite
[litert-blog]: https://developers.googleblog.com/en/litertjs-googles-high-performance-web-ai-inference/
[tess-api]: https://github.com/naptha/tesseract.js/blob/a1ca80d9e31c34512d0ded75ff8821ddcf3f2f91/src/index.d.ts#L191-L193
[tess-quality]: https://tesseract-ocr.github.io/tessdoc/ImproveQuality.html
[dino-files]: https://huggingface.co/Xenova/dinov2-small/tree/main/onnx
[npm-cv]: https://www.npmjs.com/package/@techstark/opencv-js
[npm-mp]: https://www.npmjs.com/package/@mediapipe/tasks-vision
[npm-ort]: https://www.npmjs.com/package/onnxruntime-web
[npm-litert]: https://www.npmjs.com/package/@litertjs/core
[npm-hf]: https://www.npmjs.com/package/@huggingface/transformers
[npm-tf]: https://www.npmjs.com/package/@tensorflow/tfjs
[npm-tess]: https://www.npmjs.com/package/tesseract.js
[ark-repo]: https://github.com/arkntools/depot-recognition/tree/791a9eb33c7063491e8420770934e9f074d49b4f
[ark-toolbox]: https://github.com/arkntools/arknights-toolbox/blob/8ea6e84b14e28b94a6b1d95ff41de803e9c27fe7/package.json#L14
[ark-grid]: https://github.com/arkntools/depot-recognition/blob/791a9eb33c7063491e8420770934e9f074d49b4f/src/lib/itemDetection.ts#L13-L126
[ark-mask]: https://github.com/arkntools/depot-recognition/blob/791a9eb33c7063491e8420770934e9f074d49b4f/src/lib/index.ts#L57-L121
[ark-doubt]: https://github.com/arkntools/depot-recognition/blob/791a9eb33c7063491e8420770934e9f074d49b4f/src/utils/trustedResult.ts#L8-L31
[ark-tests]: https://github.com/arkntools/depot-recognition/tree/791a9eb33c7063491e8420770934e9f074d49b4f/test/cases
[peng-repo]: https://github.com/penguin-statistics/recognizer/tree/c40a47b89183d18910e2d446b4c73814e22ac885
[peng-id]: https://github.com/penguin-statistics/recognizer/blob/c40a47b89183d18910e2d446b4c73814e22ac885/src/recognize.hpp#L804-L860
[peng-floor]: https://github.com/penguin-statistics/recognizer/blob/c40a47b89183d18910e2d446b4c73814e22ac885/src/core.hpp#L25
[peng-hash]: https://github.com/penguin-statistics/recognizer/blob/c40a47b89183d18910e2d446b4c73814e22ac885/src/core.hpp#L295-L343
[peng-warn]: https://github.com/penguin-statistics/recognizer/blob/c40a47b89183d18910e2d446b4c73814e22ac885/src/recognize.hpp#L493
[peng-hue]: https://github.com/penguin-statistics/recognizer/blob/c40a47b89183d18910e2d446b4c73814e22ac885/src/result.hpp#L62
[peng-digits]: https://github.com/penguin-statistics/recognizer/blob/c40a47b89183d18910e2d446b4c73814e22ac885/resources/json/hash_index.json
[peng-paste]: https://github.com/penguin-statistics/recognizer/blob/c40a47b89183d18910e2d446b4c73814e22ac885/resources/icon/IconExtractor.py
[peng-rel]: https://github.com/penguin-statistics/recognizer/releases/tag/v4.6.0
[peng-june]: https://github.com/penguin-statistics/frontend-v2/commit/8980daaf670c3e13edfd87f14bcff46f3d62892c
[peng-back]: https://github.com/penguin-statistics/frontend-v2/commit/63b1c8383341ff4937c8bf4580acaa7220c6f328
[peng-april]: https://github.com/penguin-statistics/frontend-v2/commit/0327dcbe4c78c1115a40cda2fa4b337223a587f5
[peng-ipad]: https://github.com/penguin-statistics/recognizer/issues/16
[peng-android]: https://github.com/penguin-statistics/recognizer/issues/19
[coco-repo]: https://github.com/YuehaiTeam/cocogoat/tree/8a00749ee3c54bac4b6c984037b6a11bf7ab57f4
[coco-grid]: https://github.com/YuehaiTeam/cocogoat/blob/8a00749ee3c54bac4b6c984037b6a11bf7ab57f4/src/views/ArtifactScanner/scanner/cvUtil.ts#L167-L210
[coco-stars]: https://github.com/YuehaiTeam/cocogoat/blob/8a00749ee3c54bac4b6c984037b6a11bf7ab57f4/src/views/ArtifactScanner/scanner/scanner.ts#L445
[optc-repo]: https://github.com/Nagarian/optc-box-manager/tree/bad8d79234ad77cf3e044d73b5c882d5b6497ffc
[optc-code]: https://github.com/Nagarian/optc-box-manager/blob/bad8d79234ad77cf3e044d73b5c882d5b6497ffc/src/services/image-cv-worker.ts#L209
[optc-wiki]: https://github.com/Nagarian/optc-box-manager/wiki/Image-Analyzer
[tcg-repo]: https://github.com/marcelpanse/tcg-pocket-collection-tracker/tree/a4dff4674a30c7a016339eca1853c4ab3df92084
[tcg-hash]: https://github.com/marcelpanse/tcg-pocket-collection-tracker/blob/a4dff4674a30c7a016339eca1853c4ab3df92084/frontend/src/lib/hash.ts
[tcg-model]: https://github.com/marcelpanse/tcg-pocket-collection-tracker/tree/a4dff4674a30c7a016339eca1853c4ab3df92084/frontend/public/model
[tcg-640]: https://github.com/marcelpanse/tcg-pocket-collection-tracker/pull/640
[tcg-683]: https://github.com/marcelpanse/tcg-pocket-collection-tracker/pull/683
[vcian]: https://github.com/1vcian/Pokemon-TCGP-Card-Scanner/blob/9e60b7d1353a39f84abb91c6bbce0fdabd59dad1/README.md
[sekai-repo]: https://github.com/Ace4896/project-sekai-thumbnail-matching-notes/tree/85cf1737c83f4a9fcdc4a50cc40662f9bfdc053c
[sekai-hsv]: https://github.com/Ace4896/project-sekai-thumbnail-matching-notes/blob/85cf1737c83f4a9fcdc4a50cc40662f9bfdc053c/hsv-histogram.ipynb
[ml-job]: https://github.com/triwinds/arknights-ml/blob/b2f37962b57a74466ef805211e1b9ca8688b77f0/.github/workflows/train.yaml
[ml-commits]: https://github.com/triwinds/arknights-ml/commits/main/inventory/ark_material.onnx
[ff-145]: https://bugzilla.mozilla.org/show_bug.cgi?id=1993304
[ff-bug]: https://bugzilla.mozilla.org/show_bug.cgi?id=2013976
[ff-order]: https://github.com/mozilla-firefox/firefox/blob/a7e2219c438f305ad65f3a031d2b8b63f5e55a9c/dom/canvas/CanvasUtils.cpp#L385-L398
[ff-read]: https://github.com/mozilla-firefox/firefox/blob/a7e2219c438f305ad65f3a031d2b8b63f5e55a9c/dom/canvas/CanvasRenderingContext2D.cpp#L7037-L7045
[ff-noise]: https://github.com/mozilla-firefox/firefox/blob/a7e2219c438f305ad65f3a031d2b8b63f5e55a9c/toolkit/components/resistfingerprinting/nsRFPService.cpp#L1960-L2006
[brave-read]: https://github.com/brave/brave-core/blob/f85c4fb877528d9bb70a83fddd74e02541c8e977/chromium_src/third_party/blink/renderer/modules/canvas/canvas2d/base_rendering_context_2d.cc
[brave-noise]: https://github.com/brave/brave-core/blob/f85c4fb877528d9bb70a83fddd74e02541c8e977/third_party/blink/renderer/core/farbling/brave_session_cache.cc#L360-L394
[wk-image]: https://github.com/WebKit/WebKit/blob/cb8900d73d26f83caf165148fefc40d1590b0a5f/Source/WebCore/html/canvas/CanvasRenderingContext2DBase.cpp#L2216-L2259
[wk-blog]: https://webkit.org/blog/15697/private-browsing-2-0/
[wk-bug]: https://bugs.webkit.org/show_bug.cgi?id=263129
[chrome-noise]: https://groups.google.com/a/chromium.org/g/blink-dev/c/p5tU5IK6AIg
[chrome-block]: https://betanews.com/2025/09/13/google-tests-fingerprinting-block-to-boost-chrome-incognito-mode-privacy/
[ghp-test]: https://threejs.org/examples/jsm/libs/draco/draco_decoder.wasm
