<script lang="ts">
  // The bar at the bottom, which always holds the next useful action.
  import { nextAction, type Action } from './next-action.ts';
  import { state } from './scan.svelte.ts';

  const { taps }: { taps: Record<Action['tap'], () => void> } = $props();
  const action = $derived(nextAction(state.scan));
</script>

{#if action}
  <div><button type="button" onclick={taps[action.tap]}>{action.text}</button></div>
{/if}
