// PROTOTYPE. Draws a tile the way the game lays it out, with faces and creatures made up from the
// name of the pair. No picture, font or drawing of the game is used here.
(() => {
  // Same text, same numbers: a pair always gets the same drawing.
  function dice(text) {
    let h = 2166136261;
    for (const c of text) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
    return (n) => {
      h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
      return (h >>> 0) % n;
    };
  }

  const TYPE = {
    Bug: '#8fa329', Dark: '#5b5366', Dragon: '#4f63c6', Electric: '#e0a911', Fairy: '#d975a8', Fighting: '#bd5a2c',
    Fire: '#dd4b39', Flying: '#5d86d6', Ghost: '#6c56a3', Grass: '#4b9a4a', Ground: '#a5713c', Ice: '#4fb3bd',
    Normal: '#8b8f98', Poison: '#9150ab', Psychic: '#d8568a', Rock: '#8a7a55', Steel: '#6f8797', Water: '#3b86cf',
  };
  const SKIN = ['#fbe1d0', '#f7d2b9', '#efc09d', '#efc09d', '#d79d74', '#b4764f', '#8a5938'];
  const HAIR = ['#2d2b35', '#4b3429', '#7c4b2c', '#a9713d', '#e3b550', '#f2dc93', '#b9422f', '#da6d4b', '#4e62b3', '#3e9089', '#7c51a4', '#da8bae', '#c5c9d3', '#3f7040'];
  const CLOTHES = [['#2f5d8a', '#f5f5f5'], ['#c43c3c', '#2b2b33'], ['#2f8f6b', '#f5d55f'], ['#4c4074', '#eaa3c2'], ['#eef0f3', '#3f6fb5'], ['#e58c2c', '#4b302a'], ['#252b34', '#d83445'], ['#6fb2da', '#ffffff'], ['#8c5b3d', '#f1e3c4'], ['#d9608c', '#5b2b4b']];

  const shade = (hex, k) => '#' + [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k).toString(16).padStart(2, '0');
  }).join('');

  function trainer(name) {
    const who = dice(name.replace(/ \(.*\)/, '') + '*');
    const wears = dice(name + '#');
    const skin = SKIN[who(SKIN.length)], hair = HAIR[who(HAIR.length)], back = who(8), front = who(6), eyes = who(4);
    const [cloth, trim] = CLOTHES[wears(CLOTHES.length)], collar = wears(4), extra = /\(/.test(name) ? 1 + wears(5) : wears(9);
    const dark = shade(hair, -0.28), line = shade(skin, -0.45);
    const behind = [
      '<ellipse cx="70" cy="60" rx="29" ry="29"/>',
      '<path d="M40 62Q38 29 70 29Q102 29 100 62L107 116Q92 124 85 108L55 108Q48 124 33 116Z"/>',
      '<path d="M40 62Q39 29 70 29Q101 29 100 62L102 88Q92 98 84 90L56 90Q48 98 38 88Z"/>',
      '<ellipse cx="70" cy="58" rx="28" ry="28"/><path d="M90 40Q128 44 118 100Q108 98 104 74Q100 60 88 56Z"/>',
      '<ellipse cx="70" cy="58" rx="28" ry="27"/><path d="M50 42Q18 46 22 100Q36 98 42 68Z M90 42Q122 46 118 100Q104 98 98 68Z"/>',
      '<path d="M42 72L31 54L43 51L37 33L54 39L58 21L70 34L85 21L87 39L104 33L98 51L109 55L98 72Z"/>',
      '<ellipse cx="70" cy="58" rx="28" ry="27"/><circle cx="70" cy="27" r="12"/>',
      '<circle cx="46" cy="54" r="15"/><circle cx="55" cy="39" r="14"/><circle cx="70" cy="33" r="14"/><circle cx="85" cy="39" r="14"/><circle cx="94" cy="54" r="15"/><circle cx="98" cy="72" r="12"/><circle cx="42" cy="72" r="12"/>',
    ][back];
    const bangs = [
      '<path d="M45 64Q43 33 70 33Q97 33 95 64Q89 55 82 57Q76 51 70 57Q63 51 57 57Q51 55 45 64Z"/>',
      '<path d="M45 66Q42 33 70 33Q98 33 95 64Q92 51 80 46Q66 62 45 66Z"/>',
      '<path d="M45 64L43 46Q52 32 70 32Q90 32 97 47L95 64L87 52L82 64L75 51L69 65L62 52L56 63Z"/>',
      '<path d="M45 68Q41 33 70 33Q99 33 95 68Q91 50 71 41Q49 50 45 68Z"/>',
      '<path d="M45 64Q43 33 70 33Q97 33 95 64Q90 52 84 50Q74 50 67 59Q63 77 53 84Q45 74 45 64Z"/>',
      '<path d="M47 57Q47 35 70 35Q93 35 93 57Q86 45 70 45Q54 45 47 57Z"/>',
    ][front];
    const eye = (x) => [
      `<ellipse cx="${x}" cy="71" rx="3.6" ry="5" fill="#2c2a33"/><circle cx="${x + 1.2}" cy="69" r="1.5" fill="#fff"/>`,
      `<path d="M${x - 5} 70Q${x} 66 ${x + 5} 70Q${x} 75 ${x - 5} 70Z" fill="#2c2a33"/><circle cx="${x + 1}" cy="69.6" r="1.1" fill="#fff"/>`,
      `<path d="M${x - 4.5} 72Q${x} 66.5 ${x + 4.5} 72" fill="none" stroke="#2c2a33" stroke-width="2.2" stroke-linecap="round"/>`,
      `<ellipse cx="${x}" cy="71" rx="4.4" ry="5.8" fill="${shade(hair, -0.35)}"/><circle cx="${x + 1.4}" cy="68.6" r="2" fill="#fff"/>`,
    ][eyes];
    const hat = {
      1: `<path d="M44 53Q43 23 70 23Q97 23 96 53Q70 43 44 53Z" fill="${cloth}"/><path d="M38 57Q70 40 105 56Q100 62 70 53Q48 54 38 57Z" fill="${trim}"/><circle cx="70" cy="35" r="5" fill="${trim}"/>`,
      2: `<path d="M44 52Q70 36 96 52L96 59Q70 44 44 59Z" fill="${trim}"/><circle cx="91" cy="50" r="5" fill="${cloth}"/>`,
      3: `<g fill="none" stroke="#33313c" stroke-width="2"><circle cx="60" cy="71" r="8"/><circle cx="80" cy="71" r="8"/><path d="M68 70Q70 68 72 70"/></g>`,
      4: `<g fill="${trim}" stroke="${shade(trim, -0.3)}" stroke-width=".8"><circle cx="90" cy="42" r="5"/><circle cx="96" cy="48" r="5"/><circle cx="88" cy="50" r="5"/></g><circle cx="91.5" cy="46.8" r="3" fill="${cloth}"/>`,
      5: `<ellipse cx="70" cy="46" rx="42" ry="9" fill="${shade(cloth, -0.18)}"/><path d="M48 45Q48 18 70 18Q92 18 92 45Q70 50 48 45Z" fill="${cloth}"/><path d="M48 41Q70 47 92 41L92 46Q70 51 48 46Z" fill="${trim}"/>`,
    }[extra] || '';
    const neck = [
      `<path d="M56 106L70 126L84 106L78 101L70 113L62 101Z" fill="${trim}"/>`,
      `<path d="M50 107Q70 124 90 107L92 115Q70 132 48 115Z" fill="${trim}"/>`,
      `<path d="M68 112H72V150H68Z" fill="${trim}"/><path d="M54 106L70 114L86 106L88 113L70 122L52 113Z" fill="${shade(cloth, 0.18)}"/>`,
      `<path d="M62 102L70 110L78 102V108L70 116L62 108Z" fill="${trim}"/><circle cx="70" cy="124" r="3" fill="${trim}"/>`,
    ][collar];
    return `<g fill="${dark}">${behind}</g>
      <path d="M24 150Q26 112 56 106L62 98H78L84 106Q114 112 116 150Z" fill="${cloth}"/>
      <path d="M61 88H79V103Q70 112 61 103Z" fill="${shade(skin, -0.14)}"/>${neck}
      <path d="M46 60Q45 92 70 96Q95 92 94 60Q94 38 70 38Q46 38 46 60Z" fill="${skin}"/>
      ${eye(60)}${eye(80)}
      <path d="M54 62Q59 59 64 62M76 62Q81 59 86 62" stroke="${dark}" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M65 84Q70 ${83 + who(6)} 75 84" stroke="${line}" stroke-width="1.8" fill="none" stroke-linecap="round"/>
      <g fill="${hair}">${bangs}</g>${hat}`;
  }

  function pokemon(name, type) {
    const d = dice(name + '~');
    const ring = TYPE[type], coat = HAIR.concat('#5fae6b', '#e98a3c', '#6aa7dd', '#f0f0f3')[d(18)], mark = shade(coat, d(2) ? 0.55 : -0.4);
    const ears = [
      '<path d="M99 108L97 88L109 100Z M125 108L127 88L115 100Z"/>',
      '<circle cx="99" cy="100" r="7"/><circle cx="125" cy="100" r="7"/>',
      '<ellipse cx="104" cy="92" rx="4.5" ry="12" transform="rotate(-12 104 92)"/><ellipse cx="120" cy="92" rx="4.5" ry="12" transform="rotate(12 120 92)"/>',
      `<path d="M102 104Q92 96 96 84Q102 92 108 100Z M122 104Q132 96 128 84Q122 92 116 100Z" fill="${mark}"/>`,
      `<path d="M112 102Q106 84 112 82Q120 88 116 102Z" fill="${mark}"/>`,
      '<path d="M96 114Q84 108 90 100Q96 104 101 108Z M128 114Q140 108 134 100Q128 104 123 108Z"/>',
      '',
    ][d(7)];
    const body = ['<ellipse cx="112" cy="116" rx="17" ry="15"/>', '<path d="M94 118Q96 100 112 100Q128 100 130 118Q126 134 112 134Q98 134 94 118Z"/>', '<circle cx="112" cy="114" r="16"/>'][d(3)];
    const face = [
      `<ellipse cx="112" cy="121" rx="8" ry="5.5" fill="${shade(coat, 0.5)}"/><circle cx="112" cy="118.6" r="1.7" fill="#2c2a33"/>`,
      `<path d="M107 120Q112 125 117 120" stroke="#2c2a33" stroke-width="1.6" fill="none" stroke-linecap="round"/><circle cx="101" cy="119" r="3" fill="#ef8d87" opacity=".75"/><circle cx="123" cy="119" r="3" fill="#ef8d87" opacity=".75"/>`,
      `<path d="M112 116L117 121L112 124L107 121Z" fill="${mark}"/>`,
    ][d(3)];
    const mask = [`<path d="M112 99L117 108H107Z" fill="${mark}"/>`, `<path d="M95 110Q112 104 129 110V114Q112 108 95 114Z" fill="${mark}"/>`, ''][d(3)];
    return `<circle cx="112" cy="108" r="28" fill="${shade(ring, 0.72)}"/><g fill="${coat}">${ears}${body}</g>${mask}
      <circle cx="105.5" cy="112" r="2.6" fill="#2c2a33"/><circle cx="118.5" cy="112" r="2.6" fill="#2c2a33"/><circle cx="106.3" cy="111.2" r=".9" fill="#fff"/><circle cx="119.3" cy="111.2" r=".9" fill="#fff"/>${face}`;
  }

  // Our own digits and letters, as strokes in a box of 10 by 14.
  const PEN = {
    0: 'M2 4Q2 1 5 1Q8 1 8 4V10Q8 13 5 13Q2 13 2 10Z', 1: 'M3 3.6L5.6 1V13', 2: 'M2 4Q2 1 5 1Q8 1 8 4Q8 6 2 13H8.4',
    3: 'M2 3Q3 1 5 1Q8 1 8 4Q8 6.8 4.6 6.8Q8.4 6.8 8.4 10Q8.4 13 5 13Q2.4 13 1.6 11', 4: 'M6.5 13V1L1.5 9.5H8.8',
    5: 'M8 1H2.8L2.3 6.4Q3.6 5.4 5 5.4Q8.4 5.5 8.4 9.2Q8.4 13 5 13Q2.6 13 1.6 11.4', 6: 'M7.6 2.4Q6.6 1 5 1Q1.8 1.2 1.8 8.6Q1.8 13 5 13Q8.3 13 8.3 9.4Q8.3 6 5 6Q2.4 6 1.8 9',
    7: 'M1.8 1H8.2L4.2 13', 8: 'M5 6.6Q2 6.6 2 3.8Q2 1 5 1Q8 1 8 3.8Q8 6.6 5 6.6Q1.6 6.8 1.6 9.9Q1.6 13 5 13Q8.4 13 8.4 9.9Q8.4 6.8 5 6.6',
    9: 'M2.4 11.6Q3.4 13 5 13Q8.2 12.8 8.2 5.4Q8.2 1 5 1Q1.7 1 1.7 4.6Q1.7 8 5 8Q7.6 8 8.2 5', '/': 'M1.6 14L7.6 0',
    E: 'M8 1H2.5V13H8M2.5 7H7', X: 'M1.8 1L8.4 13M8.4 1L1.8 13', M: 'M1.2 13V1L5 8L8.8 1V13', A: 'M1.4 13L5 1L8.6 13M2.8 9H7.2',
  };
  const word = (text, x, y, size, ink, edge, fat = 2.4) => {
    const k = size / 14, d = [...text].map((c, i) => `<path d="${PEN[c]}" transform="translate(${i * 11} 0)"/>`).join('');
    return `<g transform="translate(${x} ${y}) scale(${k})" fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="${edge}" stroke-width="${fat + 3}">${d}</g><g stroke="${ink}" stroke-width="${fat}">${d}</g></g>`;
  };
  const star = (x, y, on) => {
    const p = [...Array(10)].map((_, i) => { const r = i % 2 ? 4.3 : 9.4, a = -Math.PI / 2 + i * Math.PI / 5; return (x + r * Math.cos(a)).toFixed(1) + ' ' + (y + r * Math.sin(a)).toFixed(1); });
    return `<path d="M${p.join('L')}Z" fill="${on ? '#ffd84a' : '#57524a'}" stroke="${on ? '#8a6410' : '#d9d3c6'}" stroke-width="1.6" stroke-linejoin="round"/>`;
  };
  const ROLE = {
    Support: '<path d="M0 6L-6.5 -1Q-7 -6 -3 -6Q-1 -6 0 -3.4Q1 -6 3 -6Q7 -6 6.5 -1Z" fill="#fff"/>',
    Tech: '<path d="M-2 -7H2L1 2H-1Z M-1.8 4H1.8V7H-1.8Z" fill="#fff"/>',
    Sprint: '<path d="M-7 -6L-1 0L-7 6H-3.4L2.6 0L-3.4 -6Z M0 -6L6 0L0 6H3.4L9 0L3.4 -6Z" fill="#fff" transform="translate(-1 0)"/>',
    Field: '<path d="M-9 6L-2 -5L1 -1L3 -3.6L9 6Z" fill="#fff"/>',
    Multi: '<path d="M-2 -7H2V-2H7V2H2V7H-2V2H-7V-2H-2Z" fill="#fff"/>',
    'Strike (Physical)': '<path d="M-7 -3Q-7 -6 -4 -6H4Q7 -6 7 -2V2Q7 6 2 6H-3Q-7 6 -7 2Z M-4 -6V-1M0 -6V-1M4 -6V-1" fill="#fff" stroke="#2f6d86" stroke-width="1.2"/>',
    'Strike (Special)': '<path d="M0 -8L2 -2.6L8 -4L4 0L8 4L2 2.6L0 8L-2 2.6L-8 4L-4 0L-8 -4L-2 -2.6Z" fill="#fff"/>',
  };
  const roleIcon = (role) => `<path d="M-13 0L-8 -10H8L13 0L8 10H-8Z" fill="#2f7f9b" stroke="#fff" stroke-width="1.6"/>${ROLE[role]}`;

  const FRAME = { 3: ['#b97a4b', '#f0cfae'], 4: ['#8d99a8', '#e6ebf0'], 5: ['#e0a922', '#ffeaa0'], 6: ['#e0a922', '#fff'] };
  const cache = new Map();
  const wrap = (body, box) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}">${body}</svg>`)}`;

  /* What a tile shows. t = { pair, stars, level (1 to 10), tab: 'ex' | 'grid', ex: true | false | null, cap: 60 to 70 | null, used,
     blur: 'level' | 'cap' | 'band' | 'face', over: other digit seen through the blur } */
  window.drawTile = (t, box = '0 0 150 150') => {
    const id = [t.pair.key, t.stars, t.level, t.tab, t.ex, t.cap, t.used, t.blur, t.over, box].join();
    if (cache.has(id)) return cache.get(id);
    const { pair } = t, [who, mon] = pair.name.split(' & '), canEX = pair.canEX !== false;
    const [edge, inner] = FRAME[t.stars], dim = t.tab === 'ex' && !pair.ex, big = t.level > 5;
    const back = t.stars === 6
      ? '<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ffb3c4"/><stop offset=".3" stop-color="#ffe48f"/><stop offset=".6" stop-color="#a9ecc0"/><stop offset="1" stop-color="#a8c4ff"/></linearGradient>'
      : `<linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${inner}"/><stop offset="1" stop-color="${shade(edge, 0.35)}"/></linearGradient>`;
    const soft = (on, s) => (on ? `<g filter="url(#f)">${s}</g>` : s);
    const glare = (x, y, rx, ry) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="#fff" opacity=".55" filter="url(#g)"/>`;
    const stars = [[21, 17], [40, 17], [59, 17], [30, 34], [49, 34]].map(([x, y], i) => star(x, y, i < t.stars)).join('')
      + (canEX ? word('EX', 65, 27, 15, t.stars === 6 ? '#7a4dff' : '#6d675c', t.stars === 6 ? '#fff' : '#24211c', 3) : '');
    const digit = String(big ? t.level - 5 : t.level);
    const mark = big
      ? '<path d="M24 96Q36 94 40 104Q46 114 38 123Q30 132 18 128Q6 124 8 111Q10 98 24 96Z" fill="#2f78e0" stroke="#173f86" stroke-width="2.4"/><path d="M30 100Q17 98 13 109Q10 119 20 124" stroke="#9fd0ff" stroke-width="2.6" fill="none" stroke-linecap="round"/>'
      : '<path d="M24 95L39 103.500V120.500L24 129L9 120.500V103.500Z" fill="url(#h)" stroke="#2f4f63" stroke-width="2.4"/>';
    const band = (color, text) => `<path d="M16 127H136Q142 127 142 133V137Q142 146 133 146H16Z" fill="${color}"/>${text}`;
    const label = (s) => `<text x="86" y="141.500" font-family="Verdana,Roboto,sans-serif" font-size="12.500" font-weight="700" fill="#fff" text-anchor="middle">${s}</text>`;
    let foot = '';
    if (t.tab === 'ex' && pair.ex) foot = t.blur === 'band' ? band('#96677f', soft(1, label(t.ex ? 'Unlocked' : 'Locked'))) : band(t.ex ? '#cf3d4c' : '#3f86a8', label(t.ex ? 'Unlocked' : 'Locked'));
    if (t.tab === 'grid' && t.cap) {
      const s = `${t.used}/${t.cap}`, x = 86 - s.length * 4.4;
      foot = t.cap === 70 && t.used === 70 ? band('#cf3d4c', word('MAX', 71, 130.500, 13, '#fff', '#8f1f2c'))
        : band('#3f86a8', soft(t.blur === 'cap', word(s, x, 130.500, 13, '#fff', '#1f5470')) + (t.blur === 'cap' ? (t.over ? `<g opacity=".55" filter="url(#f)">${word(String(t.over).slice(-1), x + (s.length - 1) * 11 * 13 / 14, 130.500, 13, '#fff', '#1f5470')}</g>` : '') + glare(110, 137, 15, 7) : ''));
    }
    const lvl = soft(t.blur === 'level', word(digit, 17.500, 103, 18, '#fff', '#1e2b38', 3))
      + (t.blur === 'level' ? (t.over ? `<g opacity=".6" filter="url(#f)">${word(String(t.over), 17.500, 103, 18, '#fff', '#1e2b38', 3)}</g>` : '') + glare(25, 112, 13, 11) : '');
    const svg = wrap(`<defs>${back}<linearGradient id="h" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff9fc0"/><stop offset=".35" stop-color="#ffd97a"/><stop offset=".7" stop-color="#8fe0a2"/><stop offset="1" stop-color="#83b7ff"/></linearGradient>
      <filter id="f" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="1.700"/></filter><filter id="g" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="4"/></filter>
      <clipPath id="c"><rect x="11" y="11" width="128" height="128" rx="9"/></clipPath><clipPath id="p"><circle cx="112" cy="108" r="28"/></clipPath></defs>
      <rect x="3" y="3" width="144" height="144" rx="17" fill="${shade(edge, -0.25)}"/><rect x="5" y="5" width="140" height="140" rx="15" fill="${edge}"/><rect x="11" y="11" width="128" height="128" rx="9" fill="url(#b)"/>
      <g clip-path="url(#c)"><g transform="translate(-1 -1)">${soft(t.blur === 'face', trainer(who))}${dim ? '<rect x="0" y="0" width="150" height="150" fill="#1d1a26" opacity=".42"/>' : ''}</g></g>
      <g clip-path="url(#p)">${soft(t.blur === 'face', pokemon(mon, pair.type))}${dim ? '<circle cx="112" cy="108" r="28" fill="#1d1a26" opacity=".42"/>' : ''}</g><circle cx="112" cy="108" r="28" fill="none" stroke="${TYPE[pair.type]}" stroke-width="5"/>
      ${stars}${word(t.stars === 6 ? '200' : '140', 97, 9, 17, '#fff', '#2f5268', 3)}
      <g transform="translate(20 62)">${roleIcon(pair.role)}</g><circle cx="133" cy="42" r="9" fill="${TYPE[pair.type]}" stroke="#fff" stroke-width="2"/>
      ${foot}${mark}${lvl}`, box);
    cache.set(id, svg);
    return svg;
  };

  // The picture shown next to a tile: only the two portraits. The real page loads SyncPairsTracker's icon instead.
  window.drawIcon = (pair) => {
    const id = 'icon' + pair.key;
    if (cache.has(id)) return cache.get(id);
    const [who, mon] = pair.name.split(' & ');
    const svg = wrap(`<defs><clipPath id="c"><rect x="6" y="6" width="138" height="138" rx="14"/></clipPath><clipPath id="p"><circle cx="112" cy="108" r="28"/></clipPath></defs>
      <rect x="2" y="2" width="146" height="146" rx="18" fill="${TYPE[pair.type]}"/><rect x="6" y="6" width="138" height="138" rx="14" fill="${shade(TYPE[pair.type], 0.72)}"/>
      <g clip-path="url(#c)">${trainer(who)}</g><g clip-path="url(#p)">${pokemon(mon, pair.type)}</g><circle cx="112" cy="108" r="28" fill="none" stroke="${TYPE[pair.type]}" stroke-width="5"/>
      <g transform="translate(23 24)">${roleIcon(pair.role)}</g>`, '0 0 150 150');
    cache.set(id, svg);
    return svg;
  };
})();
