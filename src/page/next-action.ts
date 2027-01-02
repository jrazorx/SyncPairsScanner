// What the bar at the bottom offers: the next useful action, and the first line that applies wins.
import type { Scan } from './scan.svelte.ts';
import { texts } from './texts.ts';

export interface Action {
  text: string;
  /** What a tap does. App.svelte says how. */
  tap: 'choose';
}

const LINES: [when: (scan: Scan) => boolean, action: Action][] = [
  [({ screenshots }) => !screenshots.length, { text: texts.screenshots.choose, tap: 'choose' }],
];

export const nextAction = (scan: Scan): Action | undefined => LINES.find(([when]) => when(scan))?.[1];
