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

**Stop the server afterwards.** While it runs, it shows real screenshots to any device of the home network.

`HOST=127.0.0.1 PORT=5174 EVENTS=<file> node serve.mjs` tries the page on this computer only, with its own log. `?15,16` at the end of the address only does these two runs of the speed test.

## The files

- `index.html`, `page.js`: the page. `worker.js`: one background thread, which opens a picture or receives its pixels, then reads it.
- `shared.js`: small pure functions. `describe` tells what a PNG, a JPEG or a HEIC file is from its first bytes.
- `serve.mjs`, `pc.html`: the server and the stopwatch. The space bar is pressed at the same time as Done on the iPhone.
- `summary.mjs`, `private-tab.mjs`: see above.

## Measured so far

On 28 December 2026, on an iPhone from 2025 with Safari 26.6.1. Every reading was the same as in Node.

| Screenshots read | Opened by the Workers: 1, 2, 3, 4, 6 at a time | Opened by the page: 1, 2, 4 at a time |
|---|---|---|
| 23 of 1320 × 2868 | 2.0, 1.3, 1.1, 1.0, 1.0 s | 1.9, 1.4, 1.5 s |
| 46 of 1320 × 2868 | 4 at a time: 1.9 s | 4 at a time: 2.8 s |
| 37 of 750 × 1334 | 1 and 3 at a time: 1.8, 0.9 s | 1 and 3 at a time: 1.6, 1.0 s |

| Picked in Photos | What the page gets |
|---|---|
| 46 ordinary screenshots, 123 MB | The PNG files, 1320 × 2868, 0.9 s after Done |
| An HDR screenshot | A PNG of 16 bits per colour, 7.7 MB. With Options > Format > Current, the HEIC itself, 0.8 MB, which Safari opens |

- **What the page saves stays.** Safari was closed completely and opened again: 14 minutes after they were saved in IndexedDB, 4.4 MB of pictures were still there, intact.
- **A private tab changes the colours** by 3 levels at most when a Worker opens the picture (`createImageBitmap`, `OffscreenCanvas`), and not at all when the page does it (`<img>`, ordinary canvas). It also refused to save the 4.4 MB: WebKit's code says that it takes no `Blob`, and plain bytes are still to try. And it says that the screen measures 414 × 896, which is wrong.
- `private-tab.mjs` redoes that change on 475 real screenshots, 10,339 tiles, twice with other random numbers. No pair changes. On one screenshot, the open tab is no longer recognised, so its 16 EX Roles are not read. Every other value that changes was already doubtful. Two or three tiles near the edge of the list are left out.

On the owner's computer, in Edge, 46 screenshots, three at a time:

| Opened by | Time | Longest freeze of the page | The same, page slowed 6 times |
|---|---|---|---|
| **The Workers** | 2.7 s | 0.01 s | 0.01 s |
| The page, one picture at a time | 4.2 s | 0.06 s | 0.37 s |
| The page, two at a time | 3.6 s | 0.06 s | 0.41 s |

In Edge, reading the pixels stops the page for 0.05 s per picture, most likely because it is decoded a second time. In Safari on the iPhone, it takes 0.008 s.

**Still to try:** what Safari keeps on the iPhone after a pick, what is left once the tab is closed, what a private tab accepts to save, and the speed of an older iPhone.
