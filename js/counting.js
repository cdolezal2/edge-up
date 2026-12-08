/*
 * Card counting trainer (Hi-Lo). Five steps: learn the count, keep a running count, convert to a
 * true count and size the bet, learn the count plays, then see how counting fits into each game
 * (blackjack in full, with table practice and a 1,000-shoe simulation).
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
    table: { checks: 0, rcRight: 0, tcRight: 0, recent: [], plays: 0, playsRight: 0, bets: {}, ramp: 0, rampRight: 0 }, sims: 0, seenLearn: false,
    goals: {}, pace: {} };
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
      ['Bet off the ramp on 20 hands', function () { return stats.table.rampRight >= 20; }],
      ['Bet more when the count is high', function () { var b = stats.table.bets, lo = b.low, hi = b.high; return !!(lo && hi && lo[0] >= 5 && hi[0] >= 3 && hi[1] / hi[0] >= 2 * lo[1] / lo[0]); }],
      ['Deal the 1,000-shoe simulation', function () { return stats.sims > 0; }],
    ],
  };
  // A goal stays reached once you reach it, even after the run or answer that earned it scrolls out of the history.
  function goalOk(s, i) {
    var k = s + i; if (stats.goals[k]) return true;
    if (!GOALS[s][i][1]()) return false;
    stats.goals[k] = 1; saveStats(); return true;
  }
  function goalsDone(s) { return GOALS[s].filter(function (g, i) { return goalOk(s, i); }).length; }
  function allGoals() { var n = 0, d = 0; Object.keys(GOALS).forEach(function (k) { n += GOALS[k].length; d += goalsDone(k); }); return { n: n, done: d }; }

  // Called by the blackjack table.
  function recordTable(kind, ok, extra) {
    var t = stats.table;
    if (kind === 'check') { t.checks++; if (extra.rcOk) t.rcRight++; if (ok) t.tcRight++; push(t.recent, ok ? 1 : 0, 30); }
    else if (kind === 'play') { t.plays++; if (ok) t.playsRight++; }
    else if (kind === 'ramp') { t.ramp++; if (ok) t.rampRight++; }
    else if (kind === 'bet') { var k = extra.tc >= 3 ? 'high' : extra.tc <= 1 ? 'low' : 'mid'; var b = t.bets[k] || (t.bets[k] = [0, 0]); b[0]++; b[1] += extra.bet; }
    saveStats();
  }

  // ---------- shell ----------
  var STEPS = [['learn', 'Learn the count'], ['run', 'Running count'], ['tc', 'True count and betting'], ['idx', 'Count plays'], ['table', 'In the game']];
  var step = C.load('ctStep', 'learn'), visible = false, timer = null;
  if (!STEPS.some(function (s) { return s[0] === step; })) step = 'learn';
  function render() {
    if (!visible) return;
    var g = allGoals();
    var path = STEPS.map(function (s, i) {
      var d = goalsDone(s[0]), n = GOALS[s[0]].length;
      return '<button class="cp-step' + (s[0] === step ? ' on' : '') + (d === n ? ' done' : '') + '" data-step="' + s[0] + '"><span class="cp-num">' + (d === n ? '✓' : i + 1) + '</span><span class="cp-txt"><span class="cp-name">' + s[1] + '</span><span class="cp-sub">' + d + ' of ' + n + ' goals</span></span></button>';
    }).join('');
    var body = step === 'learn' ? learnHtml() : step === 'run' ? runHtml() : step === 'tc' ? tcHtml() : step === 'idx' ? idxHtml() : gameHtml();
    $('ctRoom').innerHTML = '<header class="cr-head"><div><span class="cr-kicker">Hi-Lo count</span><h1>Card counting trainer</h1></div>' +
      '<div class="cr-mastery"><span><b>' + g.done + '</b> of ' + g.n + ' goals</span><div class="cr-bar"><i style="width:' + Math.round(g.done / g.n * 100) + '%"></i></div></div></header>' +
      '<nav class="cr-path">' + path + '</nav>' +
      '<div class="cr-body"><section class="cr-main">' + body + '</section><aside class="cr-side">' + sideHtml() + '</aside></div>' +
      '<p class="cr-foot">Practice tool only. Counting in your head is legal. Using a device to count at a casino table is not.</p>';
    wire();
  }
  function goalList(s) {
    var cur = s === 'run' ? runGuide() : -1;
    return '<ul class="cr-goals">' + GOALS[s].map(function (g, i) { var ok = goalOk(s, i); return '<li class="' + (ok ? 'ok' : i === cur ? 'cur' : '') + '"><i></i>' + g[0] + '</li>'; }).join('') + '</ul>';
  }
  function dots(arr) { return arr.length ? '<div class="cr-dots" aria-label="Recent results">' + arr.slice(-20).map(function (x) { return '<i class="' + (x ? 'y' : 'n') + '"></i>'; }).join('') + '</div>' : ''; }
  function sideHtml() {
    var h = '<h3>Goals</h3>' + goalList(step);
    if (step === 'run') {
      var hist = stats.run.hist, ok = hist.filter(function (x) { return x.ok; });
      var bestDeck = ok.filter(function (x) { return x.n === 51; }).sort(function (a, b) { return a.ms - b.ms; })[0];
      h += paceChart() + '<h3>Your runs</h3>' + dots(hist.map(function (x) { return x.ok ? 1 : 0; })) +
        '<dl class="cr-kv"><dt>Accuracy</dt><dd>' + (stats.run.tries ? Math.round(100 * stats.run.right / stats.run.tries) + '%' : '–') + '</dd><dt>Runs</dt><dd>' + stats.run.tries + '</dd><dt>Fastest clean deck</dt><dd>' + (bestDeck ? (bestDeck.ms / 1000).toFixed(1) + 's' : '–') + '</dd></dl>' +
        '<p class="cr-tip">Pros cancel pairs: a 5 and a King together are 0, so you can skip them. Aim for a full deck in under 25 seconds, about 0.5s a card.</p>';
    } else if (step === 'tc') {
      h += '<h3>Last 20</h3>' + dots(stats.tc.recent) + '<dl class="cr-kv"><dt>Accuracy</dt><dd>' + (stats.tc.recent.length ? Math.round(rate(stats.tc.recent) * 100) + '%' : '–') + '</dd><dt>Answered</dt><dd>' + stats.tc.tries + '</dd></dl>' +
        '<p class="cr-tip">Estimate decks left to the nearest half deck from the discard tray. Dropping the fraction keeps you on the safe side.</p>';
    } else if (step === 'idx') {
      h += '<h3>By play</h3><table class="cr-by">' + IDX.map(function (e) { var b = stats.idx.by[e.name] || [0, 0]; return '<tr><td>' + e.name + '</td><td>' + (b[0] ? b[1] + ' of ' + b[0] : '–') + '</td></tr>'; }).join('') + '</table>';
    } else if (step === 'table') {
      var t = stats.table;
      h += '<h3>At the table</h3>' + dots(t.recent) + '<dl class="cr-kv"><dt>Count checks</dt><dd>' + t.checks + '</dd><dt>Running count right</dt><dd>' + (t.checks ? Math.round(100 * t.rcRight / t.checks) + '%' : '–') + '</dd><dt>True count right</dt><dd>' + (t.checks ? Math.round(100 * t.tcRight / t.checks) + '%' : '–') + '</dd><dt>Count plays right</dt><dd>' + (t.plays ? t.playsRight + ' of ' + t.plays : '–') + '</dd><dt>Bets on the ramp</dt><dd>' + (t.ramp ? Math.round(100 * t.rampRight / t.ramp) + '%' : '–') + '</dd></dl>';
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
      '<div class="cr-actions"><button class="btn primary" data-step="run">Start the running count</button></div></div>';
  }

  // ---------- 2. running count ----------
  // Adaptive pace: speed is a number (ms a card), kept per count system, length and cards at once.
  // Every clean run speeds the next one up; only two misses in a row ease it back. Mid-run check-ins stop
  // the cards at random points and ask for the count so far, so a lucky final guess doesn't count.
  var SPEEDS = [['Slow', 1200], ['Medium', 800], ['Fast', 500], ['Pro', 300]];
  var LENGTHS = [['10 cards', 10], ['20 cards', 20], ['Deck minus one', 51]];
  var PACE = { start: 1100, min: 250, max: 1800, up: 0.88, down: 1.12 };
  var saved = C.load('ctRun', {});
  var run = { ko: !!saved.ko, speed: saved.speed || 0, len: saved.len || 0, per: saved.per === 2 ? 2 : 1, adapt: saved.adapt !== false, checkins: saved.checkins !== false,
    seq: [], missing: null, phase: 'setup', shown: 0, start: 0, paused: 0, pauseAt: 0, answer: 0, time: 0, goal: -1, ms: 0, cps: [], cpAt: [], cp: null, note: '' };
  function saveRun() { C.save('ctRun', { ko: run.ko, speed: run.speed, len: run.len, per: run.per, adapt: run.adapt, checkins: run.checkins }); }
  if (!stats.pace) stats.pace = {};
  function paceKey() { return (run.ko ? 'ko' : 'hl') + LENGTHS[run.len][1] + 'x' + run.per; }
  function pace() { var k = paceKey(); return stats.pace[k] || (stats.pace[k] = { ms: PACE.start, miss: 0, best: 0 }); }
  function curMs() { return run.adapt ? pace().ms : SPEEDS[run.speed][1]; }
  function spOf(ms) { return ms <= 300 ? 3 : ms <= 500 ? 2 : ms <= 800 ? 1 : 0; }
  function secs(ms) { return (ms / 1000).toFixed(2).replace(/0$/, '') + 's'; }
  function perMin(ms) { return Math.round(60000 / ms * run.per); }

  // Guided path: the five goals in order. Settings stay open; a run that meets a goal counts.
  var RUN_GOALS = [
    { ko: false, len: 0, speed: 0, why: 'Ten cards, slow. Add +1 for 2 to 6, −1 for 10 to Ace, and nothing for 7, 8 and 9.' },
    { ko: false, len: 1, speed: 1, why: 'Twice as many cards, a bit faster. Try canceling pairs: a 5 and a King together are 0.' },
    { ko: false, len: 2, speed: 1, why: 'A whole deck with one card held back. A full deck counts to 0, so your final count names the missing card.' },
    { ko: false, len: 2, speed: 2, why: 'The same deck at fast speed. This is close to the pace of a real table.' },
    { ko: true, len: 1, speed: 1, why: 'Now the KO count: the 7 is +1 too, so a deck adds up to +4. Start at 0.' },
  ];
  function runGuide() { for (var i = 0; i < RUN_GOALS.length; i++) if (!goalOk('run', i)) return i; return RUN_GOALS.length; }
  function onGoal(G) { return run.ko === G.ko && run.len === G.len && (run.adapt || run.speed === G.speed); }
  function useGoal(G) { run.ko = G.ko; run.len = G.len; if (!run.adapt) run.speed = G.speed; saveRun(); }
  function goalBanner(gi) {
    if (gi >= RUN_GOALS.length) return '<div class="cr-guide cr-gbanner cr-alldone"><span class="cr-kicker">All 5 goals reached</span><p>Keep pushing your pace, or move on when you\'re ready. <button class="link" data-step="tc">Next step: true count</button></p></div>';
    var G = RUN_GOALS[gi], need = SPEEDS[G.speed][1], tip;
    if (!onGoal(G)) tip = 'You\'re practicing with your own settings. Switch back when you\'re ready. <button class="link" id="ctUseGoal">Use the goal settings</button>';
    else if (run.adapt && G.speed > 0) tip = 'This goal needs ' + secs(need) + ' a card or faster. Your pace is ' + secs(pace().ms) + (pace().ms <= need ? ', so a clean run gets it.' : '. Clean runs will get you there.');
    else tip = 'Your settings below are set for this goal.';
    return '<div class="cr-guide cr-gbanner"><span class="cr-kicker">Next goal, ' + (gi + 1) + ' of ' + RUN_GOALS.length + '</span><h3>' + GOALS.run[gi][0] + '</h3><p>' + G.why + '</p>' + chips(G) + '<p class="cr-tip">' + tip + '</p></div>';
  }
  function chips(g) { return '<div class="cr-chips"><span>' + (g.ko ? 'KO' : 'Hi-Lo') + '</span><span>' + LENGTHS[g.len][0] + '</span><span>' + (g.speed ? SPEEDS[g.speed][0] + ', ' + secs(SPEEDS[g.speed][1]) + ' a card' : 'Any speed') + '</span></div>'; }
  function seg(key, label, opts, cur) { return '<div class="cr-seg"><span>' + label + '</span><div>' + opts.map(function (o, i) { return '<button data-' + key + '="' + i + '" class="' + (i === cur ? 'on' : '') + '">' + o[0] + '</button>'; }).join('') + '</div></div>'; }
  function stepper(id, v) { return '<div class="cr-stepper"><button class="btn" data-' + id + '="-1" aria-label="Minus one">−</button><output id="' + id + 'Out">' + signed(v) + '</output><button class="btn" data-' + id + '="1" aria-label="Plus one">+</button></div>'; }
  function paceRow() {
    var P = pace();
    return '<div class="cr-seg cr-pace"><span>Your pace</span><div class="cr-pace-box"><button class="btn" data-nudge="1" aria-label="Slower">Slower</button>' +
      '<div class="cr-pace-read"><b>' + secs(P.ms) + '</b><small>a card, ' + perMin(P.ms) + ' cards a minute' + (P.best ? '. Fastest clean: ' + secs(P.best) : '') + '</small></div>' +
      '<button class="btn" data-nudge="-1" aria-label="Faster">Faster</button></div></div>' +
      '<p class="cr-tip">Each clean run speeds the next one up. One miss keeps the pace; two in a row ease it back.</p>';
  }
  function runHtml() {
    var gi = runGuide();
    if (run.phase === 'setup') {
      return '<div class="cr-panel">' + goalBanner(gi) + '<h2>Keep the running count</h2><p>Cards flash one at a time. Keep the count in your head' + (run.checkins ? '. The cards stop now and then to ask for the count so far, and you' : ' and') + ' enter the final count at the end.</p>' +
        seg('sys', 'Count', [['Hi-Lo'], ['KO']], run.ko ? 1 : 0) + seg('len', 'Length', LENGTHS, run.len) +
        seg('adapt', 'Speed', [['Adaptive'], ['Fixed']], run.adapt ? 0 : 1) + (run.adapt ? paceRow() : seg('speed', 'Fixed speed', SPEEDS, run.speed)) +
        seg('per', 'Cards at once', [['One'], ['Two']], run.per - 1) + seg('checkins', 'Check-ins', [['Stop and ask'], ['Off']], run.checkins ? 0 : 1) +
        (run.ko ? '<p class="cr-tip">KO: 2 to 7 are +1, 8 and 9 are 0, 10 to Ace are −1. Start at 0 here; a full deck ends at +4.</p>' : '') +
        (run.len === 2 ? '<p class="cr-tip">One card is held back. A full deck counts to ' + (run.ko ? '+4' : '0') + ', so your final count tells you what the missing card was.</p>' : '') +
        '<div class="cr-pad cr-pad-idle"><button class="btn primary big" id="ctRunGo">Deal</button></div></div>';
    }
    if (run.phase === 'flash' || run.phase === 'cp') {
      var i = run.shown, cs = run.seq.slice(Math.max(0, i - run.per), i), top;
      if (run.phase === 'flash') top = '<div class="hand spread cr-flash">' + cs.map(function (c, j) { return C.cardHtml(c, { key: 'ctF' + (i - cs.length + j) }); }).join('') + '</div>';
      else if (run.cp.ok === null) top = '<div class="cr-cp"><span class="cr-kicker">Check-in</span><h2>What\'s the count so far?</h2>' + stepper('cpv', run.cp.ans) + '<button class="btn primary big" id="ctCpCheck">Check</button><small class="cr-n key-hint">Arrow keys work too. Enter to check.</small></div>';
      else top = '<div class="cr-cp ' + (run.cp.ok ? 'ok' : 'miss') + '"><span class="cr-kicker">Check-in</span><h2>' + (run.cp.ok ? 'Right, ' + signed(run.cp.truth) + '.' : 'It\'s ' + signed(run.cp.truth) + '. You had ' + signed(run.cp.ans) + '.') + '</h2>' +
        (run.cp.ok ? '<p>Keep going.</p>' : '<p>Pick up from ' + signed(run.cp.truth) + '. This run won\'t count as clean, but finish it for the practice.</p><button class="btn primary" id="ctCpGo">Keep going</button>') + '</div>';
      return '<div class="cr-panel"><div class="cr-pad">' + top +
        '<div class="cr-prog"><i style="width:' + Math.round(i / run.seq.length * 100) + '%"></i></div><small class="cr-n">' + i + ' of ' + run.seq.length + '</small></div>' +
        '<div class="cr-actions"><button class="btn" id="ctRunStop">Stop</button></div></div>';
    }
    if (run.phase === 'ask') {
      return '<div class="cr-panel"><div class="cr-pad"><h2>What\'s the running count?</h2>' + stepper('rc', run.answer) + '<button class="btn primary big" id="ctRunCheck">Check</button><small class="cr-n key-hint">Arrow keys work too. Enter to check.</small></div></div>';
    }
    var T = run.ko ? koTag : tag, truth = run.seq.reduce(function (a, c) { return a + T(c); }, 0), ok = run.answer === truth, rt = 0;
    var cpR = run.cps.filter(Boolean).length, clean = ok && cpR === run.cps.length;
    var list = run.seq.map(function (c, k) { rt += T(c); return '<div class="cr-rv' + (run.cpAt.indexOf(k + 1) >= 0 ? ' cp' : '') + '">' + C.cardHtml(c, { cls: 'sm' }) + '<small>' + signed(rt) + '</small></div>'; }).join('');
    var head = ok ? (clean ? 'Right on.' : 'Final count right.') : 'You had ' + signed(run.answer) + '.';
    return '<div class="cr-panel"><div class="cr-result ' + (clean ? 'ok' : 'miss') + '"><b>' + signed(truth) + '</b><div><h2>' + head + '</h2><p>' + run.seq.length + ' cards' + (run.ko ? ' with KO' : '') + ' at ' + secs(run.ms) + ' a card, ' + (run.time / 1000).toFixed(1) + ' seconds.' +
      (run.cps.length ? ' Check-ins: ' + cpR + ' of ' + run.cps.length + ' right.' : '') +
      (run.missing !== null ? ' The held-back card was ' + ([6, 12].indexOf(run.missing >> 2) >= 0 ? 'an ' : 'a ') + RNAME[run.missing >> 2] + ', a ' + signed(T(run.missing)) + ' card, so 51 cards end at ' + signed((run.ko ? 4 : 0) - T(run.missing)) + '.' : '') + '</p></div></div>' +
      (run.note ? '<p class="cr-line ' + (clean ? 'ok' : 'miss') + ' cr-pacenote">' + run.note + '</p>' : '') +
      resultActions(clean) +
      '<details class="cr-replay"' + (clean ? '' : ' open') + '><summary>Running count, card by card' + (run.cpAt.length ? ' (check-ins marked)' : '') + '</summary><div class="cr-rvs">' + list + '</div></details></div>';
  }
  function resultActions(ok) {
    var again = '<div class="cr-actions"><button class="btn primary" id="ctRunAgain">Deal again</button><button class="btn" id="ctRunSetup">Change settings</button></div>';
    if (run.goal < 0) return again;
    if (ok && goalOk('run', run.goal)) {
      var gi = runGuide();
      if (gi >= RUN_GOALS.length) return '<p class="cr-line ok">Goal ' + (run.goal + 1) + ' reached. That\'s every running count goal. Keep pushing your pace, or move on to the true count.</p><div class="cr-actions"><button class="btn primary" id="ctRunAgain">Deal again</button><button class="btn" id="ctRunSetup">Change settings</button><button class="btn" data-step="tc">Next step: true count</button></div>';
      return '<p class="cr-line ok">Goal ' + (run.goal + 1) + ' reached. Next: ' + GOALS.run[gi][0].replace(/^\w/, function (c) { return c.toLowerCase(); }) + '.</p><div class="cr-actions"><button class="btn primary" id="ctRunNext">Next goal</button><button class="btn" id="ctRunAgain">Deal again</button><button class="btn" id="ctRunSetup">Change settings</button></div>';
    }
    return again;
  }
  // Unannounced stops: 1 in 10 cards, 2 in 20, 3 in a deck, spread out but never at the very start or end.
  function checkinSpots(n) {
    if (!run.checkins) return [];
    var k = n <= 10 ? 1 : n <= 20 ? 2 : 3, out = [], lo = Math.max(3, Math.round(n * 0.2)), hi = n - 2, w = (hi - lo) / k;
    for (var j = 0; j < k; j++) {
      var at = Math.round(lo + w * j + C.random() * w);
      at = Math.max(lo, Math.min(hi, at)); if (run.per === 2) at -= at % 2;
      if (at > 0 && out.indexOf(at) < 0) out.push(at);
    }
    return out;
  }
  function startRun() {
    var gi = runGuide(); run.goal = gi < RUN_GOALS.length ? gi : -1;
    var deck = []; for (var i = 0; i < 52; i++) deck.push(i); C.shuffle(deck);
    var n = LENGTHS[run.len][1];
    run.missing = n === 51 ? deck[51] : null;
    run.seq = deck.slice(0, n); run.shown = 0; run.answer = 0; run.phase = 'flash'; run.start = Date.now(); run.paused = 0;
    run.ms = curMs(); run.cps = []; run.cpAt = checkinSpots(n); run.cp = null; run.note = '';
    C.resetSeen('ctF'); tick();
  }
  function countTo(k) { var T = run.ko ? koTag : tag, t = 0; for (var i = 0; i < k; i++) t += T(run.seq[i]); return t; }
  function tick() {
    clearTimeout(timer);
    if (!visible || run.phase !== 'flash') return;
    if (run.cpAt.indexOf(run.shown) >= 0 && run.cps.length < run.cpAt.filter(function (x) { return x <= run.shown; }).length) {
      run.phase = 'cp'; run.pauseAt = Date.now(); run.cp = { ans: 0, ok: null, truth: countTo(run.shown) }; render(); return;
    }
    if (run.shown >= run.seq.length) { run.time = Date.now() - run.start - run.paused; run.phase = 'ask'; render(); return; }
    run.shown = Math.min(run.seq.length, run.shown + run.per); render();
    timer = setTimeout(tick, run.ms);
  }
  function checkCp() {
    if (run.phase !== 'cp' || run.cp.ok !== null) return;
    run.cp.ok = run.cp.ans === run.cp.truth; run.cps.push(run.cp.ok); render();
    if (run.cp.ok) timer = setTimeout(resumeCp, 700);
  }
  function resumeCp() {
    if (run.phase !== 'cp') return;
    run.paused += Date.now() - run.pauseAt; run.phase = 'flash'; run.cp = null;
    if (run.shown >= run.seq.length) { tick(); return; }
    timer = setTimeout(tick, Math.min(run.ms, 500));
  }
  function adaptAfter(clean) {
    if (!run.adapt) { run.note = ''; return; }
    var P = pace(), was = P.ms;
    if (clean) {
      if (!P.best || run.ms < P.best) P.best = run.ms;
      P.ms = Math.max(PACE.min, Math.round(P.ms * PACE.up / 10) * 10); P.miss = 0;
      run.note = P.ms < was ? 'Clean run. Next one speeds up to ' + secs(P.ms) + ' a card.' : 'Clean run at the fastest pace the trainer goes. That\'s pro territory.';
    } else if (++P.miss >= 2) {
      P.ms = Math.min(PACE.max, Math.round(P.ms * PACE.down / 10) * 10); P.miss = 0;
      run.note = 'Two misses in a row. Next run eases back to ' + secs(P.ms) + ' a card. Lock it in, then it\'ll speed up again.';
    } else run.note = 'Missed. Same pace for one more try.';
  }
  function checkRun() {
    if (run.phase !== 'ask') return;
    var T = run.ko ? koTag : tag, truth = run.seq.reduce(function (a, c) { return a + T(c); }, 0), ok = run.answer === truth;
    var clean = ok && run.cps.every(Boolean);
    stats.run.tries++; if (clean) stats.run.right++;
    push(stats.run.hist, { ok: clean, n: run.seq.length, sp: spOf(run.ms), ms: run.time, pc: run.ms, t: Date.now(), ko: run.ko, k: paceKey(), cp: [run.cps.filter(Boolean).length, run.cps.length] }, 60);
    adaptAfter(clean);
    saveStats(); run.phase = 'result'; render();
  }
  // Pace over your last 20 runs at these settings, in cards a minute. Filled dot = clean, open ring = missed.
  function paceChart() {
    var k = paceKey(), pts = stats.run.hist.filter(function (h) { return h.k === k && h.pc; }).slice(-20);
    if (pts.length < 2) return '';
    var W = 240, H = 92, L = 30, R = 8, Tp = 8, B = 18, vals = pts.map(function (h) { return 60000 / h.pc; });
    var lo = Math.floor(Math.min.apply(null, vals) / 10) * 10, hi = Math.ceil(Math.max.apply(null, vals) / 10) * 10; if (hi - lo < 20) hi = lo + 20;
    var x = function (i) { return L + i / (pts.length - 1) * (W - L - R); }, y = function (v) { return Tp + (1 - (v - lo) / (hi - lo)) * (H - Tp - B); };
    var line = vals.map(function (v, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1); }).join('');
    return '<h3>Your pace</h3><p class="cr-chart-sub">Cards a minute, last ' + pts.length + ' runs at these settings</p><svg class="cr-pchart" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Pace went from ' + Math.round(vals[0]) + ' to ' + Math.round(vals[vals.length - 1]) + ' cards a minute">' +
      [lo, hi].map(function (v) { return '<line x1="' + L + '" x2="' + (W - R) + '" y1="' + y(v) + '" y2="' + y(v) + '" class="g"/><text x="' + (L - 5) + '" y="' + (y(v) + 3.5) + '" class="t">' + v + '</text>'; }).join('') +
      '<path d="' + line + '" class="l"/>' + pts.map(function (h, i) { return '<circle cx="' + x(i) + '" cy="' + y(vals[i]) + '" r="4" class="' + (h.ok ? 'y' : 'n') + '"><title>' + Math.round(vals[i]) + ' cards a minute, ' + (h.ok ? 'clean' : 'missed') + '</title></circle>'; }).join('') +
      '<text x="' + L + '" y="' + (H - 4) + '" class="t s">older</text><text x="' + (W - R) + '" y="' + (H - 4) + '" class="t e">latest</text></svg>' +
      '<p class="cr-chart-key"><span><i class="y"></i>Clean</span><span><i class="n"></i>Missed</span></p>';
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

  // ---------- 5. counting in a game ----------
  // One page per game: how (or whether) counting fits into it. Blackjack is the full treatment; the
  // others say honestly why counting does or doesn't help, so new games can slot in here later.
  var GAME_FIT = [
    { id: 'blackjack', name: 'Blackjack' },
    { id: 'baccarat', t: 'Counting at the baccarat table', name: 'Baccarat', verdict: 'Barely', body: '<p>Baccarat deals one 8-deck shoe nearly to the end, so the cards do remember. But the drawing rules are fixed and the main bets barely move as cards come out. Studies of counting Player and Banker found only a few cents of edge per shoe, far too little to pay for the time.</p><p>Some side bets are different. Bets that pay on one exact outcome, such as a Banker win with three cards totaling 7, can swing to the player late in a shoe, and casinos watch for people who bet them only then. In Edge Up, stick to Banker.</p>' },
    { id: 'holdem', t: 'What counting means in Hold\'em', name: 'Texas Hold\'em', verdict: 'Not like blackjack', body: '<p>The deck is reshuffled every hand, so there\'s no count to carry. What carries over is the same habit: noticing which cards are gone. Counting your outs, the cards that would improve your hand, is how you turn a draw into a percentage. The Hold\'em coach shows you your outs on every street.</p>' },
    { id: 'threecard', t: 'Counting at Three Card Poker', name: 'Three Card Poker', verdict: 'No', body: '<p>Casinos reshuffle every hand or use a continuous shuffler, so cards from one hand never affect the next. The skill here is the play-or-fold line: play Queen, 6, 4 or better.</p>' },
    { id: 'videopoker', t: 'Counting at video poker', name: 'Video poker', verdict: 'No', body: '<p>Every hand comes from a fresh 52-card deck. What wins in video poker is picking a machine with a good pay table and holding the right cards. On a 9/6 Jacks or Better machine that gets the house edge under half a percent.</p>' },
    { id: 'roulette', t: 'Counting at roulette and craps', name: 'Roulette and craps', verdict: 'No', body: '<p>Wheels and dice have no memory. Every spin and roll is independent, so past results tell you nothing. Any system that tracks them, from betting systems to "hot" numbers, can\'t change the house edge. Your only lever is which bets and which wheel you choose.</p>' },
  ];
  // Edge per dollar bet, from Edge Up's own simulation: 6 decks, dealer stands on soft 17, double after split, late surrender.
  var WORTH = [
    ['Basic strategy, same bet every hand', -0.0045, 'What most good players get.'],
    ['Count and bet 1 to 8 units', 0.0038, 'Betting more when the count is high is where the edge comes from.'],
    ['Bet 1 to 12 units and leave at −1', 0.0106, 'A wider spread, and skipping the worst shoes.'],
    ['Add the count plays', 0.0117, 'Insurance and the index plays add a little more.'],
    ['Find a game that deals 5 of 6 decks', 0.0149, 'Deeper cuts mean more high counts.'],
  ];
  var fitGame = 'blackjack';
  function pctS(x, d) { return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(d == null ? 2 : d) + '%'; }
  function seg2(key, label, opts, cur) { return '<div class="cr-seg"><span>' + label + '</span><div>' + opts.map(function (o) { return '<button data-' + key + '="' + o[1] + '" class="' + (String(o[1]) === String(cur) ? 'on' : '') + '">' + o[0] + '</button>'; }).join('') + '</div></div>'; }
  function gameHtml() {
    var tabs = '<div class="cf-games" role="tablist" aria-label="Game">' + GAME_FIT.map(function (g) { return '<button role="tab" aria-selected="' + (g.id === fitGame) + '" data-fit="' + g.id + '" class="' + (g.id === fitGame ? 'on' : '') + '">' + g.name + '</button>'; }).join('') + '</div>';
    var g = GAME_FIT.filter(function (x) { return x.id === fitGame; })[0];
    if (g.id !== 'blackjack') {
      var href = g.id === 'roulette' ? '#roulette' : '#' + g.id;
      return tabs + '<div class="cr-panel"><span class="cf-verdict">Does counting help? <b>' + g.verdict + '</b></span><h2>' + g.t + '</h2>' + g.body +
        '<div class="cr-actions"><a class="btn" href="' + href + '">Play ' + (g.id === 'roulette' ? 'roulette' : g.name) + '</a><button class="btn primary" data-fit="blackjack">Back to blackjack</button></div></div>';
    }
    var P = C.prefs, on = !!P.countPractice, every = P.countEvery == null ? 'auto' : P.countEvery;
    var max = 0.02, bar = function (x) { var w = Math.abs(x) / max * 50; return '<div class="cf-bar"><i class="' + (x < 0 ? 'neg' : 'pos') + '" style="' + (x < 0 ? 'right:50%;' : 'left:50%;') + 'width:' + w.toFixed(1) + '%"></i></div>'; };
    return tabs +
      '<div class="cr-panel"><h2>How counting fits into blackjack</h2><p>Blackjack is the one table game where the cards remember. Here is where the count touches every round.</p>' +
      '<ol class="cf-round">' +
        '<li><b>Before you bet</b><span>Turn the running count into a true count and bet off the ramp: 1 unit at +1 or less, then 2, 4, 6 and 8 units from +2 to +5. At −1 or lower, a counter gets up or sits out.</span></li>' +
        '<li><b>As the cards land</b><span>Count every card you see: yours, the other players\' and the dealer\'s upcard. The hole card counts when the dealer turns it over.</span></li>' +
        '<li><b>Insurance</b><span>When the dealer shows an Ace, take insurance at a true count of +3 or higher. Basic strategy never takes it.</span></li>' +
        '<li><b>Your hand</b><span>Play basic strategy, except for the count plays: stand on 16 vs 10 at 0 or higher, stand on 12 vs 3 at +2, double 10 vs 10 at +4, and the rest from step 4.</span></li>' +
        '<li><b>The shuffle</b><span>The count goes back to 0. The deeper the dealer deals before cutting, the more often the count climbs high enough to matter.</span></li>' +
      '</ol></div>' +
      '<div class="cr-panel"><h2>What each part is worth</h2><p>Your edge per dollar bet in a good 6-deck game with about 4.5 of 6 decks dealt, from Edge Up\'s own simulation.</p>' +
      '<div class="cf-worth">' + WORTH.map(function (w) { return '<div class="cf-row"><div class="cf-lbl"><b>' + w[0] + '</b><small>' + w[2] + '</small></div>' + bar(w[1]) + '<div class="cf-val ' + (w[1] < 0 ? 'neg' : 'pos') + '">' + pctS(w[1]) + '</div></div>'; }).join('') + '</div>' +
      '<p class="cr-tip">Each row adds to the one above. Rules matter as much as skill: 6:5 blackjack, a continuous shuffler, or a dealer who cuts off two decks takes the whole edge away.</p></div>' +
      '<div class="cr-panel"><h2>Practice it at the blackjack table</h2><p>With count practice on, the table keeps the real Hi-Lo count of its 6-deck shoe and shuffles after about 75% is dealt. It checks your count, grades insurance and the count plays by the true count, and tells you when your bet doesn\'t match the ramp.</p>' +
      '<label class="cr-toggle"><input type="checkbox" id="ctPractice"' + (on ? ' checked' : '') + '><span><b>Count practice at the blackjack table</b><small>You can also change this in Settings.</small></span></label>' +
      '<div class="cf-opts' + (on ? '' : ' off') + '">' +
        seg2('cfevery', 'Count checks', [['Every few hands', 'auto'], ['Every hand', 1], ['Only when I ask', 0]], every) +
        seg2('cfshow', 'Show the count', [['Hidden', 0], ['On the table', 1]], P.countShow ? 1 : 0) +
        seg2('cfbet', 'Bet check', [['On', 1], ['Off', 0]], P.countBetCheck === false ? 0 : 1) +
        seg2('cfunit', 'Betting unit', [['$5', 5], ['$10', 10], ['$25', 25], ['$50', 50]], +P.countUnit || 10) +
      '</div>' +
      '<p class="cr-tip">Start with the count shown on the table while you learn the routine, then hide it. A real casino won\'t show it to you.</p>' +
      '<div class="cr-actions"><a class="btn primary" href="#blackjack" id="ctGoTable">Play blackjack with the count</a></div></div>' +
      simHtml();
  }

  // ---------- 1,000 shoes ----------
  // A counter and a flat bettor share one table and see the same cards (ShoeSim does the dealing).
  var sim = { spread: 12, leave: true, indexes: true, pen: 0.75, unit: 25, res: null, running: false };
  function simHtml() {
    if (!root.ShoeSim) return '';
    var r = sim.res;
    var opt = function (key, label, list) { return '<div class="cr-seg"><span>' + label + '</span><div>' + list.map(function (o) { return '<button data-sim="' + key + '" data-v="' + o[1] + '" class="' + (String(sim[key]) === String(o[1]) ? 'on' : '') + '">' + o[0] + '</button>'; }).join('') + '</div></div>'; };
    var h = '<div class="cr-panel"><h2>1,000 shoes</h2><p>See the edge play out. A counter and a flat bettor sit at the same table and see the same cards. The counter bets with the count; the flat bettor bets one unit every hand with perfect basic strategy.</p>' +
      opt('spread', 'Bet spread', [['1 to 8', 8], ['1 to 12', 12]]) + opt('leave', 'At −1 or lower', [['Keep playing', false], ['Leave', true]]) + opt('indexes', 'Count plays', [['Off', false], ['On', true]]) + opt('pen', 'Dealt before shuffle', [['4 of 6 decks', 0.67], ['4.5 of 6', 0.75], ['5 of 6', 0.83]]) + opt('unit', 'Unit', [['$10', 10], ['$25', 25], ['$100', 100]]) +
      '<div class="cr-actions"><button class="btn primary" id="ctSimGo"' + (sim.running ? ' disabled' : '') + '>' + (sim.running ? 'Dealing…' : r ? 'Run another 1,000 shoes' : 'Deal 1,000 shoes') + '</button><span class="cr-n" id="ctSimProg"></span></div>';
    if (!r) return h + '<p class="cr-tip">About 40,000 hands, roughly 400 hours at a busy table. Every shoe is shuffled fresh and every hand is played out in full.</p></div>';
    var a = ShoeSim.summarize(r.counter), b = ShoeSim.summarize(r.flat), u = sim.unit;
    var tile = function (lbl, v, sub) { return '<div class="stat-tile"><span>' + lbl + '</span><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; };
    var side = function (x) { return tile('Result', money(Math.round(x.net * u), { plus: true })) + tile('Edge', pctS(x.edge), 'per dollar bet') + tile('Shoes lost', Math.round(x.losingShoes * 100) + '%') + tile('Worst drop', money(-Math.round(x.drawdown * u))); };
    return h + '<h3>What happened</h3>' + simChart(r) +
      '<div class="cs-simcols"><div><h3><i class="cs-key c"></i>Counter</h3><div class="stat-grid">' + side(a) + '</div></div><div><h3><i class="cs-key f"></i>Flat bettor</h3><div class="stat-grid">' + side(b) + '</div></div></div>' +
      '<p>The counter played ' + a.hands.toLocaleString() + ' hands with an average bet of ' + money(Math.round(a.avgBet * u)) + '.' + (r.leave ? ' The flat bettor played ' + b.hands.toLocaleString() + ', because the counter gets up whenever the count turns bad.' : '') + ' ' + (a.net > b.net ? 'This run, counting paid.' : 'This run, the counter still trailed. That happens: luck over 1,000 shoes can swamp an edge this size.') + ' Run it a few times and watch how different the lines look.</p></div>';
  }
  // Running totals in dollars. Sum first, then round, so the line ends where the result tiles say.
  function cumulative(shoes, u) { var t = 0, out = [0]; shoes.forEach(function (x) { t += x; out.push(Math.round(t * u)); }); return out; }
  function simChart(r) {
    var W = 720, H = 240, pad = { l: 64, r: 16, t: 14, b: 28 }, u = sim.unit;
    var ca = cumulative(r.counter.shoes, u), fa = cumulative(r.flat.shoes, u);
    var all = ca.concat(fa), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all); if (hi === lo) hi = lo + 1;
    var span = hi - lo, step = Math.pow(10, Math.floor(Math.log10(span / 4))); [1, 2, 5, 10].some(function (m) { if (span / (step * m) <= 5) { step *= m; return true; } });
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    var x = function (i) { return pad.l + i / (ca.length - 1) * (W - pad.l - pad.r); }, y = function (v) { return pad.t + (hi - v) / (hi - lo) * (H - pad.t - pad.b); };
    var path = function (arr) { var s = ''; for (var i = 0; i < arr.length; i += 2) s += (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(arr[i]).toFixed(1); return s + 'L' + x(arr.length - 1).toFixed(1) + ' ' + y(arr[arr.length - 1]).toFixed(1); };
    var grid = ''; for (var g = lo; g <= hi + 1e-9; g += step) grid += '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + y(g) + '" y2="' + y(g) + '" class="' + (Math.abs(g) < 1e-9 ? 'cs-g0' : 'cs-g') + '"/><text x="' + (pad.l - 8) + '" y="' + (y(g) + 4) + '" class="cs-gt" text-anchor="end">' + money(g) + '</text>';
    var xt = [0, 250, 500, 750, 1000].map(function (s) { return '<text x="' + x(s) + '" y="' + (H - 8) + '" class="cs-gt" text-anchor="' + (s === 1000 ? 'end' : s ? 'middle' : 'start') + '">' + (s ? s.toLocaleString() + ' shoes' : '0') + '</text>'; }).join('');
    var last = ca.length - 1;
    return '<div class="cs-chart" id="csChart"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Running result over 1,000 shoes: counter ' + money(ca[last]) + ', flat bettor ' + money(fa[last]) + '">' + grid + xt +
      '<path d="' + path(fa) + '" class="cs-lf"/><path d="' + path(ca) + '" class="cs-lc"/><line id="csCross" class="cs-cross" y1="' + pad.t + '" y2="' + (H - pad.b) + '" x1="-10" x2="-10"/></svg>' +
      '<div class="cs-legend"><span><i class="cs-key c"></i>Counter ' + money(ca[last], { plus: true }) + '</span><span><i class="cs-key f"></i>Flat bettor ' + money(fa[last], { plus: true }) + '</span></div><div class="cs-tip" id="csTip" hidden></div></div>';
  }
  function wireChart() {
    var box = $('csChart'), r = sim.res; if (!box || !r) return;
    var ca = cumulative(r.counter.shoes, sim.unit), fa = cumulative(r.flat.shoes, sim.unit);
    var W = 720, L = 64, R = 16, svg = box.querySelector('svg'), cross = $('csCross'), tip = $('csTip');
    function leave() { cross.setAttribute('x1', -10); cross.setAttribute('x2', -10); tip.hidden = true; }
    svg.addEventListener('pointermove', function (e) {
      var rect = svg.getBoundingClientRect(), px = (e.clientX - rect.left) / rect.width * W;
      var i = Math.round((px - L) / (W - L - R) * (ca.length - 1)); if (i < 0 || i >= ca.length) { leave(); return; }
      var xx = L + i / (ca.length - 1) * (W - L - R);
      cross.setAttribute('x1', xx); cross.setAttribute('x2', xx);
      tip.hidden = false; tip.innerHTML = '<b>After ' + i + ' shoe' + (i === 1 ? '' : 's') + '</b><span><i class="cs-key c"></i>Counter ' + money(ca[i], { plus: true }) + '</span><span><i class="cs-key f"></i>Flat ' + money(fa[i], { plus: true }) + '</span>';
      tip.style.left = Math.min(rect.width - 170, Math.max(0, xx / W * rect.width + 12)) + 'px';
    });
    svg.addEventListener('pointerleave', leave);
  }
  function runSim() {
    if (sim.running) return; sim.running = true; render();
    var res = { leave: sim.leave, counter: { net: 0, wagered: 0, hands: 0, shoes: [] }, flat: { net: 0, wagered: 0, hands: 0, shoes: [] } }, done = 0;
    function chunk() {
      if (!visible || step !== 'table') { sim.running = false; return; }
      var r = ShoeSim.run({ shoes: 50, pen: sim.pen, spread: sim.spread, leave: sim.leave, indexes: sim.indexes, rand: C.random });
      ['counter', 'flat'].forEach(function (k) { res[k].net += r[k].net; res[k].wagered += r[k].wagered; res[k].hands += r[k].hands; res[k].shoes = res[k].shoes.concat(r[k].shoes); });
      done += 50; var pg = $('ctSimProg'); if (pg) pg.textContent = done + ' of 1,000 shoes';
      if (done < 1000) setTimeout(chunk, 0);
      else { sim.res = res; sim.running = false; stats.sims++; saveStats(); render(); }
    }
    setTimeout(chunk, 30);
  }

  // ---------- wiring ----------
  function on(sel, fn) { document.querySelectorAll('#ctRoom ' + sel).forEach(function (b) { b.onclick = function () { fn(b); }; }); }
  function setOut(id, v) { var o = $(id + 'Out'); if (o) o.textContent = signed(v); }
  function wire() {
    on('[data-step]', function (b) { clearTimeout(timer); if (run.phase === 'flash' || run.phase === 'cp') run.phase = 'setup'; step = b.dataset.step; C.save('ctStep', step); if (step === 'learn') { stats.seenLearn = true; saveStats(); } render(); window.scrollTo(0, 0); });
    on('[data-len]', function (b) { run.len = +b.dataset.len; saveRun(); render(); });
    on('[data-sys]', function (b) { run.ko = b.dataset.sys === '1'; saveRun(); render(); });
    on('[data-speed]', function (b) { run.speed = +b.dataset.speed; saveRun(); render(); });
    on('[data-per]', function (b) { run.per = +b.dataset.per + 1; saveRun(); render(); });
    on('[data-adapt]', function (b) { run.adapt = b.dataset.adapt === '0'; saveRun(); render(); });
    on('[data-checkins]', function (b) { run.checkins = b.dataset.checkins === '0'; saveRun(); render(); });
    on('[data-nudge]', function (b) { var P = pace(); P.ms = Math.max(PACE.min, Math.min(PACE.max, Math.round(P.ms * (+b.dataset.nudge > 0 ? 1.1 : 0.9) / 10) * 10)); P.miss = 0; saveStats(); render(); });
    on('[data-cpv]', function (b) { if (run.cp && run.cp.ok === null) { run.cp.ans += +b.dataset.cpv; setOut('cpv', run.cp.ans); } });
    on('#ctCpCheck', checkCp); on('#ctCpGo', resumeCp);
    on('#ctRunNext', function () { var gi = runGuide(); if (gi < RUN_GOALS.length) useGoal(RUN_GOALS[gi]); run.phase = 'setup'; render(); });
    on('#ctUseGoal', function () { var gi = runGuide(); if (gi < RUN_GOALS.length) useGoal(RUN_GOALS[gi]); render(); });
    on('#ctRunGo', startRun); on('#ctRunAgain', startRun);
    on('#ctRunStop', function () { clearTimeout(timer); run.phase = 'setup'; run.cp = null; render(); });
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
    var p = $('ctPractice'); if (p) p.onchange = function () { C.setPref('countPractice', p.checked); C.toast(p.checked ? 'Count practice is on at the blackjack table.' : 'Count practice is off.', '', 1800); render(); };
    on('[data-fit]', function (b) { fitGame = b.dataset.fit; render(); });
    on('[data-cfevery]', function (b) { var v = b.dataset.cfevery; C.setPref('countEvery', v === 'auto' ? 'auto' : +v); render(); });
    on('[data-cfshow]', function (b) { C.setPref('countShow', b.dataset.cfshow === '1'); render(); });
    on('[data-cfbet]', function (b) { C.setPref('countBetCheck', b.dataset.cfbet === '1'); render(); });
    on('[data-cfunit]', function (b) { C.setPref('countUnit', +b.dataset.cfunit); render(); });
    on('#ctGoTable', function () { if (!C.prefs.countPractice) C.setPref('countPractice', true); location.hash = '#blackjack'; });
    on('[data-sim]', function (b) { var v = b.dataset.v; sim[b.dataset.sim] = v === 'true' ? true : v === 'false' ? false : +v; if (b.dataset.sim !== 'unit') sim.res = null; render(); });
    on('#ctSimGo', runSim);
    wireChart();
  }
  document.addEventListener('keydown', function (e) {
    if (!visible || $('modal').open || step !== 'run') return;
    if (run.phase === 'cp' && run.cp) {
      if (run.cp.ok === null) {
        if (e.key === 'ArrowUp' || e.key === '+' || e.key === '=') { run.cp.ans++; setOut('cpv', run.cp.ans); e.preventDefault(); }
        else if (e.key === 'ArrowDown' || e.key === '-') { run.cp.ans--; setOut('cpv', run.cp.ans); e.preventDefault(); }
        else if (e.key === 'Enter') { e.preventDefault(); checkCp(); }
      } else if (e.key === 'Enter' && !run.cp.ok) { e.preventDefault(); resumeCp(); }
      return;
    }
    if (run.phase !== 'ask') return;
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
      '<tr><td>Bets that matched the ramp</td><td>' + pct(t.rampRight, t.ramp) + '</td></tr><tr><td>Average bet at true count +1 or less</td><td>' + bet('low') + '</td></tr><tr><td>Average bet at true count +3 or more</td><td>' + bet('high') + '</td></tr></tbody></table>' +
      '<p class="legend">A counter bets more when the count is high. If the second number isn\'t well above the first, the count isn\'t helping your bankroll yet.</p>' +
      '<p><a class="link" href="#count" id="statsToTrainer">Open the trainer</a></p>';
  }

  C.register('count', {
    enter: function () { visible = true; document.body.classList.add('in-count'); if (step === 'learn') { stats.seenLearn = true; saveStats(); } render(); },
    leave: function () { visible = false; document.body.classList.remove('in-count'); clearTimeout(timer); if (run.phase === 'flash' || run.phase === 'cp') run.phase = 'setup'; },
  });
  root.Counting = { tag: tag, tagV: tagV, IDX: IDX, indexFor: indexFor, units: units, edgeAt: edgeAt, trueCount: trueCount, signed: signed, recordTable: recordTable, statsHtml: statsHtml, tray: tray };
})(this);
