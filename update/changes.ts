// Compares the new data with that of the run before, pair by pair.
import type { Pair, Points, MadeData, TrackedPair } from '../src/engine/reference.ts';
import { FEW, SourceError } from './source.ts';

/** What a pair never loses, and the source that says it. When many pairs do at once, the source is wrong. */
const KEPT: [source: string, loss: string, amount: (pair: Pair, tracked: TrackedPair) => number][] = [
  ['SyncPairsTracker', 'are gone from its list', () => 1],
  ['SyncPairsTracker or Pokebip', 'can no longer be read', ({ unread }) => Number(!unread)],
  ['SyncPairsTracker', 'can no longer reach EX', ({ ex }) => Number(!!ex)],
  ['Pokebip', 'have lost their EX Role', ({ exRole }) => Number(!!exRole)],
  ['Pokebip', 'have lost their superawakening', ({ superawakening }) => Number(!!superawakening)],
  ['SyncPairsTracker', 'have lost their superawakening in its list', (_, { superawakening }) => Number(!!superawakening)],
  ['Pokebip', 'have lost their five-sided frame', ({ fiveSided }) => Number(!!fiveSided)],
  ['Pokebip', 'have lost a picture', ({ looks, stages }) => looks.length + stages.length],
];

/** A pair in one of the two runs. */
interface Known {
  pair: Pair;
  tracked: TrackedPair;
  /** Everything about it, its pictures included. Their place among the points is no part of it. */
  all: string;
}

function know({ pairs, tracker, trainers, pokemon }: MadeData): Known[] {
  const points = ({ size, colours, opaque }: Points) => (picture: number) => [
    ...colours.subarray(picture * size * 3, (picture + 1) * size * 3), ...opaque.subarray(picture * size, (picture + 1) * size),
  ];
  return pairs.map((pair, i) => {
    const { looks, stages, ...facts } = pair;
    const all = JSON.stringify([facts, looks.map(points(trainers)), stages.map(points(pokemon))]);
    return { pair, tracked: tracker.pairs[i], all };
  });
}

/**
 * Names the pairs that are new or changed, and gives those that are gone. Stops everything when too many lost something.
 * `say` gives the name of a pair, and what is wrong with it if it has a problem.
 */
export function compareRuns(
  now: MadeData, before: MadeData | undefined, say: (pair: Pair) => string,
): { changed: string[]; gone: Pair[] } {
  const known = know(now), ids = new Map(known.map((is) => [is.pair.id, is]));
  const numbers = new Map(known.map((is) => [is.tracked.number, is]));
  // When SyncPairsTracker corrects the game's number of a pair, its own number still says which one it is.
  const steps = (before ? know(before) : []).map((was) => ({ was, is: ids.get(was.pair.id) ?? numbers.get(was.tracked.number) }));
  for (const [source, loss, amount] of KEPT) {
    const left = (it?: Known) => (it ? amount(it.pair, it.tracked) : 0);
    const lost = steps.filter(({ was, is }) => left(is) < left(was));
    if (lost.length <= FEW) continue;
    const [{ was, is = was }] = lost;
    throw new SourceError(source, `${lost.length} pairs ${loss}. The first one is ${say(is.pair)}`);
  }
  const same = new Set(steps.filter(({ was, is }) => was.all === is?.all).map(({ is }) => is));
  return {
    changed: known.filter((is) => !same.has(is)).map(({ pair }) => pair.id),
    gone: steps.filter(({ is }) => !is).map(({ was }) => was.pair),
  };
}
