// PROTOTYPE, variant D: the one that was chosen. The page of variant A, plus the box of variant C to see and correct
// every pair. The bar at the bottom always holds the next useful action, up to the follow-up list.
(() => {
  const { html, useState, useRef, useEffect, useBack, copy, Tile, Sketch, Path, Language, Notice, TRACKER, plural } = Parts, { Source, Checks, Drops } = PageParts;

  // The first two rows of the box. A tap opens the whole of it over the page.
  const Peek = ({ v, open }) => html`<button type="button" class="d-peek" onClick=${() => open('all')}>
    <span class="c-grid">${v.tiles.filter((t) => t.shown).slice(0, 8).map((t) => html`<span class="slot full"><${Tile} t=${{ ...t, pair: t.shown, tab: 'ex', cap: 60 }} size="100%" alt="" /></span>`)}</span><span class="btn second">See all ${v.seen} pairs</span></button>`;

  Variants.D = ({ scan }) => {
    const { sc, s, v, act } = scan, top = useRef(), given = s.given.ex;
    const [box, setBox] = useState(null), [warn, setWarn] = useState(false), [code, setCode] = useState(false), [sure, setSure] = useState(false);
    const go = (id, how = 'smooth') => top.current?.querySelector(`#${id}`)?.scrollIntoView({ behavior: how, block: 'start' });
    const open = (only) => setBox({ only, close: () => setBox(null) });
    useBack(!!box && given, () => setBox(null));

    useEffect(() => { if (s.stage === 'save') go('a-save', 'auto'); }, []);
    useEffect(() => { if (s.back) { setBox(null); setSure(false); top.current.scrollTop = 0; } }, [s.back]);
    // When something was just given: to what is missing, or stay while the page still offers something, or to what needs the player
    const steps = [given, s.given.grid, s.given.base, s.filled].join(), was = useRef(steps);
    useEffect(() => {
      if (steps === was.current) return;
      was.current = steps;
      if (!given) return;
      const next = v.missing || (sc.noCount && !s.count) ? 'a-shots' : !s.given.grid || !s.given.base ? null : v.open.length ? 'a-check' : v.lower.length ? 'a-down' : 'a-save';
      setTimeout(() => (next ? go(next) : top.current?.scrollTo({ top: 0, behavior: 'smooth' })), 60);
    }, [steps]);

    // The clipboard holds one text at a time: copying the list or the old save takes the place of the new save
    const copied = s.got === v.code, held = copied && s.copied.save, size = v.list.length || v.notes.length;
    const save = () => { copy(); act.copied('save'); act.put({ got: v.code, went: false }); go('a-save'); };
    const copyFromBar = () => { if (v.open.length && !warn) { setWarn(true); go('a-save'); } else save(); };
    const erase = () => { act.restart(); setSure(false); setWarn(false); top.current.scrollTop = 0; };

    return html`<div class="app a d"><div class="flow" ref=${top}>
      <header class="hero"><div class="d-brand"><p>SyncPairsScanner</p>${given && html`<button type="button" onClick=${() => { setSure(true); top.current.scrollTop = 0; }}>New scan</button>`}</div>${given ? html`<h1>${v.seen} pairs read</h1><p>${[v.up.length && `${v.up.length} went up`, v.fresh.length && `${v.fresh.length} new`, v.lower.length && `${v.lower.length} went down`, v.missing && `${v.missing} missing`, v.open.length ? `${v.open.length} to check` : 'nothing to check'].filter(Boolean).join(', ')}.</p>` : html`<h1>Your box, from screenshots to SyncPairsTracker</h1><p>Free, no account. Your screenshots never leave this device.</p>`}</header>

      ${sure && html`<div class="note drop"><b>Start a new scan?</b> What was read, your answers and your old save will be erased from this device.<div class="d-two"><button type="button" class="btn" onClick=${erase}>Erase them</button><button type="button" class="btn second" onClick=${() => setSure(false)}>Keep them</button></div></div>`}
      ${!sure && s.back && (given || s.resume) && html`<div class="note"><b>Welcome back.</b> ${given
        ? 'Your scan of 25 December is still here, with your answers and your old save. It stays on this device only, until your next scan.'
        : `${s.resume.n} of your ${s.resume.of} screenshots were read before the page closed. Choose the same ones again: nothing counts twice.`}</div>`}

      <section id="a-shots"><h2>Screenshots</h2>
        <${Source} scan=${scan} tab="ex" title="EX Role tab" what="Needed: stars, move levels, EX Roles" />
        <${Source} scan=${scan} tab="grid" title="Sync Grid tab" what="Optional: adds the energy caps" />
        ${!given && html`<p class="soft">One tab at a time. On an iPhone, tap Done once and wait: nothing moves at first.</p>`}
        ${given && v.missing > 0 && html`<div class="alert"><${Sketch} show="gap" part=${v.around.part} /><div><h3>${v.missing} pairs are missing</h3><p>They come between <b>${v.around.before}</b> and <b>${v.around.after}</b>. One screenshot taken there is enough.</p><button type="button" class="btn" disabled=${!!s.busy} onClick=${() => act.give('more')}>Add a screenshot</button></div></div>`}
        ${given && sc.noCount && html`<div class="alert plain"><div><h3>How many pairs do you have?</h3><p>The number at the top of the list could not be read. It tells whether a screenshot is missing.</p><label class="count" for="d-count">Pairs <input id="d-count" inputmode="numeric" value=${s.count ?? ''} onInput=${(e) => act.put({ count: +e.target.value || null })} />${s.count && html`<span>${s.count === v.seen ? 'All of them were read.' : `${Math.abs(s.count - v.seen)} ${s.count > v.seen ? 'are missing' : 'too many were read'}.`}</span>`}</label></div></div>`}
        ${given && sc.filter && html`<div class="alert plain"><div><h3>A filter was on</h3><p>One screenshot shows a filtered list, so pairs may be missing. Pairs of your old save that were not seen are kept.</p></div></div>`}
        ${given && sc.aside.length > 0 && html`<details class="a-fold"><summary>${plural(sc.aside.length, 'picture was', 'pictures were')} set aside</summary><ul class="a-lines">${sc.aside.map((a) => html`<li><b>${a.name}</b><br />${a.what} ${a.todo}</li>`)}</ul></details>`}
        <details class="a-fold" open=${!given}><summary>How to take them</summary><${Language} scan=${scan} id="d-lang" />
          <ol class="steps"><li><${Sketch} show="tab" /><p>In the game, open <${Path} scan=${scan} />. No filter, and scroll to the very top.</p></li><li><${Sketch} show="overlap" /><p>Take a screenshot, scroll a little less than one screen, and repeat down to the last pair. The last whole row must show again at the top.</p></li><li><p>Until you are done, do not upgrade a pair, get a new one or change the sort. Do not crop the pictures.</p></li><li><p>For the energy caps, do the same in <${Path} scan=${scan} grid />.</p></li></ol></details>
      </section>

      <section><h2>Your current tracker save</h2>
        ${s.given.base ? html`<p class="ok">${v.base.size} pairs. Hearts and outfits are kept, and you see what changed. <button type="button" class="link" onClick=${act.unpaste}>Remove</button></p>`
          : html`<p>Optional. Already on SyncPairsTracker? Paste your code: you see what changed, and keep what screenshots do not show, such as hearts.</p><textarea id="d-paste" rows="2" placeholder='{"001|0025":"4|6|0|000|1|5", …' onFocus=${act.paste}></textarea><p class="soft">There: clear the search and the filters, then Options › Backup › Export code.</p>`}
      </section>

      ${given && html`
        <section id="a-check"><h2>To check ${v.open.length > 0 && html`<span class="count ask">${v.open.length}</span>`}</h2><${Checks} scan=${scan} /></section>
        ${v.base && html`<section id="a-down"><h2>Went down ${v.lower.length > 0 && html`<span class="count drop">${v.lower.length}</span>`}</h2><${Drops} scan=${scan} /></section>`}
        <section id="d-box"><h2>Your box</h2>
          <${Peek} v=${v} open=${open} />
          ${v.up.length + v.fresh.length > 0 && html`<div class="jump">${v.up.length > 0 && html`<button type="button" class="chip up" onClick=${() => open('up')}>${v.up.length} went up</button>`}${v.fresh.length > 0 && html`<button type="button" class="chip new" onClick=${() => open('new')}>${v.fresh.length} new</button>`}</div>`}
          <p>Something wrong? Tap a pair there to correct it or remove it. The search also adds the pairs you do not find.</p>
          ${v.kept.length > 0 && html`<p class="soft">${plural(v.kept.length, 'pair of your old save was', 'pairs of your old save were')} on no screenshot. ${v.kept.length === 1 ? 'It is' : 'They are'} kept unchanged.</p>`}
          ${!v.base && html`<label class="pick" for="d-outfit">On the Player's pairs, I am <select id="d-outfit" value=${s.outfit} onChange=${(e) => act.put({ outfit: e.target.value })}><option value="Scottie">Scottie</option><option value="Bettie">Bettie</option></select></label>`}
        </section>`}

      <section id="a-save" class=${given ? 'ready' : 'later'}><h2>Your new tracker save</h2>
        ${!given ? html`<p>It appears here once your screenshots are read.</p>` : html`
          ${v.open.length > 0 && html`<p class="note"><b>${plural(v.open.length, 'reading was', 'readings were')} not checked.</b> What was read is used, and your follow-up list says so. <button type="button" class="link" onClick=${() => go('a-check')}>Check now</button></p>`}
          ${v.missing > 0 && html`<p class="note"><b>${v.missing} pairs are missing.</b> ${v.base ? 'Those of your old save are kept as they were.' : 'The import removes from SyncPairsTracker every pair that is not in this save.'}</p>`}
          <p>${v.total} pairs. Importing it <b>replaces everything</b> on SyncPairsTracker, and cannot be undone there.</p>
          <button type="button" class="btn big" onClick=${save}>${held ? 'Copied' : 'Copy tracker save'}</button>
          <ol class="b-steps d-steps"><li>Open <a href=${TRACKER} target="_blank" rel="noopener" onClick=${() => act.put({ went: true })}>SyncPairsTracker</a>, then Options › Backup.</li><li>Paste the save, and tap <b>Import code</b>.</li><li>It must answer: Import completed with no errors!</li></ol>
          <p class="soft"><button type="button" class="link" data-fake="Downloads a .json file. The prototype does not.">Download it</button> <button type="button" class="link" data-fake="Opens the phone's share sheet with a .txt file. The prototype does not.">Share it as a .txt</button> <button type="button" class="link" aria-expanded=${code} onClick=${() => setCode(!code)}>Show the text</button></p>
          ${code && html`<textarea readonly rows="4">MADE UP, DO NOT IMPORT: ${v.code}</textarea>`}
          ${v.base && html`<p class="soft">Something went wrong there? Your old save stays here until your next scan. <button type="button" class="link" onClick=${() => { copy(); act.copied('old'); }}>${s.copied.old ? 'Old save copied' : 'Copy my old save'}</button></p>`}`}
      </section>

      ${given && v.follow > 0 && html`<section id="a-list" class="list"><h2>Your follow-up list <span class="count">${size}</span></h2>
        <p>What the tracker save could not hold, to finish by hand later. Send it to your notes: it leaves this page at your next scan.</p><pre>${v.text}</pre>
        <div class="pair"><button type="button" class="btn" data-fake="Opens the phone's share sheet with the list, for your notes or a message to yourself. The prototype does not." onClick=${() => act.put({ kept: true })}>Share the list</button><button type="button" class="btn second" onClick=${() => { copy(); act.copied('list'); act.put({ kept: true }); }}>${s.copied.list ? 'Copied' : 'Copy the list'}</button></div>
        ${s.copied.list && copied && !s.went && html`<p class="note"><b>Your clipboard now holds the list,</b> not your tracker save. Copy the save again before you import it.</p>`}</section>`}
      <${Notice} />
    </div>

    <div class="bar">${!given ? html`<button type="button" class="btn big" disabled=${!!s.busy} onClick=${() => act.give('ex')}>${s.busy ? s.busy.step === 'waiting' ? 'Waiting for your pictures' : `Reading ${s.busy.n} of ${s.busy.of}` : 'Choose EX Role screenshots'}</button>`
      : !copied || (!held && !s.went) ? html`<div class="jump">${v.open.length > 0 && html`<button type="button" class="chip ask" onClick=${() => go('a-check')}>${v.open.length} to check</button>`}${v.lower.length > 0 && html`<button type="button" class="chip drop" onClick=${() => go('a-down')}>${v.lower.length} down</button>`}</div><button type="button" class="btn big" onClick=${copyFromBar}>Copy save</button>`
      : !s.went ? html`<span class="ok">Copied</span><a class="btn big" href=${TRACKER} target="_blank" rel="noopener" onClick=${() => act.put({ went: true })}>Open SyncPairsTracker</a>`
      : v.follow > 0 && !s.kept ? html`<span class="d-ask">Imported?</span><button type="button" class="btn big" onClick=${() => go('a-list')}>Keep my list (${size})</button>`
      : html`<span class="ok">All done</span><button type="button" class="btn second big" onClick=${() => { setSure(true); top.current.scrollTop = 0; }}>New scan</button>`}</div>
    ${box && given && html`<${Variants.C} scan=${scan} inside=${box} />`}</div>`;
  };
})();
