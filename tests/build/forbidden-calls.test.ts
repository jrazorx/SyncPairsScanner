// The calls that send something, write HTML or keep something on the device must not be in the built file. The policy
// already makes the browser refuse most of them: here, they never get that far.
import { expect, test } from 'vitest';
import { scripts } from './built-file.ts';

/** A name, the text that gives it away, and a sample that it must catch. */
const FORBIDDEN: [name: string, pattern: RegExp, sample: string][] = [
  // Sending something, or going elsewhere with it.
  ['fetch', /\bfetch\s*\(/, 'fetch(a)'],
  ['XMLHttpRequest', /\bXMLHttpRequest\b/, 'new XMLHttpRequest'],
  ['WebSocket', /\bWebSocket\b/, 'new WebSocket(a)'],
  ['WebTransport', /\bWebTransport\b/, 'new WebTransport(a)'],
  ['EventSource', /\bEventSource\b/, 'new EventSource(a)'],
  ['sendBeacon', /\bsendBeacon\b/, 'navigator.sendBeacon(a)'],
  ['RTCPeerConnection', /RTCPeerConnection\b/, 'new RTCPeerConnection'],
  ['window.open', /\bwindow\s*\.\s*open\b|(?:^|[^.\w$])open\s*\(/, 'window.open(a)'],
  ['a new address for the page', /\blocation\s*=(?!=)|\blocation\s*\.\s*(?:href|search|pathname|host|hostname|port|protocol)\s*=(?!=)|\blocation\s*\.\s*(?:assign|replace)\s*\(/, 'location.href=a'],
  ['submit', /\.(?:submit|requestSubmit)\s*\(/, 'f.submit()'],
  ['import()', /(?:^|[^.\w$])import\s*\(/, ';import(a)'],
  ['importScripts', /\bimportScripts\b/, 'importScripts(a)'],
  ['serviceWorker', /\bserviceWorker\b/, 'navigator.serviceWorker'],
  // Writing HTML, or code.
  // With its dot: Svelte also holds the bare name, in the list of what it must never write.
  ['innerHTML, outerHTML', /\.(?:innerHTML|outerHTML)\b/, 'e.innerHTML=t'],
  ['insertAdjacentHTML', /\binsertAdjacentHTML\b/, 'e.insertAdjacentHTML(a,b)'],
  ['document.write', /\bdocument\s*\.\s*write(?:ln)?\b/, 'document.write(a)'],
  ['createContextualFragment', /\bcreateContextualFragment\b/, 'r.createContextualFragment(a)'],
  ['DOMParser', /\bDOMParser\b/, 'new DOMParser'],
  ['setHTML, parseHTML', /\b(?:set|parse)HTML(?:Unsafe)?\b/, 'e.setHTMLUnsafe(a)'],
  ['srcdoc', /\bsrcdoc\b/, 'f.srcdoc=a'],
  ['eval, new Function', /\beval\b|\bnew Function\b/, 'eval(a)'],
  ['WebAssembly', /\bWebAssembly\b/, 'WebAssembly.compile(a)'],
  // Keeping something. The ticket that saves the last scan takes its own out of this list.
  ['cookie', /\bcookie\b/, 'document.cookie'],
  ['localStorage', /\blocalStorage\b/, 'localStorage.a'],
  ['sessionStorage', /\bsessionStorage\b/, 'sessionStorage.a'],
  ['indexedDB', /\bindexedDB\b/, 'indexedDB.open(a)'],
  ['caches', /\bcaches\b/, 'caches.open(a)'],
];

test.for(FORBIDDEN)('the rule on %s catches its sample', ([, pattern, sample]) => {
  expect(sample).toMatch(pattern);
});

test.for(['page', 'reader'] as const)('the script of the built file holds none of them: %s', (name) => {
  expect(FORBIDDEN.filter(([, pattern]) => pattern.test(scripts[name])).map(([forbidden]) => forbidden)).toEqual([]);
});
