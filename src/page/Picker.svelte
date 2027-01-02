<script lang="ts">
  // The browser's own picker of files. It covers the page while the pictures load, and may close without giving any.
  import { state } from './scan.svelte.ts';

  let input: HTMLInputElement;

  export function open() {
    state.picker = 'open';
    input.click();
  }

  function picked() {
    const files = [...input.files!];
    input.value = ''; // the same file can then be picked again
    if (files.length) state.add(files);
    else state.picker = 'empty';
  }

  /** Before iOS 16.4 and Chrome 113, nothing says that the picker has closed. But whoever touches the page has left it. */
  function back() {
    if (state.picker === 'open') state.picker = 'empty';
  }
</script>

<svelte:window onpointerdown={back} onkeydown={back} />
<input bind:this={input} type="file" accept="image/*" multiple hidden onchange={picked} oncancel={back} />
