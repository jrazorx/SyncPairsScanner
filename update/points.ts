// Takes the reference points of a picture of the game.
import type { PictureArea } from '../src/engine/reference.ts';
import type { Picture } from '../drawing/read-png.ts';

/** The colours of a picture at some cells of an area, as if the game had drawn it on a tile. */
export interface Taken {
  /** Red, green and blue of each cell, 0 where the picture is not opaque. */
  colours: Uint8Array;
  /** 1 where the picture is opaque. */
  opaque: Uint8Array;
}

/** Under this mean opacity, what is behind the picture shows through. */
const OPAQUE = 0.98;

export function takePoints(picture: Picture, area: PictureArea, cells: ArrayLike<number> = area.points): Taken {
  const taken = { colours: new Uint8Array(cells.length * 3), opaque: new Uint8Array(cells.length) };
  const pixels = picture.width / area.picture.side; // in one unit
  const x = (area.x - area.picture.x) * pixels, y = (area.y - area.picture.y) * pixels;
  const width = (area.width * pixels) / area.cols, height = (area.height * pixels) / area.rows;
  for (let i = 0; i < cells.length; i++) {
    const col = cells[i] % area.cols, row = Math.floor(cells[i] / area.cols);
    const { colour, opacity } = average(picture, x + col * width, y + row * height, width, height);
    if (opacity < OPAQUE) continue;
    taken.opaque[i] = 1;
    // 32 bits first: the scanner was measured on points rounded that way.
    taken.colours.set(colour.map((value) => Math.round(Math.fround(value))), i * 3);
  }
  return taken;
}

/** The mean colour of a rectangle, and its mean opacity. A pixel counts for the part of it that lies inside. */
function average({ data, width: w, height: h }: Picture, left: number, top: number, width: number, height: number) {
  const right = left + width, bottom = top + height;
  let red = 0, green = 0, blue = 0, sum = 0;
  for (let y = Math.max(0, Math.floor(top)); y < Math.min(h, Math.ceil(bottom)); y++) {
    const tall = Math.min(y + 1, bottom) - Math.max(y, top);
    for (let x = Math.max(0, Math.floor(left)); x < Math.min(w, Math.ceil(right)); x++) {
      const at = (y * w + x) * 4, weight = tall * (Math.min(x + 1, right) - Math.max(x, left)) * data[at + 3];
      red += weight * data[at];
      green += weight * data[at + 1];
      blue += weight * data[at + 2];
      sum += weight;
    }
  }
  return { colour: [red / sum, green / sum, blue / sum], opacity: sum / (width * height) / 255 };
}
