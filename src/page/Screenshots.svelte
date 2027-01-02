<script lang="ts">
  // The first block: the button that picks the screenshots, and what each one shows.
  import Instructions from './Instructions.svelte';
  import { state } from './scan.svelte.ts';
  import { texts } from './texts.ts';

  const { choose }: { choose: () => void } = $props();
  const words = texts.screenshots;
  const screenshots = $derived(state.scan.screenshots);
</script>

{#snippet setAside()}
  {#each state.scan.setAside as { id, file, reason } (id)}
    <p>{words.setAside[reason](file)}</p>
  {/each}
{/snippet}

<section>
  <h2>{words.title}</h2>
  <button type="button" onclick={choose}>{screenshots.length ? words.add : words.choose}</button>
  <!-- As long as the instructions are open, what stands below them is far out of sight. -->
  {#if !screenshots.length}{@render setAside()}{/if}
  <Instructions />
  {#if screenshots.length}{@render setAside()}{/if}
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

<style>
  ul {
    display: grid;
    gap: 12px;
  }

  li {
    display: grid;
    gap: 6px;
    padding: 12px 14px 14px;
    border-radius: 16px;
    background: var(--panel);
  }

  h3,
  p {
    overflow-wrap: anywhere; /* the name of a file may be long, without any space */
  }

  li p {
    color: var(--soft);
  }

  img {
    display: block;
    max-width: 100%;
    border-radius: 12px;
  }
</style>
