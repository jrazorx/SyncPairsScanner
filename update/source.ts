// What the two sources have in common: some files of a public repository, which are data and never run.

/** A copy of a source: its files, by their path in the repository. A `Map` is one. */
export interface Copy {
  get(path: string): Uint8Array | undefined;
}

export function readJson(copy: Copy, path: string): unknown {
  return JSON.parse(new TextDecoder().decode(copy.get(path)));
}
