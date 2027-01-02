// Finding the tiles of a screenshot, on screenshots drawn when the test runs.
import { describe, expect, test } from 'vitest';
import outline from '../../data/outline.json' with { type: 'json' };
import { drawScreenshot, type DrawnScreenshot } from '../../drawing/screenshot.ts';
import { readScreenshot } from '../../src/engine/index.ts';

const reference = { outline };

/** As long as no portrait helps to correct it, a tile is found a few units away: 12 is a twelfth of a tile. */
const CLOSE = 12;

/** Reads a drawn screenshot. `missed` was drawn and not found, `madeUp` was found where nothing was drawn. */
function read(drawn: DrawnScreenshot) {
  const { tiles } = readScreenshot(drawn.picture, reference);
  const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) <= CLOSE * drawn.unit;
  return {
    found: tiles.length,
    missed: drawn.tiles.filter((tile) => !tiles.some((found) => near(found, tile))).length,
    madeUp: tiles.filter((found) => !drawn.tiles.some((tile) => near(found, tile))).length,
  };
}

test('the top of a long list, on a phone: six whole rows of four tiles', () => {
  const drawn = drawScreenshot({ shape: 'phone', width: 720, pairs: 200 });
  expect(read(drawn)).toEqual({ found: 24, missed: 0, madeUp: 0 });
});

describe.for(['phone', 'wide', 'tablet'] as const)('the shape of a screen: %s', (shape) => {
  test.for([640, 720, 1080, 1320, 1536])('%i px wide, every whole tile is found and none is made up', (width) => {
    const lists = [
      { pairs: 200, hidden: 7.4 }, // in the middle of the list, the rows being anywhere
      { pairs: 41, hidden: 7 }, // at its end, one tile alone on the last row
      { pairs: 22 }, // the whole box on one screen
      { pairs: 3 }, // not even one row
      { pairs: 0 }, // no list at all
    ];
    for (const list of lists) {
      const drawn = drawScreenshot({ shape, width, ...list });
      expect(read(drawn), JSON.stringify(list)).toEqual({ found: drawn.tiles.length, missed: 0, madeUp: 0 });
    }
  });
});
