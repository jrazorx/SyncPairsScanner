// PROTOTYPE, variant A: one page. Everything is on it from the start, in the order it happens, and fills in as
// the player gives things. Nothing opens over the page. The bar at the bottom always holds the next useful action.
(() => {
  const { html, useState, useRef, useEffect, copy, Tile, Icon, Proof, Sketch, Path, Language, Values, Finder, Others, match, Bits, optionName, valueName, origin, question, Notice, TRACKER, plural, say, known } = Parts;

  const Source = ({ scan, tab, title, what }) => {
    const { s, v, act, sc } = scan, busy = s.busy?.tab === tab || (tab === 'ex' && s.busy?.tab === 'more');
    const done = s.given[tab], paused = s.resume?.tab === tab && s.resume;
    return html`<div class=${`a-source ${done ? 'done' : ''}`}>
      <div><b>${title}</b><small>${busy ? s.busy.step === 'waiting' ? 'Waiting for your pictures' : `Reading ${s.busy.n} of ${s.busy.of}` : paused ? `${paused.n} of ${paused.of} read. Choose the same ones again` : done ? tab === 'ex' ? v.counted ? `${v.seen} of ${v.counted} pairs read` : `${v.seen} pairs read` : 'Every energy cap read' : what}</small></div>
      <button type="button" class=${done || tab === 'grid' ? 'btn second' : 'btn'} disabled=${!!s.busy} onClick=${() => act.give(tab)}>${done ? 'Add more' : 'Choose'}</button>
      ${busy && html`<progress max=${s.busy.of} value=${s.busy.step === 'waiting' ? undefined : s.busy.n}></progress><p>${s.busy.step === 'waiting' ? 'On an iPhone this can take up to a minute. Nothing arrives? Choose them again.' : 'Keep this page open, it takes about ten seconds.'}</p>`}
    </div>`;
  };

  const Check = ({ scan, check }) => {
    const { v, s, act } = scan, tile = v.tiles[check.i], [other, setOther] = useState(false), answer = s.answers[check.id];
    const old = v.base?.get(tile.shown.key);
    const edited = s.edits[check.i], fixing = other && check.field !== 'pair';
    if ((answer !== undefined || edited) && !fixing) return html`<li class="a-check settled"><${Tile} t=${{ ...tile, pair: tile.shown, tab: 'ex', cap: 60 }} size="44" /><span><b>${answer === 'unlisted' ? 'Not on SyncPairsTracker yet' : tile.pair?.name ?? tile.shown.name}</b><small>${edited?.gone ? 'Removed from your box' : answer === 'unlisted' ? 'It goes on your follow-up list.' : check.field === 'pair' || edited ? say({ ...tile, cap: tile.cap || 60 }) : `${{ cap: 'Energy cap', level: 'Move level', both: 'Move level and energy cap' }[check.field]}: ${valueName(check, answer)}`}</small></span><button type="button" class="link" onClick=${() => act.forget(check)}>Change</button></li>`;
    const say2 = (key) => { const b = v.base?.get(key); return b ? `In your old save: ${say(b)}` : v.base ? 'Not in your old save' : ''; };
    return html`<li class="a-check">
      <${Proof} tile=${tile} check=${check} size=${96} />
      <div class="ask"><h3>${question(check)}</h3><p>${check.field === 'pair' ? '' : html`<b>${tile.pair.name}.</b> `}${check.why}</p></div>
      ${check.field === 'pair'
        ? html`<div class="a-options">${check.options.map((key) => html`<button type="button" onClick=${() => act.answer(check, key)}><${Icon} pair=${known(key)} /><span><b>${optionName(check, key)}</b><small>${say2(key)}</small></span></button>`)}
            ${check.kind !== 'twin' && html`<button type="button" class="plain" aria-expanded=${other} onClick=${() => setOther(!other)}>Another pair</button>${other && html`<${Finder} id=${`a-find-${check.i}`} onPick=${(p) => act.answer(check, p.key)} />`}
            <button type="button" class="plain" onClick=${() => act.answer(check, 'unlisted')}>It is not on SyncPairsTracker yet</button>`}</div>`
        : html`<div class="a-values">${check.options.map((n) => html`<button type="button" onClick=${() => act.answer(check, n)}><b>${valueName(check, n)}</b><small>${origin(check, n, old)}</small></button>`)}</div>
          ${other ? html`<${Values} pair=${tile.pair} v=${{ ...tile, cap: tile.cap ?? 60 }} onChange=${(c) => act.edit(check.i, { v: c })} /><button type="button" class="btn" onClick=${() => { if (!edited) act.edit(check.i, { v: {} }); setOther(false); }}>Done</button>` : html`<button type="button" class="link" onClick=${() => setOther(true)}>Something else</button>`}`}
    </li>`;
  };

  const Checks = ({ scan }) => {
    const { v, act } = scan, [all, setAll] = useState(false);
    if (!v.checks.length) return html`<p class="ok">Every reading is clear.</p>`;
    const many = v.open.filter((c) => c.kind === 'cap' || c.kind === 'level'), bulk = v.checks.length > 8;
    const shown = bulk && !all ? v.checks.filter((c) => c.kind !== 'cap').concat(v.checks.filter((c) => c.kind === 'cap').slice(0, 3)) : v.checks;
    return html`${bulk && many.length > 0 && html`<div class="a-bulk"><p><b>${plural(many.length, 'value is', 'values are')} hard to read,</b> because the pictures were compressed. Do you still have the original screenshots? Choose them instead. If not, what was read is nearly always right.</p><button type="button" class="btn second" onClick=${() => act.accept(many)}>Use what was read for all ${many.length}</button></div>`}
      <ul class="a-checks">${shown.map((c) => html`<${Check} key=${c.id} scan=${scan} check=${c} />`)}</ul>
      ${shown.length < v.checks.length && html`<button type="button" class="link" onClick=${() => setAll(true)}>Show the ${v.checks.length - shown.length} others</button>`}`;
  };

  const Drops = ({ scan }) => {
    const { v, act } = scan, [all, setAll] = useState(false), many = v.down.length > 12;
    if (!v.down.length) return html`<p class="ok">Nothing went down.</p>`;
    return html`<p>In the game, nothing ever goes down. Either a tile was misread, or your old save was ahead.</p>
      ${many && html`<div class="a-bulk drop"><p><b>That is a lot.</b> The screenshots are probably older than your save, or come from another player.</p><button type="button" class="btn second" onClick=${() => act.undoAll(true)}>Keep my old save for all ${v.down.length}</button></div>`}
      <ul class="a-drops">${(many && !all ? v.down.slice(0, 4) : v.down).map((d) => html`<li key=${d.key}><b>${d.pair.name}</b><div class="switch" role="group" aria-label=${d.pair.name}>
        <button type="button" aria-pressed=${!d.undone} onClick=${() => act.undo(d.key, false)}><small>Screenshot</small>${d.gone ? 'Not in the box' : html`<${Bits} v=${d.after} hot=${d.lost} tone="bad" />`}</button>
        <button type="button" aria-pressed=${d.undone} onClick=${() => act.undo(d.key, true)}><small>Old save</small><${Bits} v=${d.before} hot=${d.gone ? [] : d.lost} tone="was" /></button></div></li>`)}</ul>
      ${many && !all && html`<button type="button" class="link" onClick=${() => setAll(true)}>Show the ${v.down.length - 4} others</button>`}`;
  };

  const Row = ({ scan, t }) => {
    const [open, setOpen] = useState(!!t.added), { act } = scan, v = { ...t, cap: scan.v.entries.get(t.pair.key)?.cap ?? 60 };
    return html`<li class=${open ? 'open' : ''}><button type="button" aria-expanded=${open} onClick=${() => setOpen(!open)}><${Tile} t=${{ ...t, pair: t.shown, tab: 'ex', cap: 60 }} size="44" /><span>${t.pair.name}</span><small>${say(v)}</small></button>
      ${open && html`<${Values} pair=${t.pair} v=${v} onChange=${(c) => act.edit(t.i, { v: c })} /><button type="button" class="link bad" onClick=${() => act.edit(t.i, { gone: true })}>Remove it from my box</button>`}</li>`;
  };
  const Everyone = ({ scan }) => {
    const [q, setQ] = useState(''), { v, act } = scan, mine = v.tiles.filter((t) => t.pair && !t.hole && !t.gone);
    const hits = mine.filter((t) => match(t.pair, q));
    return html`<div class="finder"><label for="a-all">Find a pair to correct it, or to add it</label><input id="a-all" type="search" value=${q} onInput=${(e) => setQ(e.target.value)} /></div>
      <ul class="a-rows">${hits.slice(0, 8).map((t) => html`<${Row} key=${t.i} scan=${scan} t=${t} />`)}</ul>${hits.length > 8 && html`<p class="soft">${hits.length - 8} more. Type a name to find one.</p>`}
      <${Others} v=${v} q=${q} found=${hits.length} onAdd=${(p) => { act.add(p); setQ(p.name); }} />`;
  };

  const Changes = ({ title, lines }) => lines.length > 0 && html`<details class="a-fold"><summary>${title}</summary><ul class="a-lines">${lines.map((l) => html`<li>${l.pair.name} ${l.before && html`<${Bits} v=${l.before} /> → `}<${Bits} v=${l.after} hot=${l.won || []} tone="good" /></li>`)}</ul></details>`;

  // Variant D uses the same pieces
  window.PageParts = { Source, Checks, Drops };

  Variants.A = ({ scan }) => {
    const { sc, s, v, act } = scan, top = useRef(), [warn, setWarn] = useState(false), given = s.given.ex;
    const go = (id) => top.current.querySelector(`#${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const [code, setCode] = useState(false), was = useRef(given);
    useEffect(() => { if (s.stage === 'save') top.current.querySelector('#a-save').scrollIntoView({ block: 'start' }); }, []);
    // Once the reading is over, go to the first thing that needs the player
    useEffect(() => { if (given && !was.current) setTimeout(() => go(v.missing || sc.noCount ? 'a-shots' : v.open.length ? 'a-check' : 'a-save'), 60); was.current = given; }, [given]);
    const get = () => { if (v.open.length && !warn && !s.copied.save) { setWarn(true); go('a-save'); return; } copy(v.code); act.copied('save'); go('a-save'); };
    return html`<div class="app a"><div class="flow" ref=${top}>
      <header class="hero"><p>SyncPairsScanner</p>${given ? html`<h1>${v.seen} pairs read</h1><p>${[v.up.length && `${v.up.length} went up`, v.fresh.length && `${v.fresh.length} new`, v.lower.length && `${v.lower.length} went down`, v.missing && `${v.missing} missing`, v.open.length ? `${v.open.length} to check` : 'nothing to check'].filter(Boolean).join(', ')}.</p>` : html`<h1>Your box, from screenshots to SyncPairsTracker</h1><p>Free, no account. Your screenshots never leave this device.</p>`}</header>

      ${s.resume?.tab === 'ex' && html`<div class="note"><b>Welcome back.</b> ${s.resume.n} of your ${s.resume.of} screenshots were read before the page closed. Choose the same ones again: nothing counts twice.</div>`}

      <section id="a-shots"><h2>Screenshots</h2>
        <${Source} scan=${scan} tab="ex" title="EX Role tab" what="Needed: stars, move levels, EX Roles" />
        <${Source} scan=${scan} tab="grid" title="Sync Grid tab" what="Optional: adds the energy caps" />
        ${!given && html`<p class="soft">One tab at a time. On an iPhone, tap Done once and wait: nothing moves at first.</p>`}
        ${given && v.missing > 0 && html`<div class="alert"><${Sketch} show="gap" part=${v.around.part} /><div><h3>${v.missing} pairs are missing</h3><p>They come between <b>${v.around.before}</b> and <b>${v.around.after}</b>. One screenshot taken there is enough.</p><button type="button" class="btn" disabled=${!!s.busy} onClick=${() => act.give('more')}>Add a screenshot</button></div></div>`}
        ${given && sc.noCount && html`<div class="alert plain"><div><h3>How many pairs do you have?</h3><p>The number at the top of the list could not be read. It tells whether a screenshot is missing.</p><label class="count" for="a-count">Pairs <input id="a-count" inputmode="numeric" value=${s.count ?? ''} onInput=${(e) => act.put({ count: +e.target.value || null })} />${s.count && html`<span>${s.count === v.seen ? 'All of them were read.' : `${Math.abs(s.count - v.seen)} ${s.count > v.seen ? 'are missing' : 'too many were read'}.`}</span>`}</label></div></div>`}
        ${given && sc.filter && html`<div class="alert plain"><div><h3>A filter was on</h3><p>One screenshot shows a filtered list, so pairs may be missing. Pairs of your old save that were not seen are kept.</p></div></div>`}
        ${given && sc.aside.length > 0 && html`<details class="a-fold"><summary>${plural(sc.aside.length, 'picture was', 'pictures were')} set aside</summary><ul class="a-lines">${sc.aside.map((a) => html`<li><b>${a.name}</b><br />${a.what} ${a.todo}</li>`)}</ul></details>`}
        <details class="a-fold" open=${!given}><summary>How to take them</summary><${Language} scan=${scan} id="a-lang" />
          <ol class="steps"><li><${Sketch} show="tab" /><p>In the game, open <${Path} scan=${scan} />. No filter, and scroll to the very top.</p></li><li><${Sketch} show="overlap" /><p>Take a screenshot, scroll a little less than one screen, and repeat down to the last pair. The last whole row must show again at the top.</p></li><li><p>Until you are done, do not upgrade a pair, get a new one or change the sort. Do not crop the pictures.</p></li><li><p>For the energy caps, do the same in <${Path} scan=${scan} grid />.</p></li></ol></details>
      </section>

      <section><h2>Your current tracker save</h2>
        ${s.given.base ? html`<p class="ok">${v.base.size} pairs. Hearts and outfits are kept, and you see what changed. <button type="button" class="link" onClick=${act.unpaste}>Remove</button></p>`
          : html`<p>Optional. Already on SyncPairsTracker? Paste your code: you see what changed, and keep what screenshots do not show, such as hearts.</p><textarea id="a-paste" rows="2" placeholder='{"001|0025":"4|6|0|000|1|5", …' onFocus=${act.paste}></textarea><p class="soft">There: clear the search and the filters, then Options › Backup › Export code.</p>`}
      </section>

      ${given && html`
        <section id="a-check"><h2>To check ${v.open.length > 0 && html`<span class="count ask">${v.open.length}</span>`}</h2><${Checks} scan=${scan} /></section>
        ${v.base && html`<section id="a-down"><h2>Went down ${v.lower.length > 0 && html`<span class="count drop">${v.lower.length}</span>`}</h2><${Drops} scan=${scan} /></section>`}
        <section><h2>Everything else</h2>
          <${Changes} title=${plural(v.up.length, 'pair went up', 'pairs went up')} lines=${v.up} /><${Changes} title=${plural(v.fresh.length, 'new pair')} lines=${v.fresh} />
          ${v.kept.length > 0 && html`<p class="soft">${plural(v.kept.length, 'pair of your old save was', 'pairs of your old save were')} on no screenshot. ${v.kept.length === 1 ? 'It is' : 'They are'} kept unchanged.</p>`}
          <details class="a-fold"><summary>See or correct any of the ${v.seen} pairs</summary><${Everyone} scan=${scan} /></details>
          ${!v.base && html`<label class="pick" for="a-outfit">On the Player's pairs, I am <select id="a-outfit" value=${s.outfit} onChange=${(e) => act.put({ outfit: e.target.value })}><option value="Scottie">Scottie</option><option value="Bettie">Bettie</option></select></label>`}
        </section>`}

      <section id="a-save" class=${given ? 'ready' : 'later'}><h2>Your new tracker save</h2>
        ${!given ? html`<p>It appears here once your screenshots are read.</p>` : html`
          ${v.open.length > 0 && html`<p class="note"><b>${plural(v.open.length, 'reading was', 'readings were')} not checked.</b> What was read is used, and your follow-up list says so.</p>`}
          ${v.missing > 0 && html`<p class="note"><b>${v.missing} pairs are missing.</b> ${v.base ? 'Those of your old save are kept as they were.' : 'The import removes from SyncPairsTracker every pair that is not in this save.'}</p>`}
          <p>${v.total} pairs. Importing it <b>replaces everything</b> on SyncPairsTracker, and cannot be undone.</p>
          <div class="pair"><button type="button" class="btn big" onClick=${() => { copy(v.code); act.copied('save'); }}>${s.copied.save ? 'Copied' : 'Copy tracker save'}</button>${v.base && html`<button type="button" class="btn second" onClick=${() => act.copied('old')}>${s.copied.old ? 'Old save copied' : 'Copy my old save, just in case'}</button>`}</div>
          <p>Then, on <a href=${TRACKER} target="_blank" rel="noopener">SyncPairsTracker</a>: Options › Backup, paste it, and tap <b>Import code</b>.</p>
          <p class="soft"><button type="button" class="link" data-fake="Downloads a .json file. The prototype does not.">Download it</button> <button type="button" class="link" data-fake="Opens the phone's share sheet with a .txt file. The prototype does not.">Share it as a .txt</button> <button type="button" class="link" aria-expanded=${code} onClick=${() => setCode(!code)}>Show the text</button></p>
          ${code && html`<textarea readonly rows="4">MADE UP, DO NOT IMPORT: ${v.code}</textarea>`}`}
      </section>
      ${given && v.follow > 0 && html`<section id="a-list" class="list"><h2>Your follow-up list <span class="count">${v.list.length || v.notes.length}</span></h2><p>What the tracker save could not hold. Keep it in your notes: this page will not remember it.</p><pre>${v.text}</pre><div class="pair"><button type="button" class="btn" onClick=${() => { copy(v.text); act.copied('list'); }}>${s.copied.list ? 'Copied' : 'Copy the list'}</button><button type="button" class="btn second" data-fake="Opens the phone's share sheet with the list. The prototype does not.">Share</button></div></section>`}
      <${Notice} />
    </div>
    <div class="bar">${!given ? html`<button type="button" class="btn big" disabled=${!!s.busy} onClick=${() => act.give('ex')}>${s.busy ? s.busy.step === 'waiting' ? 'Waiting for your pictures' : `Reading ${s.busy.n} of ${s.busy.of}` : 'Choose EX Role screenshots'}</button>`
      : html`<div class="jump">${v.open.length > 0 && html`<button type="button" class="chip ask" onClick=${() => go('a-check')}>${v.open.length} to check</button>`}${v.lower.length > 0 && html`<button type="button" class="chip drop" onClick=${() => go('a-down')}>${v.lower.length} down</button>`}</div><button type="button" class="btn big" onClick=${get}>${s.copied.save ? 'Copied' : 'Copy save'}</button>`}</div></div>`;
  };
})();
