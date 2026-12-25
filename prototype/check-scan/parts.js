// PROTOTYPE. Small pieces the variants share: the fake reading, the drawn sketches, the fields of a pair.
// The layout of each variant is its own on purpose.
(() => {
  const { html, useState, useMemo, useRef, useEffect } = htmPreact;
  const { say, starText, maxCap, known, PATHS } = Scan;

  // What the page finds again when the phone had closed it: everything, and a tab that was being read stops where it was
  const woken = (o) => ({ ...o, busy: null, back: Date.now(), resume: o.busy && o.busy.tab !== 'more' ? { tab: o.busy.tab, n: Math.max(o.busy.n, 1), of: o.busy.of } : o.resume });

  /* The state of one try, and everything a screen can do to it. No real picture is read. `kept`: the state to start from. */
  function useScan(scenario, stage, kept) {
    const sc = useMemo(() => Scan.make(scenario), [scenario]);
    const [s, set] = useState(() => (kept ? woken(kept) : Scan.start(sc, stage)));
    const timer = useRef(0);
    useEffect(() => () => clearTimeout(timer.current), []);
    const v = useMemo(() => Scan.view(sc, s), [sc, s]);
    const put = (patch) => set((o) => ({ ...o, ...(typeof patch === 'function' ? patch(o) : patch) }));
    const act = {
      put,
      give(tab) {
        const of = tab === 'more' ? 1 : sc.shots, first = s.resume?.tab === tab ? s.resume.n : 0;
        put({ busy: { tab, step: 'waiting', n: first, of }, resume: null });
        const next = () => {
          timer.current = setTimeout(() => {
            set((o) => {
              if (!o.busy) return o;
              const n = o.busy.step === 'waiting' ? first + 1 : o.busy.n + 1;
              if (n <= of) { next(); return { ...o, busy: { ...o.busy, step: 'reading', n } }; }
              return tab === 'more' ? { ...o, busy: null, filled: true } : { ...o, busy: null, stage: 'result', given: { ...o.given, [tab]: true } };
            });
          }, 210);
        };
        timer.current = setTimeout(() => { set((o) => o.busy ? { ...o, busy: { ...o.busy, step: 'reading', n: first } } : o); next(); }, 1500);
      },
      leave: () => { clearTimeout(timer.current); set(woken); },
      restart: () => { clearTimeout(timer.current); set({ ...Scan.start(sc, 'start'), game: s.game }); },
      paste: () => put((o) => ({ given: { ...o.given, base: true } })),
      unpaste: () => put((o) => ({ given: { ...o.given, base: false }, undone: {} })),
      answer: (c, value) => put((o) => { const edits = { ...o.edits }, trusted = { ...o.trusted }; delete edits[c.i]; delete trusted[c.id]; return { answers: { ...o.answers, [c.id]: value }, edits, trusted }; }),
      accept: (list) => put((o) => ({ answers: { ...o.answers, ...Object.fromEntries(list.map((c) => [c.id, c.options[0]])) }, trusted: { ...o.trusted, ...Object.fromEntries(list.map((c) => [c.id, true])) } })),
      forget: (c) => put((o) => { const answers = { ...o.answers }, edits = { ...o.edits }, trusted = { ...o.trusted }; delete answers[c.id]; delete edits[c.i]; delete trusted[c.id]; return { answers, edits, trusted }; }),
      undo: (key, on) => put((o) => ({ undone: { ...o.undone, [key]: on } })),
      undoAll: (on) => put({ undone: on ? Object.fromEntries(v.down.map((d) => [d.key, true])) : {} }),
      edit: (i, change) => put((o) => ({ edits: { ...o.edits, [i]: { ...o.edits[i], ...change, v: { ...o.edits[i]?.v, ...change.v } } } })),
      // A pair added by hand: back as it was read if it had been removed, else as the old save says, else the lowest values
      add(pair) {
        const back = sc.box.find((t) => s.edits[t.i]?.gone && (s.edits[t.i].pair || t.pair).key === pair.key), old = v.base?.get(pair.key);
        if (back) { put((o) => ({ edits: { ...o.edits, [back.i]: { ...o.edits[back.i], gone: false } } })); return back.i; }
        put((o) => ({ added: [...o.added, { pair, v: { stars: old?.stars ?? pair.base, level: old?.level ?? 1, ex: pair.ex ? old?.ex ?? false : null, cap: old?.cap ?? 60 } }] }));
        return sc.box.length + s.added.length;
      },
      copied: (what) => put({ copied: { [what]: true } }),
    };
    return { sc, s, v, act };
  }

  // The phone's Back button closes what is open on top instead of leaving the page. Each open layer is one step in the
  // history of the browser; `depth` is how many should still be open at the step it went back to.
  const layers = [];
  addEventListener('popstate', () => { const depth = history.state?.layer || 0; while (layers.length > depth) layers.pop()(); });
  function useBack(open, close) {
    const last = useRef(); last.current = close;
    useEffect(() => {
      if (!open) return;
      const layer = () => last.current();
      layers.push(layer);
      try { history.pushState({ layer: layers.length }, ''); } catch { /* the buttons still close it */ }
      return () => { const at = layers.indexOf(layer); if (at < 0) return; layers.splice(at, 1); if (history.state?.layer) history.back(); };
    }, [open]);
  }

  // The saves are made up but well formed: importing one would erase a real box. So the prototype never copies them.
  async function copy() { try { await navigator.clipboard.writeText('PROTOTYPE of SyncPairsScanner: nothing real was copied. Do not import this text.'); } catch { /* The prototype says "copied" anyway */ } }

  const Tile = ({ t, size = 72, box, alt }) => html`<img class="tile" src=${drawTile(t, box)} width=${size} height=${box ? Math.round(size * box.split(' ')[3] / box.split(' ')[2]) : size} alt=${alt ?? t.pair?.name ?? ''} />`;
  const Icon = ({ pair, size = 44 }) => html`<img class="tile" src=${drawIcon(pair)} width=${size} height=${size} alt="" />`;

  /* The tile as the screenshot shows it, with the unclear part enlarged next to it. */
  const CROP = { level: '2 90 44 44', cap: '46 120 98 28' };
  const drawn = (tile, check) => ({
    pair: tile.shown, stars: tile.stars, level: check?.field === 'level' ? check.options[0] : check?.field === 'both' ? 1 : tile.level, ex: tile.ex,
    cap: check?.field === 'cap' ? check.options[0] : check?.field === 'both' ? 70 : tile.cap ?? 60, used: check?.field === 'cap' ? Math.min(tile.used, check.options[0]) : tile.used,
    tab: check?.tab || 'ex', blur: check?.blur, over: check?.over,
  });
  const Proof = ({ tile, check, size = 104 }) => {
    const d = drawn(tile, check);
    if (check?.kind === 'differ') return html`<div class="proof two">${check.options.map((level) => html`<figure><${Tile} t=${{ ...d, level }} size=${size} /><figcaption>${level}/5</figcaption></figure>`)}</div>`;
    const crops = check?.kind === 'combo' ? ['level', 'cap'] : check && CROP[check.field] ? [check.field] : [];
    return html`<div class="proof"><${Tile} t=${d} size=${size} />${crops.map((c) => html`<${Tile} t=${d} size=${c === 'cap' ? size * 1.15 : size * 0.8} box=${CROP[c]} alt="The same tile, enlarged" />`)}</div>`;
  };

  /* A drawn screen of the game: where the tab is, how two screenshots follow each other, where pairs are missing. */
  const Sketch = ({ show, part = 0.4, names }) => {
    const cols = ['#e7b84a', '#e7b84a', '#9fb0bf', '#e7b84a', '#d79a6d', '#9fb0bf', '#e7b84a'];
    const phone = (x, first, extra) => html`<g transform=${`translate(${x} 0)`}>
      <rect x="1" y="1" width="118" height="208" rx="14" fill="#17353c" /><rect x="6" y="8" width="108" height="194" rx="8" fill="#e6f1ef" />
      <path d="M12 17h46v9H12z" fill="#3f7f8d" /><rect x="62" y="17" width="26" height="9" rx="4.500" fill="#fff" />
      ${[0, 1, 2, 3, 4].map((row) => [0, 1, 2, 3].map((c) => html`<rect x=${13 + c * 24} y=${32 + row * 24} width="21" height="21" rx="4" fill=${cols[((first + row) * 3 + c * 5) % 7]} />`))}
      <rect x="6" y="158" width="108" height="34" fill="#3f7f8d" />
      ${[0, 1, 2, 3, 4].map((c) => html`<rect x=${10 + c * 20.4} y="162" width="18" height="11" rx="2.500" fill=${c === 4 && extra !== 'grid' ? '#fff' : '#79aab4'} />`)}
      ${[0, 1, 2, 3].map((c) => html`<rect x=${10 + c * 25.600} y="177" width="23" height="11" rx="2.500" fill=${c === 0 && extra === 'grid' ? '#fff' : '#79aab4'} />`)}
    </g>`;
    const ring = (x, y, w, h, r = 7) => html`<rect x=${x} y=${y} width=${w} height=${h} rx=${r} fill="none" stroke="#ffd23e" stroke-width="4" /><rect x=${x} y=${y} width=${w} height=${h} rx=${r} fill="none" stroke="#17353c" stroke-width="1.200" />`;
    if (show === 'overlap') return html`<svg class="sketch" viewBox="0 0 282 210" role="img" aria-label="The last whole row of a screenshot shows again at the top of the next one">
      ${phone(0, 0)}${phone(162, 4)}${ring(9, 125, 102, 29)}${ring(171, 29, 102, 29)}<path d="M114 139C140 139 142 44 166 44" fill="none" stroke="#ffd23e" stroke-width="4" stroke-dasharray="7 5" /></svg>`;
    if (show === 'gap') return html`<svg class="sketch" viewBox="0 0 120 210" role="img" aria-label=${`Scroll about ${Math.round(part * 100)}% of the way down`}>
      ${phone(0, 2)}<rect x="107" y="32" width="4" height="118" rx="2" fill="#b9d2d1" /><rect x="106" y=${32 + part * 112} width="6" height="9" rx="2" fill="#17353c" />${ring(100, 25 + part * 112, 18, 22)}</svg>`;
    return html`<svg class="sketch" viewBox="0 0 120 210" role="img" aria-label=${`The ${show === 'grid' ? 'Sync Grid' : 'EX Role'} tab of the Upgrades screen`}>
      ${phone(0, 0, show)}${show === 'grid' ? ring(6.500, 173.500, 30, 18, 6) : ring(88.500, 158.500, 26, 18, 6)}</svg>`;
  };

  const Path = ({ scan, grid }) => {
    const p = PATHS[scan.s.game];
    return html`<b class="path">${p[0]} › ${p[1]} › ${p[grid ? 3 : 2]}</b>`;
  };
  const Language = ({ scan, id }) => html`<label class="pick" for=${id}>My game is in <select id=${id} onChange=${(e) => scan.act.put({ game: e.target.value })}>${Object.keys(PATHS).map((l) => html`<option value=${l} selected=${l === scan.s.game}>${l}</option>`)}</select></label>`;

  /* Buttons for each value a pair can have. What the game does not allow cannot be picked. */
  const Choice = ({ label, options, value, onPick, off, note }) => html`<div class="choice"><span>${label}</span><div role="group" aria-label=${label}>${options.map(([val, text]) => html`<button type="button" class=${val === value ? 'on' : ''} aria-pressed=${val === value} disabled=${off?.(val)} onClick=${() => onPick(val)}>${text}</button>`)}</div>${note && html`<small>${note}</small>`}</div>`;
  const Values = ({ pair, v, onChange }) => {
    const cap = v.cap ?? 60;
    return html`<div class="values">
      <${Choice} label="Move level" options=${[1, 2, 3, 4, 5].map((n) => [n, `${n}/5`])} value=${v.level} onPick=${(level) => onChange({ level, cap: Math.min(cap, maxCap(level)) })} />
      ${pair.sa && html`<${Choice} label="Superawakening" options=${[6, 7, 8, 9, 10].map((n) => [n, `${n}/5`])} value=${v.level} onPick=${(level) => onChange({ level })} />`}
      <${Choice} label="Stars" options=${[3, 4, 5, 6].map((n) => [n, starText(n)])} value=${v.stars} off=${(n) => n < pair.base} onPick=${(stars) => onChange({ stars, ex: stars < 6 ? false : v.ex })} />
      ${pair.ex && html`<${Choice} label="EX Role" options=${[[false, 'Locked'], [true, 'Unlocked']]} value=${!!v.ex} off=${(x) => x && v.stars < 6} onPick=${(ex) => onChange({ ex })} note=${v.stars < 6 && 'An EX Role needs the EX star.'} />`}
      <${Choice} label="Energy cap" options=${[60, 62, 64, 66, 68, 70].map((n) => [n, `${n}`])} value=${cap} off=${(n) => n > maxCap(v.level)} onPick=${(c) => onChange({ cap: c })} note=${maxCap(v.level) < 70 && `At ${v.level}/5, the game stops at ${maxCap(v.level)}.`} />
    </div>`;
  };

  const plain = (t) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), match = (pair, q) => plain(pair.name).includes(plain(q.trim()));
  const Finder = ({ onPick, among = PAIRS, id, label = 'Name of the trainer or the Pokémon', side }) => {
    const [q, setQ] = useState('');
    const hits = q.trim() ? among.filter((p) => match(p, q)) : [];
    return html`<div class="finder"><label for=${id}>${label}</label><input id=${id} type="search" autocomplete="off" value=${q} onInput=${(e) => setQ(e.target.value)} />
      ${q.trim() && html`<ul>${hits.slice(0, 12).map((p) => html`<li><button type="button" onClick=${() => { setQ(''); onPick(p); }}><${Icon} pair=${p} size="40" /><span>${p.name}</span>${side?.(p)}</button></li>`)}</ul>${hits.length === 0 ? html`<p class="soft">No pair has that name.</p>` : hits.length > 12 ? html`<p class="soft">${hits.length - 12} more. Type a little more.</p>` : null}`}</div>`;
  };

  // What a search finds outside of the tiles: the pairs kept from the old save, then those the player can add
  const Others = ({ v, q, onAdd, found }) => {
    if (!q?.trim()) return null;
    const hits = PAIRS.filter((p) => !v.entries.has(p.key) && match(p, q)), kept = [...v.kept, ...v.down.filter((d) => d.gone && d.undone)].filter((k) => match(k.pair, q));
    return html`${kept.length > 0 && html`<p class="soft">On no screenshot, so kept as in your old save: ${kept.slice(0, 5).map((k, i) => html`${i > 0 && ', '}<b>${k.pair.name}</b> ${say(k.before)}`)}${kept.length > 5 && `, and ${kept.length - 5} more`}.</p>`}${!found && !kept.length && !hits.length && html`<p class="soft">No pair has that name.</p>`}${hits.length > 0 && html`<div class="finder"><p class="soft">Not in your box. Tap one to add it:</p><ul>${hits.slice(0, 5).map((p) => html`<li><button type="button" onClick=${() => onAdd(p)}><${Icon} pair=${p} size="40" /><span>${p.name}</span></button></li>`)}</ul>${hits.length > 5 && html`<p class="soft">${hits.length - 5} more. Type a little more.</p>`}</div>`}`;
  };

  /* One line of a regression: what changed is the only thing in colour. */
  const Bits = ({ v, hot = [], tone }) => html`<span class="bits">${[
    ['level', `${v.level}/5`], ['stars', starText(v.stars)], ['ex', v.ex ? 'R' : hot.includes('ex') ? 'no R' : ''], ['cap', v.cap > 60 ? `+${v.cap - 60}E` : hot.includes('cap') ? '+0E' : ''],
  ].filter(([, t]) => t).map(([f, t]) => html`<span class=${hot.includes(f) ? tone : ''}>${t}</span>`)}</span>`;

  const optionName = (check, key) => (check.kind === 'twin' ? (key === '001|0869' ? 'The one from February 2024' : 'The one from February 2025') : known(key).name);
  const valueName = (check, n) => (check.field === 'both' ? `${n.level}/5 and ${n.cap}` : check.field === 'cap' ? `${n}` : `${n}/5`);
  // Where a value comes from, under the button that offers it
  const origin = (check, n, old) => [n === check.options[0] && check.field !== 'both' && check.kind !== 'differ' && 'as read', old && (check.field === 'both' ? old.level === n.level && old.cap === n.cap : old[check.field] === n) && 'in your old save'].filter(Boolean).join(', ');
  const question = (check) => ({ pair: 'Which pair is this?', unknown: 'Which pair is this?', twin: 'Which Player & Alcremie is this?', level: 'What is its move level?', differ: 'Which move level is right?', cap: 'What is its energy cap?', combo: 'Which one is right?' }[check.kind]);

  const Notice = () => html`<footer class="legal"><p>Unofficial fan project: free, no ads, no donations. Not affiliated with or endorsed by DeNA, The Pokémon Company, Nintendo, Creatures Inc. or GAME FREAK inc.</p><p>©DeNA ©Pokémon/Nintendo/Creatures/GAME FREAK. TM, ®, and character names are trademarks of Nintendo.</p><p>Rights holders: please open an issue on GitHub if something should be removed.</p><p>Credits: SyncPairsTracker (pair list, icons), Pokebip (portraits used to compute the reference points).</p><p>Host: GitHub, Inc., 88 Colin P Kelly Jr St, San Francisco, CA 94107.</p></footer>`;

  const TRACKER = 'https://pomasters.github.io/SyncPairsTracker/';
  const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
  window.Parts = { html, useState, useMemo, useRef, useEffect, useScan, useBack, copy, Tile, Icon, Proof, Sketch, Path, Language, Values, Finder, Others, match, Bits, optionName, valueName, origin, question, Notice, TRACKER, plural, say, known, drawn };
  window.Variants = {};
})();
