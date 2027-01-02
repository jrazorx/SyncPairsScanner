// The state of the page: one scan.
import type { ScreenshotReading } from '../engine/index.ts';
import { readFile, type FileReading, type Problem } from '../reading/index.ts';
import { startingLanguage, type GameLanguage } from './game-language.ts';

/** What was given, and nothing that can be worked out from it. It is never changed, only replaced. */
export interface Scan {
  /** A screenshot keeps its number, whatever happens to the others. Numbers follow the order in which files were picked. */
  screenshots: { id: number; file: string; reading: ScreenshotReading }[];
  /** The files that gave nothing. */
  setAside: { id: number; file: string; reason: Problem }[];
}

/** Adds one at its place. Files are read side by side, so the first one picked is not always the first one read. */
const put = <Picked extends { id: number }>(one: Picked, list: Picked[]) => [...list, one].sort((a, b) => a.id - b.id);

class State {
  scan: Scan = $state.raw({ screenshots: [], setAside: [] });
  /** The address of the small picture of each screenshot, by its number. */
  strips: Record<number, string> = $state.raw({});
  /** The browser's picker: open, or closed without any picture. Otherwise, there is nothing to say about it. */
  picker: 'open' | 'empty' | null = $state.raw(null);
  /** While files are read: how many are done, and how many there are in all. */
  reading: { done: number; of: number } | null = $state.raw(null);
  /** The language of the player's game. It is a choice about the page, and no part of the scan. */
  gameLanguage: GameLanguage = $state(startingLanguage(navigator.languages));
  #last = 0;

  /** Each screenshot joins the scan as soon as it is read. */
  add(files: File[]): void {
    this.picker = null;
    const { done, of } = this.reading ?? { done: 0, of: 0 };
    this.reading = { done, of: of + files.length };
    for (const file of files) {
      const id = ++this.#last;
      void readFile(file).then((found) => this.#join(id, file.name, found));
    }
  }

  #join(id: number, file: string, found: FileReading): void {
    const { done, of } = this.reading!;
    this.reading = done + 1 < of ? { done: done + 1, of } : null;
    if ('problem' in found) {
      this.scan = { ...this.scan, setAside: put({ id, file, reason: found.problem }, this.scan.setAside) };
      return;
    }
    const { reading, strip } = found;
    if (strip) this.strips = { ...this.strips, [id]: URL.createObjectURL(new Blob([strip], { type: 'image/jpeg' })) };
    this.scan = { ...this.scan, screenshots: put({ id, file, reading }, this.scan.screenshots) };
  }
}

export const state = new State();
export type PageState = typeof state;
