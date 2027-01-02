<script lang="ts">
  // How to take the screenshots: the five steps, with the path to each tab in the words of the player's game. They fold by
  // themselves once, when the first screenshot is read. The sketches are drawn here, for the scanner; two of them move.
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

<!-- A whole screen, and its list, which is two screens long. One row stands out, by its colour and its shapes. -->
{#snippet screen()}
  <div class="screen">
    <svg viewBox="0 0 100 200">
      <rect class="phone" x="1.75" y="1.75" width="96.5" height="196.5" rx="14" />
      <path class="bar" d="M3.5 20v-4.5a12 12 0 0 1 12 -12h69a12 12 0 0 1 12 12v4.5z" />
      <rect class="tab" x="12" y="9" width="44" height="6" rx="3" />
      <rect class="bar" x="3.5" y="145" width="93" height="31" />
      {#each [7, 24.4, 41.8, 59.2, 76.6] as x}<rect class="tab" {x} y="148.7" width="15.4" height="10.2" rx="2.5" />{/each}
      {#each [7, 28.8, 50.6, 72.4] as x}<rect class="tab" {x} y="162" width="19.6" height="10.2" rx="2.5" />{/each}
      <rect class="tile" x="37" y="186" width="26" height="3" rx="1.5" />
    </svg>
    <div class="list"><div class="moved">
      <svg viewBox="0 0 93 250">
        {#each [5, 27, 49, 71, 93, 137, 159, 181, 203, 225, 247] as y}
          {#each [5, 27, 49, 71] as x}<rect class="tile" {x} {y} width="17" height="17" rx="4" />{/each}
        {/each}
        <g transform="translate(5 115)">
          <rect class="marked" x="-2.5" y="-2.5" width="88" height="22" rx="6" />
          {#each [0, 22, 44, 66] as x}<rect class="shown" {x} width="17" height="17" rx="4" />{/each}
          <path d="M3.5 8.5a5 5 0 1 0 10 0a5 5 0 1 0 -10 0zM30.5 3l5.8 10.2h-11.6zM48 4h9v9h-9zM74.5 2.3l6.2 6.2l-6.2 6.2l-6.2 -6.2z" />
        </g>
      </svg>
    </div></div>
    <div class="flash"></div>
  </div>
{/snippet}

<!-- Two screenshots, and the distance scrolled between them. -->
{#snippet distance(kind: 'good' | 'tooFar')}
  <div class="distance {kind}" role="img" aria-label={words[kind].told}>
    <p>
      <svg class="sign" viewBox="0 0 20 20"><circle cx="10" cy="10" r="10" /><path d={kind === 'good' ? 'M5 10.5l3.5 3.5l6.5 -7.5' : 'M6 6l8 8M14 6l-8 8'} /></svg>
      <strong>{words[kind].title}</strong>
      <span>{words[kind].why}</span>
    </p>
    {#each words.twoScreenshots as screenshot}<span class="taken">{screenshot}</span>{/each}
    {@render screen()}{@render screen()}
  </div>
{/snippet}

{#snippet distances()}
  <div class="sketch"><div class="distances">{@render distance('good')}{@render distance('tooFar')}</div></div>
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
    <li><div class="told">{words.repeat}</div>{@render distances()}</li>
    <li>{words.untilTheEnd}</li>
    <li>{words.whole}</li>
    <li><strong>{words.optional}</strong> {words.sameThere} {@render path(game.syncGrid, 'optional')}</li>
  </ol>
  <p>{words.iPhone}</p>
</details>

<style>
  details {
    --pale: light-dark(#fff6d3, #57502c);
    --good: light-dark(#17753d, #86dfa6);
    --bad: light-dark(#b3261e, #ffa79e);
    --flash: light-dark(#fff, #7f999d);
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
  .screen .bar {
    fill-opacity: 0.45;
  }

  .screen .phone {
    stroke-width: 3.5;
  }

  /* The two screenshots of each case stand next to each other. This is what shows when the player asked for less motion. */
  .distances {
    display: grid;
    gap: 20px 10%;
  }

  .distance {
    display: grid;
    grid-template-rows: 1fr; /* the phones stay level when one caption is longer */
    grid-template-columns: 1fr 1fr;
    column-gap: 10%;
  }

  .distance p {
    grid-column: 1 / -1;
    font-size: 14px;
    line-height: 1.3;
  }

  .distance p span {
    display: block;
  }

  .sign {
    display: inline-block;
    width: 20px;
    vertical-align: -4px;
    fill: var(--good);
  }

  .tooFar .sign {
    fill: var(--bad);
  }

  .sign path {
    fill: none;
    stroke: var(--panel);
    stroke-width: 2.8;
    stroke-linecap: round;
    stroke-linejoin: round;
  }

  .taken {
    justify-self: center;
    margin: 8px 0 5px;
    padding: 1px 9px;
    border-radius: 8px;
    background: var(--fill);
    color: #fff;
    font-size: 13px;
    font-weight: 700;
    line-height: 1.5;
    white-space: nowrap;
  }

  .screen {
    position: relative;
  }

  .list {
    position: absolute;
    inset: 10% 3.5% 27.5%;
    overflow: hidden;
  }

  /* The list moves up by the height of this box: a little less than one screen, or one screen, which is too far. */
  .moved {
    height: 88%;
  }

  .tooFar .moved {
    height: 100%;
  }

  .screen + .screen .moved {
    transform: translateY(-100%);
  }

  .marked {
    fill: var(--star);
    stroke: var(--ink);
    stroke-width: 1.5;
  }

  .shown {
    fill: #fff;
  }

  .marked ~ path {
    fill: #0f2a30;
  }

  .flash {
    position: absolute;
    inset: 1.75% 3.5%;
    border-radius: 13%/6.3%;
    background: var(--flash);
    opacity: 0;
  }

  /* Otherwise one phone for each case, which takes screenshot 1, scrolls, then takes screenshot 2. Nothing runs once folded. */
  @media (prefers-reduced-motion: no-preference) {
    .distances {
      grid-template-columns: 1fr 1fr;
    }

    .distance {
      grid-template-columns: 1fr;
    }

    .taken {
      grid-area: 2 / 1;
    }

    .screen + .screen {
      display: none;
    }

    [open] .moved {
      animation: scroll 7.5s ease-in-out infinite;
    }

    [open] .taken {
      animation: first 7.5s step-end infinite; /* each value holds until the next one */
    }

    [open] .taken + .taken {
      animation-name: second;
    }

    [open] .flash {
      animation: flash 7.5s linear infinite;
    }
  }

  @keyframes scroll {
    0% { opacity: 0; transform: translateY(0); }
    4%, 38% { opacity: 1; transform: translateY(0); }
    54%, 96% { opacity: 1; transform: translateY(-100%); }
    100% { opacity: 0; transform: translateY(-100%); }
  }

  @keyframes first {
    0%, 37%, 100% { opacity: 0; }
    7% { opacity: 1; }
  }

  @keyframes second {
    0%, 95%, 100% { opacity: 0; }
    58% { opacity: 1; }
  }

  @keyframes flash {
    0%, 6.9% { opacity: 0; }
    7% { opacity: 0.9; }
    12%, 57.9% { opacity: 0; }
    58% { opacity: 0.9; }
    63%, 100% { opacity: 0; }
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
