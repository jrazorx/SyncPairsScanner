// The update job without its surroundings: copies of the two sources go in, the files of `data/` come out.
import { readPng, type Picture } from '../drawing/read-png.ts';
import {
  AREAS, openMadeFiles, packPoints, type Couple, type MadeFiles, type Pair, type PictureArea, type Points,
} from '../src/engine/reference.ts';
import { compareRuns } from './changes.ts';
import { readGame, type Game, type GamePair } from './game.ts';
import { compareAll } from './look-alikes.ts';
import { takePoints, type Taken } from './points.ts';
import { FEW, SourceError, type Copy } from './source.ts';
import { readList, type ListedPair } from './tracker.ts';

export interface Sources {
  tracker: Copy;
  game: Copy;
}

/** Something that the owner has to look at. */
export interface Problem {
  /** What is wrong, then the pair or the source: the same from one run to the next. */
  key: string;
  /** One sentence. */
  text: string;
}

/** The game gave this Player & Alcremie twice, a year apart. SyncPairsTracker lists it twice, and nothing is wrong. */
const GIVEN_TWICE = '18000020981';
const isGivenTwice = (couple: readonly Pair[]) => couple.every(({ id }) => id.startsWith(GIVEN_TWICE));

export interface Made {
  files: MadeFiles;
  /** What is wrong with some pairs. All the rest is right. */
  problems: Problem[];
  /** The ids of the pairs that are new, or of which something changed. */
  changed: string[];
}

/** A whole source is wrong, so nothing comes out. */
export interface Stopped {
  problem: Problem;
}

/** `previous` holds the files of the run before. They change nothing in the new ones, which only depend on the sources. */
export function makeData(sources: Sources, previous?: MadeFiles): Made | Stopped {
  try {
    return make(sources, previous);
  } catch (error) {
    return stop(error);
  }
}

/** What comes out when a whole source is wrong. Any other error is a mistake of the job itself. */
export function stop(error: unknown): Stopped {
  if (!(error instanceof SourceError)) throw error;
  return { problem: { key: `source:${error.source}`, text: error.message } };
}

