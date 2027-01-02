// What the two sources have in common: some files of a public repository, which are data and never run.

/** Where a source is, and the files that the job reads there, written as in a `.gitignore`. */
export interface Source {
  name: string;
  repository: string;
  files: readonly string[];
}

/** A copy of a source: its files, by their path in the repository. A `Map` is one. */
export interface Copy {
  get(path: string): Uint8Array | undefined;
}

/** A source that the job does not understand any more. Nothing can be made from it. */
export class SourceError extends Error {
  readonly source: string;

  constructor(source: string, text: string) {
    super(`${source}: ${text}`);
    this.source = source;
  }
}

/** Up to this many pairs can have been corrected together. The list never lost more than one pair at a time in two years. */
export const FEW = 5;

/** What a field may hold. Each one gives the value in one form, or nothing when it is not right. A text stays on one line. */
const text = (value: unknown) => (typeof value === 'string' && !/\p{Cc}/u.test(value) ? value : undefined);
/** The game writes the same id as a text or as a number, depending on the table. */
const id = (value: unknown) => (typeof value === 'number' ? String(value) : text(value));
const matching = (pattern: RegExp) => (value: unknown) => text(value)?.match(pattern)?.[0];
export const Field = {
  text,
  id,
  name: matching(/^.+$/s),
  /** The name of a file, so that it cannot lead out of its folder. */
  file: matching(/^[\w-]+$/),
  /** A whole number, also when it is written as a text. */
  number: (value: unknown) => (/^\d+$/.test(id(value) ?? '') ? Number(value) : undefined),
  yesNo: (value: unknown) => (typeof value === 'boolean' ? value : undefined),
};

export type Shape = Record<string, (value: unknown) => unknown>;
type Row<Of extends Shape> = { [Name in keyof Of]: NonNullable<ReturnType<Of[Name]>> };

/** The JSON files of a source. At the first thing that is not as expected, everything stops. */
export class SourceFiles {
  readonly #source: Source;
  readonly #copy: Copy;

  constructor(source: Source, copy: Copy) {
    this.#source = source;
    this.#copy = copy;
  }

  error(text: string): SourceError {
    return new SourceError(this.#source.name, text);
  }

  unknown(what: string): never {
    throw this.error(`the scanner does not know ${what}.`);
  }

  open(path: string): Record<string, unknown> {
    const bytes = this.#copy.get(path);
    if (!bytes) throw this.error(`${path} is missing.`);
    try {
      return Object(JSON.parse(new TextDecoder().decode(bytes)));
    } catch {
      throw this.error(`${path} is not JSON.`);
    }
  }

  /** The rows of a list in a file, with only the fields that the job needs. An empty list means that the source has changed. */
  rows<Of extends Shape>(path: string, list: string, shape: Of): Row<Of>[] {
    const rows = this.open(path)[list];
    if (!Array.isArray(rows) || !rows.length) throw this.error(`${path} has no list ${list}.`);
    return rows.map((row, i) => Object.fromEntries(Object.entries(shape).map(([name, read]) => {
      const value = read(row?.[name]);
      if (value === undefined) throw this.error(`in ${path}, row ${i + 1} has no right ${name}.`);
      return [name, value];
    })) as Row<Of>);
  }

  /** The stars that a pair starts with. */
  stars(count: number): number {
    return count >= 3 && count <= 5 ? count : this.unknown(`a pair that starts with ${count} stars`);
  }
}
