// The texts of the page use the words of GLOSSARY.md: none of those that it says to avoid, and the plainer ones that the
// spec chose for three of its terms.
import { readFileSync } from 'node:fs';
import { parseAst } from 'vite';
import { expect, test } from 'vitest';
import { markup, scripts } from './built-file.ts';

/** What the page says instead of these words of the glossary. */
const PLAINER = { doubtful: 'to check', regression: 'went down', baseline: 'old save' };

const terms: string[] = [];
const wrong = Object.entries(PLAINER).map(([word, say]) => ({ word, say }));
for (const line of readFileSync(new URL('../../GLOSSARY.md', import.meta.url), 'utf8').split(/\r?\n/)) {
  const term = line.match(/^\*\*(.+)\*\*:$/)?.[1], avoid = line.match(/^_Avoid_: (.+)$/)?.[1];
  if (term) terms.push(term);
  // An explanation may follow a word, in brackets.
  if (avoid) wrong.push(...avoid.replace(/ \([^)]*\)/g, '').split(', ').map((word) => ({ word, say: terms.at(-1)! })));
}

/** What is right as it is, although it is a word to avoid somewhere else, or holds one. */
const right = [
  ...terms.filter((term) => !/doubtful|regression|baseline/i.test(term)),
  'import', // what the player does on SyncPairsTracker with the tracker save
  'new pair', // one that the old save does not have
  'R', // as SyncPairsTracker writes a progress: [5/5 EX R]
  'pair list, icons', // what comes from SyncPairsTracker, as the notice says it word for word
  'Options › Backup', 'Export code', 'Import code', 'Import completed with no errors!', // what SyncPairsTracker shows
  'Duos', 'Plateau Duo-Gemme', // what the game writes in French
];

/** Where a text holds these words, in the singular or in the plural. */
const places = (text: string, words: string) =>
  [...text.matchAll(new RegExp(`(?<![\\p{L}\\p{N}])${words}(?:e?s)?(?![\\p{L}\\p{N}])`, 'giu'))]
    .map(({ index, 0: found }) => ({ from: index, to: index + found.length }));

/** The words of a text that the page must not use, with what to say instead. */
function refused(text: string): string[] {
  const fine = right.flatMap((words) => places(text, words));
  return wrong
    .filter(({ word }) => places(text, word).some(({ from, to }) => !fine.some((words) => words.from <= from && to <= words.to)))
    .map(({ word, say }) => `"${text}": not "${word}", but "${say}"`);
}

/** Every string of a script. A value put in a text becomes `…`. */
function* stringsOf(node: unknown): Generator<string> {
  if (node === null || typeof node !== 'object') return;
  const { type, value, quasis } = node as { type?: string; value?: unknown; quasis?: { value: { cooked: string } }[] };
  if (type === 'Literal' && typeof value === 'string') yield value;
  if (type === 'TemplateLiteral') yield quasis!.map((part) => part.value.cooked).join('…');
  for (const child of Object.values(node)) yield* stringsOf(child);
}

const inHtml = [...markup.replace(/<!--[\s\S]*?-->/g, '').matchAll(/>([^<]+)|\s(?:alt|title|placeholder|aria-label)="([^"]*)"/g)]
  .map(([, shown, attribute]) => (shown ?? attribute).trim());
// Among the strings of the code, a text holds a space, or is one word with a capital.
const inScript = [...stringsOf(parseAst(scripts.page))].map((text) => text.trim())
  .filter((text) => /\s/.test(text) || /^\p{Lu}\p{Ll}+[.:!?…]*$/u.test(text));
const texts = [...new Set([...inHtml, ...inScript])].filter((text) => /\p{L}/u.test(text));

test.for([
  'Choose your photos', 'Upload your screenshots', '3 errors', 'Check the level', 'Your collection', 'Full scan', 'No match found.',
  '2 doubtful values', 'Paste your baseline', '12 regressions', 'The icons of this pair',
])('a text of the page cannot say: %s', (text) => {
  expect(refused(text)).not.toEqual([]);
});

test.for([
  'Choose your screenshots', 'Move levels and EX Roles', 'Set it to 6/5 once SyncPairsTracker lists its superawakening.',
  '5 to check', '12 went down', 'Your old save', '4 new pairs', 'Report a misreading', 'Brock & Kabutops [5/5 EX R +6E]',
  'Clear the search and the filters, then Options › Backup › Export code.', 'Until you read "Import completed with no errors!"',
  'The import removes from SyncPairsTracker every pair that is not in this save.',
])('a text of the page can say: %s', (text) => {
  expect(refused(text)).toEqual([]);
});

test('every text of the page uses the words of the glossary', () => {
  expect(texts.flatMap(refused)).toEqual([]);
  // It did find them: in the HTML, and in the script, in one word and around a value.
  expect(texts).toEqual(expect.arrayContaining(['Your box, from screenshots to SyncPairsTracker', 'Screenshots', '… tiles']));
});
