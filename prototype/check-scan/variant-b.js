// PROTOTYPE, variant B: one question at a time. A screen holds one thing to do and its answers, at the bottom,
// under the thumb. Steps that have nothing to ask are skipped, so a clean scan goes straight to the end.
(() => {
  const { html, useState, useEffect, copy, Icon, Proof, Sketch, Path, Language, Values, Finder, Others, match, Bits, optionName, valueName, origin, question, Notice, TRACKER, plural, say, known, Tile } = Parts;
  const ORDER = ['hello', 'how', 'pick', 'aside', 'missing', 'count', 'grid', 'base', 'check', 'down', 'ready', 'paste', 'list', 'end'];

  const Page = ({ picture, title, children, actions }) => html`<div class="b-page">${picture && html`<div class="b-picture">${picture}</div>`}<div class="b-text"><h1>${title}</h1>${children}</div></div><div class="b-actions">${actions}</div>`;

  const Search = ({ scan, close, only, done }) => {
    const { v, act } = scan, [t, setT] = useState(only || null), [q, setQ] = useState(''), back = () => (only ? close() : setT(null)), leave = () => (only ? done() : setT(null));
    const now = t && v.tiles[t.i];
    if (now?.pair && !now.gone) {
      const values = { ...now, cap: v.entries.get(now.pair.key)?.cap ?? 60 };
      return html`<div class="b-page"><div class="b-text"><button type="button" class="link" onClick=${back}>${only ? 'Back to the question' : 'Back to the list'}</button><div class="b-one"><${Tile} t=${{ ...now, pair: now.shown, tab: 'ex', cap: 60 }} size="96" /><h1>${now.pair.name}</h1></div><${Values} pair=${now.pair} v=${values} onChange=${(c) => act.edit(now.i, { v: c })} /></div></div>
        <div class="b-actions"><button type="button" class="btn big" onClick=${() => { if (only) act.edit(now.i, { v: {} }); leave(); }}>Done</button><button type="button" class="btn second" onClick=${() => { act.edit(now.i, { gone: true }); leave(); }}>Remove it from my box</button></div>`;
    }
    const mine = v.tiles.filter((x) => x.pair && !x.hole && !x.gone), hits = mine.filter((x) => match(x.pair, q));
    return html`<div class="b-page"><div class="b-text"><h1>Which pair?</h1><div class="finder"><label for="b-all">Name of the trainer or the Pokémon</label><input id="b-all" type="search" value=${q} onInput=${(e) => setQ(e.target.value)} /></div>
      <ul class="b-rows">${hits.slice(0, 30).map((x) => html`<li><button type="button" onClick=${() => setT(x)}><${Tile} t=${{ ...x, pair: x.shown, tab: 'ex', cap: 60 }} size="44" /><span>${x.pair.name}</span><small>${say({ ...x, cap: v.entries.get(x.pair.key)?.cap ?? 60 })}</small></button></li>`)}</ul>
      <${Others} v=${v} q=${q} found=${hits.length} onAdd=${(p) => setT({ i: act.add(p) })} /></div></div>
      <div class="b-actions"><button type="button" class="btn big" onClick=${close}>Close</button></div>`;
  };

  Variants.B = ({ scan }) => {
    const { sc, s, v, act } = scan;
    const [step, setStep] = useState(s.stage === 'start' ? 'hello' : s.stage === 'save' ? 'ready' : 'pick');
    const [slide, setSlide] = useState(0), [k, setK] = useState(0), [other, setOther] = useState(false), [pass, setPass] = useState({}), [search, setSearch] = useState(false), [more, setMore] = useState(false);
    const applies = (x) => ({
      hello: true, how: false, pick: true, aside: sc.aside.length > 0, missing: v.missing > 0 && !pass.missing, count: sc.noCount, grid: !s.given.grid || pass.grid, base: !s.given.base || pass.base,
      check: v.checks.length > 0, down: v.down.length > 0, ready: true, paste: true, list: v.follow > 0, end: true,
    }[x]);
    const after = (from) => ORDER.slice(ORDER.indexOf(from) + 1).find(applies);
    const next = (from = step) => { setOther(false); setK(0); setStep(after(from)); };
    const back = () => {
      setOther(false);
      if (step === 'how' && slide) return setSlide(slide - 1);
      if (step === 'check' && k) return setK(k - 1);
      const before = ORDER.slice(0, ORDER.indexOf(step)).reverse().find((x) => applies(x) && x !== 'pick') || 'hello';
      if (before === 'check') setK(v.checks.length - 1);
      setStep(before);
    };
    const onward = () => { setOther(false); if (k + 1 < v.checks.length) setK(k + 1); else next('check'); };
    // The reading moves on by itself when it is over
    useEffect(() => { if (step === 'pick' && s.given.ex && !s.busy) next('pick'); }, [s.given.ex, s.busy, step]);
    useEffect(() => { if (s.resume?.tab === 'ex') setStep('hello'); }, [s.resume]);
    useEffect(() => { if (step === 'missing' && s.filled) next('missing'); }, [s.filled]);
    useEffect(() => { if (step === 'grid' && s.given.grid) { setPass({ ...pass, grid: true }); next('grid'); } }, [s.given.grid]);

    const route = ORDER.filter((x) => applies(x) && x !== 'hello'), at = Math.max(0, route.indexOf(step));
    const sub = step === 'check' ? k / v.checks.length : 0;
    const main = (label, onClick, extra) => html`<button type="button" class="btn big" onClick=${onClick} ...${extra || {}}>${label}</button>`;
    const quiet = (label, onClick) => html`<button type="button" class="btn second" onClick=${onClick}>${label}</button>`;
    const busy = s.busy && html`<div class="b-page b-reading"><div class="b-count">${s.busy.step === 'waiting' ? html`<div class="dots" aria-hidden="true"><i></i><i></i><i></i></div>` : html`<b>${s.busy.n}</b><span>of ${plural(s.busy.of, 'screenshot')}</span>`}<progress max=${s.busy.of} value=${s.busy.step === 'waiting' ? undefined : s.busy.n}></progress></div>
      <div class="b-text"><h1>${s.busy.step === 'waiting' ? 'Waiting for your pictures' : 'Reading your screenshots'}</h1><p>${s.busy.step === 'waiting' ? 'On an iPhone this can take up to a minute, and nothing moves. If nothing arrives, choose them again.' : 'It takes about ten seconds. Keep this page open.'}</p></div></div>`;

    let body;
    if (search) body = html`<${Search} scan=${scan} only=${search === true ? null : search} close=${() => setSearch(false)} done=${() => { setSearch(false); onward(); }} />`;
    else if (busy) body = busy;
    else if (step === 'hello') body = s.resume
      ? html`<${Page} picture=${html`<div class="b-half"><b>${s.resume.n}</b><span>of ${s.resume.of} already read</span></div>`} title="Welcome back" actions=${html`${main('Choose my screenshots again', () => { setStep('pick'); act.give('ex'); })}${quiet('Start over', () => act.put({ resume: null }))}`}><p>The page closed before the end. What was read is still here. Choose the same screenshots again: nothing counts twice.</p><//>`
      : html`<${Page} picture=${html`<${Sketch} show="tab" />`} title="Have you taken your screenshots?" actions=${html`${main('Yes, choose them', () => setStep('pick'))}${quiet('Not yet, show me how', () => { setSlide(0); setStep('how'); })}`}><p>SyncPairsScanner reads your sync pairs from screenshots of the game and prepares your SyncPairsTracker save. Your screenshots never leave this device.</p><//>`;
    else if (step === 'how') {
      const slides = [
        ['Open the EX Role tab', html`<${Sketch} show="tab" />`, html`<p>In the game: <${Path} scan=${scan} />. No filter, and scroll to the very top.</p><${Language} scan=${scan} id="b-lang" />`],
        ['Screenshot, scroll, repeat', html`<${Sketch} show="overlap" />`, html`<p>Scroll a little less than one screen each time, down to the last pair. The last whole row must show again at the top.</p>`],
        ['Leave the list alone until the end', html`<${Sketch} show="tab" />`, html`<p>Do not upgrade a pair, get a new one or change the sort before you are done. Do not crop the pictures.</p>`],
        ['Want the energy caps too?', html`<${Sketch} show="grid" />`, html`<p>Do the same in <${Path} scan=${scan} grid />. You can skip this one.</p>`],
      ];
      const [title, picture, text] = slides[slide];
      body = html`<${Page} picture=${picture} title=${title} actions=${main(slide < 3 ? 'Next' : 'I have my screenshots', () => (slide < 3 ? setSlide(slide + 1) : setStep('pick')))}>${text}<//>`;
    } else if (step === 'pick') body = html`<${Page} picture=${html`<${Sketch} show="tab" />`} title="Choose your EX Role screenshots" actions=${main('Choose screenshots', () => act.give('ex'))}><p>Only this tab for now, all of them at once. Some 18 screenshots for 400 pairs.</p><p>On an iPhone, tap Done once and wait: nothing moves at first.</p><//>`;
    else if (step === 'aside') body = html`<${Page} title=${`${plural(sc.aside.length, 'picture was', 'pictures were')} set aside`} actions=${html`${main('Go on', () => next())}${quiet('Choose other pictures', () => act.give('more'))}`}><ul class="b-lines">${sc.aside.map((a) => html`<li><b>${a.name}</b><span>${a.what} ${a.todo}</span></li>`)}</ul><p>The others were read: ${v.seen} pairs.</p><//>`;
    else if (step === 'missing') body = html`<${Page} picture=${html`<${Sketch} show="gap" part=${v.around.part} />`} title=${`${v.missing} pairs are missing`} actions=${html`${main('Add a screenshot', () => act.give('more'))}${quiet('Go on without them', () => { setPass({ ...pass, missing: true }); next(); })}`}>
        <p>They come between <b>${v.around.before}</b> and <b>${v.around.after}</b>, about here in the list. One screenshot is enough.</p><p>${s.given.base ? 'Without it, those of your old save stay as they were.' : 'Without it, the import removes them from SyncPairsTracker.'}</p><//>`;
    else if (step === 'count') body = html`<${Page} title="How many pairs do you have?" actions=${html`${main('Go on', () => next(), { disabled: !s.count })}${quiet('I do not know', () => next())}`}><p>The number at the top of the list could not be read. It tells whether a screenshot is missing. ${v.seen} pairs were read.</p><label class="count" for="b-count">Pairs <input id="b-count" inputmode="numeric" value=${s.count ?? ''} onInput=${(e) => act.put({ count: +e.target.value || null })} /></label>${sc.filter && html`<p>One screenshot shows a filtered list, so pairs may be missing. Those of your old save are kept.</p>`}<//>`;
    else if (step === 'grid') body = html`<${Page} picture=${html`<${Sketch} show="grid" />`} title="Add the energy caps?" actions=${s.given.grid ? main('Go on', () => next()) : html`${main('Choose Sync Grid screenshots', () => act.give('grid'))}${quiet('Skip', () => next())}`}><p>${s.given.grid ? 'The Sync Grid tab was read.' : 'They are on the Sync Grid tab. Without it, the caps of your old save are kept, or set to 60.'}</p><//>`;
    else if (step === 'base') body = html`<${Page} title="Do you already use SyncPairsTracker?" actions=${html`${main(s.given.base ? 'Go on' : 'Paste my code', () => { if (!s.given.base) { setPass({ ...pass, base: true }); act.paste(); } else next(); })}${!s.given.base && quiet('No, or start from scratch', () => next())}`}>
        ${s.given.base ? html`<p class="ok">${v.base.size} pairs in your old save.</p>` : html`<p>Paste your code to see what changed, and to keep what screenshots do not show, such as hearts.</p><ol class="b-steps"><li>On <a href=${TRACKER} target="_blank" rel="noopener">SyncPairsTracker</a>, clear the search and the filters.</li><li>Tap Options › Backup › <b>Export code</b>.</li><li>Come back here and paste.</li></ol>`}<//>`;
    else if (step === 'check') {
      const c = v.checks[Math.min(k, v.checks.length - 1)], tile = v.tiles[c.i], old = v.base?.get(tile.shown.key), answer = s.answers[c.id];
      const vague = v.open.filter((x) => x.kind === 'cap' || x.kind === 'level');
      const pick = (value) => { act.answer(c, value); onward(); };
      if (vague.length > 8 && (c.kind === 'cap' || c.kind === 'level') && !pass.each) body = html`<${Page} picture=${html`<div class="b-fan">${vague.slice(0, 3).map((x) => html`<${Proof} tile=${v.tiles[x.i]} check=${x} size="86" />`)}</div>`} title=${`${vague.length} values are hard to read`} actions=${html`${main('Use what was read', () => { act.accept(vague); next(); })}${quiet('Check them one by one', () => setPass({ ...pass, each: true }))}`}><p>Your pictures were compressed, probably by a messaging app. What was read is nearly always right. The original pictures would be read better.</p><//>`;
      else {
        const hint = (key) => { const b = v.base?.get(key); return b ? `In your old save: ${say(b)}` : v.base ? 'Not in your old save' : ''; };
        body = html`<${Page} key=${c.id} picture=${html`<${Proof} tile=${tile} check=${c} size=${{ differ: 130, combo: 106 }[c.kind] || 156} />`} title=${question(c)} actions=${c.field === 'pair'
          ? html`<div class="b-pairs">${c.options.map((key) => html`<button type="button" class=${answer === key ? 'on' : ''} onClick=${() => pick(key)}><${Icon} pair=${known(key)} size="56" /><span><b>${optionName(c, key)}</b><small>${hint(key)}</small></span></button>`)}</div>
              ${c.kind !== 'twin' && html`<div class="b-two">${quiet('Another pair', () => setOther(!other))}${quiet('Not on SyncPairsTracker', () => pick('unlisted'))}</div>`}`
          : html`<div class="b-values">${c.options.map((n) => html`<button type="button" class=${answer === n ? 'on' : ''} onClick=${() => pick(n)}><b>${valueName(c, n)}</b><small>${origin(c, n, old)}</small></button>`)}</div>${quiet('Something else', () => setSearch(tile))}`}>
          <p>${c.field !== 'pair' && html`<b>${tile.pair.name}.</b> `}${c.why}</p>
          ${other && (c.field === 'pair' ? html`<${Finder} id="b-find" onPick=${(p) => pick(p.key)} />` : null)}
          <button type="button" class="link" onClick=${onward}>I cannot tell, skip it</button><//>`;
      }
    } else if (step === 'down') {
      const many = v.down.length > 12;
      body = html`<${Page} title=${`${plural(v.down.length, 'pair')} went down`} actions=${many ? html`${main('Keep my old save for all', () => { act.undoAll(true); next(); })}${quiet('Use the screenshots for all', () => { act.undoAll(false); next(); })}` : main('Go on', () => next())}>
        <p>${many ? 'That is a lot. The screenshots are probably older than your save, or come from another player.' : 'In the game, nothing ever goes down. Tap the right one: either a tile was misread, or your old save was ahead.'}</p>
        <ul class="b-drops">${v.down.slice(0, many && !more ? 3 : 999).map((d) => html`<li key=${d.key}><b>${d.pair.name}</b><div class="switch" role="group" aria-label=${d.pair.name}><button type="button" aria-pressed=${!d.undone} onClick=${() => act.undo(d.key, false)}><small>Screenshot</small>${d.gone ? 'Not in the box' : html`<${Bits} v=${d.after} hot=${d.lost} tone="bad" />`}</button><button type="button" aria-pressed=${d.undone} onClick=${() => act.undo(d.key, true)}><small>Old save</small><${Bits} v=${d.before} hot=${d.gone ? [] : d.lost} tone="was" /></button></div></li>`)}</ul>${many && !more && html`<button type="button" class="link" onClick=${() => setMore(true)}>Show the ${v.down.length - 3} others</button>`}<//>`;
    } else if (step === 'ready') body = html`<${Page} title="Your new tracker save is ready" actions=${html`${main('Copy it', () => { copy(v.code); act.copied('save'); setStep('paste'); })}${quiet('See or change a pair', () => setSearch(true))}`}>
        <div class="b-total"><b>${v.total}</b><span>pairs</span></div>
        <ul class="b-sum">${v.up.length > 0 && html`<li class="gain">${plural(v.up.length, 'pair went up', 'pairs went up')}</li>`}${v.fresh.length > 0 && html`<li class="gain">${plural(v.fresh.length, 'new pair')}</li>`}${v.lower.length > 0 && html`<li class="drop">${plural(v.lower.length, 'pair went down', 'pairs went down')}</li>`}${v.open.length > 0 && html`<li class="ask">${plural(v.open.length, 'reading was', 'readings were')} not checked: what was read is used</li>`}${v.missing > 0 && html`<li class="ask">${v.missing} pairs are missing</li>`}${v.kept.length > 0 && html`<li>${plural(v.kept.length, 'pair', 'pairs')} of your old save on no screenshot, kept</li>`}</ul>
        ${!v.base && html`<label class="pick" for="b-outfit">On the Player's pairs, I am <select id="b-outfit" value=${s.outfit} onChange=${(e) => act.put({ outfit: e.target.value })}><option value="Scottie">Scottie</option><option value="Bettie">Bettie</option></select></label>`}<//>`;
    else if (step === 'paste') body = html`<${Page} title="Copied. Now paste it on SyncPairsTracker" actions=${html`<a class="btn big" href=${TRACKER} target="_blank" rel="noopener">Open SyncPairsTracker</a>${quiet(v.follow ? 'Done, what is next?' : 'Done', () => next())}`}>
        <ol class="b-steps"><li>Tap Options › Backup.</li><li>Paste into the box.</li><li>Tap <b>Import code</b>.</li></ol><p class="note"><b>The import replaces everything there,</b> and cannot be undone.${v.base && html` <button type="button" class="link" onClick=${() => act.copied('old')}>${s.copied.old ? 'Old save copied' : 'Copy my old save, just in case'}</button>`}</p>
        <p class="soft">Nothing was copied? <button type="button" class="link" data-fake="Downloads a .json file. The prototype does not.">Download it</button> or <button type="button" class="link" data-fake="Opens the phone's share sheet with a .txt file. The prototype does not.">share it as a .txt</button>.</p><//>`;
    else if (step === 'list') body = html`<${Page} title="Keep your follow-up list" actions=${html`${main(s.copied.list ? 'Copied' : 'Copy the list', () => { copy(v.text); act.copied('list'); })}<div class="b-two"><button type="button" class="btn second" data-fake="Opens the phone's share sheet with the list. The prototype does not.">Share</button>${quiet('Done', () => next())}</div>`}><p>What the tracker save could not hold. Put it in your notes: this page will not remember it.</p><pre>${v.text}</pre><//>`;
    else body = html`<${Page} title="All done" actions=${quiet('Scan again', () => act.put(Scan.start(sc, 'start')) || setStep('hello'))}><p>See you after the next upgrades. Keep the code of today: next time, paste it here first to see what changed.</p><${Notice} /><//>`;

    return html`<div class="app b"><div class="b-top">${step !== 'hello' && !search && !busy ? html`<button type="button" class="b-back" aria-label="Back" onClick=${back}><svg viewBox="0 0 24 24" width="24" height="24"><path d="M15 5L8 12L15 19" fill="none" stroke="currentColor" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" /></svg></button>` : html`<span class="b-name">SyncPairsScanner</span>`}
      ${step !== 'hello' && step !== 'how' && !search && html`<div class="b-line"><i style=${`width:${(100 * (at + sub + 0.35) / route.length).toFixed(1)}%`}></i></div>`}${step === 'check' && !search && html`<span class="b-of">${Math.min(k, v.checks.length - 1) + 1} of ${v.checks.length}</span>`}</div>${body}</div>`;
  };
})();
