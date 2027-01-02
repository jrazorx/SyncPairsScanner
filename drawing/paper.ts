// The sheet that everything is drawn on. Its colours keep their decimals until the end, so a shape may start or stop
// between two pixels, as it does in the game.
import type { Picture } from '../src/engine/index.ts';

/** Red, green and blue, from 0 to 255. */
export type Colour = readonly [number, number, number];

export class Paper {
  readonly width: number;
  readonly height: number;
  readonly #colours: Float32Array;

  constructor(width: number, height: number, [red, green, blue]: Colour) {
    this.width = width;
    this.height = height;
    const c = this.#colours = new Float32Array(width * height * 3);
    for (let i = 0; i < c.length; i += 3) {
      c[i] = red;
      c[i + 1] = green;
      c[i + 2] = blue;
    }
  }

  /** A plain rectangle. A pixel that it covers in part only takes its part of the colour. */
  rect(x: number, y: number, width: number, height: number, [red, green, blue]: Colour): void {
    const right = x + width, bottom = y + height, c = this.#colours;
    const lastX = Math.min(this.width, Math.ceil(right)), lastY = Math.min(this.height, Math.ceil(bottom));
    for (let py = Math.max(0, Math.floor(y)); py < lastY; py++) {
      const tall = Math.min(py + 1, bottom) - Math.max(py, y);
      for (let px = Math.max(0, Math.floor(x)); px < lastX; px++) {
        const share = tall * (Math.min(px + 1, right) - Math.max(px, x)), i = (py * this.width + px) * 3;
        c[i] += share * (red - c[i]);
        c[i + 1] += share * (green - c[i + 1]);
        c[i + 2] += share * (blue - c[i + 2]);
      }
    }
  }

  /** What a browser gives once it has opened a picture: four numbers for each pixel, the last one for the opacity. */
  picture(): Picture {
    const data = new Uint8ClampedArray(this.width * this.height * 4), c = this.#colours;
    for (let i = 0, j = 0; i < c.length; i += 3, j += 4) {
      data[j] = c[i];
      data[j + 1] = c[i + 1];
      data[j + 2] = c[i + 2];
      data[j + 3] = 255;
    }
    return { width: this.width, height: this.height, data };
  }
}
