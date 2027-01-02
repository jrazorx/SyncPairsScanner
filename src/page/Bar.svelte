<script lang="ts">
  // The bar at the bottom, which always holds the next useful action.
  import { nextAction, type Action } from './next-action.ts';
  import { state } from './scan.svelte.ts';

  const { taps }: { taps: Record<NonNullable<Action['tap']>, () => void> } = $props();
  const action = $derived(nextAction(state));
</script>

{#if action}
  <div>
    {#if action.tap}
      <button type="button" onclick={taps[action.tap]}>{action.text}</button>
    {:else if action.share === undefined}
      <p>{action.text}</p>
    {:else}
      <label>{action.text}<progress value={action.share}></progress></label>
    {/if}
  </div>
{/if}

<style>
  div {
    position: sticky;
    bottom: 0;
    padding: 10px var(--side) 13px;
    border-top: 2px solid var(--line);
    background: var(--ground);
  }

  button {
    width: 100%;
    min-height: 54px;
    background: var(--fill);
    color: #fff;
    box-shadow: 0 3px 0 var(--fill-low);
    font-size: 17px;
  }

  button:active {
    box-shadow: 0 1px 0 var(--fill-low);
  }
</style>
