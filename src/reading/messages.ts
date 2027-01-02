// What the page and the reader say to each other.
import type { Picture, ScreenshotReading } from '../engine/index.ts';

/** The reference data comes once, first of all. Then one question per file, and one answer to each question. */
export type Question =
  | { reference: string }
  | { file: File }
  /** The same file, opened by the page, for a reader that cannot do it. */
  | { picture: Picture };

export type Answer =
  /** To the reference data: whether the reader can open files. Without a canvas, it cannot. */
  | { opens: boolean }
  /** `strip` shows the tiles. It is missing when there is none, and when the page has opened the file itself. */
  | { reading: ScreenshotReading; strip?: ArrayBuffer }
  | { problem: Problem };

/** Why a file gives no reading: the browser does not open it, or something unexpected happened on the way. */
export type Problem = 'cannot be opened' | 'cannot be read';
