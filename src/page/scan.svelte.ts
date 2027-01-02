// The state of the page: one scan.
import type { ScreenshotReading } from '../engine/index.ts';
import { readFile, type FileReading } from '../reading/index.ts';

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
  #last = 0;

  /** Each screenshot joins the scan as soon as it is read. */
  add(files: File[]): void {
    for (const file of files) void readFile(file).then((result) => this.#join(file.name, result));
  }

  #join(file: string, result: FileReading): void {
    if ('problem' in result) {
      this.scan = { ...this.scan, setAside: [...this.scan.setAside, { file, reason: result.problem }] };
      return;
    }
    const { reading, strip } = result, id = ++this.#last;
    if (strip) this.strips = { ...this.strips, [id]: URL.createObjectURL(strip) };
    this.scan = { ...this.scan, screenshots: [...this.scan.screenshots, { id, file, reading }] };
  }
}

export const state = new State();
