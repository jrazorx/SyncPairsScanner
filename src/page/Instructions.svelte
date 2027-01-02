<script lang="ts">
  // How to take the screenshots: the five steps, with the path to each tab in the words of the player's game. They fold by
  // themselves once, when the first screenshot is read.
  import { GAME_LANGUAGES } from './game-language.ts';
  import { state } from './scan.svelte.ts';
  import { texts } from './texts.ts';

  const words = texts.instructions;
  const read = $derived(state.scan.screenshots.length > 0);
  const game = $derived(GAME_LANGUAGES[state.gameLanguage]);
</script>

{#snippet path(tab: string)}
  <p lang={state.gameLanguage}>
    {#each game.way as place}<span>{place} <i aria-hidden="true">&gt;</i></span>{' '}{/each}<strong>{tab}</strong>
  </p>
{/snippet}

<details open={!read}>
  <summary>{words.title}</summary>
  <label>
    {words.language}
    <select bind:value={state.gameLanguage}>
      {#each Object.entries(GAME_LANGUAGES) as [code, { name }]}<option value={code} lang={code}>{name}</option>{/each}
    </select>
  </label>
  <ol>
    <li>{words.open} {@render path(game.exRole)}</li>
    <li>{words.repeat}</li>
    <li>{words.untilTheEnd}</li>
    <li>{words.whole}</li>
    <li><strong>{words.optional}</strong> {words.sameThere} {@render path(game.syncGrid)}</li>
  </ol>
</details>
