# PROTOTYPE: which sync pair is on each tile?

Throwaway code for the ticket [Identify every sync pair on the real screenshots](https://github.com/jrazorx/SyncPairsScanner/issues/9). It is never merged. The part worth keeping is `recognise.js`: pixels in, readings out, with no page, file or network in it.

**It works with plain JavaScript, without any library.** On the 61 real screenshots, no pair is misread. The two Player & Alcremie entries always come out as doubtful, because nothing on a tile tells them apart.

## Run it

It needs Node 22 or later, Git, and the git-ignored `private/` folder of the owner's main checkout. There is nothing to install.

```
node fetch-reference.mjs <empty folder>   once: the game's pictures and the pair list, into private/reference
node build-reference.mjs                  the one file the page downloads
node serve.mjs                            the page, on http://localhost:5170 and on this computer only
```

Add `?auto` to the address to read the screenshots of `private/` at once, `&tab=sync-grid` for one tab only, and `&workers=2` to set the number of Workers. For a phone plugged in by USB, `adb reverse tcp:5170 tcp:5170` gives it the same address. `node serve.mjs --phone` also opens the page to the local network, without the private screenshots: the phone picks its own.

## How a tile is read

1. **Find the grid.** Four evenly spaced columns, full of edges inside the tiles and nearly empty between them. The rows, and the whole tiles, are where the edges look like those of an average tile.
2. **Correct it.** Eight tiles are slid over their most likely portrait, and the grid goes through the places where they fit best. It is then right to a fraction of a pixel.
3. **Compare the trainer and the Pokémon apart** with every reference image, only at the points that no star, icon or band ever covers, and only where the reference image is opaque. Brightness and contrast are matched first, so a dimmed tile is read like any other. What is left is a difference in levels, from 0 to 255.
4. **Check the role icon and the colour of the ring.** The colour is not enough to read the type, only to rule a pair out.
5. **Decide.** A reading is sure when exactly one pair of the list is within every limit. Otherwise it is doubtful, with the reason.
6. **Check the tiles against each other.** The Player's portrait is in no reference image, but it is the same on all their tiles. A pair read at two places in the list is doubtful, and so are two views of one row that disagree.

To go fast, `readTile` reads the role icon and the ring first. They leave 19 pairs out of 679 in the median, and only these are compared. When exactly one of them fits, the whole list would give the same answer. Otherwise the whole list is compared, to find the closest pair and say why the reading is doubtful.

## Measured

The limits were set on a third of the pairs, then frozen in a commit before the other two thirds were read. Two things changed after that, and no limit did: the pictures of the two Player & Alcremie entries, and the background, which the comparison of the Player's portraits now leaves out. The speed-up came last. Every tile of the 61 screenshots is read exactly as before, and so are the tiles of 15 of them once darkened, tinted or covered with noise.

The two Alcremie entries are left out of the tables below.

| On the pairs that set nothing | Wrong | Not flagged | Doubtful |
|---|---|---|---|
| Trainer alone | 28% | 0 | 43% |
| Pokémon alone | 23% | 0 | 45% |
| Trainer and Pokémon | 0 | 0 | 0.9% |
| Trainer, Pokémon and role | 0 | 0 | 0 |
| The same, and the type | 0 | 0 | 0 |

Other ways to compare two pictures were tried on the same tiles, with the same rule, the role and the type included. Their limits were set in the same way. The Player's pairs are left out here, because they have no trainer image. The last column removes the right pair from the list, as if it had just come out.

| Way to compare (`compare-measures.mjs`) | Wrong | Doubtful | New pair read as another one, not flagged |
|---|---|---|---|
| **Kept:** colours, once brightness and contrast are matched | 0 | 0 | 0 |
| Correlation score, the formula of OpenCV | 0 | 0.1% | 0 |
| The same, trainer and Pokémon in one piece | 0 | 0 | 0 |
| Fingerprint of light and dark (perceptual hash) | 0 | 0.8% | 0.6% |
| Colours as they are | 3.8% | 98.7% | 2.3% |

The last one only fails because of the dimmed tiles. Without them, it reads everything right. Two techniques of the shortlist were not run: OpenCV.js itself, of which only the formula was tried, and the small neural network.

| Check | Result |
|---|---|
| Whole tiles found on the 61 screenshots | All of them |
| Dimmed tiles, real ones and Level Up tiles darkened by half | 0 wrong, 0 doubtful |
| Each pair in turn removed from the list, as if it had just come out | Always flagged, unless it has a twin in the list |
| The 679 pairs of the list compared with each other | Only the two Alcremie entries cannot be told apart. The role alone separates three couples: Alder & Volcarona, Brock & Onix and Cynthia & Garchomp from their Arc Suit versions. The next closest couple of the same role and type is at 2.7 times the limit |
| JPEG, down to 99 KB a screenshot | 0 wrong, 0 doubtful |
| JPEG at 61 KB | 0 wrong, 3.8% doubtful |
| Resized from 360 to 1440 px wide | 0 wrong, 1 doubtful tile at 360 px |
| Blank, noisy, mirrored or upside-down pictures | No sure reading |
| Chrome 159 on a PC and on a phone, and Firefox 152, against Node | Every tile read in the same way |

The right picture differs from the tile by 2.7 levels for the trainer and 5.0 for the Pokémon (median), 11.5 and 16.2 at most. The limits are 14 and 20.

| Cost | Mid-range Android phone from 2019, 8 cores, 4 GB, **before the speed-up** | Desktop PC, before | Desktop PC, now |
|---|---|---|---|
| One tab, 23 screenshots, 1 Worker | 21 s | 4.3 s | 2.0 s |
| The same with 4 Workers | 7.1 s | 1.2 s | 0.6 s |
| The same with 2 Workers, then 6 | 11.6 s, then 6.1 s | | |
| All 61 screenshots, 4 Workers | 17 s | 3.1 s | 1.7 s |
| One screenshot in one Worker | 0.89 s | 0.18 s | 0.085 s |
| - open the picture | 0.12 s | 0.021 s | 0.021 s |
| - find the tiles | 0.16 s | 0.036 s | 0.037 s |
| - correct the grid | 0.31 s | 0.044 s | 0.014 s |
| - compare | 0.27 s | 0.071 s | 0.006 s |
| - make the small pictures | 0.03 s | 0.008 s | 0.008 s |
| Memory of the page and its Workers, given by Chrome | 17 MB with 1 Worker, 36 MB with 4 | 42 MB with 4 | 45 MB with 4 |
| Highest memory of the page's process, Chrome's own code included | 241 MB with 1 Worker, 421 MB with 4 | | |
| Reference file | 0.92 MB to download, 0.2 s to prepare | the same | the same |

On the phone, the screenshots came through the USB cable. That time is left out: in the real tool they are already on the phone.

## Not proven

- Screenshots from another phone or in another language: see [Prove recognition on a second device and a second language](https://github.com/jrazorx/SyncPairsScanner/issues/11).
- The earlier stages of a Pokémon that evolves were only checked on reference images.
- Nothing was run on an iPhone.
- The place in the list comes from the scroll bar, whose track was measured on the phone the screenshots come from.

## Files

| File | What it does |
|---|---|
| `recognise.js` | Everything between pixels and readings |
| `index.html`, `page.js`, `worker.js`, `serve.mjs` | The page and its local server |
| `fetch-reference.mjs`, `build-reference.mjs` | The reference images, then the small file made from them. The average tile, the role icons and the ring colours are learned from the first third of the pairs |
| `compare-references.mjs` | The whole list against itself, without a screenshot |
| `evaluate.mjs`, `robustness.mjs`, `compare-measures.mjs` | The rates above. `robustness.mjs images` needs ffmpeg |
| `compare-browser.mjs` | The browser against Node |
| `measure-geometry.mjs`, `measure-mask.mjs` | Where the constants of `recognise.js` come from |
