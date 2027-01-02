<script lang="ts">
  // The page: its blocks from top to bottom, then the bar.
  import Bar from './Bar.svelte';
  import Picker from './Picker.svelte';
  import Screenshots from './Screenshots.svelte';

  let picker: Picker;
  const choose = () => picker.open();
</script>

<Picker bind:this={picker} />
<main>
  <Screenshots {choose} />
</main>
<Bar taps={{ choose }} />
