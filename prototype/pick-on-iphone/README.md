# PROTOTYPE: what does an iPhone give the page when a player picks screenshots?

Throwaway code for the ticket [What does an iPhone give the page when a player picks 23 or 46 screenshots?](https://github.com/jrazorx/SyncPairsScanner/issues/16) It is never merged. The page is in French, because its only user is the owner.

An iPhone opens the page from the owner's computer, over the home Wi-Fi. The page measures what Safari gives it, and reports each event to that computer at once. The pictures stay on the iPhone, unless a button is tapped to send them to the computer.

## Run it

It needs Node 24 and nothing to install. The reader and the screenshots of the speed test come from the git-ignored `private/` folder of the owner's main checkout. Without that folder, the page still opens pictures, but it does not read them.

```
node serve.mjs              the page for the iPhone, on every address of this computer, port 5173
                            and http://localhost:5173/pc: the address to type, a stopwatch, and what the iPhone does
node summary.mjs iPhone     what the iPhones reported, and whether they read the same thing as Node
node private-tab.mjs        Safari's change of colours in a private tab, redone on every real screenshot
```

**Time nothing over plain `http` on iOS 27 or newer.** Safari does not compile the scripts of such a page, and they run 20 to 80 times slower. `bench.html` shows it: the same calculation takes 3.3 s from this server, and 0.04 s from an `https` address.

**Stop the server afterwards.** While it runs, it shows real screenshots to any device of the home network.

`HOST=127.0.0.1 PORT=5174 EVENTS=<file> node serve.mjs` tries the page on this computer only, with its own log. `?15,16` at the end of the address only does these two runs of the speed test.

## The files

- `index.html`, `page.js`: the page. `worker.js`: one background thread, which opens a picture or receives its pixels, then reads it.
- `shared.js`: small pure functions. `describe` tells what a PNG, a JPEG or a HEIC file is from its first bytes.
- `serve.mjs`, `pc.html`: the server and the stopwatch. The space bar is pressed at the same time as Done on the iPhone.
- `summary.mjs`, `private-tab.mjs`: see above. `bench.html`, at `/bench`: a small calculation, alone in its file, to compare two addresses.

## Measured

From 28 to 30 December 2026. Every reading was the same as in Node, on both iPhones.

| Screenshots read | iPhone from 2025, iOS 26.6.2 | iPhone from 2019, iOS 26.2.1 |
|---|---|---|
| 23, opened by 1, 2, 3, 4 Workers | 2.0, 1.3, 1.1, 1.0 s | 3.5, 2.1, 2.0, 1.9 s |
| 46, opened by 3 Workers | 2.1 s | 3.7 s |
| 46, 3 Workers, opened by the page, two at a time | not timed | 3.6 s |
| 56 of both tabs, picked at once, 3 Workers | 2.4 s | 4.6 s |
| Longest freeze of the page | 0.04 s | 0.04 s |

| Picked in Photos | What the page gets |
|---|---|
| Ordinary screenshots | The PNG files, 1320 × 2868, not one byte changed between the two iPhones. 46 of them, 123 MB, arrive 0.9 s after Done |
| An HDR screenshot | A PNG of 16 bits per colour, 7.7 MB. With Options > Format > Current, the HEIC itself, 0.8 MB, which Safari opens |

- **On iOS 27.3.1,** 56 screenshots arrive too, and the picker does not freeze.
- **Safari's size in Settings** hardly moves for 154 MB picked: 480 MB, then 480.2, then 481.2 once the tab is closed. On iOS 27.3.1, 287 then 293.2.
- **What the page saves stays:** 4.4 MB in IndexedDB were found again 44 hours later, in a new tab, after Safari was closed, and after the update to iOS 27.
- **A private tab** changes the colours by 3 levels at most when a Worker opens the picture (`createImageBitmap`, `OffscreenCanvas`), and not at all when the page does it (`<img>`, ordinary canvas). It saves bytes, refuses `Blob`s, and finds them again after a reload. It says that the screen measures 414 × 896, which is wrong.
- `private-tab.mjs` redoes that change of colours on 475 real screenshots, 10,339 tiles, twice with other random numbers. No pair changes. On one screenshot, the open tab is no longer recognised, so its 16 EX Roles are not read. Every other value that changes was already doubtful. Two or three tiles near the edge of the list are left out.

On the owner's computer, in Edge, 46 screenshots, three at a time:

| Opened by | Time | Longest freeze of the page | The same, page slowed 6 times |
|---|---|---|---|
| **The Workers** | 2.7 s | 0.01 s | 0.01 s |
| The page, one picture at a time | 4.2 s | 0.06 s | 0.37 s |
| The page, two at a time | 3.6 s | 0.06 s | 0.41 s |

In Edge, reading the pixels stops the page for 0.05 s per picture, most likely because it is decoded a second time. In Safari on the iPhone, it takes 0.008 s.

**Not tried:** screenshots that are only in iCloud, the speed over `https` in a private tab, a HEIC picked in the Files app, an iPhone that stops at iOS 15.
