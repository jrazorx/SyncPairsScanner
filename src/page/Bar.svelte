<script lang="ts">
  // The bar at the bottom, which always holds the next useful action, and above it what the player must see at once.
  import { nextAction, type Action } from './next-action.ts';
  import { state } from './scan.svelte.ts';

  const { taps }: { taps: Record<NonNullable<Action['tap']>, () => void> } = $props();
  const action = $derived(nextAction(state));
</script>

<div class={action && 'bar'}>
  <!-- Always there: a screen reader says what comes into an element that it already knows. -->
  <div role="status">{#if action?.note}<p class="note">{action.note}</p>{/if}</div>
  {#if action?.tap}
    <button type="button" onclick={taps[action.tap]}>{action.text}</button>
  {:else if action}
    <label>{action.text}<progress value={action.share}></progress></label>
  {/if}
</div>

<style>
  .bar {
    order: 1; /* after the bottom of the page, which comes later in the file */
    position: sticky;
    bottom: 0;
    padding: 10px var(--side) 13px;
    border-top: 2px solid var(--line);
    background: var(--ground);
  }

  .note {
    margin-bottom: 10px;
  }

  /* As high as the button, so that nothing moves when one takes the place of the other. */
  button,
  label {
    width: 100%;
    min-height: 54px;
    font-size: 17px;
  }

  button {
    background: var(--fill);
    color: #fff;
    box-shadow: 0 3px 0 var(--fill-low);
  }

  button:active {
    box-shadow: 0 1px 0 var(--fill-low);
  }

  label {
    display: grid;
    align-content: center;
    gap: 6px;
    font-weight: 800;
    text-align: center;
  }

  progress {
    width: 100%;
    height: 10px;
    overflow: hidden;
    border: 0;
    border-radius: 9px;
    background: var(--line);
    appearance: none;
  }

  progress::-webkit-progress-bar {
    background: var(--line);
  }

  progress::-webkit-progress-value {
    background: var(--star);
    transition: width 0.2s;
  }

  progress::-moz-progress-bar {
    background: var(--star);
  }
</style>
