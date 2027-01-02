// The file that goes online, cut into its blocks. Run `npm run build` first.
import { readFileSync } from 'node:fs';

export const html = readFileSync(new URL('../../dist/index.html', import.meta.url), 'utf8');

const BLOCK = /<(style|script)([^>]*)>([\s\S]*?)<\/\1>/g;
/** Every `<style>` and `<script>`, in the order of the file: its attributes, and what it holds. */
export const blocks = [...html.matchAll(BLOCK)]
  .map(([, tag, attributes, text]) => ({ tag: `${tag}${attributes}`, text }));

/** The HTML without them: what shows before any script. */
export const markup = html.replace(BLOCK, '');

const textOf = (tag: string) => blocks.find((block) => block.tag === tag)!.text;
export const style = textOf('style');
/** The two scripts: the page's own, and the one that runs in a Worker. */
export const scripts = { page: textOf('script'), reader: textOf('script type="text/plain" id="reader"') };
