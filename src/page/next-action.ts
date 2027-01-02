// What the bar at the bottom offers: the next useful action, and the first line that applies wins.
import type { PageState } from './scan.svelte.ts';
import { texts } from './texts.ts';

export interface Action {
  text: string;
  /** What a tap does. App.svelte says how. Without it, there is nothing to do but wait. */
  tap?: 'choose';
  /** How much of the wait is over, from 0 to 1. */
  share?: number;
}

const LINES: ((state: PageState) => Action | null)[] = [
  ({ reading }) => reading && { text: texts.bar.reading(reading.done + 1, reading.of), share: reading.done / reading.of },
  ({ picker }) => (picker === 'open' ? { text: texts.bar.waiting } : null),
  ({ scan }) => (scan.screenshots.length ? null : { text: texts.screenshots.choose, tap: 'choose' }),
];

export function nextAction(state: PageState): Action | null {
  for (const line of LINES) {
    const action = line(state);
    if (action) return action;
  }
  return null;
}
