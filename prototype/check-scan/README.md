# Prototype: what checking and correcting a scan looks like

Throwaway code for the ticket [What does checking and correcting a scan look like?](https://github.com/jrazorx/SyncPairsScanner/issues/12). It is never merged. It asks one question: what does the player see between giving the screenshots and copying the tracker save, on a phone first?

**Everything in it is made up.** The box is drawn at random, the readings are invented, and the faces are drawn from the names of the pairs. It reads no picture and holds nothing from the game's files. It only keeps the made-up scan in the browser, so that closing and reopening it can be tried. Only the list of pairs is real, and public. The made-up saves are well formed, and importing one would erase a real box: so the copy buttons only copy a sentence that says so.

## Open it

Double-click `index.html`, or run `node serve.mjs` and open http://localhost:5172. It is made for a phone; on a computer, the page shows a phone in the middle and "Side by side" shows A, B and C together.

The dark bar at the bottom belongs to the prototype, not to the design. It switches the variant (the arrow keys do too), the made-up scan and the moment. The address keeps them: `#b-missing-result` is variant B, the forgotten screenshot, once it is read.

**D is the one that was chosen.** A, B and C are the three it was chosen from.

| Variant | Idea |
| --- | --- |
| `d` The page and the box | The page of A, and the box of C that opens over it to see and correct every pair. What was read and answered is still there when the page was closed |
| `a` One page | Everything on one page, in the order it happens. A bar at the bottom leads to what needs the player |
| `b` One question at a time | One screen holds one thing to do, with its answers under the thumb. Steps with nothing to ask are skipped |
| `c` The box | The same tiles in the same order as in the game. What needs the player is marked on the tile, a forgotten screenshot is a hole |

| Made-up scan | What it shows |
| --- | --- |
| `usual` | Both tabs and a tracker save. Three readings to check, three pairs that went down |
| `clean` | Nothing to check, nothing went down |
| `missing` | 20 pairs missing, two pictures set aside, a pair the scanner does not know, two screenshots that disagree |
| `first` | No tracker save, and the EX Role tab only |
| `rough` | Compressed pictures, older than the tracker save: 63 readings to check, 87 pairs that went down |

Moments: `start`, `result` (once it is read), `save` (the tracker save). "The phone closes the page" shows what the player finds when it opens again, at any moment, even while a tab is being read. Closing the browser for real does the same.

## The files

- `scan.js`: the made-up box, and the rules of [How do readings become a tracker save?](https://github.com/jrazorx/SyncPairsScanner/issues/7) that turn readings, answers and an old save into a new save and a follow-up list. No page in it.
- `parts.js`: what the variants share. `variant-a.js`, `variant-b.js`, `variant-c.js`, `variant-d.js`: the layouts, the last one built from pieces of A and C. `shell.js`: the dark bar.
- `tile.js`: draws a tile. `pairs.js`: the public list of pairs. `style.css`: one look for all, so that only the structure differs.
- `vendor/htm-preact.js`: htm and Preact, unchanged, with their licences.
