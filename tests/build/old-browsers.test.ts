// What the oldest browsers of the scanner cannot run must not be in the built file: iOS 15.5 first, then Chrome 111 and
// Firefox 114. The build rewrites the new ways of writing, but it adds no missing function and says nothing of it.
import { describe, expect, test } from 'vitest';
import { scripts, style } from './built-file.ts';

interface Rule {
  name: string;
  /** Where it starts to work. */
  since: string;
  pattern: RegExp;
  /** What the pattern must catch. */
  sample: string;
}

const IN_SCRIPTS: Rule[] = [
  // The build turns `/(?<=a)b/` into `RegExp("(?<=a)b")` without a word, so the strings are searched too.
  { name: 'lookbehind', since: 'iOS 16.4', pattern: /\(\?<[=!]/, sample: 'RegExp("(?<=a)b")' },
  { name: 'flag v of a regular expression', since: 'iOS 17', pattern: /\/[dgimsuy]*v[dgimsuy]*(?=[\s,;.)\]}])(?<=[^\w\s]\/[a-z]+)|RegExp\([^()]*,\s*([`'"])[a-z]*v[a-z]*\1/, sample: 'RegExp(`[a--b]`,`v`)' },
  // iOS 15.5 could run most of them. The build rewrites them all when it aims at a browser that old, and only then: one that
  // is left shows that the build no longer names iOS 15.5.
  { name: 'private name', since: 'the build aims at a newer browser', pattern: /[\w$)\]]\.#[A-Za-z_$]/, sample: 'this.#a=1' },
  { name: 'static block', since: 'iOS 16.4', pattern: /\bstatic\s*\{/, sample: 'class a{static{b()}}' },
  { name: 'toSorted, toReversed, toSpliced', since: 'iOS 16, Firefox 115', pattern: /\.(toSorted|toReversed|toSpliced)\(/, sample: 'a.toSorted()' },
  { name: 'with() of a list', since: 'iOS 16, Firefox 115', pattern: /\.with\(/, sample: 'a.with(0,1)' },
  { name: 'Array.fromAsync', since: 'iOS 16.4', pattern: /\bfromAsync\b/, sample: 'Array.fromAsync(x)' },
  { name: 'union and the like', since: 'iOS 17', pattern: /\.(union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)\(/, sample: 'a.union(b)' },
  { name: 'groupBy', since: 'iOS 17.4', pattern: /\b(Object|Map)\.groupBy\b/, sample: 'Object.groupBy(a,f)' },
  { name: 'Promise.withResolvers', since: 'iOS 17.4', pattern: /\bwithResolvers\b/, sample: 'Promise.withResolvers()' },
  { name: 'transfer or resize of an ArrayBuffer', since: 'iOS 16.4', pattern: /\.(transferToFixedLength|transfer|resize)\(|maxByteLength/, sample: 'b.transfer()' },
  { name: 'map, filter and the like straight on an iterator', since: 'iOS 18.4', pattern: /\.(values|keys|entries)\(\)\.(map|filter|take|drop|flatMap|reduce|toArray|forEach|some|every|find)\(|\bIterator\.from\b/, sample: 'm.values().map(f)' },
  { name: 'AbortSignal.timeout, AbortSignal.any', since: 'iOS 16', pattern: /\bAbortSignal\.(timeout|any)\b/, sample: 'AbortSignal.timeout(5)' },
  { name: 'URL.canParse, URL.parse', since: 'iOS 17', pattern: /\bURL\.(canParse|parse)\b/, sample: 'URL.canParse(u)' },
  { name: 'CompressionStream', since: 'iOS 16.4', pattern: /\b(De)?[cC]ompressionStream\b/, sample: 'new DecompressionStream(`gzip`)' },
  { name: 'style sheets made by a script', since: 'iOS 16.4', pattern: /\bnew CSSStyleSheet\b|adoptedStyleSheets/, sample: 'new CSSStyleSheet' },
  { name: 'checkVisibility', since: 'iOS 17.4', pattern: /\bcheckVisibility\b/, sample: 'e.checkVisibility()' },
  { name: 'roundRect, letterSpacing, createConicGradient', since: 'iOS 16', pattern: /\.(roundRect\(|letterSpacing\b|createConicGradient\()/, sample: 'g.roundRect(0,0,1,1)' },
  { name: 'requestIdleCallback', since: 'no Safari', pattern: /\brequestIdleCallback\b/, sample: 'requestIdleCallback(f)' },
  { name: 'popover', since: 'iOS 17, Firefox 125', pattern: /\b(show|hide|toggle)Popover\b|popovertarget/i, sample: 'e.showPopover()' },
  { name: 'scrollend', since: 'iOS 26.2', pattern: /\bscrollend\b/, sample: 'addEventListener(`scrollend`)' },
  { name: 'startViewTransition', since: 'iOS 18', pattern: /\bstartViewTransition\b/, sample: 'document.startViewTransition(f)' },
  { name: 'wakeLock', since: 'iOS 16.4', pattern: /\bwakeLock\b/, sample: 'navigator.wakeLock' },
  { name: 'showPicker', since: 'iOS 16', pattern: /\bshowPicker\b/, sample: 'i.showPicker()' },
  { name: 'imageOrientation', since: 'an error on iOS 15 and 16', pattern: /\bimageOrientation\b/, sample: 'createImageBitmap(f,{imageOrientation:`from-image`})' },
];

const IN_STYLES: Rule[] = [
  { name: 'nesting', since: 'iOS 17.2', pattern: /&/, sample: '.a{& .b{top:0}}' },
  { name: 'light-dark()', since: 'iOS 17.5', pattern: /\blight-dark\(/, sample: 'a{color:light-dark(#111,#eee)}' },
  { name: 'color-mix(), colours made from another', since: 'iOS 16.2 and 18', pattern: /\bcolor-mix\(|\b(rgb|hsl|lab|lch|oklab|oklch|color)\(\s*from\b/, sample: 'a{color:color-mix(in srgb,var(--x),red)}' },
  { name: '<, >, or, not ( ) in a media query', since: 'iOS 16.4', pattern: /@media[^{]*(?:[<>]|\bnot\s*\(|\bor\b)/, sample: '@media not (min-width:600px){}' },
  { name: 'the resolution in a media query', since: 'iOS 16', pattern: /@media[^{]*resolution/, sample: '@media (min-resolution:2dppx){}' },
  { name: '@container and its units', since: 'iOS 16', pattern: /@container\b|container-(type|name)|\d(cqw|cqh|cqi|cqb|cqmin|cqmax)\b/, sample: 'a{width:10cqw}' },
  { name: '@property, @scope, @starting-style, @view-transition', since: 'iOS 16.4', pattern: /@(property|scope|starting-style|view-transition|position-try)\b/, sample: '@property --a{}' },
  { name: ':has()', since: 'Firefox 121', pattern: /:has\(/, sample: 'a:has(b){}' },
  { name: ':dir(), :user-valid, :modal, :popover-open', since: 'iOS 15.6', pattern: /:(dir\(|user-(in)?valid|modal|popover-open)/, sample: 'a:dir(rtl){}' },
  { name: 'lh, rlh, cap', since: 'iOS 16.4', pattern: /\d(r?lh|r?cap|rex|rch|ric)\b/, sample: 'a{height:2lh}' },
  { name: 'overflow: clip, subgrid', since: 'iOS 16', pattern: /\boverflow(-[xy])?\s*:\s*clip\b|\bsubgrid\b/, sample: 'a{overflow:clip}' },
  { name: 'linear() easing', since: 'iOS 17.2', pattern: /[\s:,]linear\(/, sample: 'a{transition:top 1s linear(0,1)}' },
];

/** What a text holds of these rules, with the place. */
const find = (rules: Rule[], text: string) => rules.flatMap(({ name, since, pattern }) => {
  const at = text.search(pattern);
  return at < 0 ? [] : [`${name} (${since}): ${text.slice(Math.max(0, at - 30), at + 50)}`];
});

test.for([...IN_SCRIPTS, ...IN_STYLES])('the rule on $name catches its sample', ({ pattern, sample }) => {
  expect(sample).toMatch(pattern);
});

describe('the built file holds nothing that iOS 15.5 cannot run', () => {
  test.for(['page', 'reader'] as const)('the script: %s', (name) => expect(find(IN_SCRIPTS, scripts[name])).toEqual([]));
  test('the styles', () => expect(find(IN_STYLES, style)).toEqual([]));
});
