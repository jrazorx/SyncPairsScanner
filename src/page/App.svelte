<script lang="ts">
  // The page: its blocks from top to bottom, then the bar.
  import Bar from './Bar.svelte';
  import { state } from './scan.svelte.ts';
  import Screenshots from './Screenshots.svelte';

  let picker: HTMLInputElement;
  const choose = () => picker.click();

  function picked() {
    state.add([...picker.files!]);
    picker.value = ''; // the same file can then be picked again
  }
</script>

<input bind:this={picker} type="file" accept="image/*" multiple hidden onchange={picked} />
<main>
  <Screenshots {choose} />
</main>
<Bar taps={{ choose }} />
