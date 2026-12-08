/*
 * Card counting trainer (Hi-Lo). Five steps: learn the count, keep a running count, convert to a
 * true count and size the bet, learn the count plays, then keep the count at the blackjack table.
 * Every drill records progress so you can see you're actually learning. For practice at home only:
 * using a device to count at a casino table is illegal, and the trainer says so.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$, money = C.money;

  // ---------- shared count math (also used by the blackjack table) ----------
  function tag(c) { var r = c >> 2; return r <= 4 ? 1 : r <= 7 ? 0 : -1; } // card ints: 2-6 +1, 7-9 0, 10-A -1
  function koTag(c) { var r = c >> 2; return r <= 5 ? 1 : r <= 7 ? 0 : -1; } // KO: 7 is +1 too, so a deck adds up to +4
  function tagV(v) { return v >= 2 && v <= 6 ? 1 : v >= 7 && v <= 9 ? 0 : -1; } // blackjack values (A = 1)
  function signed(n) { return n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0'; }
  // Bet ramp, 1 to 8 units: 2 units at +2, then 2 more per point. Works for half steps too (+2.5 is 3 units).
  function units(tc) { return Math.max(1, Math.min(8, Math.round(2 * (tc - 1)))); }
  // Each point of true count is worth about 0.5% to the player (Hi-Lo, shoe games).
  function edgeAt(tc, houseEdge) { return -houseEdge + 0.005 * tc; }
  function trueCount(rc, decks) { return Math.trunc(rc / Math.max(0.5, decks)); }
  var RNAME = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King', 'Ace'];

  // Commonly published Hi-Lo indexes for 6-deck games: the Illustrious 18 plus the Fab 4 surrenders.
  // At the index or higher make the "hi" play; below it the "lo" play. t = hard total, u = dealer upcard (A = 1).
  var IDX = [
    { t: 0, u: 1, ins: true, name: 'Insurance', idx: 3, hi: 'Take insurance', lo: 'No insurance', note: 'The most valuable count play. At +3 or higher, more than a third of the unseen cards are tens, so insurance pays.' },
    { t: 14, u: 10, name: '14 vs 10', idx: 3, hi: 'Surrender', lo: 'Hit', two: true, sur: true, note: 'One of the Fab 4 surrenders. Late surrender must be allowed; otherwise hit.' },
    { t: 15, u: 10, name: '15 vs 10 (surrender)', idx: 0, hi: 'Surrender', lo: 'Hit', two: true, sur: true, note: 'Fab 4: surrender at 0 or higher. Below 0, hit. Without surrender, stand at +4.' },
    { t: 15, u: 9, name: '15 vs 9', idx: 2, hi: 'Surrender', lo: 'Hit', two: true, sur: true },
    { t: 15, u: 1, name: '15 vs Ace', idx: 1, hi: 'Surrender', lo: 'Hit', two: true, sur: true },
    { t: 16, u: 10, name: '16 vs 10', idx: 0, hi: 'Stand', lo: 'Hit', note: 'Basic strategy hits. With any positive count, more tens are left, so standing does better.' },
    { t: 15, u: 10, name: '15 vs 10', idx: 4, hi: 'Stand', lo: 'Hit' },
    { t: 10, u: 10, name: '10 vs 10', idx: 4, hi: 'Double', lo: 'Hit', two: true },
    { t: 12, u: 3, name: '12 vs 3', idx: 2, hi: 'Stand', lo: 'Hit' },
    { t: 12, u: 2, name: '12 vs 2', idx: 3, hi: 'Stand', lo: 'Hit' },
    { t: 20, u: 5, pr: 10, name: '10,10 vs 5', idx: 5, hi: 'Split', lo: 'Stand', note: 'Splitting tens is only right at a high count, and it draws attention. Many counters skip it at a real table.' },
    { t: 20, u: 6, pr: 10, name: '10,10 vs 6', idx: 4, hi: 'Split', lo: 'Stand' },
    { t: 10, u: 1, name: '10 vs Ace', idx: 4, hi: 'Double', lo: 'Hit', two: true },
    { t: 11, u: 1, name: '11 vs Ace', idx: 1, hi: 'Double', lo: 'Hit', two: true },
    { t: 9, u: 2, name: '9 vs 2', idx: 1, hi: 'Double', lo: 'Hit', two: true },
    { t: 9, u: 7, name: '9 vs 7', idx: 3, hi: 'Double', lo: 'Hit', two: true },
    { t: 16, u: 9, name: '16 vs 9', idx: 5, hi: 'Stand', lo: 'Hit' },
    { t: 13, u: 2, name: '13 vs 2', idx: -1, hi: 'Stand', lo: 'Hit', note: 'Basic strategy stands. Only a clearly negative count, with few tens left, makes hitting better.' },
    { t: 12, u: 4, name: '12 vs 4', idx: 0, hi: 'Stand', lo: 'Hit' },
    { t: 12, u: 5, name: '12 vs 5', idx: -2, hi: 'Stand', lo: 'Hit' },
    { t: 12, u: 6, name: '12 vs 6', idx: -1, hi: 'Stand', lo: 'Hit' },
    { t: 13, u: 3, name: '13 vs 3', idx: -2, hi: 'Stand', lo: 'Hit' },
  ];
  // The count play for a hand at the table, or null. Hard totals only; doubles need two cards.
  // canSurrender: the table allows late surrender on this hand (two cards, not after a split).
  function indexFor(st, up, twoCards, canSurrender) {
    if (st.soft || st.pairRank) return null;
    for (var i = 1; i < IDX.length; i++) { var e = IDX[i]; if (!e.pr && e.t === st.total && e.u === up && (!e.two || twoCards) && (!e.sur || (canSurrender && !st.afterSplit))) return e; }
    return null;
  }

  // ---------- progress ----------
  var DEF = { run: { tries: 0, right: 0, hist: [] }, tc: { tries: 0, right: 0, recent: [], half: 0, leave: 0 }, idx: { tries: 0, right: 0, recent: [], by: {} },
    table: { checks: 0, rcRight: 0, tcRight: 0, recent: [], plays: 0, playsRight: 0, bets: {} }, seenLearn: false };
  var stats = C.load('count', {});
  Object.keys(DEF).forEach(function (k) {
    if (stats[k] === undefined || stats[k] === null) stats[k] = JSON.parse(JSON.stringify(DEF[k]));
    else if (typeof DEF[k] === 'object') Object.keys(DEF[k]).forEach(function (j) { if (stats[k][j] === undefined) stats[k][j] = JSON.parse(JSON.stringify(DEF[k][j])); });
  });
  function saveStats() { C.save('count', stats); }
  function push(arr, v, n) { arr.push(v); if (arr.length > n) arr.shift(); }
  function rate(arr) { return arr.length ? arr.reduce(function (a, b) { return a + b; }, 0) / arr.length : 0; }

  var GOALS = {
    learn: [['Read how counting works', function () { return stats.seenLearn; }]],
    run: [
      ['Count 10 cards without a mistake', function () { return stats.run.hist.some(function (h) { return h.ok; }); }],
      ['20 cards at medium speed or faster', function () { return stats.run.hist.some(function (h) { return h.ok && h.n >= 20 && h.sp >= 1; }); }],
      ['Deck minus one at medium speed', function () { return stats.run.hist.some(function (h) { return h.ok && h.n === 51 && h.sp >= 1; }); }],
      ['Deck minus one at fast speed', function () { return stats.run.hist.some(function (h) { return h.ok && h.n === 51 && h.sp >= 2; }); }],
      ['20 cards with the KO count', function () { return stats.run.hist.some(function (h) { return h.ok && h.n >= 20 && h.ko; }); }],
    ],
    tc: [
      ['10 correct true counts', function () { return stats.tc.right >= 10; }],
      ['90% over your last 20', function () { return stats.tc.recent.length >= 20 && rate(stats.tc.recent) >= 0.9; }],
      ['10 right in half steps', function () { return stats.tc.half >= 10; }],
      ['Leave 3 times when the count drops to −1', function () { return stats.tc.leave >= 3; }],
    ],
    idx: [
      ['Get every count play right once', function () { return IDX.every(function (e) { return (stats.idx.by[e.name] || [0, 0])[1] > 0; }); }],
      ['90% over your last 30', function () { return stats.idx.recent.length >= 30 && rate(stats.idx.recent) >= 0.9; }],
    ],
    table: [
      ['5 correct count checks at the table', function () { return stats.table.tcRight >= 5; }],
      ['Bet more when the count is high', function () { var b = stats.table.bets, lo = b.low, hi = b.high; return !!(lo && hi && lo[0] >= 5 && hi[0] >= 3 && hi[1] / hi[0] >= 2 * lo[1] / lo[0]); }],
    ],
  };
  function goalsDone(step) { return GOALS[step].filter(function (g) { return g[1](); }).length; }
  function allGoals() { var n = 0, d = 0; Object.keys(GOALS).forEach(function (k) { n += GOALS[k].length; d += goalsDone(k); }); return { n: n, done: d }; }

  // Called by the blackjack table.
  function recordTable(kind, ok, extra) {
    var t = stats.table;
    if (kind === 'check') { t.checks++; if (extra.rcOk) t.rcRight++; if (ok) t.tcRight++; push(t.recent, ok ? 1 : 0, 30); }
    else if (kind === 'play') { t.plays++; if (ok) t.playsRight++; }
    else if (kind === 'bet') { var k = extra.tc >= 3 ? 'high' : extra.tc <= 1 ? 'low' : 'mid'; var b = t.bets[k] || (t.bets[k] = [0, 0]); b[0]++; b[1] += extra.bet; }
    saveStats();
  }

  // ---------- shell ----------
  var STEPS = [['learn', 'Learn the count'], ['run', 'Running count'], ['tc', 'True count and betting'], ['idx', 'Count plays'], ['table', 'At the table']];
  var step = 'learn', visible = false, timer = null;
  function render() {
    if (!visible) return;
    var g = allGoals();
    var path = STEPS.map(function (s, i) {
      var d = goalsDone(s[0]), n = GOALS[s[0]].length;
      return '<button class="cp-step' + (s[0] === step ? ' on' : '') + (d === n ? ' done' : '') + '" data-step="' + s[0] + '"><span class="cp-num">' + (d === n ? '✓' : i + 1) + '</span><span class="cp-txt"><span class="cp-name">' + s[1] + '</span><span class="cp-sub">' + d + ' of ' + n + ' goals</span></span></button>';
    }).join('');
    var body = step === 'learn' ? learnHtml() : step === 'run' ? runHtml() : step === 'tc' ? tcHtml() : step === 'idx' ? idxHtml() : tableHtml();
    $('ctRoom').innerHTML = '<header class="cr-head"><div><span class="cr-kicker">Hi-Lo count</span><h1>Card counting trainer</h1></div>' +
      '<div class="cr-mastery"><span><b>' + g.done + '</b> of ' + g.n + ' goals</span><div class="cr-bar"><i style="width:' + Math.round(g.done / g.n * 100) + '%"></i></div></div></header>' +
      '<nav class="cr-path">' + path + '</nav>' +
      '<div class="cr-body"><section class="cr-main">' + body + '</section><aside class="cr-side">' + sideHtml() + '</aside></div>' +
      '<p class="cr-foot">Practice tool only. Counting in your head is legal. Using a device to count at a casino table is not.</p>';
    wire();
  }
  function goalList(s) { return '<ul class="cr-goals">' + GOALS[s].map(function (g) { var ok = g[1](); return '<li class="' + (ok ? 'ok' : '') + '"><i></i>' + g[0] + '</li>'; }).join('') + '</ul>'; }
  function dots(arr) { return arr.length ? '<div class="cr-dots" aria-label="Recent results">' + arr.slice(-20).map(function (x) { return '<i class="' + (x ? 'y' : 'n') + '"></i>'; }).join('') + '</div>' : ''; }
  function sideHtml() {
    var h = '<h3>Goals</h3>' + goalList(step);
    if (step === 'run') {
      var hist = stats.run.hist, ok = hist.filter(function (x) { return x.ok; });
      var bestDeck = ok.filter(function (x) { return x.n === 51; }).sort(function (a, b) { return a.ms - b.ms; })[0];
      h += '<h3>Your runs</h3>' + dots(hist.map(function (x) { return x.ok ? 1 : 0; })) +
        '<dl class="cr-kv"><dt>Accuracy</dt><dd>' + (stats.run.tries ? Math.round(100 * stats.run.right / stats.run.tries) + '%' : '–') + '</dd><dt>Runs</dt><dd>' + stats.run.tries + '</dd><dt>Fastest clean deck</dt><dd>' + (bestDeck ? (bestDeck.ms / 1000).toFixed(1) + 's' : '–') + '</dd></dl>' +
        '<p class="cr-tip">Pros cancel pairs: a 5 and a King together are 0, so you can skip them. Aim for a full deck in under 25 seconds.</p>';
    } else if (step === 'tc') {
      h += '<h3>Last 20</h3>' + dots(stats.tc.recent) + '<dl class="cr-kv"><dt>Accuracy</dt><dd>' + (stats.tc.recent.length ? Math.round(rate(stats.tc.recent) * 100) + '%' : '–') + '</dd><dt>Answered</dt><dd>' + stats.tc.tries + '</dd></dl>' +
        '<p class="cr-tip">Estimate decks left to the nearest half deck from the discard tray. Dropping the fraction keeps you on the safe side.</p>';
    } else if (step === 'idx') {
      h += '<h3>By play</h3><table class="cr-by">' + IDX.map(function (e) { var b = stats.idx.by[e.name] || [0, 0]; return '<tr><td>' + e.name + '</td><td>' + (b[0] ? b[1] + ' of ' + b[0] : '–') + '</td></tr>'; }).join('') + '</table>';
    } else if (step === 'table') {
      var t = stats.table;
      h += '<h3>At the table</h3>' + dots(t.recent) + '<dl class="cr-kv"><dt>Count checks</dt><dd>' + t.checks + '</dd><dt>Running count right</dt><dd>' + (t.checks ? Math.round(100 * t.rcRight / t.checks) + '%' : '–') + '</dd><dt>True count right</dt><dd>' + (t.checks ? Math.round(100 * t.tcRight / t.checks) + '%' : '–') + '</dd><dt>Count plays right</dt><dd>' + (t.plays ? t.playsRight + ' of ' + t.plays : '–') + '</dd></dl>';
    } else {
      h += '<p class="cr-tip">Work through the steps in order. Each one has goals, and your progress is saved in this browser.</p>';
    }
    return h;
  }

  // ---------- 1. learn ----------
  function learnHtml() {
    return '<div class="cr-panel cr-learn">' +
      '<h2>Blackjack has a memory</h2><p>Cards that have been played stay gone until the shuffle. When the cards left are rich in tens and Aces, you get more blackjacks and the dealer busts more often, so the odds tip toward you. Counting is keeping track of that in your head.</p>' +
      '<div class="cr-tags"><div><b>+1</b><span>2 3 4 5 6</span><small>Low cards leaving helps you</small></div><div><b>0</b><span>7 8 9</span><small>Neutral</small></div><div><b>−1</b><span>10 J Q K A</span><small>High cards leaving hurts you</small></div></div>' +
      '<div class="cr-cols"><div><h3>Running count</h3><p>Start at 0 after the shuffle and add each card\'s value as it\'s dealt. A full deck adds up to exactly 0.</p></div>' +
      '<div><h3>True count</h3><p>Divide the running count by the decks left in the shoe. +6 with 3 decks left is a true count of +2.</p></div>' +
      '<div><h3>The payoff</h3><p>Each point of true count is worth about 0.5% to you. Off the top of a 6-deck shoe you\'re about 0.5% to 0.8% behind, so the edge turns your way near +2. Bet more then, and the minimum otherwise.</p></div></div>' +
      '<h3>Honest expectations</h3><p>A skilled counter with a 1-to-8 bet spread earns roughly 0.5% to 1% of everything they bet. That\'s real, but small, and the swings are big. Counting in your head is legal in the US. Casinos can still ask a counter to flat-bet or stop playing blackjack, and using any device at the table is illegal.</p>' +
      '<h3>Two extras once Hi-Lo is easy</h3><div class="cr-cols cr-cols2"><div><h4>Half steps, for precision</h4><p>Most counters drop the fraction and bet on whole true counts. Working in half steps (+2.5, not +2) sharpens your deck estimates, but simulations show it adds no real money for Hi-Lo. Treat it as precision practice in the true count step.</p></div>' +
      '<div><h4>Leave at −1</h4><p>When the true count falls to −1 or lower, the house edge is at its worst. If you can leave the table (or skip hands), do. Skipping those hands is worth about as much as widening your bet spread.</p></div></div>' +
      '<h3>An easier first count: KO</h3><p>The Knock-Out count tags the 7 as +1 too, so a deck adds up to +4 instead of 0. That means you never divide: start a 6-deck shoe at −20, and bet more once the running count reaches −4. It\'s a little less precise than Hi-Lo, but much easier to keep at a live table. Try it in the running count drill.</p>' +
      '<div class="cr-actions"><button class="btn primary" data-step="run">Start the running count</button><a class="btn" href="#journey">Try story mode</a></div></div>';
  }

  // ---------- 2. running count ----------
  var SPEEDS = [['Slow', 1200], ['Medium', 800], ['Fast', 500], ['Pro', 300]];
  var LENGTHS = [['10 cards', 10], ['20 cards', 20], ['Deck minus one', 51]];
  var run = { ko: false, speed: 0, len: 0, per: 1, seq: [], missing: null, phase: 'setup', shown: 0, start: 0, answer: 0, time: 0 };
  function seg(key, label, opts, cur) { return '<div class="cr-seg"><span>' + label + '</span><div>' + opts.map(function (o, i) { return '<button data-' + key + '="' + i + '" class="' + (i === cur ? 'on' : '') + '">' + o[0] + '</button>'; }).join('') + '</div></div>'; }
  function stepper(id, v) { return '<div class="cr-stepper"><button class="btn" data-' + id + '="-1" aria-label="Minus one">−</button><output id="' + id + 'Out">' + signed(v) + '</output><button class="btn" data-' + id + '="1" aria-label="Plus one">+</button></div>'; }
  function runHtml() {
    if (run.phase === 'setup') {
      return '<div class="cr-panel"><h2>Keep the running count</h2><p>Cards flash one at a time. Keep the Hi-Lo count in your head and enter it at the end.</p>' +
        seg('sys', 'Count', [['Hi-Lo'], ['KO']], run.ko ? 1 : 0) + seg('len', 'Length', LENGTHS, run.len) + seg('speed', 'Speed', SPEEDS, run.speed) + seg('per', 'Cards at once', [['One'], ['Two']], run.per - 1) +
        (run.ko ? '<p class="cr-tip">KO: 2 to 7 are +1, 8 and 9 are 0, 10 to Ace are −1. Start at 0 here; a full deck ends at +4.</p>' : '') +
        (run.len === 2 ? '<p class="cr-tip">One card is held back. A full deck counts to ' + (run.ko ? '+4' : '0') + ', so your final count tells you what the missing card was.</p>' : '') +
        '<div class="cr-pad cr-pad-idle"><button class="btn primary big" id="ctRunGo">Deal</button></div></div>';
    }
    if (run.phase === 'flash') {
      var i = run.shown, cs = run.seq.slice(Math.max(0, i - run.per), i);
      return '<div class="cr-panel"><div class="cr-pad"><div class="hand spread cr-flash">' + cs.map(function (c, j) { return C.cardHtml(c, { key: 'ctF' + (i - cs.length + j) }); }).join('') + '</div>' +
        '<div class="cr-prog"><i style="width:' + Math.round(i / run.seq.length * 100) + '%"></i></div><small class="cr-n">' + i + ' of ' + run.seq.length + '</small></div>' +
        '<div class="cr-actions"><button class="btn" id="ctRunStop">Stop</button></div></div>';
    }
    if (run.phase === 'ask') {
      return '<div class="cr-panel"><div class="cr-pad"><h2>What\'s the running count?</h2>' + stepper('rc', run.answer) + '<button class="btn primary big" id="ctRunCheck">Check</button><small class="cr-n key-hint">Arrow keys work too. Enter to check.</small></div></div>';
    }
    var T = run.ko ? koTag : tag, truth = run.seq.reduce(function (a, c) { return a + T(c); }, 0), ok = run.answer === truth, rt = 0;
    var list = run.seq.map(function (c) { rt += T(c); return '<div class="cr-rv">' + C.cardHtml(c, { cls: 'sm' }) + '<small>' + signed(rt) + '</small></div>'; }).join('');
    return '<div class="cr-panel"><div class="cr-result ' + (ok ? 'ok' : 'miss') + '"><b>' + signed(truth) + '</b><div><h2>' + (ok ? 'Right on.' : 'You had ' + signed(run.answer) + '.') + '</h2><p>' + run.seq.length + ' cards' + (run.ko ? ' with KO' : '') + ' at ' + SPEEDS[run.speed][0].toLowerCase() + ' speed, ' + (run.time / 1000).toFixed(1) + ' seconds.' +
      (run.missing !== null ? ' The held-back card was ' + ([6, 12].indexOf(run.missing >> 2) >= 0 ? 'an ' : 'a ') + RNAME[run.missing >> 2] + ', a ' + signed(T(run.missing)) + ' card, so 51 cards end at ' + signed((run.ko ? 4 : 0) - T(run.missing)) + '.' : '') + '</p></div></div>' +
      '<div class="cr-actions"><button class="btn primary" id="ctRunAgain">Deal again</button><button class="btn" id="ctRunSetup">Change settings</button></div>' +
      '<details class="cr-replay"' + (ok ? '' : ' open') + '><summary>Running count, card by card</summary><div class="cr-rvs">' + list + '</div></details></div>';
  }
  function startRun() {
    var deck = []; for (var i = 0; i < 52; i++) deck.push(i); C.shuffle(deck);
    var n = LENGTHS[run.len][1];
    run.missing = n === 51 ? deck[51] : null;
    run.seq = deck.slice(0, n); run.shown = 0; run.answer = 0; run.phase = 'flash'; run.start = Date.now();
    C.resetSeen('ctF'); tick();
  }
  function tick() {
    clearTimeout(timer);
    if (!visible || run.phase !== 'flash') return;
    if (run.shown >= run.seq.length) { run.time = Date.now() - run.start; run.phase = 'ask'; render(); return; }
    run.shown = Math.min(run.seq.length, run.shown + run.per); render();
    timer = setTimeout(tick, SPEEDS[run.speed][1]);
  }
  function checkRun() {
    var T = run.ko ? koTag : tag, truth = run.seq.reduce(function (a, c) { return a + T(c); }, 0), ok = run.answer === truth;
    stats.run.tries++; if (ok) stats.run.right++;
    push(stats.run.hist, { ok: ok, n: run.seq.length, sp: run.speed, ms: run.time, t: Date.now(), ko: run.ko }, 60);
    saveStats(); run.phase = 'result'; render();
  }

  // ---------- 3. true count and bet sizing ----------
  // Options: true counts in half steps (+2.5 rather than +2), and leaving the table at −1 or lower.
  var tcOpt = { half: !!C.load('ctHalf', false), leave: !!C.load('ctLeave', false) };
  var tcq = null;
  function newTc() {
    var rc = C.randInt(27) - 10;
    if (tcOpt.leave && C.randInt(4) === 0) rc = -(2 + C.randInt(8)); // make negative counts show up often enough to practice leaving
    tcq = { rc: rc, decks: (2 + C.randInt(10)) / 2, step: 1, ans: 0, picked: null, half: tcOpt.half, leave: tcOpt.leave };
  }
  function cut(x, half) { return half ? Math.trunc(x * 2) / 2 : Math.trunc(x); } // drop the fraction (toward zero)
  function tcOk(ans) {
    var x = tcq.rc / tcq.decks, f = tcq.half ? 2 : 1;
    return [Math.trunc(x * f) / f, Math.floor(x * f) / f, Math.round(x * f) / f].indexOf(ans) >= 0;
  }
  function wantBet(t) { return tcq.leave && t <= -1 ? 0 : units(t); }
  function tray(decks, total) {
    var left = Math.max(0, Math.min(1, decks / total)), played = 1 - left;
    return '<div class="cr-tray" role="img" aria-label="About ' + (Math.round(decks * 2) / 2) + ' decks left of ' + total + '"><div><span style="height:' + (left * 100) + '%"></span><small>Shoe</small></div><div><span class="d" style="height:' + (played * 100) + '%"></span><small>Discards</small></div></div>';
  }
  function rampTable(tc, half, leave) {
    var cols = half ? [['+1.5 or less', 1, function (t) { return t <= 1.5; }], ['+2', 2], ['+2.5', 3], ['+3', 4], ['+3.5', 5], ['+4', 6], ['+4.5', 7], ['+5 or more', 8, function (t) { return t >= 5; }]]
      : [['+1 or less', 1, function (t) { return t <= 1; }], ['+2', 2], ['+3', 4], ['+4', 6], ['+5 or more', 8, function (t) { return t >= 5; }]];
    if (leave) { cols[0] = [(half ? '−0.5 to +1.5' : '0 to +1'), 1, function (t) { return t > -1 && t <= (half ? 1.5 : 1); }]; cols.unshift(['−1 or less', 'Leave', function (t) { return t <= -1; }]); }
    var on = function (c) { return c[2] ? c[2](tc) : signed(tc) === c[0]; };
    return '<div class="cr-ramp-wrap"><table class="cr-ramp"><tr><th>True count</th>' + cols.map(function (c) { return '<td' + (on(c) ? ' class="on"' : '') + '>' + c[0] + '</td>'; }).join('') + '</tr>' +
      '<tr><th>Bet</th>' + cols.map(function (c, i) { return '<td' + (on(c) ? ' class="on"' : '') + '>' + (typeof c[1] === 'number' ? c[1] + (i === 0 || (leave && i === 1) ? ' unit' : '') : c[1]) + '</td>'; }).join('') + '</tr></table></div>';
  }
  function tcHtml() {
    if (!tcq) newTc();
    var t = cut(tcq.rc / tcq.decks, tcq.half);
    var opts = '<div class="cr-opts">' + seg('half', 'True count in', [['Whole numbers'], ['Half steps']], tcOpt.half ? 1 : 0) + seg('leave', 'At −1 or lower', [['Keep playing'], ['Leave']], tcOpt.leave ? 1 : 0) + '</div>';
    var h = '<div class="cr-panel">' + opts + '<div class="cr-pad cr-tcpad">' + tray(tcq.decks, 6) + '<div class="cr-read"><div><small>Running count</small><b>' + signed(tcq.rc) + '</b></div><div><small>Decks left</small><b>' + tcq.decks + '</b></div></div></div>';
    if (tcq.step === 1) return h + '<h3>True count?</h3><p class="cr-tip">Divide the running count by the decks left, then drop the fraction' + (tcq.half ? ' down to the nearest half: 2.8 is +2.5, 2.4 is +2.' : '.') + '</p>' + stepper('tcv', tcq.ans) + '<div class="cr-actions"><button class="btn primary" id="ctTcCheck">Check</button></div></div>';
    var ok = tcOk(tcq.ans);
    h += '<p class="cr-line ' + (ok ? 'ok' : 'miss') + '">' + signed(tcq.rc) + ' ÷ ' + tcq.decks + ' = ' + (tcq.rc / tcq.decks).toFixed(2) + ', a true count of <b>' + signed(t) + '</b>. ' + (ok ? 'Right.' : 'You had ' + signed(tcq.ans) + '.') + '</p>';
    var choices = (tcq.half ? [1, 2, 3, 4, 5, 6, 7, 8] : [1, 2, 4, 6, 8]);
    if (tcq.step === 2) return h + '<h3>' + (tcq.leave ? 'Bet or leave?' : 'How many units do you bet?') + '</h3><div class="cr-units">' + (tcq.leave ? '<button class="btn" data-units="0">Leave</button>' : '') + choices.map(function (u) { return '<button class="btn" data-units="' + u + '">' + u + '</button>'; }).join('') + '</div>' + rampTable(t, tcq.half, tcq.leave) + '</div>';
    var want = wantBet(t), okU = tcq.picked === want, edge = edgeAt(t, 0.0079);
    var wantTxt = want === 0 ? 'Leave the table.' : want + ' unit' + (want > 1 ? 's' : '') + '.';
    var pickTxt = tcq.picked === 0 ? 'leave' : tcq.picked;
    return h + '<p class="cr-line ' + (okU ? 'ok' : 'miss') + '"><b>' + wantTxt + '</b> ' + (okU ? 'Right.' : 'You picked ' + pickTxt + '.') + '</p>' + rampTable(t, tcq.half, tcq.leave) +
      '<div class="cr-edge ' + (edge > 0 ? 'up' : 'down') + '"><small>Your edge at this count</small><b>' + (edge > 0 ? '+' : '−') + Math.abs(edge * 100).toFixed(2) + '%</b><span>' +
      (want === 0 ? 'The house edge is at its worst. Every hand you skip here is money you don\'t lose.' : edge > 0 ? 'The odds favor you, so a bigger bet earns money on average.' + (tcq.half && t % 1 ? ' Half steps fine-tune the bet; for Hi-Lo the extra money is close to zero.' : '') : 'The casino still has the edge, so keep the bet at the minimum.') + '</span></div>' +
      '<div class="cr-actions"><button class="btn primary" id="ctTcNext">Next</button></div></div>';
  }

  // ---------- 4. count plays ----------
  function rcard(r, s) { return r * 4 + s; }
  var HANDS = { 16: [8, 4], 15: [8, 3], 14: [8, 2], 13: [8, 1], 12: [8, 0], 11: [5, 2], 10: [4, 2], 9: [3, 2], 20: [8, 11] };
  function upCard(u) { return rcard(u === 1 ? 12 : u === 10 ? 11 : u - 2, 1); }
  var iq = null;
  function newIdx() { var e = IDX[C.randInt(IDX.length)]; iq = { e: e, tc: e.idx - 3 + C.randInt(7), ans: null }; }
  function idxHtml() {
    if (!iq) newIdx();
    var e = iq.e, right = iq.tc >= e.idx ? e.hi : e.lo, hand = e.ins ? [8, 0] : HANDS[e.t];
    var h = '<div class="cr-panel"><div class="cr-pad"><div class="cr-tcbadge">True count <b>' + signed(iq.tc) + '</b></div><div class="dy-table"><div><small>Dealer</small><div class="hand spread">' + C.cardHtml(upCard(e.u), { key: 'ctD' + e.name + iq.tc }) + '</div></div>' +
      '<div><small>' + (e.ins ? 'You' : 'You, hard ' + e.t) + '</small><div class="hand spread">' + hand.map(function (r, i) { return C.cardHtml(rcard(r, i ? 2 : 0), { key: 'ctY' + e.name + iq.tc + i }); }).join('') + '</div></div></div></div>';
    if (!iq.ans) return h + '<h3>' + (e.ins ? 'The dealer shows an Ace. Insurance?' : 'Your play?') + '</h3><div class="cr-actions">' + [e.lo, e.hi].map(function (a) { return '<button class="btn" data-idx="' + a + '">' + a + '</button>'; }).join('') + '</div></div>';
    var ok = iq.ans === right;
    return h + '<p class="cr-line ' + (ok ? 'ok' : 'miss') + '"><b>' + right + '.</b> ' + (ok ? 'Right.' : 'You chose ' + iq.ans.toLowerCase() + '.') + ' The index for ' + e.name + ' is <b>' + signed(e.idx) + '</b>: ' + e.hi.toLowerCase() + ' at ' + signed(e.idx) + ' or higher, ' + e.lo.toLowerCase() + ' below.</p>' +
      (e.note ? '<p class="cr-tip">' + e.note + '</p>' : '') + '<div class="cr-actions"><button class="btn primary" id="ctIdxNext">Next</button></div>' +
      '<details class="cr-replay"><summary>All count plays</summary><table class="stat-table"><thead><tr><th>Hand</th><th>Index</th><th>At or above</th><th>Below</th></tr></thead><tbody>' +
      IDX.map(function (x) { return '<tr><td>' + x.name + '</td><td>' + signed(x.idx) + '</td><td>' + x.hi + '</td><td>' + x.lo + '</td></tr>'; }).join('') + '</tbody></table><p class="legend">Commonly published Hi-Lo indexes for 6-deck games. They shift slightly with the rules.</p></details></div>';
  }

  // ---------- 5. at the table ----------
  function tableHtml() {
    var on = !!C.prefs.countPractice;
    return '<div class="cr-panel"><h2>Keep the count while you play</h2><p>Turn on count practice and the blackjack table keeps the real count of its 6-deck shoe. Every few hands it asks for your running and true count, then shows how your edge has moved and what the bet ramp says.</p>' +
      '<ul class="cr-list"><li>Insurance and the count plays are graded by the true count, so standing on 16 vs 10 at a positive count is the right play.</li><li>The coach never shows the count. That part is up to you.</li><li>When the true count climbs, the edge really does move your way. The shoe is shuffled fairly and the cards left are what they are.</li></ul>' +
      '<label class="cr-toggle"><input type="checkbox" id="ctPractice"' + (on ? ' checked' : '') + '><span><b>Count practice at the blackjack table</b><small>You can also change this in Settings.</small></span></label>' +
      '<div class="cr-actions"><a class="btn primary" href="#blackjack">Go to the blackjack table</a></div></div>';
  }

  // ---------- wiring ----------
  function on(sel, fn) { document.querySelectorAll('#ctRoom ' + sel).forEach(function (b) { b.onclick = function () { fn(b); }; }); }
  function setOut(id, v) { var o = $(id + 'Out'); if (o) o.textContent = signed(v); }
  function wire() {
    on('[data-step]', function (b) { clearTimeout(timer); if (run.phase === 'flash') run.phase = 'setup'; step = b.dataset.step; if (step === 'learn') { stats.seenLearn = true; saveStats(); } render(); window.scrollTo(0, 0); });
    on('[data-len]', function (b) { run.len = +b.dataset.len; render(); });
    on('[data-sys]', function (b) { run.ko = b.dataset.sys === '1'; render(); });
    on('[data-speed]', function (b) { run.speed = +b.dataset.speed; render(); });
    on('[data-per]', function (b) { run.per = +b.dataset.per + 1; render(); });
    on('#ctRunGo', startRun); on('#ctRunAgain', startRun);
    on('#ctRunStop', function () { clearTimeout(timer); run.phase = 'setup'; render(); });
    on('#ctRunSetup', function () { run.phase = 'setup'; render(); });
    on('[data-rc]', function (b) { run.answer += +b.dataset.rc; setOut('rc', run.answer); });
    on('#ctRunCheck', checkRun);
    on('[data-tcv]', function (b) { tcq.ans += +b.dataset.tcv * (tcq.half ? 0.5 : 1); setOut('tcv', tcq.ans); });
    on('#ctTcCheck', function () { var ok = tcOk(tcq.ans); stats.tc.tries++; if (ok) { stats.tc.right++; if (tcq.half) stats.tc.half++; } push(stats.tc.recent, ok ? 1 : 0, 20); saveStats(); tcq.step = 2; render(); });
    on('[data-units]', function (b) {
      tcq.picked = +b.dataset.units; tcq.step = 3;
      if (tcq.picked === 0 && wantBet(cut(tcq.rc / tcq.decks, tcq.half)) === 0) { stats.tc.leave++; saveStats(); }
      render();
    });
    on('[data-half]', function (b) { tcOpt.half = b.dataset.half === '1'; C.save('ctHalf', tcOpt.half); newTc(); render(); });
    on('[data-leave]', function (b) { tcOpt.leave = b.dataset.leave === '1'; C.save('ctLeave', tcOpt.leave); newTc(); render(); });
    on('#ctTcNext', function () { newTc(); render(); });
    on('[data-idx]', function (b) {
      var e = iq.e, ok = b.dataset.idx === (iq.tc >= e.idx ? e.hi : e.lo); iq.ans = b.dataset.idx;
      stats.idx.tries++; if (ok) stats.idx.right++; push(stats.idx.recent, ok ? 1 : 0, 30);
      var by = stats.idx.by[e.name] || (stats.idx.by[e.name] = [0, 0]); by[0]++; if (ok) by[1]++;
      saveStats(); render();
    });
    on('#ctIdxNext', function () { newIdx(); render(); });
    var p = $('ctPractice'); if (p) p.onchange = function () { C.setPref('countPractice', p.checked); C.toast(p.checked ? 'Count practice is on at the blackjack table.' : 'Count practice is off.', '', 1800); };
  }
  document.addEventListener('keydown', function (e) {
    if (!visible || $('modal').open || step !== 'run' || run.phase !== 'ask') return;
    if (e.key === 'ArrowUp' || e.key === '+' || e.key === '=') { run.answer++; setOut('rc', run.answer); e.preventDefault(); }
    else if (e.key === 'ArrowDown' || e.key === '-') { run.answer--; setOut('rc', run.answer); e.preventDefault(); }
    else if (e.key === 'Enter') { e.preventDefault(); checkRun(); }
  });

  // Summary for the Stats dialog.
  function statsHtml() {
    var g = allGoals(), t = stats.table, pct = function (a, b) { return b ? Math.round(100 * a / b) + '%' : '–'; };
    var bet = function (k) { var b = t.bets[k]; return b && b[0] ? money(Math.round(b[1] / b[0])) : '–'; };
    return '<div class="stat-grid">' + '<div class="stat-tile"><span>Goals reached</span><b>' + g.done + ' of ' + g.n + '</b></div>' +
      '<div class="stat-tile"><span>Running count drills</span><b>' + pct(stats.run.right, stats.run.tries) + '</b></div>' +
      '<div class="stat-tile"><span>True count drills</span><b>' + pct(stats.tc.right, stats.tc.tries) + '</b></div>' +
      '<div class="stat-tile"><span>Count plays</span><b>' + pct(stats.idx.right, stats.idx.tries) + '</b></div></div>' +
      '<h3>At the blackjack table</h3><table class="stat-table"><tbody>' +
      '<tr><td>Count checks</td><td>' + t.checks + '</td></tr><tr><td>Running count right</td><td>' + pct(t.rcRight, t.checks) + '</td></tr><tr><td>True count right</td><td>' + pct(t.tcRight, t.checks) + '</td></tr>' +
      '<tr><td>Count plays right (insurance and index plays)</td><td>' + (t.plays ? t.playsRight + ' of ' + t.plays : '–') + '</td></tr>' +
      '<tr><td>Average bet at true count +1 or less</td><td>' + bet('low') + '</td></tr><tr><td>Average bet at true count +3 or more</td><td>' + bet('high') + '</td></tr></tbody></table>' +
      '<p class="legend">A counter bets more when the count is high. If the second number isn\'t well above the first, the count isn\'t helping your bankroll yet.</p>' +
      '<p><a class="link" href="#count" id="statsToTrainer">Open the trainer</a></p>';
  }

  C.register('count', {
    enter: function () { visible = true; document.body.classList.add('in-count'); if (step === 'learn') { stats.seenLearn = true; saveStats(); } render(); },
    leave: function () { visible = false; document.body.classList.remove('in-count'); clearTimeout(timer); if (run.phase === 'flash') run.phase = 'setup'; },
  });
  root.Counting = { tag: tag, tagV: tagV, IDX: IDX, indexFor: indexFor, units: units, edgeAt: edgeAt, trueCount: trueCount, signed: signed, recordTable: recordTable, statsHtml: statsHtml, tray: tray };
})(this);
