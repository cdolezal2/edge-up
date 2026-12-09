/*
 * Deck Dash, the Daily Count: one deck a day, the same 52 cards for everyone (drawn from a seeded six-deck
 * shoe, so the final count isn't always zero). You deal each card yourself with a tap or the space bar.
 * Four count checks, shown up front at cards 13, 26 and 39 and at the last card. The clock pauses while you answer.
 * Exact: no penalty. Off by one: +3 seconds. Further off: +10 seconds and you see the right count.
 * Everyone finishes. Score: your time. Tiers use the counting world's own bar (one deck in 25 seconds).
 * Everything comes from a seed made from the date, so no server is needed.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$;
  // Percentiles: the Edge Up Worker (worker/). Empty means offline: everything else still works.
  var API = location.hostname === 'localhost' ? 'http://localhost:8787' : '';
  var EPOCH = Date.UTC(2026, 11, 1), N = 52, CHECKS = [13, 26, 39, 52], NEAR = 3000, FAR = 10000, MIN_GAP = 120;
  // Tiers by finishing time (penalties included). 25 seconds is the classic pro-team tryout bar for one deck.
  var TIERS = [
    { max: 15000, name: 'Legend', cls: 's4', line: 'Elite speed. Few counters anywhere deal a deck this fast.' },
    { max: 20000, name: 'Casino fast', cls: 's4', line: 'Faster than a busy table. You could count live.' },
    { max: 25000, name: 'Pro tryout', cls: 's3', line: 'Under 25 seconds: the bar card counting teams test for.' },
    { max: 40000, name: 'Home game', cls: 's2', line: 'A solid, steady count. Pairs that cancel out will speed you up.' },
    { max: Infinity, name: 'Warming up', cls: 's1', line: 'Accuracy first. Speed comes with reps.' },
  ];
  function tierOf(ms) { for (var i = 0; i < TIERS.length; i++) if (ms <= TIERS[i].max) return TIERS[i]; }

  // ---------- dates and seeded randomness ----------
  function dateKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dayNumber(key) { var p = key.split('-'); return Math.round((Date.UTC(+p[0], p[1] - 1, +p[2]) - EPOCH) / 864e5) + 1; }
  function seedFrom(str) { var h = 1779033703 ^ str.length; for (var i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function tag(c) { var r = c >> 2; return r <= 4 ? 1 : r <= 7 ? 0 : -1; }
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0'; }

  // Today's deck: the first 52 cards of a seeded six-deck shoe.
  function buildDeck(seedStr) {
    var rnd = mulberry(seedFrom(seedStr)), cards = [];
    for (var d = 0; d < 6; d++) for (var c = 0; c < 52; c++) cards.push(c);
    for (var i = cards.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = cards[i]; cards[i] = cards[j]; cards[j] = t; }
    return cards.slice(0, N);
  }
  function countAt(cards, n) { var t = 0; for (var i = 0; i < n; i++) t += tag(cards[i]); return t; }

  // ---------- saved days ----------
  var store = C.load('dash', { days: {} });
  var older = [C.load('dailyCount', { days: {} }), C.load('daily', { days: {} })]; // earlier dailies still count toward the streak
  function save() { C.save('dash', store); }
  function today() { return dateKey(); }
  function played(k) { return !!((store.days[k] || {}).done || older.some(function (o) { return (o.days[k] || {}).done; })); }
  function streak() {
    var d = new Date(), n = 0;
    if (!played(dateKey(d))) d.setDate(d.getDate() - 1);
    while (played(dateKey(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function bestStreak() {
    var keys = {}; [store].concat(older).forEach(function (o) { Object.keys(o.days).forEach(function (k) { if (o.days[k].done) keys[k] = 1; }); });
    var best = 0, run = 0, prev = null;
    Object.keys(keys).sort().forEach(function (k) { var d = new Date(k + 'T12:00:00'); run = prev && Math.round((d - new Date(prev + 'T12:00:00')) / 864e5) === 1 ? run + 1 : 1; best = Math.max(best, run); prev = k; });
    return best;
  }
  function finished() { return Object.keys(store.days).filter(function (k) { return store.days[k].done; }).map(function (k) { return store.days[k]; }); }
  function summary() {
    var f = finished(), n = f.length;
    if (!n) return null;
    var tot = 0, best = Infinity, perfect = 0, dist = TIERS.map(function () { return 0; });
    f.forEach(function (r) { tot += r.time; best = Math.min(best, r.time); if (r.perfect) perfect++; dist[TIERS.indexOf(tierOf(r.time))]++; });
    return { n: n, avg: tot / n, best: best, perfect: perfect, perfectPct: Math.round(perfect / n * 100), dist: dist };
  }

  // ---------- game state ----------
  // g is the game in progress: today's (saved after every step) or a practice deck (not saved).
  var visible = false, clock = null, g = null, cards = null, pad = '', segStart = 0, lastDeal = 0;
  function fresh(practice) { return { practice: !!practice, seed: practice ? 'p' + Date.now() : 'dash' + today(), pos: 0, checks: [], elapsed: 0, penalty: 0, phase: 'deal', done: false }; }
  function persist() { if (g && !g.practice) { store.days[today()] = g; save(); } }
  function now() { return performance.now(); }
  function runClock(on) {
    if (on && !segStart) segStart = now();
    if (!on && segStart) { g.elapsed += now() - segStart; segStart = 0; }
  }
  function dealMs() { return g.elapsed + (segStart ? now() - segStart : 0); }
  function totalMs() { return dealMs() + g.penalty; }
  function fmt(ms) { var s = ms / 1000, m = Math.floor(s / 60); return m ? m + ':' + (s - m * 60).toFixed(1).padStart(4, '0') : s.toFixed(1) + 's'; }
  function nextCheck() { return CHECKS[g.checks.length]; }

  // ---------- flow ----------
  function begin(practice) { segStart = 0; g = fresh(practice); cards = buildDeck(g.seed); persist(); render(); }
  // One tap: deal the next card, or, if you're sitting on a check card, ask for the count.
  function tap() {
    if (!g || g.done) return;
    if (g.phase === 'fb') { g.phase = 'deal'; }
    if (g.phase !== 'deal') return;
    var t = now();
    if (t - lastDeal < MIN_GAP) return;
    lastDeal = t;
    if (g.pos === nextCheck()) { runClock(false); g.phase = 'check'; pad = ''; persist(); render(); return; }
    runClock(true);
    g.pos++;
    showCard();
    if (g.pos === 1 || g.pos === nextCheck()) render();
  }
  function answer() {
    if (!g || g.phase !== 'check') return;
    var val = pad === '' || pad === '-' ? 0 : +pad, truth = countAt(cards, g.pos), diff = Math.abs(val - truth);
    var pen = diff === 0 ? 0 : diff === 1 ? NEAR : FAR;
    g.penalty += pen;
    g.checks.push({ at: g.pos, ans: val, truth: truth, diff: diff, pen: pen, split: Math.round(g.elapsed) });
    if (g.pos === N) {
      g.done = true; g.time = Math.round(totalMs()); g.perfect = g.checks.every(function (c) { return c.diff === 0; }); g.t = Date.now(); g.phase = 'done';
    } else g.phase = 'fb';
    persist(); render();
    if (g.done && !g.practice) sync();
  }
  // Leaving mid-deck stops the clock. It starts again with your next deal.
  function pause() { if (g && !g.done) { runClock(false); persist(); } }

  // ---------- everyone's results (the Worker) ----------
  function cid() {
    var id = C.load('cid', '');
    if (!id) { id = (crypto.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2)).toLowerCase(); C.save('cid', id); }
    return id;
  }
  var syncing = false, synced = {};
  // Send today's run once, or refresh how everyone did. Only answers and split times are sent; the server scores them.
  function sync() {
    var k = today(), r = store.days[k];
    if (!API || !r || !r.done || syncing || synced[k]) return;
    syncing = true;
    var req = r.sent
      ? fetch(API + '/dash?day=' + k + '&cid=' + cid())
      : fetch(API + '/dash', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ day: k, cid: cid(), checks: r.checks.map(function (c) { return { ans: c.ans, split: c.split }; }) }) });
    req.then(function (res) { return res.ok ? res.json() : null; }).then(function (data) {
      syncing = false; synced[k] = true;
      if (!data) return;
      r.sent = true; r.everyone = data; save();
      if (visible && g === r) render();
    }).catch(function () { syncing = false; });
  }
  function beatLine(e) {
    if (!e || !e.me) return '';
    if (e.n < 10) return 'You\'re #' + e.me.rank + ' of ' + e.n + ' so far today.';
    return 'Faster than ' + e.me.beat + '% of today\'s ' + e.n.toLocaleString() + ' players.';
  }

  // ---------- rendering ----------
  function head() {
    var d = new Date(), k = today();
    return '<header class="dy-head"><div><span class="dy-kicker">Deck Dash</span><h1>No. ' + dayNumber(k) + '</h1><span class="dy-date">The Daily Count, ' + d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + '</span></div>' +
      '<div class="dy-streak"><b>' + streak() + '</b><span>day streak</span></div></header>';
  }
  function progress() {
    return '<div class="dc-prog" aria-hidden="true"><i style="width:' + (g.pos / N * 100).toFixed(1) + '%"></i>' + CHECKS.map(function (s, i) {
      var c = g.checks[i]; return '<span class="' + (c ? (c.diff === 0 ? 'ok' : c.diff === 1 ? 'near' : 'miss') : '') + '" style="left:' + (s / N * 100).toFixed(1) + '%"></span>';
    }).join('') + '</div>';
  }
  function hud() {
    return '<div class="dc-hud dd-hud"><div><small>Time</small><b id="dcClock">' + fmt(totalMs()) + '</b></div><div><small>Card</small><b id="ddPos">' + g.pos + ' of ' + N + '</b></div>' +
      '<div><small>Next check</small><b id="ddNext">' + (nextCheck() ? 'card ' + nextCheck() : 'done') + '</b></div></div>' + progress();
  }
  function keypad() {
    var keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '±', '0', '⌫'];
    return '<div class="dc-ans" id="dcAns" aria-live="polite">' + padText() + '</div><div class="dc-keys">' + keys.map(function (k) { return '<button class="btn" data-k="' + k + '"' + (k === '⌫' ? ' aria-label="Delete"' : k === '±' ? ' aria-label="Plus or minus"' : '') + '>' + (k === '±' ? '+/−' : k) + '</button>'; }).join('') + '</div>' +
      '<button class="btn primary big dc-check" id="dcCheck">Check</button><small class="dc-hint">Type the number, − for minus, Enter to check. The clock is paused.</small>';
  }
  function padText() { return pad === '' ? '<span class="ph">0</span>' : pad === '-' ? '−' : pad.charAt(0) === '-' ? '−' + pad.slice(1) : '+' + pad.replace(/^0+(?=\d)/, ''); }
  function stage() {
    if (g.phase === 'check') return '<span class="dc-kick">Check ' + (g.checks.length + 1) + ' of ' + CHECKS.length + '</span><h2>Running count after ' + g.pos + ' cards?</h2>' + keypad();
    if (g.phase === 'fb') {
      var L = g.checks[g.checks.length - 1];
      var msg = L.diff === 0 ? 'Exact. No time added.' : L.diff === 1 ? 'Close: you had ' + signed(L.ans) + '. Plus 3 seconds.' : 'You had ' + signed(L.ans) + '. Plus 10 seconds. Keep going from ' + signed(L.truth) + '.';
      return '<div class="dc-big ' + (L.diff === 0 ? 'ok' : 'miss') + '">' + signed(L.truth) + '</div><p class="dc-sub">' + msg + '</p>' +
        '<button class="btn primary big dd-deal" id="ddDeal">Deal card ' + (g.pos + 1) + '</button><small class="dc-hint">Space or tap. The clock starts with your next card.</small>';
    }
    var at = g.pos === nextCheck();
    return '<button class="dd-tap" id="ddTap" aria-label="' + (at ? 'Answer the count' : 'Deal the next card') + '"><span class="dc-cardslot" id="dcCard">' + (g.pos ? C.cardHtml(cards[g.pos - 1]) : '<span class="dd-back"></span>') + '</span></button>' +
      '<button class="btn primary big dd-deal" id="ddDeal">' + (at ? 'Give the count' : g.pos ? 'Next card' : 'Deal the first card') + '</button>' +
      '<small class="dc-hint" id="ddHint">' + (g.pos ? 'Space, Enter or tap the card.' : 'The clock starts on the first card. Space or tap to deal.') + '</small>';
  }
  function render() {
    if (!visible) return;
    var room = $('dyRoom');
    if (!g) { room.innerHTML = head() + intro() + stats() + calendar(); wire(); return; }
    if (g.done) { room.innerHTML = head() + results() + stats() + calendar(); wire(); return; }
    room.innerHTML = head() + (g.practice ? '<p class="dc-practice">Practice deck. It doesn\'t count toward today.</p>' : '') + '<div class="dy-card dc-game">' + hud() + '<div class="dc-stage dd-stage dc-' + g.phase + '">' + stage() + '</div></div>';
    wire();
  }
  function showCard() {
    var slot = $('dcCard'); if (!slot) { render(); return; }
    slot.innerHTML = C.cardHtml(cards[g.pos - 1]);
    var bar = document.querySelector('.dc-prog > i'); if (bar) bar.style.width = (g.pos / N * 100).toFixed(1) + '%';
    var p = $('ddPos'); if (p) p.textContent = g.pos + ' of ' + N;
  }
  function intro() {
    return '<div class="dy-card dy-intro dc-intro"><p class="dy-lede">One deck. Count it as fast as you can.</p>' +
      '<div class="dc-today"><div><b>52</b><span>cards, same for everyone</span></div><div><b>4</b><span>count checks</span></div><div><b>25s</b><span>the pro tryout bar</span></div></div>' +
      '<ul class="dc-rules"><li>You deal: tap or press space for each card. Keep the <b>Hi-Lo count</b>: +1 for 2 to 6, 0 for 7 to 9, −1 for 10 to Ace.</li>' +
      '<li>At cards 13, 26, 39 and 52 we ask for the running count since the first card. <b>The clock pauses</b> while you answer.</li>' +
      '<li>Exact costs nothing. Off by one adds 3 seconds. Further off adds 10, and you see the right count. Everyone finishes.</li></ul>' +
      '<button class="btn primary dy-go" id="dcStart">Start today\'s deck</button></div>';
  }
  // A 0 to 60 second scale with the tier bands, today's time and your average.
  function scale(r, s, e) {
    var MIN = 10000, MAX = 60000, x = function (ms) { return Math.max(0, Math.min(100, (ms - MIN) / (MAX - MIN) * 100)).toFixed(1); }, html = '', prev = MIN;
    TIERS.forEach(function (t) { var end = Math.min(t.max, MAX); html += '<span class="dd-band ' + t.cls + (end - prev <= 5000 ? ' narrow' : '') + '" style="left:' + x(prev) + '%;width:' + (x(end) - x(prev)).toFixed(1) + '%"><em>' + t.name + '</em></span>'; prev = end; });
    var mk = function (ms, cls, label) { var p = +x(ms); cls += p > 80 ? ' end' : p < 20 ? ' start' : ''; return '<i class="dd-mark ' + cls + '" style="left:' + x(ms) + '%">' + (label ? '<b>' + label + '</b>' : '') + '</i>'; };
    return '<div class="dd-scale">' + html + (s && s.n > 1 ? mk(s.avg, 'avg', '') : '') + (e && e.n >= 3 && e.median ? mk(e.median, 'med', '') : '') + (r ? mk(r.time, 'now', (r.practice ? 'This deck ' : 'Today ') + fmt(r.time)) : '') + '</div>' +
      '<div class="dd-ticks"><span>10s</span><span style="left:10%">15</span><span style="left:20%">20</span><span style="left:30%">25</span><span style="left:60%">40</span><span style="left:100%">60s+</span></div>' +
      ((s && s.n > 1) || (e && e.n >= 3 && e.median) ? '<p class="dd-key">' + (s && s.n > 1 ? '<span><i class="avg"></i>Your average ' + fmt(s.avg) + ', ' + tierOf(s.avg).name + '</span>' : '') + (e && e.n >= 3 && e.median ? '<span><i class="med"></i>Everyone\'s median today ' + fmt(e.median) + '</span>' : '') + '</p>' : '') +
      '<p class="dd-legend">' + TIERS.map(function (t) { return '<span><i class="' + t.cls + '"></i>' + t.name + (t.max < Infinity ? ' under ' + t.max / 1000 + 's' : '') + '</span>'; }).join('') + '</p>';
  }
  function results() {
    var r = g, t = tierOf(r.time), exact = r.checks.filter(function (c) { return c.diff === 0; }).length, s = r.practice ? null : summary();
    var deal = r.time - r.penalty;
    var e = r.practice ? null : r.everyone, beat = beatLine(e);
    return '<div class="dy-card dc-done"><div class="dc-score"><b>' + fmt(r.time) + '</b><div><p class="dd-tier ' + t.cls + '">' + t.name + '</p><p class="dy-cost">' + t.line + '</p></div></div>' +
      (beat ? '<p class="dd-beat">' + beat + '</p>' : API && !r.practice ? '<p class="dd-beat wait">Checking how everyone else did...</p>' : '') +
      '<div class="dc-today dc-facts"><div><b>' + exact + '/4</b><span>checks exact' + (r.perfect ? ', a perfect deck' : '') + '</span></div><div><b>' + fmt(deal) + '</b><span>dealing time</span></div><div><b>+' + Math.round(r.penalty / 1000) + 's</b><span>from misses</span></div></div>' +
      '<h2 class="dy-h2">Where you landed</h2>' + scale(r, s, e) + everyone(e) +
      '<div class="dy-actions">' + (r.practice ? '<button class="btn primary" id="dcPractice">Another practice deck</button><button class="btn" id="dcBack">Back to today</button>' : '<button class="btn primary" id="dyShare">Share result</button><button class="btn" id="dcPractice">Practice deck</button>') + '<span class="dy-next">Next deck in ' + untilTomorrow() + '</span></div>' +
      splits(r) + '</div>';
  }
  // How everyone did today, by tier.
  function everyone(e) {
    if (!e || e.n < 2) return '';
    var mx = Math.max.apply(null, e.tiers) || 1, mine = e.me ? TIERS.indexOf(tierOf(e.me.time)) : -1;
    return '<h2 class="dy-h2">Everyone today</h2><div class="dd-dist">' + TIERS.map(function (x, i) {
      return '<div class="dd-row' + (i === mine ? ' today' : '') + '"><span>' + x.name + '</span><i style="width:' + Math.max(4, e.tiers[i] / mx * 100) + '%">' + e.tiers[i] + '</i></div>';
    }).join('') + '</div><p class="dy-stats">' + e.n.toLocaleString() + ' played today. ' + e.perfectPct + '% had a perfect deck.</p>';
  }
  // Each quarter of the deck: its time and its check. A miss opens the 13 cards with their values.
  function splits(r) {
    var prev = 0, from = 0;
    return '<h2 class="dy-h2">Your four quarters</h2><div class="dd-splits">' + r.checks.map(function (c, i) {
      var q = c.split - prev, seg = cards.slice(from, c.at), run = countAt(cards, from); prev = c.split; from = c.at;
      var head = '<span class="dd-q">' + (i + 1) + '</span><span>' + fmt(q) + '</span><span class="dd-res">' + (c.diff === 0 ? 'Exact, ' + signed(c.truth) : (c.diff === 1 ? 'Close' : 'Off') + ': you had ' + signed(c.ans) + ', it was ' + signed(c.truth)) + '</span>';
      if (c.diff === 0) return '<div class="dd-split ok">' + head + '</div>';
      return '<details class="dd-split ' + (c.diff === 1 ? 'near' : 'miss') + '"><summary>' + head + '</summary><p>Started this quarter at ' + signed(run) + '. The count after each card:</p><div class="dd-cards">' +
        seg.map(function (x) { run += tag(x); return '<div>' + C.cardHtml(x, { cls: 'sm' }) + '<small>' + signed(run) + '</small></div>'; }).join('') + '</div></details>';
    }).join('') + '</div>';
  }
  function stats() {
    var s = summary();
    if (!s) return '';
    var t = tierOf(s.avg), mx = Math.max.apply(null, s.dist) || 1, todayT = store.days[today()] && store.days[today()].done ? tierOf(store.days[today()].time) : null;
    return '<section class="dd-stats"><h2 class="dy-h2">Your Deck Dash</h2><div class="dd-nums">' +
      '<div><b>' + s.n + '</b><span>played</span></div><div><b>' + streak() + '</b><span>day streak</span></div><div><b>' + bestStreak() + '</b><span>best streak</span></div>' +
      '<div><b>' + s.perfectPct + '%</b><span>perfect decks</span></div><div><b>' + fmt(s.avg) + '</b><span>average, ' + t.name + '</span></div><div><b>' + fmt(s.best) + '</b><span>best time</span></div></div>' +
      '<div class="dd-dist">' + TIERS.map(function (x, i) {
        return '<div class="dd-row' + (todayT === x ? ' today' : '') + '"><span>' + x.name + '</span><i style="width:' + Math.max(4, s.dist[i] / mx * 100) + '%">' + s.dist[i] + '</i></div>';
      }).join('') + '</div><p class="dy-stats">Streaks count any finished deck. A perfect deck has all four checks exact.</p></section>';
  }
  function untilTomorrow() { var n = new Date(), t = new Date(n); t.setHours(24, 0, 0, 0); var m = Math.round((t - n) / 60000); return Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; }
  function share(r) {
    var exact = r.checks.filter(function (c) { return c.diff === 0; }).length;
    return 'Deck Dash No. ' + dayNumber(today()) + '\n' + fmt(r.time) + ', ' + tierOf(r.time).name + '\n' +
      r.checks.map(function (c) { return c.diff === 0 ? '■' : c.diff === 1 ? '◧' : '□'; }).join('') + ' ' + exact + ' of 4 counts exact' + (r.everyone && r.everyone.me && r.everyone.n >= 10 ? '\nFaster than ' + r.everyone.me.beat + '% today' : '') + (streak() > 1 ? '\n' + streak() + ' day streak' : '') +
      '\nCount today\'s deck: https://edge-up.com/daily/';
  }
  function calendar() {
    var cells = '', d = new Date(); d.setDate(d.getDate() - 27);
    for (var i = 0; i < 28; i++) {
      var k = dateKey(d), r = store.days[k], cls = r && r.done ? tierOf(r.time).cls : played(k) ? 's1' : '';
      cells += '<span class="dy-day ' + cls + (k === today() ? ' today' : '') + (r && r.perfect ? ' perfect' : '') + '" title="' + k + (r && r.done ? ': ' + fmt(r.time) + ', ' + tierOf(r.time).name : '') + '">' + d.getDate() + '</span>';
      d.setDate(d.getDate() + 1);
    }
    return '<section class="dy-cal"><h2 class="dy-h2">Last four weeks</h2><div class="dy-grid">' + cells + '</div>' +
      '<p class="dy-stats">Brighter squares are faster decks. A dot marks a perfect deck.</p></section>';
  }

  // ---------- input ----------
  function key(k) {
    if (!g || g.phase !== 'check') return;
    if (k === '⌫') pad = pad.slice(0, -1);
    else if (k === '±') pad = pad.charAt(0) === '-' ? pad.slice(1) : '-' + pad;
    else if (/^\d$/.test(k) && pad.replace('-', '').length < 2) pad += k;
    var a = $('dcAns'); if (a) a.innerHTML = padText();
  }
  function wire() {
    var st = $('dcStart'); if (st) st.onclick = function () { begin(false); };
    var pr = $('dcPractice'); if (pr) pr.onclick = function () { begin(true); };
    var bk = $('dcBack'); if (bk) bk.onclick = function () { segStart = 0; g = null; load(); render(); };
    var ck = $('dcCheck'); if (ck) ck.onclick = answer;
    var tp = $('ddTap'); if (tp) tp.onclick = tap;
    var dl = $('ddDeal'); if (dl) dl.onclick = tap;
    document.querySelectorAll('#dyRoom [data-k]').forEach(function (b) { b.onclick = function () { key(b.dataset.k); }; });
    var sh = $('dyShare'); if (sh) sh.onclick = function () {
      var text = share(g);
      if (navigator.share) navigator.share({ text: text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { C.toast('Result copied. Paste it anywhere.', 'good', 2000); });
    };
  }
  document.addEventListener('keydown', function (e) {
    if (!visible || !g || g.done || $('modal').open) return;
    if (g.phase === 'check') {
      if (/^\d$/.test(e.key)) { key(e.key); e.preventDefault(); }
      else if (e.key === '-' || e.key === '+' || e.key === '=') { if ((e.key === '-') !== (pad.charAt(0) === '-')) key('±'); e.preventDefault(); }
      else if (e.key === 'Backspace') { key('⌫'); e.preventDefault(); }
      else if (e.key === 'Enter') { e.preventDefault(); answer(); }
    } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowRight') {
      if (e.repeat) { e.preventDefault(); return; } // holding a key down doesn't deal
      e.preventDefault(); tap();
    }
  });
  function tickClock() { var el = $('dcClock'); if (el && g && !g.done) el.textContent = fmt(totalMs()); }

  function load() {
    if (g && g.practice && !g.done) return;
    g = store.days[today()] || null; cards = g ? buildDeck(g.seed) : null;
  }
  function status() {
    var r = store.days[today()];
    return { done: !!(r && r.done), started: !!(r && r.pos), time: r && r.done ? fmt(r.time) : '', tier: r && r.done ? tierOf(r.time).name : '', perfect: !!(r && r.perfect), streak: streak(), number: dayNumber(today()) };
  }

  C.register('daily', {
    enter: function () { visible = true; document.body.classList.add('in-daily'); load(); render(); sync(); clock = setInterval(tickClock, 100); },
    leave: function () { pause(); visible = false; clearInterval(clock); document.body.classList.remove('in-daily'); },
  });
  window.addEventListener('pagehide', function () { if (visible) pause(); });
  root.Daily = { status: status, dateKey: dateKey, buildDeck: buildDeck, TIERS: TIERS };
})(this);
