// Compares the new data with that of the run before.
import type { Pair, Points, ReferenceData } from '../src/engine/reference.ts';

/** Everything about a pair, its pictures included. Their place among the points is no part of it. */
function everything({ trainers, pokemon }: ReferenceData, { looks, stages, ...facts }: Pair): string {
  const points = ({ size, colours, opaque }: Points) => (picture: number) => [
    ...colours.subarray(picture * size * 3, (picture + 1) * size * 3), ...opaque.subarray(picture * size, (picture + 1) * size),
  ];
  return JSON.stringify([facts, looks.map(points(trainers)), stages.map(points(pokemon))]);
}

/** The ids of the pairs that are new, or of which something changed. */
export function changedPairs(now: ReferenceData, before?: ReferenceData): string[] {
  const known = new Map(before?.pairs.map((pair) => [pair.id, everything(before, pair)]));
  return now.pairs.filter((pair) => known.get(pair.id) !== everything(now, pair)).map((pair) => pair.id);
}

/** The pairs that are no longer there. When SyncPairsTracker corrects the game's number of a pair, its own number still says which one it is. */
export function gonePairs(now: ReferenceData, before: ReferenceData): Pair[] {
  const ids = new Set(now.pairs.map((pair) => pair.id)), numbers = new Set(now.tracker.pairs.map((pair) => pair.number));
  return before.pairs.filter((pair, i) => !ids.has(pair.id) && !numbers.has(before.tracker.pairs[i].number));
}
