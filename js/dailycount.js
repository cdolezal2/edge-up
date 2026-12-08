/*
 * The Daily Count: one shoe a day (4 to 6 decks, picked by the date), the same cards and stops for everyone.
 * Cards flash one at a time; every 10 to 20 cards the shoe stops and asks for the running count since the
 * first card. A right answer speeds the cards up. A miss is a strike: the right count is shown, the cards
 * slow down, and 10 seconds go on the clock. Three strikes and the shoe is over. Score: time to finish.
 * Everything comes from a seed made from the date, so no server is needed.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$;
  var EPOCH = Date.UTC(2026, 11, 1), START_MS = 1000, MIN_MS = 200, MAX_MS = 1500, FASTER = 0.9, SLOWER = 1.2, PENALTY = 10000, STRIKES = 3;

  // ---------- dates and seeded randomness ----------
  function dateKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dayNumber(key) { var p = key.split('-'); return Math.round((Date.UTC(+p[0], p[1] - 1, +p[2]) - EPOCH) / 864e5) + 1; }
  function seedFrom(str) { var h = 1779033703 ^ str.length; for (var i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function tag(c) { var r = c >> 2; return r <= 4 ? 1 : r <= 7 ? 0 : -1; }
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0'; }

  // Today's shoe: deck count, shuffled cards and where the stops fall. Practice shoes use a random seed.
  function buildShoe(seedStr) {
    var rnd = mulberry(seedFrom(seedStr)), decks = 4 + Math.floor(rnd() * 3), cards = [];
    for (var d = 0; d < decks; d++) for (var c = 0; c < 52; c++) cards.push(c);
    for (var i = cards.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = cards[i]; cards[i] = cards[j]; cards[j] = t; }
    var stops = [], at = 10;
    while (at < cards.length - 5) { stops.push(at); at += 10 + Math.floor(rnd() * 11); }
    stops.push(cards.length);
    return { decks: decks, cards: cards, stops: stops };
  }
  function countAt(shoe, n) { var t = 0; for (var i = 0; i < n; i++) t += tag(shoe.cards[i]); return t; }

  // ---------- saved days ----------
  var store = C.load('dailyCount', { days: {} });
  var oldDaily = C.load('daily', { days: {} }); // finished days of the earlier Daily still count toward the streak
  function save() { C.save('dailyCount', store); }
  function today() { return dateKey(); }
  function played(k) { return !!((store.days[k] || {}).done || (oldDaily.days[k] || {}).done); }
  function streak() {
    var d = new Date(), n = 0;
    if (!played(dateKey(d))) d.setDate(d.getDate() - 1);
    while (played(dateKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function bestStreak() {
    var keys = Object.keys(store.days).filter(function (k) { return store.days[k].done; }).concat(Object.keys(oldDaily.days).filter(function (k) { return oldDaily.days[k].done; })).sort();
    var best = 0, run = 0, prev = null;
    keys.forEach(function (k) { if (k === prev) return; var d = new Date(k + 'T12:00:00'); if (prev) { var p = new Date(prev + 'T12:00:00'); run = Math.round((d - p) / 864e5) === 1 ? run + 1 : 1; } else run = 1; best = Math.max(best, run); prev = k; });
    return best;
  }

  // ---------- game state ----------
  // g is the game in progress: today's (saved after every card) or a practice shoe (not saved).
  var visible = false, timer = null, clock = null, g = null, shoe = null, pad = '';
  function fresh(practice) {
    return { practice: !!practice, seed: practice ? 'p' + Date.now() : 'count' + today(), started: true, pos: 0, ms: START_MS, strikes: 0, stop: 0,
      log: [], elapsed: 0, penalty: 0, done: false, bust: false, fastest: START_MS, phase: 'ready', waitFor: null };
  }
  function persist() { if (g && !g.practice) { store.days[today()] = g; save(); } }
  function now() { return performance.now(); }
  var segStart = 0;
  function runClock(on) {
    if (on && !segStart) segStart = now();
    if (!on && segStart) { g.elapsed += now() - segStart; segStart = 0; }
  }
  function totalMs() { return g.elapsed + (segStart ? now() - segStart : 0) + g.penalty; }
  function fmt(ms) { var s = ms / 1000, m = Math.floor(s / 60); return (m ? m + ':' + (s - m * 60).toFixed(1).padStart(4, '0') : s.toFixed(1) + 's'); }
  function secs(ms) { return (ms / 1000).toFixed(2).replace(/0$/, '') + 's'; }

  // ---------- flow ----------
  function begin(practice) {
    clearTimeout(timer);
    segStart = 0; g = fresh(practice); shoe = buildShoe(g.seed); g.decks = shoe.decks; g.total = shoe.cards.length;
    persist(); countdown(3);
  }
  function countdown(n) {
    g.phase = 'count'; render(n);
    timer = setTimeout(function () { if (!visible) return; if (n > 1) countdown(n - 1); else { g.phase = 'flash'; runClock(true); render(); next(); } }, 700);
  }
  function next() {
    clearTimeout(timer);
    if (!visible || g.phase !== 'flash') return;
    if (g.pos === shoe.stops[g.stop]) { ask(); return; }
    g.pos++; showCard(); persist();
    timer = setTimeout(next, g.ms);
  }
  function ask() { g.phase = 'stop'; g.waitFor = g.pos; pad = ''; render(); }
  function answer() {
    if (g.phase !== 'stop' && g.phase !== 'paused') return;
    var scheduled = g.pos === shoe.stops[g.stop];
    var val = pad === '' || pad === '-' ? 0 : +pad, truth = countAt(shoe, g.pos), ok = val === truth;
    g.log.push({ at: g.pos, ok: ok, ans: val, truth: truth, ms: g.ms });
    if (ok && !scheduled) { /* a check after a pause: no speed change */ }
    else if (ok) { g.ms = Math.max(MIN_MS, Math.round(g.ms * FASTER / 10) * 10); g.fastest = Math.min(g.fastest, g.log[g.log.length - 1].ms); }
    else { g.strikes++; g.penalty += PENALTY; g.ms = Math.min(MAX_MS, Math.round(g.ms * SLOWER / 10) * 10); }
    var last = false;
    if (scheduled) { last = g.stop === shoe.stops.length - 1; g.stop++; }
    if (g.strikes >= STRIKES || last) { runClock(false); g.done = true; g.bust = g.strikes >= STRIKES; g.time = totalMs(); g.t = Date.now(); g.phase = 'done'; }
    else g.phase = ok ? 'right' : 'miss';
    persist(); render();
    if (g.phase === 'right') timer = setTimeout(resume, 650);
  }
  function resume() { if (!g || (g.phase !== 'right' && g.phase !== 'miss')) return; g.phase = 'flash'; render(); timer = setTimeout(next, Math.min(g.ms, 450)); }
  // Leaving mid-shoe pauses the clock. Coming back asks for the count where you left off, so a pause can't help.
  function pause() {
    clearTimeout(timer);
    if (!g || g.done) return;
    runClock(false);
    if (g.phase === 'flash' || g.phase === 'count' || g.phase === 'right') {
      if (g.phase === 'count' || g.pos === 0) g.phase = 'ready';
      else { g.phase = 'paused'; }
    }
    persist();
  }

  // ---------- rendering ----------
  function head() {
    var d = new Date(), k = today();
    return '<header class="dy-head"><div><span class="dy-kicker">The Daily Count</span><h1>No. ' + dayNumber(k) + '</h1><span class="dy-date">' + d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + '</span></div>' +
      '<div class="dy-streak"><b>' + streak() + '</b><span>day streak</span></div></header>';
  }
  function hud() {
    var deck = Math.min(g.decks, Math.floor(g.pos / 52) + 1);
    return '<div class="dc-hud"><div><small>Time</small><b id="dcClock">' + fmt(totalMs()) + '</b></div><div><small>Deck</small><b>' + deck + ' of ' + g.decks + '</b></div>' +
      '<div><small>Speed</small><b>' + secs(g.ms) + '</b></div><div><small>Strikes</small><b class="dc-strikes">' + [0, 1, 2].map(function (i) { return '<i class="' + (i < g.strikes ? 'x' : '') + '"></i>'; }).join('') + '</b></div></div>' +
      '<div class="dc-prog" aria-hidden="true"><i style="width:' + (g.pos / g.total * 100).toFixed(1) + '%"></i>' + shoe.stops.map(function (s, i) { return '<span class="' + (i < g.log.length ? (g.log[i].ok ? 'ok' : 'miss') : '') + '" style="left:' + (s / g.total * 100).toFixed(1) + '%"></span>'; }).join('') + '</div>';
  }
  function keypad() {
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '±', '0', '⌫'];
    return '<div class="dc-ans" id="dcAns" aria-live="polite">' + padText() + '</div><div class="dc-keys">' + keys.map(function (k) { return '<button class="btn" data-k="' + k + '"' + (k === '⌫' ? ' aria-label="Delete"' : k === '±' ? ' aria-label="Plus or minus"' : '') + '>' + (k === '±' ? '+/−' : k) + '</button>'; }).join('') + '</div>' +
      '<button class="btn primary big dc-check" id="dcCheck">Check</button><small class="dc-hint">Type the number, − for minus, Enter to check.</small>';
  }
  function padText() { return pad === '' ? '<span class="ph">0</span>' : pad === '-' ? '−' : pad.charAt(0) === '-' ? '−' + pad.slice(1) : '+' + pad.replace(/^0+(?=\d)/, ''); }
  function stage() {
    if (g.phase === 'count') return '<div class="dc-big">' + arguments[0] + '</div><p class="dc-sub">Count from 0. Cards start at ' + secs(START_MS) + ' a card.</p>';
    if (g.phase === 'flash') return '<div class="dc-cardslot" id="dcCard">' + (g.pos ? C.cardHtml(shoe.cards[g.pos - 1]) : '') + '</div>';
    if (g.phase === 'stop' || g.phase === 'paused') return '<span class="dc-kick">' + (g.phase === 'paused' ? 'Welcome back' : 'Stop ' + (g.stop + 1) + ' of ' + shoe.stops.length) + '</span><h2>Running count after ' + g.pos + ' cards?</h2>' + keypad();
    var L = g.log[g.log.length - 1];
    if (g.phase === 'right') return '<div class="dc-big ok">' + signed(L.truth) + '</div><p class="dc-sub">Right. Faster: ' + secs(g.ms) + ' a card.</p>';
    return '<div class="dc-big miss">' + signed(L.truth) + '</div><p class="dc-sub">You had ' + signed(L.ans) + '. Strike ' + g.strikes + ' of ' + STRIKES + ', plus 10 seconds. Pick up from ' + signed(L.truth) + ' at ' + secs(g.ms) + ' a card.</p><button class="btn primary" id="dcGo">Keep counting</button>';
  }
  function render(arg) {
    if (!visible) return;
    var room = $('dyRoom');
    if (!g || (!g.started)) { room.innerHTML = head() + intro() + calendar(); wire(); return; }
    if (g.done) { room.innerHTML = head() + results() + calendar(); wire(); return; }
    if (g.phase === 'ready') { room.innerHTML = head() + intro(true) + calendar(); wire(); return; }
    room.innerHTML = (g.practice ? '<p class="dc-practice">Practice shoe. It doesn\'t count toward today.</p>' : '') + '<div class="dy-card dc-game">' + hud() + '<div class="dc-stage dc-' + g.phase + '">' + stage(arg) + '</div></div>';
    wire();
  }
  function showCard() {
    var slot = $('dcCard'); if (!slot) { render(); return; }
    slot.innerHTML = C.cardHtml(shoe.cards[g.pos - 1]);
    var bar = document.querySelector('.dc-prog > i'); if (bar) bar.style.width = (g.pos / g.total * 100).toFixed(1) + '%';
    var deckB = document.querySelectorAll('.dc-hud b')[1]; if (deckB) deckB.textContent = Math.min(g.decks, Math.floor(g.pos / 52) + 1) + ' of ' + g.decks;
  }
  function intro(resumeShoe) {
    var s = buildShoe('count' + today());
    return '<div class="dy-card dy-intro dc-intro"><p class="dy-lede">Count today\'s shoe as fast as you can.</p>' +
      '<div class="dc-today"><div><b>' + s.decks + '</b><span>decks</span></div><div><b>' + s.cards.length + '</b><span>cards</span></div><div><b>' + s.stops.length + '</b><span>stops</span></div></div>' +
      '<ul class="dc-rules"><li>Cards flash one at a time. Keep the <b>Hi-Lo count</b> in your head: +1 for 2 to 6, 0 for 7 to 9, −1 for 10 to Ace.</li>' +
      '<li>Every 10 to 20 cards the shoe stops and asks for the running count <b>since the first card</b>. It never resets.</li>' +
      '<li>Get it right and the cards speed up. Miss and you take a strike, 10 seconds on the clock, and the cards slow down.</li>' +
      '<li><b>Three strikes</b> and the shoe is over. Your score is your time to finish.</li></ul>' +
      '<p class="dy-note">Same cards and stops for everyone today. One try counts; you can play practice shoes after.</p>' +
      '<button class="btn primary dy-go" id="dcStart">' + (resumeShoe ? 'Start today\'s shoe' : 'Start today\'s shoe') + '</button></div>';
  }
  function tier(r) {
    if (r.bust) return 'Three strikes. The shoe won this time; tomorrow\'s is a new one.';
    var per = r.time / r.total;
    return per <= 0.45 ? 'Pro pace. That\'s faster than most dealers can pitch.' : per <= 0.65 ? 'Sharp. You\'d keep up at a busy table.' : per <= 0.9 ? 'Solid. Speed comes with reps.' : 'Steady. Clean counts first, speed second.';
  }
  function chart(r) {
    if (r.log.length < 2) return '';
    var W = 640, H = 170, L = 44, R = 12, T = 12, B = 26, pts = [[0, START_MS]].concat(r.log.map(function (l) { return [l.at, l.ms]; }));
    var hi = Math.max.apply(null, pts.map(function (p) { return p[1]; })), lo = Math.min.apply(null, pts.map(function (p) { return p[1]; }));
    hi = Math.ceil(hi / 100) * 100; lo = Math.max(0, Math.floor(lo / 100) * 100); if (hi - lo < 200) hi = lo + 200;
    var x = function (v) { return L + v / r.total * (W - L - R); }, y = function (v) { return T + (v - lo) / (hi - lo) * (H - T - B); }; // faster = higher
    var Y = y; // slower (more seconds a card) sits lower, so faster is higher
    var path = pts.map(function (p, i) { return (i ? 'L' : 'M') + x(p[0]).toFixed(1) + ' ' + Y(p[1]).toFixed(1); }).join('');
    var dots = r.log.map(function (l) { return '<circle cx="' + x(l.at).toFixed(1) + '" cy="' + Y(l.ms).toFixed(1) + '" r="5" class="' + (l.ok ? 'y' : 'n') + '"><title>Card ' + l.at + ': ' + secs(l.ms) + ' a card, ' + (l.ok ? 'right (' + signed(l.truth) + ')' : 'missed: ' + signed(l.ans) + ', was ' + signed(l.truth)) + '</title></circle>'; }).join('');
    var decks = ''; for (var d = 1; d < r.decks; d++) decks += '<line x1="' + x(d * 52) + '" x2="' + x(d * 52) + '" y1="' + T + '" y2="' + (H - B) + '" class="g"/>';
    return '<h2 class="dy-h2">Your speed through the shoe</h2><svg class="dc-chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Speed went from ' + secs(START_MS) + ' to ' + secs(r.fastest) + ' a card at its fastest">' + decks +
      [lo, hi].map(function (v) { return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + Y(v) + '" y2="' + Y(v) + '" class="g"/><text x="' + (L - 6) + '" y="' + (Y(v) + 4) + '" class="t">' + secs(v) + '</text>'; }).join('') +
      '<path d="' + path + '" class="l"/>' + dots + '<text x="' + L + '" y="' + (H - 6) + '" class="t s">first card</text><text x="' + (W - R) + '" y="' + (H - 6) + '" class="t e">card ' + r.total + '</text></svg>' +
      '<p class="cr-chart-key"><span><i class="y"></i>Right</span><span><i class="n"></i>Missed</span><span>Higher is faster. Lines mark each new deck.</span></p>';
  }
  function results() {
    var r = g, right = r.log.filter(function (l) { return l.ok; }).length;
    var big = r.bust ? r.pos + '<small> of ' + r.total + ' cards</small>' : fmt(r.time);
    return '<div class="dy-card dc-done"><div class="dc-score"><b>' + big + '</b><div><p>' + (r.bust ? 'Busted on deck ' + Math.min(r.decks, Math.floor(r.pos / 52) + 1) + ' of ' + r.decks + '.' : r.decks + ' decks counted' + (r.penalty ? ', including ' + r.penalty / 1000 + 's of strikes' : '') + '.') + '</p><p class="dy-cost">' + tier(r) + '</p></div></div>' +
      '<div class="dc-today dc-facts"><div><b>' + right + '/' + r.log.length + '</b><span>stops right</span></div><div><b>' + secs(r.fastest) + '</b><span>top speed, a card</span></div><div><b>' + r.strikes + '</b><span>strikes</span></div></div>' +
      '<div class="dc-strip">' + r.log.map(function (l) { return '<span class="' + (l.ok ? 'ok' : 'miss') + '"></span>'; }).join('') + '</div>' +
      '<div class="dy-actions">' + (r.practice ? '<button class="btn primary" id="dcPractice">Another practice shoe</button><button class="btn" id="dcBack">Back to today</button>' : '<button class="btn primary" id="dyShare">Share result</button><button class="btn" id="dcPractice">Practice shoe</button>') + '<span class="dy-next">Next shoe in ' + untilTomorrow() + '</span></div>' +
      chart(r) + '</div>';
  }
  function untilTomorrow() { var n = new Date(), t = new Date(n); t.setHours(24, 0, 0, 0); var m = Math.round((t - n) / 60000); return Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; }
  function share(r) {
    var right = r.log.filter(function (l) { return l.ok; }).length;
    return 'The Daily Count No. ' + dayNumber(today()) + '\n' + (r.bust ? 'Busted at card ' + r.pos + ' of ' + r.total : r.decks + ' decks in ' + fmt(r.time)) + '\n' +
      r.log.map(function (l) { return l.ok ? '■' : '□'; }).join('') + '\nStops ' + right + '/' + r.log.length + ', top speed ' + secs(r.fastest) + ' a card\nCount today\'s shoe: https://edge-up.com/daily/';
  }
  function level(r) { if (!r || !r.done) return ''; if (r.bust) return 's0'; var per = r.time / r.total; return per <= 0.45 ? 's4' : per <= 0.65 ? 's3' : per <= 0.9 ? 's2' : 's1'; }
  function calendar() {
    var cells = '', d = new Date(); d.setDate(d.getDate() - 27);
    for (var i = 0; i < 28; i++) {
      var k = dateKey(d), r = store.days[k], cls = r && r.done ? level(r) : (oldDaily.days[k] || {}).done ? 's1' : '';
      cells += '<span class="dy-day ' + cls + (k === today() ? ' today' : '') + '" title="' + k + (r && r.done ? ': ' + (r.bust ? 'busted' : fmt(r.time)) : '') + '">' + d.getDate() + '</span>';
      d.setDate(d.getDate() + 1);
    }
    var done = Object.keys(store.days).filter(function (k) { return store.days[k].done && !store.days[k].bust; });
    var best = done.reduce(function (a, k) { var r = store.days[k], per = r.time / r.total; return a === null || per < a ? per : a; }, null);
    return '<section class="dy-cal"><h2 class="dy-h2">Last four weeks</h2><div class="dy-grid">' + cells + '</div>' +
      '<p class="dy-stats">Best streak ' + bestStreak() + (best !== null ? ', best pace ' + secs(Math.round(best * 1000)) + ' a card' : '') + '. Brighter squares are faster shoes.</p></section>';
  }

  // ---------- input ----------
  function key(k) {
    if (!g || (g.phase !== 'stop' && g.phase !== 'paused')) return;
    if (k === '⌫') pad = pad.slice(0, -1);
    else if (k === '±') pad = pad.charAt(0) === '-' ? pad.slice(1) : '-' + pad;
    else if (/^\d$/.test(k) && pad.replace('-', '').length < 3) pad += k;
    var a = $('dcAns'); if (a) a.innerHTML = padText();
  }
  function wire() {
    var st = $('dcStart'); if (st) st.onclick = function () { begin(false); };
    var pr = $('dcPractice'); if (pr) pr.onclick = function () { begin(true); };
    var bk = $('dcBack'); if (bk) bk.onclick = function () { clearTimeout(timer); segStart = 0; g = null; load(); wake(); render(); };
    var ck = $('dcCheck'); if (ck) ck.onclick = answer;
    var go = $('dcGo'); if (go) go.onclick = resume;
    document.querySelectorAll('#dyRoom [data-k]').forEach(function (b) { b.onclick = function () { key(b.dataset.k); }; });
    var sh = $('dyShare'); if (sh) sh.onclick = function () {
      var text = share(g);
      if (navigator.share) navigator.share({ text: text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { C.toast('Result copied. Paste it anywhere.', 'good', 2000); });
    };
  }
  document.addEventListener('keydown', function (e) {
    if (!visible || !g || $('modal').open) return;
    if (g.phase === 'stop' || g.phase === 'paused') {
      if (/^\d$/.test(e.key)) { key(e.key); e.preventDefault(); }
      else if (e.key === '-' || e.key === '+' || e.key === '=') { if ((e.key === '-') !== (pad.charAt(0) === '-')) key('±'); e.preventDefault(); }
      else if (e.key === 'Backspace') { key('⌫'); e.preventDefault(); }
      else if (e.key === 'Enter') { e.preventDefault(); $('dcCheck').click(); }
    } else if (g.phase === 'miss' && e.key === 'Enter') { e.preventDefault(); resume(); }
  });
  // The clock ticks on screen while you answer, too.
  function tickClock() { var el = $('dcClock'); if (el && g && !g.done) el.textContent = fmt(totalMs()); }

  function load() {
    var r = store.days[today()];
    if (g && g.practice && !g.done) return;
    g = r || null; shoe = g ? buildShoe(g.seed) : null;
    if (g && !g.done && ['flash', 'count', 'right'].indexOf(g.phase) >= 0) g.phase = g.pos ? 'paused' : 'ready';
  }
  function wake() { pad = ''; if (g && !g.done && ['stop', 'paused', 'miss'].indexOf(g.phase) >= 0) runClock(true); }
  function status() {
    var r = store.days[today()];
    return { done: !!(r && r.done), started: !!(r && r.pos), bust: !!(r && r.bust), time: r && r.time ? fmt(r.time) : '', decks: buildShoe('count' + today()).decks, streak: streak(), number: dayNumber(today()) };
  }

  C.register('daily', {
    enter: function () { visible = true; document.body.classList.add('in-daily'); load(); wake(); render(); clock = setInterval(tickClock, 100); },
    leave: function () { pause(); visible = false; clearInterval(clock); document.body.classList.remove('in-daily'); },
  });
  window.addEventListener('pagehide', function () { if (visible) pause(); });
  root.Daily = { status: status, dateKey: dateKey, buildShoe: buildShoe };
})(this);
