// Compares every pair with all the others by their reference points, as the scanner has to on a tile.
import { AREAS, type AddedPoints, type Pair, type Points } from '../src/engine/reference.ts';
import type { Taken } from './points.ts';

/** Two pictures look alike under this distance, which is twenty times the usual error of a reading at one point. */
const ENOUGH = 80 ** 2;
/** More points than this for two pictures would weigh a lot for little. */
const MOST = 12;

/** How far two points are from each other: the sum of the squares. A transparent one says nothing. */
function apart(a: Taken, i: number, b: Taken, j: number): number {
  if (!a.opaque[i] || !b.opaque[j]) return 0;
  let sum = 0;
  for (let c = 0; c < 3; c++) sum += (a.colours[i * 3 + c] - b.colours[j * 3 + c]) ** 2;
  return sum;
}

function picturesApart(points: Points, a: number, b: number): number {
  let sum = 0;
  for (let i = 0; i < points.size; i++) sum += apart(points, a * points.size + i, points, b * points.size + i);
  return sum;
}

interface LookAlikes {
  added: AddedPoints[];
  /** The couples that nothing tells apart, in the order of the pairs. */
  alike: [Pair, Pair][];
}

/**
 * Finds the points to add, and the pairs for which this is not enough. The scanner compares two pairs on one picture, their
 * trainer or their Pokémon, so one of the two has to differ enough by itself. Points are only added to trainers.
 * `everywhere` takes the colours of a trainer at each cell that nothing ever covers.
 */
export function compareAll(
  pairs: readonly Pair[], trainers: Points, pokemon: Points, everywhere: (look: number) => Taken,
): LookAlikes {
  const added = new Map<string, AddedPoints>(), alike: [Pair, Pair][] = [];
  for (const [i, a] of pairs.entries()) {
    for (const b of pairs.slice(i + 1)) {
      if (!a.stages.some((p) => b.stages.some((q) => picturesApart(pokemon, p, q) < ENOUGH))) continue;
      // No picture shows the player's own avatar, so it tells nothing between two Player's pairs.
      let same = a.player && b.player;
      for (const look of a.looks) {
        for (const other of b.looks) {
          const pictures: [number, number] = look < other ? [look, other] : [other, look];
          const already = picturesApart(trainers, ...pictures);
          if (already >= ENOUGH) continue;
          const more = addPoints(pictures, already, everywhere);
          if (more) added.set(String(pictures), more);
          else same = true;
        }
      }
      // The tile also shows the role and the type.
      if (same && a.role === b.role && a.type === b.type) alike.push([a, b]);
    }
  }
  return { added: [...added.values()], alike };
}

/** The points where two trainers differ most, as few as it takes. Nothing when even the most would not be enough. */
function addPoints(pictures: [number, number], already: number, everywhere: (look: number) => Taken): AddedPoints | undefined {
  const { free, points } = AREAS.trainer, [a, b] = pictures.map(everywhere), kept = new Set(points);
  const places = free.flatMap((cell, i) => (kept.has(cell) ? [] : [{ cell, i, by: apart(a, i, b, i) }]));
  places.sort((p, q) => q.by - p.by);
  let sum = already, count = 0;
  while (sum < ENOUGH && count < MOST) sum += places[count++].by;
  if (sum < ENOUGH) return undefined;
  const chosen = places.slice(0, count).sort((p, q) => p.cell - q.cell);
  const colours = (taken: Taken) => chosen.flatMap(({ i }) => [...taken.colours.subarray(i * 3, i * 3 + 3)]);
  return { pictures, cells: chosen.map(({ cell }) => cell), colours: [colours(a), colours(b)] };
}
