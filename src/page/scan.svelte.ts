// The state of the page: one scan.
import type { ScreenshotReading } from '../engine/index.ts';
import { readFile, type FileReading } from '../reading/index.ts';
import { startingLanguage, type GameLanguage } from './game-language.ts';

/** What was given, and nothing that can be worked out from it. It is never changed, only replaced. */
export interface Scan {
  /** A screenshot keeps its number, whatever happens to the others. */
  screenshots: { id: number; file: string; reading: ScreenshotReading }[];
  /** The files that gave nothing. */
  setAside: { file: string; reason: 'cannot be opened' }[];
}

class State {
  scan: Scan = $state.raw({ screenshots: [], setAside: [] });
  /** The address of the small picture of each screenshot, by its number. */
  strips: Record<number, string> = $state.raw({});
  /** The language of the player's game. It is a choice about the page, and no part of the scan. */
  gameLanguage: GameLanguage = $state(startingLanguage(navigator.languages));
  #last = 0;

  /** Each screenshot joins the scan as soon as it is read. */
  add(files: File[]): void {
    for (const file of files) void readFile(file).then((found) => this.#join(file.name, found));
  }

  #join(file: string, found: FileReading): void {
    if ('problem' in found) {
      this.scan = { ...this.scan, setAside: [...this.scan.setAside, { file, reason: found.problem }] };
      return;
    }
    const { reading, strip } = found, id = ++this.#last;
    if (strip) this.strips = { ...this.strips, [id]: URL.createObjectURL(strip) };
    this.scan = { ...this.scan, screenshots: [...this.scan.screenshots, { id, file, reading }] };
  }
}

export const state = new State();
