// PROTOTYPE. A box drawn at random, made-up readings, and the rules of
// https://github.com/jrazorx/SyncPairsScanner/issues/7 that turn them into a tracker save.
// No page in here: every screen of the three variants is drawn from what view() returns.
(() => {
  const dice = (seed) => () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const named = (name) => PAIRS.find((p) => p.name === name);
  const FIELDS = ['level', 'stars', 'ex', 'cap'];
  const maxCap = (level) => 60 + 2 * Math.min(5, level);
  const starText = (stars) => (stars === 6 ? 'EX' : `${stars}★`);
  // The same words as SyncPairsTracker's "Export as text": 5 stars go without saying.
  const say = (v) => `[${v.level}/5${v.stars === 6 ? ' EX' : v.stars === 5 ? '' : ` ${v.stars}★`}${v.ex ? ' R' : ''}${v.cap > 60 ? ` +${v.cap - 60}E` : ''}]`;
  const nth = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'}`;

  // A pair the scanner's data does not know yet. Its name is only here to draw it.
  const NEWCOMER = { key: 'newcomer', name: 'Somebody (New) & Something', type: 'Poison', role: 'Field', ex: 'Tech', base: 5, sa: false, day: 99999 };
  const NOWHERE = 'Lear & Hoopa';

  function randomValues(pair, r) {
    const stars = r() < 0.5 ? 6 : Math.max(pair.base, r() < 0.5 ? 5 : 3);
    let level = r() < 0.5 ? 1 : r() < 0.5 ? 2 : r() < 0.5 ? 3 : r() < 0.4 ? 4 : 5;
    if (level === 5 && pair.sa && r() < 0.4) level = 6 + Math.floor(r() * 3);
    const cap = r() < 0.55 ? 60 : 60 + 2 * Math.floor(r() * (Math.min(5, level) + 1));
    return { stars, level, ex: pair.ex ? stars === 6 && r() < 0.35 : null, cap, used: cap === 70 && r() < 0.6 ? 70 : cap - Math.floor(r() * 7) };
  }

  const SCENARIOS = [
    { id: 'usual', name: 'Usual case', about: 'Both tabs and a tracker save. Three readings to check, three pairs went down.' },
    { id: 'clean', name: 'Nothing to check', about: 'Both tabs and a tracker save. Everything was read, nothing went down.' },
    { id: 'missing', name: 'Forgotten screenshot', about: '20 pairs are missing, two pictures were set aside, and one pair is new in the game.' },
    { id: 'first', name: 'First time', about: 'No tracker save, and the EX Role tab only.' },
    { id: 'rough', name: 'Everything goes wrong', about: 'Compressed pictures that are also older than the tracker save.' },
  ];

  function make(id) {
    const r = dice({ usual: 11, clean: 12, missing: 13, first: 14, rough: 15 }[id]);
    const must = new Map(), checks = [], base = new Map();
    const put = (name, v) => { const pair = name.key ? name : named(name); must.set(pair.key, { pair, ...v }); return pair.key; };
    const ask = (key, check) => checks.push({ id: `${check.kind}-${key}`, key, ...check });

    // ---- What each scenario adds to the random box
    const CYN = { stars: 6, level: 2, ex: false, cap: 62, used: 61 };
    if (id === 'usual' || id === 'first') {
      const key = put('Cynthia (Arc Suit) & Garchomp', CYN);
      ask(key, { kind: 'pair', field: 'pair', tab: 'ex', blur: 'face', options: [key, named('Cynthia & Garchomp').key], why: 'Two pairs fit this tile.' });
    }
    if (id === 'usual') {
      ask(put('Raihan & Duraludon', { stars: 6, level: 3, ex: false, cap: 60, used: 58 }), { kind: 'level', field: 'level', tab: 'ex', blur: 'level', over: 5, options: [3, 5], why: 'The digit is not clear. It could be a 3 or a 5.' });
      ask(put('Diantha & Gardevoir', { stars: 6, level: 5, ex: true, cap: 66, used: 66 }), { kind: 'cap', field: 'cap', tab: 'grid', blur: 'cap', over: 68, options: [66, 68], why: 'The last digit is not clear. It could be a 6 or an 8.' });
      put('Brock & Kabutops', { stars: 6, level: 5, ex: false, cap: 66, used: 66 });
      put('Marnie & Morpeko', { stars: 6, level: 5, ex: false, cap: 60, used: 60 });
      put('Volkner & Luxray', { stars: 6, level: 6, ex: null, cap: 70, used: 70 });
    }
    if (id === 'missing') {
      const key = put(NEWCOMER, { stars: 5, level: 1, ex: false, cap: 60, used: 12 });
      ask(key, { kind: 'unknown', field: 'pair', tab: 'ex', options: [], why: 'No pair on the list fits. It may be new in the game.' });
      ask(put('Raihan & Duraludon', { stars: 6, level: 4, ex: false, cap: 60, used: 58 }), { kind: 'differ', field: 'level', tab: 'ex', options: [4, 3], why: 'Two screenshots disagree: one shows 4/5, the other 3/5.' });
    }
    if (id === 'first') {
      const pair = PAIRS.filter((p) => p.name === 'Player & Alcremie')[1];
      ask(put(pair, { stars: 5, level: 4, ex: null, cap: 60, used: 40 }), { kind: 'twin', field: 'pair', tab: 'ex', options: PAIRS.filter((p) => p.name === 'Player & Alcremie').map((p) => p.key).reverse(), why: 'The game has two of them, and they look exactly the same.' });
    }

    // ---- The box, in the order of the EX Role tab: locked, unlocked, then dimmed, newest first
    const want = 412 - must.size;
    const crowd = PAIRS.filter((p) => !must.has(p.key) && !/Player & Alcremie|Lear & Hoopa|Cynthia.*Garchomp/.test(p.name)).map((p) => [r(), p]).sort((a, b) => a[0] - b[0]).slice(0, want).map(([, pair]) => ({ pair, ...randomValues(pair, r) }));
    const group = (t) => (t.ex === false ? 0 : t.ex ? 1 : 2);
    const box = [...must.values(), ...crowd].sort((a, b) => group(a) - group(b) || b.pair.day - a.pair.day || (a.pair.key < b.pair.key ? -1 : 1));
    box.forEach((t, i) => { t.i = i; t.row = Math.floor(i / 4) + 1; t.col = (i % 4) + 1; });

    // ---- The tracker save the player already had: today's box, with some values changed back
    const free = box.filter((t) => !must.has(t.pair.key));
    const some = (n) => Array.from({ length: n }, () => free.splice(Math.floor(r() * free.length), 1)[0]);
    const lower = { usual: 17, clean: 9, missing: 12, first: 0, rough: 6 }[id], fresh = { usual: 4, clean: 1, missing: 3, first: 0, rough: 0 }[id], higher = { rough: 87 }[id] || 0;
    for (const t of box) base.set(t.pair.key, { stars: t.stars, level: t.level, ex: t.ex || false, cap: t.cap, hearts: Math.floor(r() * 4096).toString(16).toUpperCase().padStart(3, '0') });
    some(fresh).forEach((t) => base.delete(t.pair.key));
    some(lower).forEach((t) => {
      const b = base.get(t.pair.key);
      if (t.ex) b.ex = false; else if (t.level > 1) b.level = Math.max(1, t.level - 1 - Math.floor(r() * 2)); else if (t.stars > t.pair.base) b.stars = t.stars - 1; else { t.level = 2; b.level = 1; }
      b.cap = Math.min(b.cap, maxCap(b.level));
    });
    some(higher).forEach((t) => {
      const b = base.get(t.pair.key);
      if (t.level < 5) b.level = t.level + 1; else if (t.ex === false && t.stars === 6) b.ex = true; else { b.cap = t.cap; if (t.cap > 60) { t.cap -= 2; t.used = Math.min(t.used, t.cap); } else { t.level = 4; b.level = 5; } }
    });
    base.delete('newcomer');
    if (id === 'usual') {
      Object.assign(base.get(named('Brock & Kabutops').key), { ex: true });
      Object.assign(base.get(named('Marnie & Morpeko').key), { ex: true, level: 3 });
      Object.assign(base.get(named('Volkner & Luxray').key), { level: 5 });
      base.set(named(NOWHERE).key, { stars: 5, level: 1, ex: false, cap: 60, hearts: '000' });
    }

    // ---- Compressed pictures: the small digits of the caps are the first to go
    if (id === 'rough') {
      const caps = box.filter((t) => t.cap > 60 && t.cap < 70).slice(0, 58);
      caps.forEach((t) => ask(t.pair.key, { kind: 'cap', field: 'cap', tab: 'grid', blur: 'cap', over: t.cap === 68 ? 66 : t.cap + 2, options: [t.cap, t.cap === 68 ? 66 : t.cap + 2], why: 'The digits are not clear.' }));
      box.filter((t) => t.level === 3 && !caps.includes(t)).slice(0, 4).forEach((t) => ask(t.pair.key, { kind: 'level', field: 'level', tab: 'ex', blur: 'level', over: 5, options: [3, 5], why: 'The digit is not clear. It could be a 3 or a 5.' }));
      const odd = box.find((t) => t.level === 1 && !checks.some((c) => c.key === t.pair.key));
      odd.cap = 70; odd.used = 64;
      ask(odd.pair.key, { kind: 'combo', field: 'both', tab: 'grid', options: [{ level: 5, cap: 70 }, { level: 1, cap: 60 }], why: '70 energy needs a move level of 5/5, and this tile seems to show 1/5. One of the two is misread.' });
    }

    const order = ['unknown', 'pair', 'twin', 'differ', 'combo', 'level', 'cap'];
    checks.sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
    checks.forEach((c) => { c.i = box.findIndex((t) => t.pair.key === c.key); });

    const gap = id === 'missing' ? { from: 136, to: 155 } : null;
    if (gap) for (const t of box.slice(gap.from, gap.to + 1)) if (!base.has(t.pair.key)) base.set(t.pair.key, { stars: t.stars, level: t.level, ex: t.ex || false, cap: t.cap, hearts: '000' });
    return {
      id, box, checks, base: id === 'first' ? null : base, counted: 412, gap, shots: 18,
      given: { ex: true, grid: id !== 'first', base: id !== 'first' },
      lowered: id === 'usual' ? { [named('Volkner & Luxray').key]: { level: 5 } } : {},
      aside: id === 'missing' ? [
        { name: 'Screenshot_1142.png', what: 'It was cropped.', todo: 'Give the original picture.' },
        { name: 'Screenshot_1139.png', what: 'It shows the Level Up tab.', todo: 'Only EX Role and Sync Grid are read.' },
      ] : id === 'rough' ? [{ name: 'IMG-0231.jpg', what: 'It is not the Upgrades screen.', todo: 'Nothing to do if it got there by mistake.' }] : [],
      noCount: id === 'rough', filter: id === 'rough', compressed: id === 'rough',
    };
  }

  const start = (sc, stage) => ({
    stage, given: stage === 'start' ? { ex: false, grid: false, base: false } : { ...sc.given }, busy: null,
    answers: {}, trusted: {}, undone: {}, edits: {}, added: [], filled: false, goOn: false, count: null, outfit: 'Scottie', nick: '', copied: {}, game: 'English',
  });

  /* Everything a screen may show, worked out again after each tap. */
  function view(sc, s) {
    const known = (key) => PAIRS.find((p) => p.key === key);
    const base = s.given.base ? sc.base : null;
    const inGap = (i) => sc.gap && !s.filled && i >= sc.gap.from && i <= sc.gap.to;
    const checks = s.given.ex ? sc.checks.filter((c) => (c.tab === 'ex' || s.given.grid) && !inGap(c.i)) : [];
    const open = checks.filter((c) => s.answers[c.id] === undefined && !s.edits[c.i]);
    const entries = new Map(), removed = new Set(), down = [], up = [], fresh = [], list = [], tiles = [];
    const place = (t) => `row ${t.row}, ${nth(t.col)} tile`;

    // A pair added by hand is one more tile, after the last one
    const byHand = s.added.map((a, k) => ({ ...a.v, pair: a.pair, i: sc.box.length + k, used: 60, added: true }));
    if (s.given.ex) for (const t of [...sc.box, ...byHand]) {
      if (inGap(t.i)) { tiles.push({ ...t, hole: true }); continue; }
      const mine = checks.filter((c) => c.i === t.i), edit = s.edits[t.i];
      const v = { stars: t.stars, level: t.level, ex: t.ex, cap: s.given.grid ? t.cap : null, used: t.used };
      let pair = t.pair.key === 'newcomer' ? null : t.pair, unlisted = false;
      for (const c of mine) {
        const a = s.answers[c.id];
        if (c.field === 'pair') {
          if (a === 'unlisted') { pair = null; unlisted = true; } else if (a) pair = known(a); else if (c.kind === 'twin' || c.kind === 'unknown') pair = null;
        } else if (a !== undefined) Object.assign(v, c.field === 'both' ? a : { [c.field]: a });
      }
      if (edit) { if (edit.gone) { removed.add((edit.pair || pair)?.key); tiles.push({ ...t, gone: true }); continue; } pair = edit.pair || pair; Object.assign(v, edit.v); }
      const ask = mine.find((c) => open.includes(c));
      const tile = { ...t, ...v, pair, shown: t.pair, ask, unlisted, mark: ask ? 'ask' : unlisted ? 'later' : null };
      tiles.push(tile);
      if (!pair) {
        if (unlisted) list.push({ kind: 'later', text: `${s.nick || 'A new pair'} (EX Role tab, ${place(t)}) ${say({ ...v, cap: v.cap || 60 })}: not written. Tick it once SyncPairsTracker lists it.` });
        else list.push({ kind: 'open', text: `${ask.kind === 'twin' ? 'Player & Alcremie' : 'An unknown pair'} (EX Role tab, ${place(t)}) ${say({ ...v, cap: v.cap || 60 })}: not written. ${ask.kind === 'twin' ? 'Tick the one you have.' : 'Look which pair it is, then tick it.'}` });
        continue;
      }
      const old = base && base.get(pair.key);
      const now = { stars: v.stars, level: v.level, ex: !!v.ex, cap: v.cap || (old ? Math.min(old.cap, maxCap(v.level)) : 60) };
      if (old) {
        const lost = FIELDS.filter((f) => now[f] < old[f]), won = FIELDS.filter((f) => now[f] > old[f]);
        if (lost.length) {
          const line = { key: pair.key, pair, tile, before: { ...old }, after: { ...now }, lost, won, undone: !!s.undone[pair.key] };
          if (line.undone) lost.forEach((f) => { now[f] = old[f]; });
          line.written = { ...now };
          down.push(line);
          if (!tile.mark) tile.mark = line.undone ? null : 'down';
        } else if (won.length) { up.push({ key: pair.key, pair, tile, before: old, after: { ...now }, won }); tile.mark = tile.mark || 'up'; }
      } else if (base) { fresh.push({ key: pair.key, pair, tile, after: { ...now } }); tile.mark = tile.mark || 'new'; }
      const low = sc.lowered[pair.key];
      if (low && now.level > low.level) {
        list.push({ kind: 'later', text: `${pair.name} ${say(now)}: written as ${low.level}/5. Set it to ${now.level}/5 once SyncPairsTracker lists its superawakening.` });
        now.level = low.level;
      }
      for (const c of open.filter((x) => x.i === t.i && x.field !== 'pair')) list.push({ kind: 'open', text: `${pair.name} ${say(now)}: ${{ cap: 'the energy cap was not clear', level: 'the move level was not clear', both: 'the move level and the energy cap do not go together' }[c.field]}. Compare it with the game.` });
      for (const c of open.filter((x) => x.i === t.i && x.field === 'pair')) list.push({ kind: 'open', text: `${pair.name} ${say(now)}: it could also be ${known(c.options[1]).name}. Compare it with the game.` });
      entries.set(pair.key, { ...now, hearts: old ? old.hearts : '000' });
    }

    const missing = sc.gap && !s.filled && s.given.ex ? sc.gap.to - sc.gap.from + 1 : 0;
    const counted = sc.noCount ? s.count : sc.counted;
    const complete = s.given.ex && !missing && !sc.filter && counted === sc.box.length && !open.some((c) => c.field === 'pair');
    const kept = [];
    if (base && s.given.ex) for (const [key, old] of base) {
      if (entries.has(key) || removed.has(key)) continue;
      const pair = known(key);
      if (complete) {
        const undone = !!s.undone[key];
        down.push({ key, pair, before: { ...old }, gone: true, undone, lost: FIELDS });
        if (undone) entries.set(key, { ...old });
      } else { kept.push({ key, pair, before: { ...old } }); entries.set(key, { ...old }); }
    }

    const notes = [];
    if (s.given.ex && !s.given.grid) notes.push(base ? 'No screenshot shows the energy caps. Those of your old save were kept.' : 'No screenshot shows the energy caps. They were all set to 60.');
    if (missing) notes.push(`${missing} pairs are on no screenshot, between ${sc.box[sc.gap.from - 1].pair.name} and ${sc.box[sc.gap.to + 1].pair.name}.${base ? ' Those of your old save were kept as they were.' : ''}`);

    const trusted = checks.filter((c) => s.trusted[c.id]).length;
    if (trusted) notes.push(`${trusted} values were not clear and were accepted as they were read. The original screenshots would settle them.`);

    // Written like SyncPairsTracker's own export, in the order of its list
    const code = `{${PAIRS.filter((p) => entries.has(p.key)).map((p) => {
      const v = entries.get(p.key), player = /^Player/.test(p.name);
      return `"${p.key}":"${v.level - 1}|${player ? (v.stars - p.base) * 2 + (s.outfit === 'Bettie' ? 1 : 0) : Math.max(0, v.stars - p.base)}|0|${v.hearts}|${v.ex ? 1 : 0}|${(v.cap - 60) / 2}"`;
    }).join(',')}}`;
    const text = [
      'SyncPairsScanner, follow-up list of 25 December 2026',
      ...[['To do later on SyncPairsTracker', 'later'], ['Not checked', 'open']].flatMap(([title, kind]) => { const l = list.filter((x) => x.kind === kind); return l.length ? ['', `${title}:`, ...l.map((x) => `- ${x.text}`)] : []; }),
      ...(notes.length ? ['', ...notes] : []),
    ].join('\n');

    return {
      tiles, checks, open, down, lower: down.filter((d) => !d.undone), up, fresh, kept, missing, counted, complete,
      seen: tiles.filter((t) => !t.hole && !t.gone && !t.added).length, base, entries, total: entries.size, list, notes, follow: list.length + notes.length, text, code,
      around: missing ? { before: sc.box[sc.gap.from - 1].pair.name, after: sc.box[sc.gap.to + 1].pair.name, part: (sc.gap.from + 10) / sc.box.length } : null,
    };
  }

  const PATHS = {
    English: ['Sync Pairs', 'Upgrades', 'EX Role', 'Sync Grid'], Français: ['Duos', 'Renforcement', 'Rôle EX', 'Plateau Duo-Gemme'],
    Deutsch: ['Gefährten', 'Verstärken', 'EX-Rolle', 'Gefährtensteinbrett'], Español: ['Compis', 'Mejorar', 'Función EX', 'Tablero'],
    Italiano: ['Unità', 'Rinforzo', 'Ruolo EX', 'Teca'], 日本語: ['バディーズ', '強化', 'EXロール', 'ボード'],
    한국어: ['버디즈', '강화', 'EX롤', '보드'], 繁體中文: ['拍檔組合', '強化', 'EX體系', '拍檔石盤'],
  };

  window.Scan = { SCENARIOS, make, start, view, say, starText, maxCap, PATHS, known: (key) => PAIRS.find((p) => p.key === key) };
})();
