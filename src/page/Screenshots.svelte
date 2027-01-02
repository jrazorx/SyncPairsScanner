<script lang="ts">
  // The first block: the button that picks the screenshots, and what each one shows.
  import { state } from './scan.svelte.ts';
  import { texts } from './texts.ts';

  const { choose }: { choose: () => void } = $props();
  const words = texts.screenshots;
  const screenshots = $derived(state.scan.screenshots);
</script>

<section>
  <h2>{words.title}</h2>
  <button type="button" onclick={choose}>{screenshots.length ? words.add : words.choose}</button>
  {#each state.scan.setAside as { file, reason }}
    <p>{words.setAside[reason](file)}</p>
  {/each}
  <ul>
    {#each screenshots as { id, file, reading } (id)}
      <li>
        <h3>{file}</h3>
        <p>{words.tiles(reading.tiles.length)}</p>
        {#if state.strips[id]}<img src={state.strips[id]} alt={words.strip(file)} />{/if}
      </li>
    {/each}
  </ul>
</section>
