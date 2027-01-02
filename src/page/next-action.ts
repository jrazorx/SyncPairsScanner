// What the bar at the bottom offers: the next useful action, and the first line that applies wins.
import type { PageState } from './scan.svelte.ts';
import { texts } from './texts.ts';

export interface Action {
  /** What the player must see at once after a tap, wherever the page is scrolled. A screen reader says it. */
  note?: string;
  text: string;
  /** What a tap does. App.svelte says how. */
  tap?: 'choose';
  /** Without a tap, there is nothing to do but wait: how much of it is over, from 0 to 1. */
  share?: number;
}

const LINES: ((state: PageState) => Action | null)[] = [
  ({ reading }) => reading && { text: texts.bar.reading(reading.done + 1, reading.of), share: reading.done / reading.of },
  ({ picker }) => (picker === 'open' ? { text: texts.bar.waiting, share: 0 } : null),
  ({ scan }) => (scan.screenshots.length ? null : { text: texts.screenshots.choose, tap: 'choose' }),
  ({ picker }) => (picker === 'empty' ? { text: texts.screenshots.add, tap: 'choose' } : null),
];

export function nextAction(state: PageState): Action | null {
  for (const line of LINES) {
    const action = line(state);
    if (action) return state.picker === 'empty' ? { ...action, note: texts.bar.nothing } : action;
  }
  return null;
}
