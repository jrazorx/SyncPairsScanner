# PROTOTYPE: how far is each sync pair?

Throwaway code for the ticket [Read move level, stars, EX Role and energy cap on the real screenshots](https://github.com/jrazorx/SyncPairsScanner/issues/10). It is never merged. The parts worth keeping are `progress.js`, `screen.js` and `scan.js`: pixels in, readings out, with no page, file or network in them. They start where [`recognise.js`](../identify-pairs/recognise.js) stops, with the place and the pair of every tile.

**It works with plain JavaScript, without any library.** On the two thirds of the pairs that were not used to set anything, no value is misread and none is doubtful.

## Run it

It needs Node 22 or later, the git-ignored `private/` folder of the owner's main checkout, and the reference file made by `../identify-pairs/build-reference.mjs`. There is nothing to install.

```
node build-marks.mjs    the known digits, stars and marks, into private/
node serve.mjs          the page, on http://localhost:5171 and on this computer only
```

Add `?auto` to the address to read the EX Role and Sync Grid screenshots of `private/` at once, `&tab=sync-grid` for one tab only, `&workers=1` to set the number of Workers, and `&memory` to measure the memory too, in Chrome. The page also opens any screenshots with a file picker.

### Teach it the missing digits of the header

1. Put the new screenshots, each with another filter, in `private/captures/filter-on/`.
2. In `private/prototype-read-progress/counts.json`, add one line for each: its file name, and the number of pairs that you read on it by eye.
3. Run `node build-marks.mjs`, then `node count.mjs`. The second one reads each number with the digits learned from the other screenshots, so a digit is only proven once it appears on two of them.

## How each value is read

No word is ever read, so the language of the game does not matter.

| Value | How |
|---|---|
| Stars | The fourth, the fifth and the EX star are compared with an average picture of each one, lit and unlit. They never move, so one comparison is enough. No EX star at all means that the pair cannot reach EX |
| Move level | The digit is compared with five average digits. Only its whiteness counts, because the mark around it is full of colours and a light runs over it |
| Hexagon or swirl | The dark border of the swirl crosses places that are always bright in the hexagon. The colours must agree: warm ones in the hexagon, only blues in the swirl |
| EX Role, no sync grid, cap of 70 | The colour of the foot of the band, below its text: blue, red or the background of the screen |
| Energy cap | Each digit of `65/66` is compared with ten average digits |
| Open tab | The brightest of the nine buttons |
| Number of pairs | Like the energy cap, with the digits of the header, which have another font |
| Filter | The colour of its button: white, or bright green |
| Place in the list | The scroll bar. Its two ends come from the header and the panel of the tabs, not from a measure made on one phone |

The game draws its texts on whole pixels, so they are up to 0.7 pixel away from where the tile says. The digits are slid by fractions of a pixel until they fit.

A reading is sure when it follows two rules. Otherwise it is doubtful, with the reason.

1. **Close enough.** Once brightness and contrast are matched, what is left between the sample and the closest known mark is a difference in levels, from 0 to 255. It must be under a limit.
2. **Clearly on its side.** On the way from another known mark to the closest one, the sample must be past 60%. At 50%, it would be halfway between a 6 and an 8.

## Cross-checks

They only ever turn a sure reading into a doubtful one. None of them corrects a value.

- **Impossible with the pair list:** fewer stars than the pair starts with, an EX star on a pair that has none, no EX star on a pair that has one, a superawakening or an EX Role that SyncPairsTracker does not list.
- **Impossible together:** stars that are not lit from left to right, an EX Role unlocked below EX, more energy than the move level allows (60, and 2 per level), more energy used than the cap, a cap that does not exist.
- **The same pair read twice,** on the two tabs or on two screenshots. When the values differ, the higher one is offered, because progress never goes down.
- **The number in the header,** against the pairs that were seen. It finds what is missing, not a wrong value. Without this number, the place of a tile is unknown, and the same pair on two screenshots is taken for the same place.

## Measured

The limits were set on a third of the pairs, then frozen in a commit before the other two thirds were read. Two things changed after that, and no limit did: the place of the digits in the header, which were cut 2 pixels too far to the right, and the speed. Every tile is still read in the same way. Tiles of all the pairs had been looked at by eye before, to understand how they are drawn.

| On the pairs that set nothing | Wrong | Doubtful | Closest right mark, at most | Closest wrong mark, at least | Limit |
|---|---|---|---|---|---|
| Stars | 0 | 0 | 28 | 255 | 60 |
| Digit of the move level | 0 | 0 | 29 | 63 | 42 |
| Hexagon or swirl | 0 | 0 | see below | | |
| EX Role and colour of the band | 0 | 0 | 23 | 174 | 60 |
| Digits of the energy cap | 0 | 0 | 17 | 21 | 20 |

About 2,500 values were read. With no mistake among them, fewer than 1 pair in 100 has a wrong value, with 95% confidence. The border of the swirl is a scale from 0, bright as a hexagon, to 1, dark as this border: hexagons go up to 0.07, swirls start at 0.83.

The digits of the band are the only thin margin, because they are 11 pixels high and a 6 looks like an 8. This is why the second rule exists. It never goes below 67% on a right digit.

### Other ways to read the same marks (`compare-ways.mjs`)

Same tiles, same pairs. The room is the distance of the closest wrong mark divided by the distance of the furthest right one. Above 1, one limit can flag every mistake and nothing else.

| Way | Digit of the move level: wrong, room | Digits of the band: wrong, room | Time for a move level, for a band |
|---|---|---|---|
| **Kept:** average digits, slid, brightness and contrast matched | 0, ×2.25 | 0, ×1.15 | 0.12 ms, 0.37 ms |
| The same without sliding them | 0, ×1.51 | 1.2%, ×0.50 | 0.01 ms, 0.04 ms |
| The same without matching brightness | 0, ×1.72 | 0, ×1.01 | 0.12 ms, 0.42 ms |
| Black and white dots | 0, ×1.20 | 1.2%, ×0.47 | 0.32 ms, 0.93 ms |
| Colours instead of whiteness | 0, ×1.08 | not tried | 0.16 ms |
| SyncPairsTracker's pictures instead of averages | 0, ×1.62 | none was found | 0.14 ms |
| Text recognition: Tesseract 5, installed on the PC | 64% wrong or not read | 3.4% wrong or not read | 6 ms, 9 ms |

Every way slides its digits in the same simple manner here. The prototype itself starts from the place of the move level's digit, takes smaller steps, and stops as soon as the digits fit. This gives the digits of the band a room of ×1.26, in half the time.

For the stars, one colour at the centre of the star works just as well, with twice the room. The whole picture was kept because it also notices when something covers the star. Not tried: a small neural network, since no mistake is left to correct, and Tesseract in the browser, which is the same engine and adds several MB to download.

### When something is not perfect (`robustness.mjs`)

| Check | Result |
|---|---|
| Dimmed tiles of the EX Role tab, real ones | 0 wrong, 0 doubtful. The game only darkens the trainer and the Pokémon, not the marks |
| JPEG, down to 145 KB a screenshot | 0 wrong, 1.7% of the caps doubtful, nothing else |
| JPEG at 90 KB | One cap wrong, and flagged. 69% of the caps doubtful, nothing else |
| Resized from 540 to 1080 px wide | 0 wrong, 0.9% of the caps doubtful at 540 px |
| 480 px wide | 0 wrong, 3.4% of the caps doubtful, and the number in the header is not read any more |
| Frames of the three screen recordings, 1080 px wide, where the marks shine | 0 wrong in about 2,000 tiles, 1.2% of the caps doubtful |
| Each known mark removed in turn, as if the game had a new one | Always flagged, by the reading itself or, for the EX star, by the pair list |
| SyncPairsTracker's pictures of the ten level marks, pasted on real tiles | 0 wrong, 0 doubtful. Before the limits were frozen, one of them had raised the limit of the move level's digit from 30 to 42 |
| Rows cut at the top or at the bottom of the screen, black bars on the sides | Everything around the tiles is still found |
| Header or tabs cut off | Said to be missing, never guessed |
| Chrome 156 on the PC, Chrome 159 on a phone and Firefox 152, against Node | Every tile of the EX Role and Sync Grid tabs read in the same way |

### What the cross-checks would catch (`checks.mjs`)

No mistake happened, so mistakes were made up: every value of every pair replaced in turn by every other possible value.

| Value | Caught by the pair list and the impossible combinations |
|---|---|
| Stars | 63% |
| Move level | 50% |
| EX Role | 73% |
| Energy cap | 33%, and 52% when a 6, an 8 and a 0 are taken for one another |

They never objected to a right reading. The same pair on the two tabs catches any mistake on the stars and on the move level. But the Sync Grid tab is optional, and nothing shows the EX Role or the cap twice, except the few rows that two screenshots share. So for these two, the reading itself has to be right.

### Cost

| | Mid-range Android phone from 2019 (8 cores, 4 GB) | Desktop PC |
|---|---|---|
| Reading the progress, for one screenshot | 39 ms on the EX Role tab, 59 ms on the Sync Grid tab: 9 to 13% of the whole | 6 ms and 9 ms: 7 to 10% of the whole |
| One Sync Grid tab of 23 screenshots, pairs and progress | 11 s with 1 Worker, 3.8 s with 4 | 2.3 s with 1 Worker, 0.7 s with 4 |
| Memory of the page and its Workers | 19 MB with 1 Worker, 43 MB with 4 | not measured |
| To download, on top of the reference images | 11 KB: 7 KB of marks, and 4 KB for what the list says of each pair | the same |

The marks are 5 digits of 18 × 14 grey points, 10 of 12 × 13, the digits of the header of 12 × 20, a star of 7 × 7 colours and an EX star of 13 × 7, lit and unlit. All are averages of the owner's screenshots, so they stay in `private/` until [What may the scanner publish of the game's pictures?](https://github.com/jrazorx/SyncPairsScanner/issues/15) is settled.

## Not proven

- **Six of the ten digits of the header.** They appear on no screenshot yet. An unknown digit was always flagged, and never taken for another one.
- Screenshots from another phone or in another language: see [Prove recognition on a second device and a second language](https://github.com/jrazorx/SyncPairsScanner/issues/11).
- The filter button was only seen green once.
- Anything on an iPhone.

## Files

| File | What it does |
|---|---|
| `progress.js` | What a tile shows: stars, level, band. The limits, and the impossible combinations |
| `screen.js` | What is around the tiles: open tab, number of pairs, filter, ends of the scroll bar |
| `scan.js` | One screenshot, then a whole scan: one line per pair |
| `index.html`, `page.js`, `worker.js`, `serve.mjs` | The page and its local server |
| `build-marks.mjs` | The average marks, from the first third of the pairs |
| `evaluate.mjs`, `count.mjs`, `checks.mjs`, `robustness.mjs`, `compare-ways.mjs` | The figures above. `robustness.mjs` needs ffmpeg |
| `compare-browser.mjs` | The browser against Node |
