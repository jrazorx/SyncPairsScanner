# PROTOTYPE: does the reading hold on other phones and in other languages?

Throwaway code for the ticket [Prove recognition on a second device and a second language](https://github.com/jrazorx/SyncPairsScanner/issues/11). It is never merged. The parts worth keeping are the reader itself, in `../identify-pairs/recognise.js` and `../read-progress/` (`progress.js`, `screen.js`, `scan.js`). This folder only measures it.

The first commit of this branch holds the version that was kept before, unchanged. `git diff b512608 -- ../identify-pairs/recognise.js ../read-progress` shows all that had to change.

## Run it

It needs Node 22 or later, ffmpeg, and the git-ignored `private/` folder of the owner's main checkout. There is nothing to install. Python (Pillow, NumPy, OpenCV) is only needed to make the digits of a new font.

```
node read.mjs my-version                     read every series, about 20 s, readings into private/
node judge.mjs my-version                    compare them with the right answers; NOTES=20 lists the differences
node read.mjs my-version iphone              the series kept aside for the last test, only read when it is named
node read.mjs my-version fr-16:9 --change width=640 --change noise=1 --every 9
node judge.mjs my-version@width=640 fr-16:9
node try-direct.mjs                          the couples that look alike, with the role icon hidden
```

`CODE=<folder>` reads with another copy of the reader. `SPARSE=1` compares every point instead of one in five.

## Where the right answers come from

`make-answers.mjs` writes what every tile really shows in a file that a test can read. The pair comes from **the place in the list**, never from what was read on that tile. The values come from a box that was checked by eye.

## The files

| File | What it does |
|---|---|
| `series.mjs` | The series: one per size, file format and language |
| `read.mjs`, `judge.mjs`, `compare.sh`, `look.mjs` | Read, compare with the answers, compare two versions, show the distances behind a reading |
| `change.mjs` | Smaller pictures, stronger JPEG, the change of colours that Safari makes in a private tab |
| `make-answers.mjs`, `iphone-order.mjs` | The right answers |
| `try-direct.mjs` | Two pairs compared directly, with and without added points |
| `fit_fonts.py`, `add_fonts.py`, `make_shape.py`, `see_caps.py`, `try-caps.mjs`, `try-shape.mjs` | The digits of the second font, and the outline of the hexagon and the swirl |
