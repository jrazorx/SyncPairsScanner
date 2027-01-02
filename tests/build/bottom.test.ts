// The bottom of the page: who owns what, and how to reach the owner. The README says it too.
import { readFileSync } from 'node:fs';
import { expect, test } from 'vitest';
import { html } from './built-file.ts';

/** The notice of the spec, word for word. */
const NOTICE = [
  'Unofficial fan project: free, no ads, no donations. Not affiliated with or endorsed by DeNA, The Pokémon Company, Nintendo, Creatures Inc. or GAME FREAK inc.',
  '©DeNA ©Pokémon/Nintendo/Creatures/GAME FREAK. TM, ®, and character names are trademarks of Nintendo.',
  'Rights holders: please open an issue on GitHub if something should be removed.',
  'Credits: SyncPairsTracker (pair list, icons), Pokebip (portraits used to compute the reference points, game data).',
  'Host: GitHub, Inc., 88 Colin P Kelly Jr St, San Francisco, CA 94107.',
];

/** The paragraphs at the bottom of a built page, as a player reads them. */
function bottomOf(page: string): string[] {
  const [, bottom] = page.match(/<footer>([\s\S]*)<\/footer>/) ?? ['', ''];
  return [...bottom.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(([, text]) => text.replace(/<[^>]*>/g, ''));
}

test('the page ends with the notice, word for word', () => {
  expect(bottomOf(html).slice(-NOTICE.length)).toEqual(NOTICE);
});

test('the README ends with the same notice', () => {
  const readme = readFileSync(new URL('../../README.md', import.meta.url), 'utf8').replaceAll('\r\n', '\n');
  const [, notice] = readme.split('\n## Notice\n\n');
  // There, a link is written [its text](its address).
  expect(notice.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim().split('\n\n')).toEqual(NOTICE);
});