function make(sources: Sources, previous?: MadeFiles): Made {
  const { gameVersion, pairs: list } = readList(sources.tracker), game = readGame(sources.game);
  const trainers = new Album(game.trainerPicture, AREAS.trainer);
  const pokemon = new Album(game.pokemonPicture, AREAS.round, AREAS.fiveSided);
  const links = list.map((listed) => follow(listed, game)), ids = idsOf(links), problems: Problem[] = [];
  const report = (kind: string, pair: Named, text: string) =>
    problems.push({ key: `${kind}:${pair.id}`, text: `${nameOf(pair)}: ${text}` });
  const names = list.map(nameOf), isShared = (name: string) => names.indexOf(name) !== names.lastIndexOf(name);
  const pairs = links.map((link): Pair => {
    const { listed, odd } = link, missing: string[] = [];
    const named = { id: ids.get(link)!, trainer: listed.trainer, ...(listed.outfit && { outfit: listed.outfit }), pokemon: listed.pokemon };
    const placesIn = (album: Album, names: string[]) => names.flatMap((name) => album.add(name) ?? (missing.push(name), []));
    if (odd) report('number', named, odd);
    if (listed.oddNumber) report('tracker-number', named, listed.oddNumber);
    const said = link.found ?? byName(listed), disagreement = disagreementOf(listed, said);
    if (disagreement) report('disagreement', named, `the sources disagree. ${disagreement}`);
    const { player, role, exRole, type, stars, exFrom, superawakening, fiveSided, looks, stages, forms } = said;
    const trainer = placesIn(trainers, listed.ex ? looks : looks.slice(0, 1)), pokemonStages = placesIn(pokemon, stages);
    if (missing.length) report('picture', named, `Pokebip has no right picture of ${missing.join(', ')}.`);
    return {
      ...named,
      ...(isShared(nameOf(listed)) && { released: listed.released }),
      ...(player && { player }),
      role,
      ...(exRole && { exRole }),
      type,
      stars,
      ...(listed.ex && { ex: true }),
      ...(listed.ex && exFrom && { exFrom }),
      ...(superawakening && { superawakening }),
      ...(fiveSided && { fiveSided }),
      looks: trainer,
      stages: pokemonStages,
      ...(forms && { forms }),
      ...((odd || listed.oddNumber || missing.length) && { unread: true }),
    };
  });
  const say = (pair: Pair) => problems.find(({ key }) => key.endsWith(`:${pair.id}`))?.text ?? `${nameOf(pair)}.`;
  const unlike = pairs.filter((pair, i) => pair.role !== list[i].role || pair.type !== list[i].type || pair.stars !== list[i].stars);
  if (unlike.length > FEW) {
    const text = `they disagree on the role, the type or the stars of ${unlike.length} pairs. The first one is ${say(unlike[0])}`;
    throw new SourceError('SyncPairsTracker or Pokebip', text);
  }
  const tracked = links.map((link) => ({
    id: ids.get(link)!,
    number: link.listed.number,
    images: link.listed.images,
    ...(link.listed.superawakening && { superawakening: true }),
  }));
  const fiveSided = [...new Set(pairs.flatMap((pair) => (pair.fiveSided ? pair.stages : [])))];
  const pictures = { trainers: trainers.count, pokemon: pokemon.count, fiveSided };
  const sets = [trainers.points(), pokemon.points(), pokemon.points(AREAS.fiveSided, fiveSided)], points = packPoints(sets);
  const newestFirst = [...pairs.keys()].sort((a, b) => list[b].released - list[a].released).map((i) => pairs[i]);
  const { added, alike } = compareAll(newestFirst, sets[0], sets[1], (look) => trainers.everywhere(look));
  for (const pair of newestFirst) {
    const others = alike.filter((couple) => couple[0] === pair && !isGivenTwice(couple)).map(([, older]) => nameOf(older));
    if (others.length) report('alike', pair, `nothing tells it apart from ${others.join(', ')}.`);
  }
  const couples = alike.map(([newer, older]): Couple => [newer.id, older.id]);
  const files: MadeFiles = { pairs: { gameVersion, pictures, added, alike: couples, pairs }, points, tracker: { pairs: tracked } };
  const { changed, gone } = compareRuns(openMadeFiles(files), previous && openMadeFiles(previous), say);
  for (const pair of gone) report('gone', pair, 'SyncPairsTracker no longer lists it.');
  return { files, problems, changed };
}

type Named = Pick<Pair, 'id' | 'trainer' | 'outfit' | 'pokemon'>;
const nameOf = ({ trainer, outfit, pokemon }: Named) => `${trainer}${outfit ? ` (${outfit})` : ''} & ${pokemon}`;

/** A pair of the list, and what the game says about it. */
interface Link {
  listed: ListedPair;
  /** What the pair is known by: the game's number, or else SyncPairsTracker's own one. */
  id: string;
  found?: GamePair;
  /** Why the game's number in the list leads to nothing. */
  odd?: string;
}

/** The game's number links the two sources. A pair of the game with another trainer or another Pokémon is not this one. */
function follow(listed: ListedPair, game: Game): Link {
  const { id, number, actor, pokedex } = listed, found = game.pair(id);
  if (!id) return { listed, id: `?${number}`, odd: 'SyncPairsTracker does not say its number in the game.' };
  if (!found) return { listed, id, odd: `the game's tables have no pair ${id}, or only a part of it.` };
  if (found.actors.includes(actor) && found.pokedex.includes(pokedex)) return { listed, id, found };
  return { listed, id: `?${number}`, odd: `in the game, ${id} is another pair.` };
}

