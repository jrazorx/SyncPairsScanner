// The scanner never publishes a picture or a font of the game (docs/adr/0001), so none may be in a file of the repository
// or in the built file. The only ones are those drawn for the scanner.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { html } from './built-file.ts';

/** The pictures drawn for the scanner. */
const DRAWN = ['src/page/icon.svg', 'src/page/Instructions.svelte'];
/** The only file that is not text: the colours of the reference points, as numbers. */
const NUMBERS = 'data/points.bin';

/**
 * How a picture or a font starts once it is written in base64, as it has to be inside a text: PNG, JPEG, GIF, WebP, AVIF
 * and HEIC, WOFF, OpenType. Only where such a text starts, since a long one holds any four letters by chance.
 */
const PICTURE = /(?<![\w+/])(?:iVBORw0KGg|\/9j\/|R0lGOD|UklGR|AAAA.GZ0eX|d09G|T1RUT)[\w+/]{20}/;
const holdsPicture = (file: Buffer) => PICTURE.test(file.toString('latin1')) || PICTURE.test(file.subarray(0, 60).toString('base64'));
/** A drawing is written in letters, so that any text could hold one. */
const DRAWING = /<svg\s/i;

const isText = (file: Buffer) => !file.includes(0) && Buffer.from(file.toString('utf8')).equals(file);

const root = new URL('../../', import.meta.url);
/** Every file of the repository, those that are about to enter it included. */
const files = execFileSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' })
  .split('\0')
  .filter((path) => path && existsSync(new URL(encodeURI(path), root)))
  .map((path) => ({ path, file: readFileSync(new URL(encodeURI(path), root)) }));
const pathsOf = (found: typeof files) => found.map(({ path }) => path);

test.for([
  ['PNG', '89504e470d0a1a0a0000000d49484452'],
  ['JPEG', 'ffd8ffe000104a464946'],
  ['JPEG of a camera', 'ffd8ffe1'],
  ['GIF', '474946383961'],
  ['WebP', '5249464624000000574542505650'],
  ['AVIF', '0000002066747970617669660000'],
  ['HEIC', '000000286674797068656963'],
  ['WOFF', '774f4646'],
  ['WOFF2', '774f4632'],
  ['OpenType', '4f54544f'],
])('a %s is recognised, as a file and inside a text', ([, start]) => {
  const picture = Buffer.concat([Buffer.from(start, 'hex'), Buffer.alloc(60, 7)]);
  expect(holdsPicture(picture)).toBe(true);
  expect(holdsPicture(Buffer.from(`a { background: url("data:;base64,${picture.toString('base64')}") }`))).toBe(true);
});

test('no file of the repository holds a picture that was not drawn for the scanner', () => {
  expect(files.length).toBeGreaterThan(40);
  const holdsDrawing = (path: string, file: Buffer) => path.endsWith('.svg') || DRAWING.test(file.toString('latin1'));
  expect(pathsOf(files.filter(({ path, file }) => holdsPicture(file) || (holdsDrawing(path, file) && !DRAWN.includes(path))))).toEqual([]);
});

test('every file of the repository is a text, except the reference points', () => {
  expect(pathsOf(files.filter(({ path, file }) => !isText(file) && path !== NUMBERS))).toEqual([]);
});

test('the built file holds no picture, except the icon of the scanner', () => {
  const drawn = DRAWN.map((path) => readFileSync(new URL(path, root), 'utf8').trim())
    .flatMap((picture) => [picture, `data:image/svg+xml,${encodeURIComponent(picture)}`]);
  const rest = drawn.reduce((text, picture) => text.replaceAll(picture, ''), html);
  expect(rest).not.toMatch(/data:(?:image|font)\//);
  expect(rest).not.toMatch(DRAWING);
  expect(holdsPicture(Buffer.from(rest))).toBe(false);
});
