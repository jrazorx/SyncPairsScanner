// Makes dist/index.html, the only file that goes online: what shows first, then the page's own code, the reader, and the
// data last, so that the first words and the button do not wait for the rest. The policy written in it makes the browser
// refuse to send anything, from the page and from its Workers.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build, type Rolldown } from 'vite';

const root = fileURLToPath(new URL('..', import.meta.url));
const read = (path: string) => lines(readFileSync(`${root}/${path}`, 'utf8'));
/** A browser turns every end of line into `\n` before it checks a script against the policy. */
const lines = (text: string) => text.replaceAll('\r\n', '\n').trim();

/** The oldest browsers of the scanner. What is newer in the way a script or a style is written is rewritten for them. */
const TARGET = ['ios15.5', 'chrome111', 'firefox114'];

/** One entry and everything that it imports, as one plain script and one style sheet. */
async function bundle(entry: string, name: string): Promise<{ script: string; style: string }> {
  const results = await build({
    root,
    configFile: false,
    publicDir: false,
    logLevel: 'warn',
    plugins: [svelte()],
    build: {
      target: TARGET,
      write: false,
      lib: { entry, name, formats: ['iife'], fileName: name, cssFileName: name },
    },
  }) as Rolldown.RolldownOutput[];
  const files = results.flatMap(({ output }) => output);
  return {
    script: lines(files.map((file) => (file.type === 'chunk' ? file.code : '')).join('')),
    style: lines(files.map((file) => (file.type === 'asset' && file.fileName.endsWith('.css') ? String(file.source) : '')).join('')),
  };
}

/** A script ends at the first `</script`, and `<!--` followed by `<script` hides that end. */
const inScript = (script: string) => script.replace(/<(?=\/script|script|!--)/gi, '\\x3C');
const inData = (json: string) => json.replaceAll('<', '\\u003c');
/** The policy lets through the script and the styles that give this number, and no others. */
const hash = (text: string) => `'sha256-${createHash('sha256').update(text, 'utf8').digest('base64')}'`;

const page = await bundle('src/page/main.ts', 'page'), reader = await bundle('src/reading/reader.ts', 'reader');
const script = inScript(page.script);

const policy = [
  "default-src 'none'",
  `script-src ${hash(script)}`,
  `style-src ${hash(page.style)}`,
  'worker-src blob:', // the reader, which the page starts from its own text
  'img-src data: blob:', // the icon of the tab, and the pictures that stay on the device
  "connect-src 'none'",
  "base-uri 'none'",
  "form-action 'none'",
  "require-trusted-types-for 'script'",
  'trusted-types reader',
].join('; ');

/** The day of the commit and its short number, so that nobody has a number to raise. */
function version(): string {
  // Only the repository of this very folder: git would also take the one of a folder around it.
  const last = ['--git-dir=.git', 'log', '-1', '--abbrev=7', '--format=version %cs (%h)'];
  try {
    return execFileSync('git', last, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown version'; // without git, or in a copy that it knows nothing of
  }
}

const icon = read('src/page/icon.svg');
const places: Record<string, string> = {
  policy: `<meta http-equiv="Content-Security-Policy" content="${policy}">`,
  style: `<style>${page.style}</style>`,
  icon,
  version: version(),
  'game version': JSON.parse(read('data/pairs.json')).gameVersion,
  page: `<script>${script}</script>`,
  reader: `<script type="text/plain" id="reader">${inScript(reader.script)}</script>`,
  data: `<script type="application/json" id="data">${inData(JSON.stringify({ outline: JSON.parse(read('data/outline.json')) }))}</script>`,
};
let html = read('index.html').replaceAll('src/page/icon.svg', `data:image/svg+xml,${encodeURIComponent(icon)}`);
for (const [place, text] of Object.entries(places)) {
  const mark = `<!-- ${place} -->`;
  if (!html.includes(mark)) throw new Error(`index.html has no place for: ${place}`);
  html = html.replace(mark, () => text);
}

mkdirSync(`${root}/dist`, { recursive: true });
writeFileSync(`${root}/dist/index.html`, `${html}\n`);
console.log(`dist/index.html: ${Math.round(html.length / 1024)} KB`);