/** What is known of a pair that the game's tables say nothing about. */
const byName = ({ actor, role, exRole, type, stars, exOutfit, superawakening }: ListedPair): Omit<GamePair, 'actors' | 'pokedex'> => ({
  player: actor === 'hero', role, exRole, type, stars, exOutfit, superawakening, fiveSided: false, looks: [], stages: [], forms: false,
});

type SaidByBoth = Pick<ListedPair, 'role' | 'exRole' | 'type' | 'stars' | 'superawakening' | 'exOutfit'>;

const inWords = ({ role, exRole, type, stars, superawakening, exOutfit }: SaidByBoth) => [
  `role ${role}`, exRole ? `EX Role ${exRole}` : 'no EX Role', `type ${type}`, `${stars} stars`,
  `${superawakening ? 'a' : 'no'} superawakening`, `${exOutfit ? 'an' : 'no'} outfit for EX`,
];

/** What the two sources do not say alike about a pair, if anything. Whether it can reach EX is for SyncPairsTracker alone to say. */
function disagreementOf(listed: ListedPair, found: SaidByBoth): string | undefined {
  const list = inWords(listed), game = inWords(listed.ex ? found : { ...found, exOutfit: listed.exOutfit });
  const differ = list.map((words, i) => words !== game[i]);
  const only = (words: string[]) => words.filter((_, i) => differ[i]).join(', ');
  return differ.includes(true) ? `The game says ${only(game)}, and SyncPairsTracker says ${only(list)}.` : undefined;
}

/** Makes each id the only one. When the list has a number several times, the first pair to come out keeps it as it is. */
function idsOf(links: readonly Link[]): Map<Link, string> {
  const ids = new Map<Link, string>(), taken = new Set<string>();
  for (const link of [...links].sort((a, b) => a.listed.released - b.listed.released)) {
    let id = link.id;
    for (let nth = 2; taken.has(id); nth++) id = `${link.id}|${nth}`;
    taken.add(id);
    ids.set(link, id);
  }
  return ids;
}

/** The pictures that the pairs need, each one once, with the points taken from it in each of its areas. */
class Album {
  /** The place of each picture, by name. */
  readonly #places = new Map<string, number>();
  readonly #taken: Map<PictureArea, Taken>[] = [];
  readonly #areas: PictureArea[];
  readonly #open: (name: string) => Uint8Array | undefined;

  constructor(open: (name: string) => Uint8Array | undefined, ...areas: PictureArea[]) {
    this.#open = open;
    this.#areas = areas;
  }

  get count(): number {
    return this.#taken.length;
  }

  /** Gives the place of a picture, after taking its points the first time. Nothing when there is no such picture. */
  add(name: string): number | undefined {
    const known = this.#places.get(name);
    if (known !== undefined) return known;
    const picture = this.#picture(name);
    if (!picture) return undefined;
    this.#places.set(name, this.count);
    return this.#taken.push(new Map(this.#areas.map((area) => [area, takePoints(picture, area)]))) - 1;
  }

  /** The colours of a picture at each cell that nothing ever covers, in the first area. */
  everywhere(place: number): Taken {
    const [area] = this.#areas;
    return takePoints(this.#picture([...this.#places.keys()][place])!, area, area.free);
  }

  #picture(name: string): Picture | undefined {
    const file = this.#open(name);
    try {
      return file && readPng(file);
    } catch {
      return undefined;
    }
  }

  /** The points of these pictures in an area, one picture after the other. */
  points(area = this.#areas[0], pictures = [...this.#taken.keys()]): Points {
    const count = pictures.length, size = area.points.length;
    const points = { count, size, colours: new Uint8Array(count * size * 3), opaque: new Uint8Array(count * size) };
    pictures.forEach((picture, i) => {
      const { colours, opaque } = this.#taken[picture].get(area)!;
      points.colours.set(colours, i * size * 3);
      points.opaque.set(opaque, i * size);
    });
    return points;
  }
}
