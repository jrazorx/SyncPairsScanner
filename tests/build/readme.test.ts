// What the README says has to stay true when the repository changes. Its notice is in bottom.test.ts.
import { existsSync, readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { FEW } from '../../update/source.ts';
import { html } from './built-file.ts';

const root = new URL('../../', import.meta.url);
const readme = readFileSync(new URL('README.md', root), 'utf8').replaceAll('\r\n', '\n');

test('it gives the address of the scanner, and the browsers that the page asks for', () => {
  expect(readme).toContain('\n**<https://jrazorx.github.io/SyncPairsScanner/>**\n');
  expect(readme).toContain(html.match(/iOS [\d.]+, Chrome \d+, Firefox \d+ or Samsung Internet \d+/)![0]);
});

test('it explains every command of this repository, and no other', () => {
  const { scripts } = JSON.parse(readFileSync(new URL('package.json', root), 'utf8'));
  const explained = new Set([...readme.matchAll(/\bnpm (?:run )?([\w:]+)/g)].map(([, command]) => command));
  expect([...explained].sort()).toEqual([...Object.keys(scripts), 'ci'].sort()); // `npm ci` is npm's own
});

test('it says how many pairs `npm run data` lets change at once', () => {
  expect(readme).toContain(`more than ${FEW} pairs`);
});

test('the files that it sends to are there', () => {
  const files = [...readme.matchAll(/\]\(((?!https:\/\/)[^)]*)\)/g)].map(([, path]) => path);
  expect(files).toContain('GLOSSARY.md');
  expect(files.filter((path) => !existsSync(new URL(path, root)))).toEqual([]);
});
