// PROTOTYPE, variant C: the box itself. Same tiles, same order, four per row, as in the game. The page fills it like an
// album: what needs the player is marked on the tile, and a forgotten screenshot is a hole. A tap opens the tile.
(() => {
  const { html, useState, useMemo, useRef, useEffect, useBack, copy, Tile, Icon, Proof, Sketch, Path, Language, Values, Finder, Others, match, Bits, optionName, valueName, origin, question, Notice, TRACKER, plural, say, known } = Parts;
  const MARK = { ask: '?', down: '↓', up: '↑', new: 'new', later: '…' };

  const Sheet = ({ title, close, children, tall }) => html`<div class="c-veil" onClick=${(e) => e.target === e.currentTarget && close()}><div class=${`c-sheet ${tall ? 'tall' : ''}`} role="dialog" aria-label=${title}><div class="c-head"><h2>${title}</h2><button type="button" aria-label="Close" onClick=${close}><svg viewBox="0 0 24 24" width="22" height="22"><path d="M6 6L18 18M18 6L6 18" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" /></svg></button></div><div class="c-body">${children}</div></div></div>`;

  const One = ({ scan, i, close, move, queue }) => {
    const { v, s, act } = scan, tile = v.tiles[i], [other, setOther] = useState(false), [fix, setFix] = useState(false);
    const check = v.checks.find((c) => c.i === i), answer = check && s.answers[check.id], edited = s.edits[i], down = v.down.find((d) => d.tile?.i === i), won = v.up.find((d) => d.tile?.i === i);
    const at = queue.indexOf(i), after = () => { const rest = v.open.filter((c) => c.i !== i); if (rest.length) move(rest[0].i); else close(); }, on = (value) => { act.answer(check, value); setOther(false); after(); };
    const old = v.base?.get(tile.shown.key), hint = (key) => { const b = v.base?.get(key); return b ? `In your old save: ${say(b)}` : v.base ? 'Not in your old save' : ''; };
    const values = tile.pair && { ...tile, cap: v.entries.get(tile.pair.key)?.cap ?? 60, ...(down?.undone ? down.written : {}) };
    return html`<${Sheet} title=${tile.pair ? tile.pair.name : 'Unknown pair'} close=${close}>
      ${check && answer === undefined && !edited && !fix ? html`<${Proof} tile=${tile} check=${check} size=${check.kind === 'combo' ? 100 : 120} /><h3>${question(check)}</h3><p>${check.why}</p>
        ${check.field === 'pair' ? html`<div class="b-pairs">${check.options.map((key) => html`<button type="button" onClick=${() => on(key)}><${Icon} pair=${known(key)} size="52" /><span><b>${optionName(check, key)}</b><small>${hint(key)}</small></span></button>`)}</div>
            ${check.kind !== 'twin' && html`<div class="b-two"><button type="button" class="btn second" onClick=${() => setOther(!other)}>Another pair</button><button type="button" class="btn second" onClick=${() => on('unlisted')}>Not on SyncPairsTracker</button></div>`}${other && html`<${Finder} id="c-find" onPick=${(p) => on(p.key)} />`}`
          : html`<div class="b-values">${check.options.map((n) => html`<button type="button" onClick=${() => on(n)}><b>${valueName(check, n)}</b><small>${origin(check, n, old)}</small></button>`)}</div><button type="button" class="link" onClick=${() => setFix(true)}>Something else</button>`}`
        : html`<div class="c-one"><${Tile} t=${{ ...tile, pair: tile.shown, tab: 'ex', cap: 60 }} size="96" /><div>${down ? html`<p><b>It went down.</b> In the game, nothing ever does.</p>` : won ? html`<p>Before: <${Bits} v=${won.before} /></p><p>Now: <${Bits} v=${won.after} hot=${won.won} tone="good" /></p>` : tile.pair ? html`<p>${say(values)}</p>` : html`<p>It goes on your follow-up list.</p>`}${check && (answer !== undefined || edited) && html`<button type="button" class="link" onClick=${() => { act.forget(check); setFix(false); }}>Ask me again</button>`}</div></div>
          ${down && html`<div class="switch" role="group" aria-label=${tile.pair.name}><button type="button" aria-pressed=${!down.undone} onClick=${() => act.undo(down.key, false)}><small>Screenshot</small><${Bits} v=${down.after} hot=${down.lost} tone="bad" /></button><button type="button" aria-pressed=${down.undone} onClick=${() => act.undo(down.key, true)}><small>Old save</small><${Bits} v=${down.before} hot=${down.lost} tone="was" /></button></div>`}
          ${tile.pair && html`<${Values} pair=${tile.pair} v=${values} onChange=${(c) => act.edit(i, { v: c })} />`}
          <button type="button" class="link" onClick=${() => setOther(!other)}>It is another pair</button>${other && html`<${Finder} id="c-swap" onPick=${(p) => { act.edit(i, { pair: p }); setOther(false); }} />`} <button type="button" class="link bad" onClick=${() => { act.edit(i, { gone: true }); close(); }}>Remove it from my box</button>${fix && html`<button type="button" class="btn" onClick=${() => { if (!edited) act.edit(i, { v: {} }); after(); }}>Done</button>`}`}
      ${queue.length > 1 && at >= 0 && html`<div class="c-step"><button type="button" class="btn second" onClick=${() => move(queue[(at + queue.length - 1) % queue.length])}>Previous</button><span>${at + 1} of ${queue.length}</span><button type="button" class="btn second" onClick=${() => move(queue[(at + 1) % queue.length])}>Next</button></div>`}
    <//>`;
  };

  const Add = ({ scan, close, open }) => {
    const { s, v, act, sc } = scan, [how, setHow] = useState(!s.given.ex && !s.resume), row = (tab, title, what) => html`<div class="c-add"><${Sketch} show=${tab === 'grid' ? 'grid' : 'tab'} /><div><b>${title}</b><p>${what}</p><button type="button" class=${s.given[tab] ? 'btn second' : 'btn'} onClick=${() => { close(); act.give(tab); }}>${s.given[tab] ? 'Add more' : 'Choose screenshots'}</button></div></div>`;
    return html`<${Sheet} title="Add to the box" close=${close} tall>
      ${row('ex', 'EX Role tab', html`<${Path} scan=${scan} /><br />Stars, move levels and EX Roles.`)}${row('grid', 'Sync Grid tab', html`<${Path} scan=${scan} grid /><br />Optional: the energy caps.`)}
      <p class="soft">One tab at a time. On an iPhone, tap Done once and wait: nothing moves at first.</p>
      <h3>Your old tracker save</h3>${s.given.base ? html`<p class="ok">${v.base.size} pairs. <button type="button" class="link" onClick=${act.unpaste}>Remove</button></p>` : html`<p>Optional: shows what changed, and keeps hearts and outfits.</p><textarea id="c-paste" rows="2" placeholder='{"001|0025":"4|6|0|000|1|5", …' onFocus=${act.paste}></textarea><p class="soft">On SyncPairsTracker: clear the search and the filters, then Options › Backup › Export code.</p>`}
      ${s.given.ex && html`<h3>A pair that no screenshot shows</h3><${Finder} id="c-add" among=${PAIRS.filter((p) => !v.entries.has(p.key))} onPick=${(p) => open(act.add(p))} />`}
      <button type="button" class="link" aria-expanded=${how} onClick=${() => setHow(!how)}>How to take the screenshots</button>
      ${how && html`<${Language} scan=${scan} id="c-lang" /><ol class="steps"><li><p>Open <${Path} scan=${scan} />. No filter, and scroll to the very top.</p></li><li><${Sketch} show="overlap" /><p>Take a screenshot, scroll a little less than one screen, and repeat down to the last pair. The last whole row must show again at the top.</p></li><li><p>Until you are done, do not upgrade a pair, get a new one or change the sort. Do not crop the pictures.</p></li></ol>`}<//>`;
  };

  const Out = ({ scan, close, show }) => {
    const { s, v, act } = scan, [code, setCode] = useState(false);
    return html`<${Sheet} title="Your new tracker save" close=${close} tall>
      ${v.open.length > 0 && html`<p class="note"><b>${plural(v.open.length, 'reading was', 'readings were')} not checked.</b> What was read is used. <button type="button" class="link" onClick=${() => show('ask')}>Check now</button></p>`}
      ${v.missing > 0 && html`<p class="note"><b>${v.missing} pairs are missing.</b> ${v.base ? 'Those of your old save are kept as they were.' : 'The import removes them from SyncPairsTracker.'}</p>`}
      ${v.lower.length > 0 && html`<p class="note drop"><b>${plural(v.lower.length, 'pair goes', 'pairs go')} down.</b> <button type="button" class="link" onClick=${() => show('down')}>See</button></p>`}
      ${!v.base && html`<label class="pick" for="c-outfit">On the Player's pairs, I am <select id="c-outfit" value=${s.outfit} onChange=${(e) => act.put({ outfit: e.target.value })}><option value="Scottie">Scottie</option><option value="Bettie">Bettie</option></select></label>`}
      <p>${v.total} pairs. Importing it <b>replaces everything</b> on SyncPairsTracker, and cannot be undone.</p>
      <button type="button" class="btn big" onClick=${() => { copy(v.code); act.copied('save'); }}>${s.copied.save ? 'Copied' : 'Copy tracker save'}</button>
      <p>Then, on <a href=${TRACKER} target="_blank" rel="noopener">SyncPairsTracker</a>: Options › Backup, paste it, and tap <b>Import code</b>.</p>
      <p class="soft">${v.base && html`<button type="button" class="link" onClick=${() => act.copied('old')}>${s.copied.old ? 'Old save copied' : 'Copy my old save, just in case'}</button>`} <button type="button" class="link" data-fake="Downloads a .json file. The prototype does not.">Download it</button> <button type="button" class="link" data-fake="Opens the phone's share sheet with a .txt file. The prototype does not.">Share it as a .txt</button> <button type="button" class="link" onClick=${() => setCode(!code)}>Show the text</button></p>${code && html`<textarea readonly rows="4">MADE UP, DO NOT IMPORT: ${v.code}</textarea>`}
      ${v.follow > 0 && html`<h3>Your follow-up list</h3><p>What the tracker save could not hold. Keep it in your notes: this page will not remember it.</p><pre>${v.text}</pre><div class="pair"><button type="button" class="btn" onClick=${() => { copy(v.text); act.copied('list'); }}>${s.copied.list ? 'Copied' : 'Copy the list'}</button><button type="button" class="btn second" data-fake="Opens the phone's share sheet with the list. The prototype does not.">Share</button></div>`}<${Notice} /><//>`;
  };

  // One slot of the album. Drawn again only when its own tile changes, and without its picture when it is far from the
  // screen: there are hundreds of them, and a phone would take seconds.
  const Slot = ({ t, open, ghost, note, near }) => useMemo(() => (ghost || t.gone ? html`<span class="slot"></span>`
    : html`<button type="button" class=${`slot full ${t.mark || ''}`} aria-label=${`${t.pair ? t.pair.name : 'Unknown pair'}${t.mark ? `, ${t.mark}` : ''}`} onClick=${() => open(t.i)}>${near ? html`<${Tile} t=${{ ...t, pair: t.shown, tab: 'ex', cap: 60, blur: t.ask?.tab === 'ex' ? t.ask.blur : null, over: t.ask?.over }} size="100%" alt="" />` : html`<span class="tile"></span>`}${t.mark && html`<i>${MARK[t.mark]}</i>`}${note && html`<small>${note}</small>`}</button>`), [t.mark, t.stars, t.level, t.ex, t.gone, t.pair, ghost, note, near]);
  const WORD = { level: (x) => `${x}/5`, stars: Scan.starText, ex: (x) => (x ? 'R' : 'no R'), cap: (x) => `${x}` };
  const change = (d, fields) => fields.map((f) => `${WORD[f](d.before[f])} → ${WORD[f](d.after[f])}`).join(', ');

  // `inside`: opened over the page of variant D, { only: the filter to start with, close }
  Variants.C = ({ scan, inside }) => {
    const { sc, s, v, act } = scan, [sheet, setSheet] = useState(!inside && s.stage === 'save' ? { out: true } : null), [only, setOnly] = useState(inside?.only || 'all'), [q, setQ] = useState(null), [top, setTop] = useState(0), box = useRef(), chips = useRef();
    const open = useMemo(() => (i) => setSheet({ i }), []), close = () => setSheet(null);
    useBack(!!sheet, close);
    const groups = [['ask', 'To check', v.open.length], ['down', 'Went down', v.lower.length], ['new', 'New', v.fresh.length], ['up', 'Went up', v.up.length]].filter(([, , n]) => n);
    useEffect(() => { if (only !== 'all' && !groups.some(([g]) => g === only)) setOnly('all'); }, [v]);
    useEffect(() => { const c = chips.current, b = c?.querySelector('[aria-pressed=true]'); if (b) c.scrollLeft += b.getBoundingClientRect().left - c.getBoundingClientRect().left - (c.clientWidth - b.offsetWidth) / 2; }, [only]);
    const lost = v.down.filter((d) => d.gone), filled = s.busy?.tab === 'ex' ? Math.min(412, s.busy.n * 24) : s.resume ? s.resume.n * 24 : 0, many = v.down.length > 12;
    const full = s.given.ex ? null : Scan.view(sc, { ...s, given: { ex: true, grid: false, base: false } }).tiles;
    const shown = (full || v.tiles).filter((t) => (q ? t.pair && match(t.pair, q) : only === 'all' || (only === 'ask' ? t.mark === 'ask' : t.mark === only)));
    const queue = (only === 'all' ? v.open.map((c) => c.i) : shown.map((t) => t.i));
    const vague = v.open.filter((c) => c.kind === 'cap' || c.kind === 'level');
    const show = (g) => { setSheet(null); setOnly(g); setQ(null); setTop(0); box.current.scrollTop = 0; };
    const said = new Map(only === 'down' ? v.down.filter((d) => d.tile).map((d) => [d.tile.i, change(d, d.lost)]) : only === 'up' ? v.up.map((d) => [d.tile.i, change(d, d.won)]) : []);
    const cells = [], across = only !== 'all' || q ? 3 : 4, near = (n) => Math.abs(Math.floor(n / across) - top - 5) < 14;
    const scrolled = (e) => { const row = Math.floor(e.currentTarget.scrollTop / (e.currentTarget.clientWidth / across) / 4) * 4; if (row !== top) setTop(row); };
    for (let n = 0; n < shown.length; n++) {
      const t = shown[n];
      if (t.hole && !full && only === 'all' && !q) { if (!cells.hole) { cells.hole = true; cells.push(html`<div class="c-hole" style="--rows:${Math.ceil(v.missing / 4)}"><${Sketch} show="gap" part=${v.around.part} /><div><b>${v.missing} pairs are missing here</b><p>One screenshot taken at this place is enough.</p><button type="button" class="btn" onClick=${() => act.give('more')}>Add a screenshot</button></div></div>`); } continue; }
      if (!t.hole || full) cells.push(html`<${Slot} key=${t.i} t=${t} open=${open} ghost=${full && (t.hole || n >= filled)} note=${said.get(t.i)} near=${near(n)} />`);
    }
    return html`<div class=${`app c ${inside ? 'inside' : ''}`}><div class="c-top"><div class="c-title">${inside && html`<button type="button" class="round" aria-label="Back to the page" onClick=${inside.close}><svg viewBox="0 0 24 24" width="24" height="24"><path d="M15 5L8 12L15 19" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" /></svg></button>`}<h1>${s.given.ex ? 'Your box' : 'SyncPairsScanner'}</h1><span>${s.given.ex ? v.counted ? `${v.seen} of ${v.counted} pairs` : `${v.seen} pairs` : s.busy ? s.busy.step === 'waiting' ? '' : `${filled} of 412 pairs` : ''}</span>
        ${s.given.ex && html`<button type="button" class="round" aria-label="Find a pair" onClick=${() => { show('all'); setQ(q === null ? '' : null); }}><svg viewBox="0 0 24 24" width="22" height="22"><circle cx="10.500" cy="10.500" r="6" fill="none" stroke="currentColor" stroke-width="2.600" /><path d="M15.500 15.500L20 20" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" /></svg></button>${!inside && html`<button type="button" class="round" aria-label="Add screenshots or a tracker save" onClick=${() => setSheet({ add: true })}><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 5V19M5 12H19" stroke="currentColor" stroke-width="2.800" stroke-linecap="round" /></svg></button>`}`}</div>
      ${s.busy && html`<progress max=${s.busy.of} value=${s.busy.step === 'waiting' ? undefined : s.busy.n}></progress>`}
      ${q !== null && html`<div class="finder"><input id="c-q" type="search" aria-label="Find a pair" placeholder="Trainer or Pokémon" value=${q} onInput=${(e) => setQ(e.target.value)} /></div>`}
      ${s.given.ex && groups.length > 0 && html`<div class="c-chips" ref=${chips}><button type="button" class="chip" aria-pressed=${only === 'all'} onClick=${() => show('all')}>All</button>${groups.map(([g, name, n]) => html`<button type="button" class=${`chip ${g}`} aria-pressed=${only === g} onClick=${() => show(g)}>${name} ${n}</button>`)}</div>`}</div>
      <div class="c-flow" ref=${box} onScroll=${scrolled}>
        ${!s.given.ex && !s.busy && html`<div class="c-start"><${Sketch} show="tab" /><h2>${s.resume ? 'Welcome back' : 'Fill it with your screenshots'}</h2><p>${s.resume ? `${s.resume.n} of your ${s.resume.of} screenshots were read before the page closed. Choose the same ones again: nothing counts twice.` : html`Take them in <${Path} scan=${scan} />, from top to bottom. They never leave this device.`}</p><button type="button" class="btn big" onClick=${() => act.give('ex')}>Choose EX Role screenshots</button><button type="button" class="link" onClick=${() => setSheet({ add: true })}>How to take them, and what else to add</button></div>`}
        ${s.busy?.step === 'waiting' && html`<div class="c-msg"><b>Waiting for your pictures.</b> On an iPhone this can take up to a minute. If nothing arrives, choose them again.</div>`}
        ${s.given.ex && !inside && only === 'all' && !q && html`${sc.aside.length > 0 && html`<details class="a-fold"><summary>${plural(sc.aside.length, 'picture was', 'pictures were')} set aside</summary><ul class="a-lines">${sc.aside.map((a) => html`<li><b>${a.name}</b><br />${a.what} ${a.todo}</li>`)}</ul></details>`}
          ${sc.noCount && html`<div class="c-msg"><b>How many pairs do you have?</b> The number at the top of the list could not be read. <label class="count" for="c-count"><input id="c-count" inputmode="numeric" aria-label="Number of pairs" value=${s.count ?? ''} onInput=${(e) => act.put({ count: +e.target.value || null })} /></label>${sc.filter && ' A filter was on too, so pairs may be missing.'}</div>`}
          ${v.kept.length > 0 && !v.missing && html`<p class="soft">${plural(v.kept.length, 'pair of your old save was', 'pairs of your old save were')} on no screenshot, and kept.</p>`}`}
        ${only === 'ask' && vague.length > 8 && html`<div class="a-bulk"><p><b>${vague.length} values are hard to read,</b> because the pictures were compressed. What was read is nearly always right.</p><button type="button" class="btn second" onClick=${() => act.accept(vague)}>Use what was read for all ${vague.length}</button></div>`}
        ${only === 'down' && html`<div class=${many ? 'a-bulk drop' : 'c-msg'}><p>${many ? html`<b>That is a lot.</b> The screenshots are probably older than your save, or come from another player.` : 'In the game, nothing ever goes down. Tap a tile to choose between the screenshot and your old save.'}</p>${many && html`<button type="button" class="btn second" onClick=${() => act.undoAll(true)}>Keep my old save for all ${v.down.length}</button>`}</div>
          ${lost.length > 0 && html`<ul class="a-drops">${lost.map((d) => html`<li><b>${d.pair.name}</b><div class="switch"><button type="button" aria-pressed=${!d.undone} onClick=${() => act.undo(d.key, false)}><small>Screenshots</small>Not in the box</button><button type="button" aria-pressed=${d.undone} onClick=${() => act.undo(d.key, true)}><small>Old save</small><${Bits} v=${d.before} /></button></div></li>`)}</ul>`}`}
        <div class=${`c-grid ${only !== 'all' || q ? 'few' : ''}`}>${cells}</div><${Others} v=${v} q=${q} found=${shown.length} onAdd=${(p) => open(act.add(p))} />
      </div>
      ${s.given.ex && !inside && html`<div class="bar">${v.open.length > 0 ? html`<button type="button" class="chip ask" onClick=${() => setSheet({ i: v.open[0].i })}>Check ${v.open.length}</button>` : html`<span class="ok">Nothing to check</span>`}<button type="button" class="btn big" onClick=${() => setSheet({ out: true })}>Get my tracker save</button></div>`}
      ${sheet?.i !== undefined && v.tiles[sheet.i] && html`<${One} key=${sheet.i} scan=${scan} i=${sheet.i} close=${close} move=${open} queue=${queue} />`}${sheet?.add && html`<${Add} scan=${scan} close=${close} open=${open} />`}${sheet?.out && html`<${Out} scan=${scan} close=${close} show=${show} />`}
    </div>`;
  };
})();
