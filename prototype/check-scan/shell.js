// PROTOTYPE. The dark bar at the bottom is not part of the design: it switches the variant, the made-up scan and the
// moment. The address keeps them after a #, such as #b-missing-result, because the page is a plain file with no server.
{
  const { html, render } = htmPreact, { useState, useEffect, useRef, useScan } = Parts;
  const NAMES = { d: 'D: The page and the box', a: 'A: One page', b: 'B: One question at a time', c: 'C: The box' }, KEYS = Object.keys(NAMES);
  const MOMENTS = { start: 'At the start', result: 'Once it is read', save: 'The tracker save' };

  // The made-up scan is really kept in the browser, as soon as anything changes: a phone gives no warning before it closes
  // a page. "New scan" erases it.
  const KEY = 'check-scan-prototype-1';
  const store = (value) => { try { if (value) localStorage.setItem(KEY, JSON.stringify(value)); else localStorage.removeItem(KEY); } catch { /* the page works without it */ } };
  let kept = null;
  try { kept = JSON.parse(localStorage.getItem(KEY)); } catch { /* nothing was kept */ }
  const name = (at) => `${at.variant}-${at.scenario}-${at.moment}`;

  const Phone = ({ variant, scenario, moment, api, alone, from }) => {
    const scan = useScan(scenario, moment, from), { s } = scan;
    useEffect(() => { api[variant] = scan.act; });
    useEffect(() => { if (alone) store(s.given.ex || s.given.base || s.busy || s.resume ? { at: name({ variant, scenario, moment }), s } : null); }, [s, alone]);
    return html`<div class="frame"><${Variants[variant.toUpperCase()]} scan=${scan} /></div>`;
  };

  const read = () => {
    const [variant, scenario, moment] = (location.hash.slice(1) || kept?.at || '').split('-');
    return { variant: NAMES[variant] ? variant : 'd', scenario: Scan.SCENARIOS.some((x) => x.id === scenario) ? scenario : 'usual', moment: MOMENTS[moment] ? moment : 'start' };
  };

  const Shell = () => {
    const [at, setAt] = useState(read), [again, setAgain] = useState(0), [menu, setMenu] = useState(false), [all, setAll] = useState(false), [fake, setFake] = useState(''), api = useRef({}).current;
    const go = (change) => { const next = { ...at, ...change }; setAt(next); setAgain((n) => n + 1); try { history.replaceState(null, '', `#${name(next)}`); } catch { /* fine without */ } };
    const turn = (d) => go({ variant: KEYS[(KEYS.indexOf(at.variant) + d + KEYS.length) % KEYS.length] });
    useEffect(() => {
      const key = (e) => { if (e.target.closest?.('input, textarea, select')) return; if (e.key === 'ArrowLeft') turn(-1); if (e.key === 'ArrowRight') turn(1); };
      const hash = () => { const next = read(); setAt((o) => { if (Object.keys(next).some((k) => next[k] !== o[k])) { setAgain((n) => n + 1); return next; } return o; }); };
      const tap = (e) => {
        const out = e.target.closest?.('a[href*="SyncPairsTracker"]');
        if (out) e.preventDefault();
        setFake(out ? 'Opens SyncPairsTracker. The prototype does not.' : e.target.closest?.('[data-fake]')?.dataset.fake || '');
      };
      addEventListener('keydown', key); addEventListener('hashchange', hash); addEventListener('click', tap);
      return () => { removeEventListener('keydown', key); removeEventListener('hashchange', hash); removeEventListener('click', tap); };
    });
    useEffect(() => { const t = fake && setTimeout(() => setFake(''), 4000); return () => clearTimeout(t); }, [fake]);
    const scenario = Scan.SCENARIOS.find((x) => x.id === at.scenario), shown = all ? ['a', 'b', 'c'] : [at.variant];
    return html`<div class="shell"><main class="phones">${shown.map((variant) => html`<${Phone} key=${[variant, at.scenario, at.moment, again].join()} variant=${variant} scenario=${at.scenario} moment=${at.moment} api=${api} alone=${!all} from=${!again && kept?.at === name(at) ? kept.s : null} />`)}</main>
      <div class="proto" role="toolbar" aria-label="Prototype">${fake && html`<p class="fake" role="status">${fake}</p>`}<button type="button" aria-label="Previous variant" onClick=${() => turn(-1)}>‹</button><strong>${all ? 'A, B and C' : NAMES[at.variant]}</strong><button type="button" aria-label="Next variant" onClick=${() => turn(1)}>›</button>
        <button type="button" class="menu" aria-expanded=${menu} onClick=${() => setMenu(!menu)}>Scan</button>
        ${(menu || innerWidth >= 720) && html`<div class="more"><label for="p-scan">Made-up scan <select id="p-scan" value=${at.scenario} onChange=${(e) => go({ scenario: e.target.value })}>${Scan.SCENARIOS.map((x) => html`<option value=${x.id}>${x.name}</option>`)}</select></label><p>${scenario.about}</p>
          <label for="p-when">Moment <select id="p-when" value=${at.moment} onChange=${(e) => go({ moment: e.target.value })}>${Object.entries(MOMENTS).map(([k, n]) => html`<option value=${k}>${n}</option>`)}</select></label>
          <button type="button" onClick=${() => { shown.forEach((x) => api[x]?.leave()); setMenu(false); }}>The phone closes the page</button><button type="button" class="wide" onClick=${() => setAll(!all)}>${all ? 'One phone' : 'Side by side'}</button></div>`}</div></div>`;
  };
  render(html`<${Shell} />`, document.getElementById('root'));
}
