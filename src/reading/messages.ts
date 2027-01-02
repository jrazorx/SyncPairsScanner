// What the page and the reader say to each other.
import type { Picture, ScreenshotReading } from '../engine/index.ts';

/** The reference data comes once, first of all. Then one question per file. */
export type Question =
  | { reference: string }
  | { file: File }
  /** The same file, once the page has opened it. */
  | { picture: Picture };

export type Answer =
  /** `strip` shows the tiles. It is missing when there is none, and when the page has opened the file itself. */
  | { reading: ScreenshotReading; strip?: Blob }
  | { problem: Problem }
  /** No canvas here: the page has to open the file itself. */
  | { noCanvas: true };

/** Why a file gives no reading. */
export type Problem = 'cannot be opened';
