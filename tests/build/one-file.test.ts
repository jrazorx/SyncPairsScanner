// What goes online is one file, which holds everything and asks for nothing.
import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { expect, test } from 'vitest';
import { blocks, html, markup, scripts, style } from './built-file.ts';

test('the build gives one file', () => {
  expect(readdirSync(new URL('../../dist', import.meta.url), { recursive: true })).toEqual(['index.html']);
});

test('the page comes first, then the reader, and the data last', () => {
  expect(blocks.map(({ tag }) => tag)).toEqual([
    'style',
    'script',
    'script type="text/plain" id="reader"',
    'script type="application/json" id="data"',
  ]);
});

/** A link asks for nothing by itself: the player has to tap it. */
const LINK = /<a\s[^>]*>/g;

test('the file holds its tab icon, and asks for nothing outside', () => {
  expect(markup).toMatch(/<link rel="icon" href="data:image\/svg\+xml,/);
  const addresses = [
    ...[...markup.replace(LINK, '').matchAll(/\s(?:src|href|srcset|action|data|poster)\s*=\s*["']?([^"'\s>]*)/g)],
    ...[...style.matchAll(/(?:url\(|@import)\s*["']?([^"')]*)/g)],
  ].map(([, address]) => address);
  expect(addresses.length).toBeGreaterThan(0);
  expect(addresses.filter((address) => !address.startsWith('data:'))).toEqual([]);
  expect(html).not.toContain('sourceMappingURL');
});

test('a link goes to an address in https', () => {
  const links = markup.match(LINK)!;
  expect(links.filter((link) => !/\shref="https:\/\//.test(link))).toEqual([]);
});

test('the policy stands before everything that it has to watch, and lets nothing out', () => {
  const hash = (text: string) => `'sha256-${createHash('sha256').update(text).digest('base64')}'`;
  const [policy, content] = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)!;
  expect(content.split('; ')).toEqual([
    "default-src 'none'",
    `script-src ${hash(scripts.page)}`,
    `style-src ${hash(style)}`,
    'worker-src blob:',
    'img-src data: blob:',
    "connect-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "require-trusted-types-for 'script'",
    'trusted-types reader',
  ]);
  expect(html.slice(0, html.indexOf(policy))).not.toMatch(/<(script|style|link|img|base)\b/);
});
