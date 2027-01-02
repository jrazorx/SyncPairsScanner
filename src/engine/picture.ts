// An opened picture.

/** Four numbers for each pixel: red, green, blue and opacity, in sRGB, as a canvas gives them. */
export interface Picture {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8ClampedArray;
}
