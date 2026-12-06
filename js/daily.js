/*
 * The Daily: ten spots, the same for every player on a given date, coach off, one try.
 * Scored on decisions, not luck: how many you got right, and what the wrong ones gave up on average.
 * Everything is generated from a seed made from the date, so no server is needed.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$, money = C.money;
  var SPOTS = 10, EPOCH = Date.UTC(2026, 11, 1);
  var RULES = Object.assign({}, BJ.DEFAULT_RULES, { h17: true, das: true, surrender: false, decks: 6 });

  // ---------- dates and seeded randomness ----------
  function dateKey(d) { d = d || new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function dayNumber(key) { var p = key.split('-'); return Math.round((Date.UTC(+p[0], p[1] - 1, +p[2]) - EPOCH) / 864e5) + 1; }
  function seedFrom(str) { var h = 1779033703 ^ str.length; for (var i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
  function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function deal(rnd, n, used) { var out = []; used = used || {}; while (out.length < n) { var c = Math.floor(rnd() * 52); if (!used[c]) { used[c] = 1; out.push(c); } } return out; }
  function pickOne(rnd, a) { return a[Math.floor(rnd() * a.length)]; }

  // ---------- spot builders ----------
  function bjVal(c) { var r = c >> 2; return r === 12 ? 1 : r >= 8 ? 10 : r + 2; }
  function bjAnalyze(cards, upCard) {
    var vals = cards.map(bjVal), up = bjVal(upCard), hard = vals[0] + vals[1], ace = vals.indexOf(1) >= 0;
    var st = { hard: hard, ace: ace, total: BJ.eff(hard, ace), soft: BJ.isSoft(hard, ace), twoCards: true, pairRank: vals[0] === vals[1] ? vals[0] : null, afterSplit: false, splitAces: false, canResplit: false };
    var e = new BJ.Engine(RULES, vals.concat([up]));
    return { st: st, up: up, analysis: e.analyze(st, up), engine: e };
  }
  function bjSpot(rnd) {
    for (var tries = 0; tries < 400; tries++) {
      var cs = deal(rnd, 3), cards = cs.slice(0, 2), ctx = bjAnalyze(cards, cs[2]), st = ctx.st;
      if (st.total === 21 || (!st.soft && !st.pairRank && (st.total >= 17 || st.total <= 7))) continue;
      var mv = ctx.analysis.moves.slice().sort(function (a, b) { return b.ev - a.ev; });
      if (mv.length < 2 || mv[0].ev - mv[1].ev < 0.02) continue; // skip coin flips: the Daily should have a right answer
      return { kind: 'bj', cards: cards, up: cs[2] };
    }
  }
  function heSpot(rnd) {
    for (var tries = 0; tries < 60; tries++) {
      var street = rnd() < 0.55 ? 3 : 4, opps = rnd() < 0.6 ? 1 : 2;
      var cs = deal(rnd, 2 + street), hole = cs.slice(0, 2), board = cs.slice(2);
      var eq = Poker.equity(hole, board, opps, 3000, rnd).equity;
      var pot = 20 + 5 * Math.floor(rnd() * 25);
      var gap = 0.07 + rnd() * 0.12, need = rnd() < 0.5 ? eq - gap : eq + gap;
      if (need < 0.08 || need > 0.45) continue;
      var toCall = Math.max(5, Math.round(need * pot / (1 - need) / 5) * 5);
      need = toCall / (pot + toCall);
      if (Math.abs(eq - need) < 0.05) continue;
      return { kind: 'he', hole: hole, board: board, opps: opps, pot: pot, toCall: toCall, eq: eq, need: need };
    }
  }
  function tcSpot(rnd) {
    for (var tries = 0; tries < 400; tries++) {
      var hand = deal(rnd, 3), r = ThreeCard.rank3(hand), a = ThreeCard.analyze(hand);
      var hi = Math.max.apply(null, hand.map(function (c) { return c >> 2; }));
      if (r.cat === 0 && hi < 9 && rnd() < 0.85) continue; // lean toward hands near the queen-6-4 line
      if (r.cat >= 2) continue;
      if (Math.abs(a.evPlay + 1) < 0.02) continue;
      return { kind: 'tc', hand: hand };
    }
  }
  // Which bet gives the casino less? [name, pays, edge]
  var PAIRS = [
    ['Baccarat', ['Banker', '0.95 to 1', 0.0106], ['Player', '1 to 1', 0.0124]],
    ['Baccarat', ['Player', '1 to 1', 0.0124], ['Tie', '8 to 1', 0.1436]],
    ['Baccarat', ['Dragon Bonus, Player side', 'up to 30 to 1', 0.0265], ['Dragon Bonus, Banker side', 'up to 30 to 1', 0.0937]],
    ['Craps', ['Pass line', '1 to 1', 0.0141], ['Field (pays 2 to 1 on 2 and 12)', '1 to 1', 0.0556]],
    ['Craps', ['Place 6', '7 to 6', 0.0152], ['Place 5', '7 to 5', 0.04]],
    ['Craps', ['Place 8', '7 to 6', 0.0152], ['Hard 8', '9 to 1', 0.0909]],
    ['Craps', ['Big 6', '1 to 1', 0.0909], ['Place 6', '7 to 6', 0.0152]],
    ['Craps', ['Any craps', '7 to 1', 0.1111], ['Don\'t pass', '1 to 1', 0.0136]],
    ['Craps', ['Fire Bet', 'up to 999 to 1', 0.2076], ['Any seven', '4 to 1', 0.1667]],
    ['Roulette', ['Red on a single-zero wheel', '1 to 1', 0.027], ['Red on a double-zero wheel', '1 to 1', 0.0526]],
    ['Roulette', ['Five-number bet (0, 00, 1, 2, 3)', '6 to 1', 0.0789], ['Straight up on 17, double zero', '35 to 1', 0.0526]],
    ['Blackjack', ['21+3 (9 to 1)', '9 to 1', 0.0324], ['Lucky Ladies', 'up to 1000 to 1', 0.2471]],
    ['Blackjack', ['Insurance', '2 to 1', 0.074], ['Perfect Pairs', 'up to 25 to 1', 0.0611]],
    ['Three Card Poker', ['Pair Plus (flush pays 4 to 1)', 'up to 40 to 1', 0.0232], ['Ante (best play)', '1 to 1', 0.0337]],
    ['Three Card Poker', ['Ante (best play)', '1 to 1', 0.0337], ['Pair Plus (flush pays 3 to 1)', 'up to 40 to 1', 0.0728]],
  ];
  function build(key) {
    var rnd = mulberry(seedFrom('daily:' + key)), list = [];
    for (var i = 0; i < 4; i++) list.push(bjSpot(rnd));
    for (i = 0; i < 2; i++) list.push(heSpot(rnd));
    for (i = 0; i < 2; i++) list.push(tcSpot(rnd));
    var pool = PAIRS.slice();
    for (i = 0; i < 2; i++) {
      var p = pool.splice(Math.floor(rnd() * pool.length), 1)[0], flip = rnd() < 0.5;
      list.push({ kind: 'bet', game: p[0], a: flip ? p[2] : p[1], b: flip ? p[1] : p[2] });
    }
    for (i = list.length - 1; i > 0; i--) { var j = Math.floor(rnd() * (i + 1)), t = list[i]; list[i] = list[j]; list[j] = t; }
    return list.filter(Boolean).slice(0, SPOTS);
  }

  // ---------- grading ----------
  // Cost is in bets: what the choice gives up on average, per unit of money at stake.
  function grade(s, ans) {
    if (s.kind === 'bj') {
      var ctx = bjAnalyze(s.cards, s.up), a = ctx.analysis, mv = a.moves.filter(function (m) { return m.id === ans; })[0];
      if (!mv) return { right: false, cost: 0, best: a.best.label, ctx: ctx, mv: a.best };
      return { right: mv.ev >= a.best.ev - 1e-9, cost: Math.max(0, a.best.ev - mv.ev), best: a.best.label, ctx: ctx, mv: mv };
    }
    if (s.kind === 'he') {
      var evCall = s.eq * (s.pot + s.toCall) - s.toCall, callGood = evCall > 0, right = (ans === 'call') === callGood;
      return { right: right, cost: right ? 0 : Math.abs(evCall) / s.toCall, best: callGood ? 'Call' : 'Fold' };
    }
    if (s.kind === 'tc') {
      var t = ThreeCard.analyze(s.hand), ok = (ans === 'play') === t.play;
      return { right: ok, cost: ok ? 0 : Math.abs(t.evPlay + 1), best: t.play ? 'Play' : 'Fold', a: t };
    }
    var pick = ans === 'a' ? s.a : s.b, other = ans === 'a' ? s.b : s.a, good = pick[2] <= other[2];
    return { right: good, cost: good ? 0 : pick[2] - other[2], best: (s.a[2] <= s.b[2] ? s.a : s.b)[0] };
  }

  // ---------- storage ----------
  var store = C.load('daily', { days: {} });
  function save() { C.save('daily', store); }
  function today() { return dateKey(); }
  function record(key) { return store.days[key] || (store.days[key] = { ans: [] }); }
  function streak() {
    var n = 0, d = new Date();
    if (!(store.days[dateKey(d)] || {}).done) d.setDate(d.getDate() - 1);
    while ((store.days[dateKey(d)] || {}).done) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  function bestStreak() {
    var keys = Object.keys(store.days).filter(function (k) { return store.days[k].done; }).sort(), best = 0, run = 0, prev = null;
    keys.forEach(function (k) { var d = dayNumber(k); run = prev !== null && d === prev + 1 ? run + 1 : 1; best = Math.max(best, run); prev = d; });
    return best;
  }

  // ---------- rendering ----------
  var key = null, spots = [], visible = false;
  function cards(list, prefix) { return list.map(function (c, i) { return C.cardHtml(c, { key: prefix + i }); }).join(''); }
  function pips(rec) {
    var h = '';
    for (var i = 0; i < SPOTS; i++) h += '<span class="dy-pip' + (i < rec.ans.length ? ' done' : i === rec.ans.length ? ' now' : '') + '"></span>';
    return '<div class="dy-pips" aria-label="Spot ' + Math.min(rec.ans.length + 1, SPOTS) + ' of ' + SPOTS + '">' + h + '</div>';
  }
  function head(rec) {
    var d = new Date(key + 'T12:00:00');
    return '<header class="dy-head"><div><span class="dy-kicker">The Daily</span><h1>No. ' + dayNumber(key) + '</h1><span class="dy-date">' + d.toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + '</span></div>' +
      '<div class="dy-streak"><b>' + streak() + '</b><span>day streak</span></div></header>' + (rec ? pips(rec) : '');
  }
  function untilTomorrow() { var n = new Date(), t = new Date(n); t.setHours(24, 0, 0, 0); var m = Math.round((t - n) / 60000); return Math.floor(m / 60) + 'h ' + (m % 60) + 'm'; }

  function render() {
    if (!visible) return;
    if (key !== today()) { key = today(); spots = null; }
    var rec = store.days[key], room = $('dyRoom');
    // A started Daily keeps the exact spots it was dealt, so later app updates can't change it.
    spots = rec && rec.spots ? rec.spots : spots || build(key);
    C.resetSeen('dy');
    if (!rec || (!rec.ans.length && !rec.started)) room.innerHTML = intro();
    else if (!rec.done) room.innerHTML = spotHtml(rec);
    else room.innerHTML = results(rec);
    wire();
  }
  function intro() {
    return head() + '<div class="dy-card dy-intro">' +
      '<p class="dy-lede">Ten spots. Same cards for everyone today. Coach off, one try each.</p>' +
      '<ul class="dy-rules"><li><b>4</b> blackjack decisions</li><li><b>2</b> Hold\'em calls</li><li><b>2</b> Three Card Poker hands</li><li><b>2</b> pick-the-better-bet</li></ul>' +
      '<p class="dy-note">No chips, no luck. You\'re scored on your choices: how many match the math, and how much the misses would cost over time. Explanations come at the end.</p>' +
      '<button class="btn primary dy-go" id="dyStart">Start today\'s Daily</button></div>' + calendar();
  }
  function spotHtml(rec) {
    var i = rec.ans.length, s = spots[i], body = '', btns = [];
    if (s.kind === 'bj') {
      var ctx = bjAnalyze(s.cards, s.up);
      body = '<p class="dy-q">Blackjack. Your move?</p><div class="dy-table"><div><small>Dealer</small><div class="hand spread">' + cards([s.up], 'dyU' + i) + '</div></div><div><small>You, ' + Explain.handName(ctx.st) + '</small><div class="hand spread">' + cards(s.cards, 'dyP' + i) + '</div></div></div>' +
        '<p class="dy-fine">6 decks, dealer hits soft 17, double after split, no surrender.</p>';
      btns = ['hit', 'stand', 'double', 'split'].filter(function (id) { return ctx.analysis.moves.some(function (m) { return m.id === id; }); }).map(function (id) { return [id, id[0].toUpperCase() + id.slice(1)]; });
    } else if (s.kind === 'he') {
      body = '<p class="dy-q">Texas Hold\'em. Call or fold?</p><div class="dy-table"><div><small>Your cards</small><div class="hand spread">' + cards(s.hole, 'dyH' + i) + '</div></div><div><small>Board</small><div class="hand spread">' + cards(s.board, 'dyB' + i) + '</div></div></div>' +
        '<p class="dy-fine">' + money(s.toCall) + ' to call into a ' + money(s.pot) + ' pot, ' + s.opps + ' opponent' + (s.opps > 1 ? 's' : '') + ' who could hold anything.</p>';
      btns = [['fold', 'Fold'], ['call', 'Call ' + money(s.toCall)]];
    } else if (s.kind === 'tc') {
      body = '<p class="dy-q">Three Card Poker. Play or fold?</p><div class="dy-table"><div><small>Your hand, ' + ThreeCard.handText(s.hand) + '</small><div class="hand spread">' + cards(s.hand, 'dyT' + i) + '</div></div></div>' +
        '<p class="dy-fine">Folding loses your ante. Playing puts out one more ante against the dealer.</p>';
      btns = [['fold', 'Fold'], ['play', 'Play']];
    } else {
      body = '<p class="dy-q">' + s.game + '. Which bet gives the casino less?</p><div class="dy-bets">' +
        [['a', s.a], ['b', s.b]].map(function (o) { return '<button class="dy-bet" data-ans="' + o[0] + '"><b>' + o[1][0] + '</b><small>pays ' + o[1][1] + '</small></button>'; }).join('') + '</div>';
    }
    return head(rec) + '<div class="dy-card"><div class="dy-num">Spot ' + (i + 1) + ' of ' + SPOTS + '</div>' + body +
      (btns.length ? '<div class="dy-answers">' + btns.map(function (b) { return '<button class="btn" data-ans="' + b[0] + '">' + b[1] + '</button>'; }).join('') + '</div>' : '') +
      '<p class="dy-coach">Coach off. Explanations at the end.</p></div>';
  }
  function tier(score) { return score === SPOTS ? 'Perfect. The math couldn\'t have played it better.' : score >= 8 ? 'Sharp. A real table would barely notice.' : score >= 6 ? 'Solid. A couple of spots to look at below.' : 'Tough deal today. The review below is where the learning is.'; }
  function share(rec) {
    return 'The Daily No. ' + dayNumber(key) + ': ' + rec.score + '/' + SPOTS + '\n' + rec.res.map(function (r) { return r ? '■' : '□'; }).join('') + '\nGave up ' + rec.cost.toFixed(2) + ' bets\nPlay today\'s: https://edge-up.com/daily/';
  }
  function results(rec) {
    var rows = spots.map(function (s, i) {
      var g = grade(s, rec.ans[i]), title = s.kind === 'bj' ? 'Blackjack: ' + Explain.handName(bjAnalyze(s.cards, s.up).st) + ' vs ' + Explain.upName(bjVal(s.up)) : s.kind === 'he' ? 'Hold\'em: ' + money(s.toCall) + ' into ' + money(s.pot) : s.kind === 'tc' ? 'Three Card Poker: ' + ThreeCard.handText(s.hand) : s.game + ': ' + s.a[0] + ' or ' + s.b[0];
      var you = s.kind === 'bet' ? (rec.ans[i] === 'a' ? s.a : s.b)[0] : rec.ans[i][0].toUpperCase() + rec.ans[i].slice(1);
      return '<details class="dy-rev ' + (g.right ? 'ok' : 'miss') + '"><summary><span class="dy-mark">' + (g.right ? 'Right' : 'Missed') + '</span><span class="dy-rt">' + title + '</span><span class="dy-rc">' + (g.right ? '' : '−' + g.cost.toFixed(2)) + '</span></summary>' + why(s, g, you) + '</details>';
    }).join('');
    return head() + '<div class="dy-card dy-done"><div class="dy-score"><b>' + rec.score + '<small>/' + SPOTS + '</small></b><div><p>' + tier(rec.score) + '</p><p class="dy-cost">' + (rec.cost ? 'Played every time, ' + (rec.score === SPOTS - 1 ? 'your miss gives' : 'your misses give') + ' up <b>' + rec.cost.toFixed(2) + ' bets</b> in all, on average.' : 'Nothing given up.') + '</p></div></div>' +
      '<div class="dy-strip">' + rec.res.map(function (r) { return '<span class="' + (r ? 'ok' : 'miss') + '"></span>'; }).join('') + '</div>' +
      '<div class="dy-actions"><button class="btn primary" id="dyShare">Share result</button><span class="dy-next">Next Daily in ' + untilTomorrow() + '</span></div></div>' +
      '<h2 class="dy-h2">Review</h2><div class="dy-review">' + rows + '</div>' + calendar();
  }
  function why(s, g, you) {
    var h = '<p>You chose <b>' + you + '</b>. Best: <b>' + g.best + '</b>.' + (g.right ? '' : ' Over time this costs ' + g.cost.toFixed(2) + ' bets each time.') + '</p>';
    if (s.kind === 'bj') return h + '<p>' + Explain.reason(g.ctx) + '</p>';
    if (s.kind === 'he') return h + '<p>You needed to win ' + C.pct(s.need) + ' of the time to break even and had about ' + C.pct(s.eq) + '. ' + (s.eq > s.need ? 'That makes calling profitable.' : 'That makes calling a long-run loser.') + '</p>';
    if (s.kind === 'tc') return h + '<p>' + ThreeCard.verdict(g.a) + ' The rule of thumb: play queen-6-4 or better.</p>';
    return h + '<p>' + s.a[0] + ': ' + (s.a[2] * 100).toFixed(2) + '% house edge. ' + s.b[0] + ': ' + (s.b[2] * 100).toFixed(2) + '%.</p>';
  }
  function calendar() {
    var cells = '', d = new Date(); d.setDate(d.getDate() - 27);
    for (var i = 0; i < 28; i++) {
      var k = dateKey(d), r = store.days[k], cls = r && r.done ? 's' + Math.min(4, Math.floor(r.score / 2.5)) : '';
      cells += '<span class="dy-day ' + cls + (k === today() ? ' today' : '') + '" title="' + k + (r && r.done ? ': ' + r.score + '/10' : '') + '">' + d.getDate() + '</span>';
      d.setDate(d.getDate() + 1);
    }
    var done = Object.keys(store.days).filter(function (k) { return store.days[k].done; });
    var avg = done.length ? done.reduce(function (a, k) { return a + store.days[k].score; }, 0) / done.length : 0;
    return '<section class="dy-cal"><h2 class="dy-h2">Last four weeks</h2><div class="dy-grid">' + cells + '</div>' +
      '<p class="dy-stats">' + done.length + ' played, best streak ' + bestStreak() + (done.length ? ', average ' + avg.toFixed(1) + '/10' : '') + '</p></section>';
  }

  // ---------- flow ----------
  function wire() {
    var st = $('dyStart'); if (st) st.onclick = function () { var r = record(key); r.started = true; r.spots = spots; save(); render(); };
    document.querySelectorAll('#dyRoom [data-ans]').forEach(function (b) { b.onclick = function () { answer(b.dataset.ans, b); }; });
    var sh = $('dyShare'); if (sh) sh.onclick = function () {
      var text = share(store.days[key]);
      if (navigator.share) navigator.share({ text: text }).catch(function () {});
      else if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { C.toast('Result copied. Paste it anywhere.', 'good', 2000); });
    };
  }
  var locking = false;
  function answer(ans, btn) {
    if (locking) return;
    var rec = record(key); if (rec.done) return;
    locking = true; btn.classList.add('locked');
    rec.ans.push(ans); save();
    setTimeout(function () {
      locking = false;
      if (rec.ans.length >= spots.length) finish(rec);
      render();
    }, 260);
  }
  function finish(rec) {
    var gs = spots.map(function (s, i) { return grade(s, rec.ans[i]); });
    rec.res = gs.map(function (g) { return g.right ? 1 : 0; });
    rec.score = rec.res.reduce(function (a, b) { return a + b; }, 0);
    rec.cost = Math.round(gs.reduce(function (a, g) { return a + g.cost; }, 0) * 100) / 100;
    rec.done = true; rec.t = Date.now(); save();
  }
  function status() { var r = store.days[today()]; return { done: !!(r && r.done), started: !!(r && r.ans && r.ans.length), score: r && r.score, streak: streak(), number: dayNumber(today()) }; }

  C.register('daily', {
    enter: function () { visible = true; document.body.classList.add('in-daily'); render(); },
    leave: function () { visible = false; document.body.classList.remove('in-daily'); },
  });
  root.Daily = { status: status, build: build, grade: grade, dateKey: dateKey };
})(this);
