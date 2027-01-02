<script lang="ts">
  // How to take the screenshots: the five steps, with the path to each tab in the words of the player's game. They fold by
  // themselves once, when the first screenshot is read. The sketches are drawn here, for the scanner.
  import { GAME_LANGUAGES } from './game-language.ts';
  import { state } from './scan.svelte.ts';
  import { texts } from './texts.ts';

  const words = texts.instructions;
  const read = $derived(state.scan.screenshots.length > 0);
  const game = $derived(GAME_LANGUAGES[state.gameLanguage]);
</script>

{#snippet path(tab: string, mark: 'main' | 'optional')}
  <p class="path" lang={state.gameLanguage}>
    {#each game.way as place}<span>{place} <i aria-hidden="true">&gt;</i></span>{' '}{/each}<strong class={mark}>{tab}</strong>
  </p>
{/snippet}

<!-- The lower part of the screen: two rows of tiles, then the tabs. -->
{#snippet tabs()}
  <div class="sketch tabs" role="img" aria-label={words.tabs(game.exRole, game.syncGrid)}>
    <svg viewBox="0 0 300 200">
      <path class="phone" d="M4 -20V168a28 28 0 0 0 28 28H268a28 28 0 0 0 28 -28V-20" />
      {#each [-28, 29] as y}
        {#each [20, 86.5, 153, 219.5] as x}
          <g transform="translate({x} {y})">
            <rect class="tile" width="60" height="50" rx="10" />
            <circle class="face" cx="30" cy="14" r="8.5" />
            <path class="face" d="M12 37c0 -9 8 -13 18 -13s18 4 18 13z" />
            <path class="foot" d="M0 37h60v3a10 10 0 0 1 -10 10h-40a10 10 0 0 1 -10 -10z" />
          </g>
        {/each}
      {/each}
      <rect class="bar" x="7" y="86" width="286" height="54" />
      {#each [13, 68.5, 124, 179.5] as x}<rect class="tab" {x} y="92" width="52" height="19.5" rx="6" />{/each}
      <rect class="main" x="235" y="92" width="52" height="19.5" rx="6" />
      <rect class="optional" x="14.5" y="116.5" width="62.5" height="16.5" rx="5" />
      {#each [82.5, 152, 221.5] as x}<rect class="tab" {x} y="115" width="65.5" height="19.5" rx="6" />{/each}
    </svg>
    <span class="name main" lang={state.gameLanguage}>{game.exRole}</span>
    <span class="name optional" lang={state.gameLanguage}>{game.syncGrid}</span>
  </div>
{/snippet}

<!-- A whole screen, which scrolls under the tabs. The same four pairs stand out in both of them, by their colour and shapes. -->
{#snippet screen(row: number)}
  <rect class="phone" x="1.75" y="1.75" width="96.5" height="192.5" rx="14" />
  <rect class="bar" x="9.5" y="12" width="81" height="6.5" rx="3" />
  {#each [24, 45, 66, 87, 108, 129] as y}
    {#each [9.5, 30.5, 51.5, 72.5] as x}<rect class="tile" {x} {y} width="18" height="18" rx="4" />{/each}
  {/each}
  <g transform="translate(9.5 {24 + row * 21})">
    <rect class="again" x="-3" y="-2.5" width="87" height="23" rx="6" />
    {#each [0, 21, 42, 63] as x}<rect class="shown" {x} width="18" height="18" rx="4" />{/each}
    <path d="M4.4 9a4.6 4.6 0 1 0 9.2 0a4.6 4.6 0 1 0 -9.2 0zM30 4l5.2 9h-10.4zM47 5h8v8h-8zM72 3.5l5.5 5.5l-5.5 5.5l-5.5 -5.5z" />
  </g>
  <rect class="under" x="3.5" y="138" width="93" height="32" />
  <rect class="bar" x="3.5" y="140" width="93" height="30" />
  {#each [7, 24.4, 41.8, 59.2, 76.6] as x}<rect class="tab" {x} y="143.5" width="15.4" height="10.2" rx="2.5" />{/each}
  {#each [7, 28.8, 50.6, 72.4] as x}<rect class="tab" {x} y="156.3" width="19.6" height="10.2" rx="2.5" />{/each}
  <rect class="tile" x="37" y="183" width="26" height="3" rx="1.5" />
{/snippet}

{#snippet overlap()}
  <div class="sketch overlap" role="img" aria-label={words.overlap}>
    <p>{#each words.twoScreenshots as screenshot}<span>{screenshot}</span>{/each}</p>
    <svg viewBox="0 0 256 196">
      {@render screen(4)}
      <g transform="translate(156)">{@render screen(0)}</g>
      <path class="arrow" d="M98 117C134 117 112 33 147 33" />
      <path class="head" d="M144 26.5l10 6.5l-10 6.5z" />
    </svg>
  </div>
{/snippet}

<details open={!read}>
  <summary>{words.title}</summary>
  <label>
    {words.language}
    <span class="choice">
      <select bind:value={state.gameLanguage}>
        {#each Object.entries(GAME_LANGUAGES) as [code, { name }]}<option value={code} lang={code}>{name}</option>{/each}
      </select>
    </span>
  </label>
  <ol>
    <li><div class="told">{words.open} {@render path(game.exRole, 'main')}</div>{@render tabs()}</li>
    <li><div class="told">{words.repeat}</div>{@render overlap()}</li>
    <li>{words.untilTheEnd}</li>
    <li>{words.whole}</li>
    <li><strong>{words.optional}</strong> {words.sameThere} {@render path(game.syncGrid, 'optional')}</li>
  </ol>
  <p>{words.iPhone}</p>
</details>

<style>
  details {
    --pale: light-dark(#fff6d3, #57502c);
    padding: 0 14px;
    border-radius: 16px;
    background: var(--panel);
  }

  details[open] {
    padding-bottom: 16px;
  }

  summary {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 48px;
    border-radius: 14px;
    font-weight: 800;
    list-style: none;
    cursor: pointer;
  }

  summary::-webkit-details-marker {
    display: none;
  }

  /* The same arrow for what opens: it points down, and up once it is open. */
  summary::after,
  .choice::after {
    content: '';
    width: 10px;
    height: 10px;
    border: solid var(--teal);
    border-width: 0 3px 3px 0;
    transform: translateY(-3px) rotate(45deg);
  }

  summary::after {
    margin-right: 4px;
  }

  [open] > summary::after {
    transform: translateY(3px) rotate(-135deg);
  }

  label {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px;
    font-weight: 700;
  }

  .choice {
    display: flex;
    align-items: center;
  }

  .choice::after {
    margin-left: -24px;
    pointer-events: none;
  }

  select {
    min-height: 44px;
    padding: 6px 38px 6px 12px;
    border: 2px solid var(--line);
    border-radius: 12px;
    background: var(--ground);
    color: inherit;
    font: inherit;
    appearance: none;
  }

  ol {
    display: grid;
    gap: 16px;
    margin: 14px 0 16px;
    padding-left: 24px;
  }

  li::marker {
    color: var(--teal);
    font-weight: 800;
  }

  strong {
    font-weight: 800;
  }

  /* The same two marks in the paths and in the sketch: yellow for the tab to open, pale for the optional one. */
  .main {
    background: var(--star);
    color: #0f2a30;
    fill: var(--star);
  }

  .optional {
    background: var(--pale);
    box-shadow: inset 0 0 0 2px var(--star);
    fill: var(--pale);
    stroke: var(--star);
    stroke-width: 3;
  }

  .path {
    width: fit-content;
    margin-top: 8px;
    padding: 7px 11px;
    border-radius: 11px;
    background: var(--ground);
    font-weight: 700;
    line-height: 1.7;
  }

  /* A name goes to the next line whole, and breaks only where it is longer than the line. */
  .path span,
  .path strong {
    display: inline-block;
    max-width: 100%;
    overflow-wrap: anywhere;
  }

  .path strong {
    padding: 1px 8px;
    border-radius: 7px;
  }

  i {
    color: var(--soft);
    font-style: normal;
    font-weight: 500;
  }

  .sketch {
    position: relative;
    isolation: isolate; /* what is on top in a sketch is not on top of the bar */
    max-width: 300px;
    margin-top: 14px;
  }

  /* With enough room, a sketch stands beside its step. */
  @media (min-width: 640px) {
    .told,
    .sketch {
      display: inline-block;
      width: 276px;
      margin-top: 0;
      vertical-align: top;
    }

    .told {
      width: calc(100% - 298px);
      margin-right: 20px;
    }
  }

  svg {
    display: block;
    width: 100%;
  }

  /* The rest of the screen is above. */
  .tabs::before {
    content: '';
    position: absolute;
    inset: 0 0 auto;
    height: 34%;
    background: linear-gradient(var(--panel), transparent);
  }

  .phone {
    fill: var(--ground);
    stroke: var(--soft);
    stroke-width: 6;
  }

  .overlap .phone {
    stroke-width: 3.5;
  }

  .under {
    fill: var(--ground);
  }

  .tile {
    fill: var(--line);
  }

  .face,
  .foot {
    fill: var(--soft);
    fill-opacity: 0.3;
  }

  .foot {
    fill-opacity: 0.45;
  }

  .bar {
    fill: var(--fill);
  }

  .tab {
    fill: #fff;
    fill-opacity: 0.42;
  }

  /* The eye goes to the row, not to the tabs. */
  .overlap .bar {
    fill-opacity: 0.45;
  }

  .again {
    fill: var(--star);
    stroke: var(--ink);
    stroke-width: 1.5;
  }

  .shown {
    fill: #fff;
  }

  .again ~ path {
    fill: #0f2a30;
  }

  .arrow {
    fill: none;
    stroke: var(--ink);
    stroke-width: 2.5;
    stroke-linecap: round;
  }

  .head {
    fill: var(--ink);
    stroke: var(--ink);
    stroke-width: 1.5;
    stroke-linejoin: round;
  }

  .overlap p {
    display: flex;
    justify-content: space-between;
    margin-bottom: 4px;
    color: var(--soft);
    font-size: 13px;
    font-weight: 700;
    line-height: 1.3;
  }

  .overlap span {
    width: 39%;
    text-align: center;
  }

  /* The name of a tab, in a bubble whose point shows the tab. */
  .name {
    position: absolute;
    z-index: 1;
    padding: 1px 10px;
    border-radius: 9px;
    font-size: 15px;
    font-weight: 800;
    line-height: 1.6;
    white-space: nowrap;
  }

  .name::after {
    content: '';
    position: absolute;
    z-index: -1;
    width: 11px;
    height: 11px;
    transform: rotate(45deg);
  }

  .name.main {
    right: 5%;
    bottom: 58.5%;
  }

  .name.main::after {
    right: 20px;
    bottom: -5px;
    background: inherit;
  }

  .name.optional {
    left: 7%;
    top: 74%;
  }

  .name.optional::after {
    left: 15px;
    top: -4.5px;
    border: solid var(--star);
    border-width: 2px 0 0 2px;
    background: linear-gradient(135deg, var(--pale) 55%, transparent 55%);
  }
</style>
