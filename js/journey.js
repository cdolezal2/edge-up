/*
 * Counting story mode: nine venues from a kitchen table to the Strip, each ending in a checkout.
 * Practice is free and adapts its pace to keep you near 85% right. Checkouts have fixed, near-perfect bars.
 * Two failed checkouts in a row send you back one chapter for a short refresher; nothing is ever lost.
 * Separate from the free-practice trainer (#count), which stays open to everyone in any order.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$, money = C.money, CT = root.Counting, signed = CT.signed;

  // ---------- cards (ints 0..51, rank = c >> 2: 0 = deuce ... 8 = ten, 9-11 = J Q K, 12 = Ace) ----------
  function hl(c) { return CT.tag(c); }
  function ko(c) { var r = c >> 2; return r <= 5 ? 1 : r <= 7 ? 0 : -1; }
  function val(c) { var r = c >> 2; return r === 12 ? 1 : r >= 8 ? 10 : r + 2; }
  function cardOf(v) { var r = v === 1 ? 12 : v === 10 ? 8 + C.randInt(4) : v - 2; return r * 4 + C.randInt(4); }
  function deckOf(n) { var d = []; for (var k = 0; k < n; k++) for (var i = 0; i < 52; i++) d.push(i); return C.shuffle(d); }
  function hand(v) { var t = 0, a = false; v.forEach(function (x) { t += x; if (x === 1) a = true; }); return a && t + 10 <= 21 ? { t: t + 10, soft: true } : { t: t, soft: false }; }
  var VNAME = { 1: 'Ace', 10: '10' };
  function vName(v) { return VNAME[v] || String(v); }
  function rnd(a) { return a[C.randInt(a.length)]; }

  // ---------- ramps ----------
  var KO_IRC = -20, KO_KEY = -4, KO_PIVOT = 4;
  function koBet(rc) { return rc < KO_KEY ? 1 : rc < 0 ? 2 : rc < KO_PIVOT ? 4 : 8; }
  function hiBet(tc) { return tc <= 1 ? 1 : tc === 2 ? 2 : tc === 3 ? 4 : tc === 4 ? 8 : 12; }
  // Every reasonable way to round a true count: dropping the fraction, flooring, or rounding.
  function tcSet(rc, decks) { var x = rc / Math.max(0.5, decks); return [Math.trunc(x), Math.floor(x), Math.round(x)].filter(function (v, i, a) { return a.indexOf(v) === i; }); }

  // ---------- count plays: insurance, Fab 4, Illustrious 18 (Hi-Lo, 6 decks, S17) ----------
  // cards: your two card values. hi: play at the index or higher; lo: below it.
  var PLAYS = [
    { name: 'Insurance', ins: true, u: 1, i: 3, hi: 'Take insurance', lo: 'No insurance' },
    { name: '14 vs 10', u: 10, cards: [10, 4], i: 3, hi: 'Surrender', lo: 'Hit', fab: true },
    { name: '15 vs 10', u: 10, cards: [10, 5], i: 0, hi: 'Surrender', lo: 'Hit', fab: true },
    { name: '15 vs 9', u: 9, cards: [10, 5], i: 2, hi: 'Surrender', lo: 'Hit', fab: true },
    { name: '15 vs Ace', u: 1, cards: [10, 5], i: 1, hi: 'Surrender', lo: 'Hit', fab: true },
    { name: '16 vs 10', u: 10, cards: [10, 6], i: 0, hi: 'Stand', lo: 'Hit' },
    { name: '16 vs 9', u: 9, cards: [10, 6], i: 5, hi: 'Stand', lo: 'Hit' },
    { name: '15 vs 10, no surrender', u: 10, cards: [9, 6], i: 4, hi: 'Stand', lo: 'Hit', three: true },
    { name: '10,10 vs 5', u: 5, cards: [10, 10], i: 5, hi: 'Split', lo: 'Stand' },
    { name: '10,10 vs 6', u: 6, cards: [10, 10], i: 4, hi: 'Split', lo: 'Stand' },
    { name: '10 vs 10', u: 10, cards: [6, 4], i: 4, hi: 'Double', lo: 'Hit' },
    { name: '10 vs Ace', u: 1, cards: [6, 4], i: 4, hi: 'Double', lo: 'Hit' },
    { name: '11 vs Ace', u: 1, cards: [7, 4], i: 1, hi: 'Double', lo: 'Hit' },
    { name: '9 vs 2', u: 2, cards: [5, 4], i: 1, hi: 'Double', lo: 'Hit' },
    { name: '9 vs 7', u: 7, cards: [5, 4], i: 3, hi: 'Double', lo: 'Hit' },
    { name: '12 vs 2', u: 2, cards: [10, 2], i: 3, hi: 'Stand', lo: 'Hit' },
    { name: '12 vs 3', u: 3, cards: [10, 2], i: 2, hi: 'Stand', lo: 'Hit' },
    { name: '12 vs 4', u: 4, cards: [10, 2], i: 0, hi: 'Stand', lo: 'Hit' },
    { name: '12 vs 5', u: 5, cards: [10, 2], i: -2, hi: 'Stand', lo: 'Hit' },
    { name: '12 vs 6', u: 6, cards: [10, 2], i: -1, hi: 'Stand', lo: 'Hit' },
    { name: '13 vs 2', u: 2, cards: [10, 3], i: -1, hi: 'Stand', lo: 'Hit' },
    { name: '13 vs 3', u: 3, cards: [10, 3], i: -2, hi: 'Stand', lo: 'Hit' },
  ].filter(function (p) { return !p.three; });

  // ---------- chapters ----------
  // edge: what the skills proven so far are worth (Edge Up's own simulation: 6 decks, dealer stands on soft 17,
  // double after split, late surrender, 3:2, 75% of the shoe dealt). Per dollar bet.
  var CH = [
    { venue: 'The kitchen table', skill: 'Basic strategy', edge: -0.005,
      story: 'Ruth counted cards for twenty years, until every casino in town stopped dealing to her. Now she teaches at her kitchen table, and she has one rule: nobody counts until they play every hand right.',
      lesson: ['Every hand has one best play for the rules. Counting adds almost nothing if your basic strategy leaks.', 'These rules: 6 decks, dealer stands on soft 17, double after splitting, late surrender, blackjack pays 3:2.', 'Perfect basic strategy cuts the house edge to about 0.5%. Guessing players give up 2% or more.'],
      gate: 'Play 20 hands in a row, every one right.',
      pass: '"Good. Now you\'re not giving money away. Next, we learn what the cards are worth."',
      practice: [{ type: 'bs', label: 'Practice hands' }], checkout: [{ type: 'bs', n: 20 }], refresh: [{ type: 'bs', n: 10 }] },
    { venue: 'The garage game', skill: 'Card values', edge: -0.005,
      story: 'Ruth\'s nephew runs a game in his garage. Before you sit, she wants every card\'s value to be automatic. No thinking, just +1, 0 or −1.',
      lesson: ['2 to 6 are +1: low cards leaving the shoe helps you.', '7, 8 and 9 are 0.', '10s, faces and Aces are −1: high cards leaving hurts you.', 'A full deck always adds up to 0, so you can check yourself.'],
      gate: 'Tag all 52 cards with no mistakes, under 3 seconds each, then say what the deck adds up to.',
      pass: '"Automatic. That\'s what it has to be. Now let\'s see it at speed."',
      practice: [{ type: 'tags', n: 20, label: 'Practice 20 cards' }], checkout: [{ type: 'tags', n: 52, ms: 3000 }], refresh: [{ type: 'tags', n: 26, ms: 3000 }] },
    { venue: 'Friday home game', skill: 'Counting down a deck', edge: -0.005,
      story: 'Friday night, six players, one deck. Ruth sets a kitchen timer. "Forty seconds a deck, or you\'re not ready for a real shoe."',
      lesson: ['Keep one number in your head and update it with every card.', 'Pros cancel pairs: a 5 and a King together are 0, so skip them.', 'Forty seconds a deck with no mistakes is the usual bar before you play for real.', 'Some cards are held back each time, so the answer isn\'t always 0.'],
      gate: 'Count a deck at the 40-second pace, no mistakes, twice in a row.',
      pass: '"Forty seconds, twice. You\'re ready for a shoe."',
      practice: [{ type: 'deck', sys: 'hilo', adaptive: 'deck2', start: 1100, label: 'Practice a deck' }], checkout: [{ type: 'deck', sys: 'hilo', ms: 780, times: 2 }], refresh: [{ type: 'deck', sys: 'hilo', ms: 780, times: 1 }] },
    { venue: 'The riverboat', skill: 'KO count and betting', edge: 0.0035,
      story: 'Your first real shoe: six decks on a riverboat. Ruth starts you on KO, a count with no dividing. "Keep the count, bet with it, and don\'t look at me."',
      lesson: ['KO counts the 7 as +1 too, so a deck adds up to +4, not 0.', 'Start a 6-deck shoe at −20. No dividing: bet straight off the running count.', 'Bet ramp: below −4, 1 unit. −4 to −1, 2 units. 0 to +3, 4 units. +4 or more, 8 units.', 'KO earns about the same as Hi-Lo in shoe games. It\'s just easier to keep.'],
      gate: 'Play 20 rounds of a 6-deck shoe with KO: every count check exact, every bet on the ramp.',
      pass: '"You kept it through a whole shoe and bet it right. That\'s a counter."',
      practice: [{ type: 'shoe', sys: 'ko', rounds: 8, bet: true, adaptive: 'shoe3', start: 900, ramp: true, label: 'Practice 8 rounds' }],
      checkout: [{ type: 'shoe', sys: 'ko', rounds: 20, bet: true, ms: 650 }], refresh: [{ type: 'shoe', sys: 'ko', rounds: 10, bet: true, ms: 650 }] },
    { venue: 'Downtown', skill: 'Hi-Lo true count', edge: 0.004,
      story: 'Downtown dealers are faster. Ruth hands you Hi-Lo, the count most pros use, and teaches you to read the discard tray.',
      lesson: ['Hi-Lo: 7s go back to 0, and a full deck adds up to 0. The shoe starts at 0.', 'True count = running count ÷ decks left. +6 with 3 decks left is +2.', 'Read decks left from the discard tray. Within half a deck is close enough.', 'Drop the fraction. Rounding is fine too; it changes very little.'],
      gate: 'Count a deck at the 25-second pace, then read 10 discard trays: decks left within half a deck and the true count right.',
      pass: '"Twenty-five seconds and you can read a tray. You\'ve got the pros\' count."',
      practice: [{ type: 'deck', sys: 'hilo', adaptive: 'deck4', start: 700, label: 'Practice a deck' }, { type: 'tray', n: 5, label: 'Practice trays' }],
      checkout: [{ type: 'deck', sys: 'hilo', ms: 490, times: 1 }, { type: 'tray', n: 10 }], refresh: [{ type: 'tray', n: 5 }] },
    { venue: 'The locals casino', skill: 'Bet ramp and leaving', edge: 0.0106,
      story: 'The locals casino is where counters earn their keep. "Bet big when the count is high, and get up and leave when it turns bad."',
      lesson: ['Hi-Lo bet ramp, 1 to 12 units: +1 or less, 1. +2, 2. +3, 4. +4, 8. +5 or more, 12.', 'At a true count of −1 or lower, leave the table and find a fresh shoe.', 'Most of a counter\'s edge, about 80%, comes from betting more at high counts.', 'Count checks ask for the running count, then the true count from the tray.'],
      gate: 'Play 24 rounds with Hi-Lo: count checks right, every bet on the ramp, and leave when the true count reaches −1.',
      pass: '"That\'s how it\'s done. Small when it\'s bad, big when it\'s good, gone when it\'s worse."',
      practice: [{ type: 'shoe', sys: 'hilo', rounds: 8, bet: true, leave: true, adaptive: 'shoe5', start: 800, ramp: true, label: 'Practice 8 rounds' }],
      checkout: [{ type: 'shoe', sys: 'hilo', rounds: 24, bet: true, leave: true, ms: 550 }], refresh: [{ type: 'shoe', sys: 'hilo', rounds: 12, bet: true, leave: true, ms: 550 }] },
    { venue: 'The high-limit room', skill: 'Count plays', edge: 0.0117,
      story: 'In the high-limit room, a handful of plays change with the count. Ruth calls them the money plays: insurance, the Fab 4 surrenders and the Illustrious 18.',
      lesson: ['Insurance at +3 or higher is the most valuable one.', 'The Fab 4 surrenders: 14 vs 10 at +3, 15 vs 10 at 0, 15 vs 9 at +2, 15 vs Ace at +1.', 'These plays give most of the value of every possible count play.', 'At the index or higher, make the count play. Below it, play basic strategy.'],
      gate: 'Get every count play right on a mixed deck of flashcards, then 24 rounds with 6 count plays, all right.',
      pass: '"Every money play, right on cue. One test left."',
      practice: [{ type: 'idx', n: 10, label: 'Flashcards' }, { type: 'shoe', sys: 'hilo', rounds: 8, bet: true, leave: true, idx: 3, adaptive: 'shoe6', start: 800, ramp: true, label: 'Practice 8 rounds' }],
      checkout: [{ type: 'idx', all: true }, { type: 'shoe', sys: 'hilo', rounds: 24, bet: true, leave: true, idx: 6, ms: 550 }], refresh: [{ type: 'idx', n: 12 }] },
    { venue: 'The Strip resort', skill: 'Under pressure', edge: 0.0117,
      story: 'A Strip resort: fast dealers, cameras everywhere and a friendly pit boss who never stops talking. Ruth\'s final test.',
      lesson: ['Counting while someone talks to you is the real test. Answer, smile, and keep the number.', 'The pace is faster here, like a table with fewer players.', 'Pit boss questions don\'t stop the dealer. Answer within a few seconds.', 'Pro badge: count 10 decks in a row at the 20-second pace.'],
      gate: 'Play 24 fast rounds while the pit boss chats with you: answer him, keep the count, bet and play right.',
      pass: '"You didn\'t blink. I couldn\'t have done it better at your age."',
      practice: [{ type: 'shoe', sys: 'hilo', rounds: 8, bet: true, leave: true, idx: 2, talk: 2, adaptive: 'shoe7', start: 650, ramp: true, label: 'Practice 8 rounds' }, { type: 'deck', sys: 'hilo', ms: 390, times: 10, pro: true, label: 'Pro badge: 10 decks' }],
      checkout: [{ type: 'shoe', sys: 'hilo', rounds: 24, bet: true, leave: true, idx: 4, talk: 4, ms: 420 }], refresh: [{ type: 'shoe', sys: 'hilo', rounds: 12, bet: true, leave: true, idx: 2, talk: 2, ms: 420 }] },
    { venue: 'Scouting the city', skill: 'Picking the game', edge: 0.0149,
      story: 'Ruth\'s last lesson: the count can\'t beat a bad game. Most of a counter\'s edge comes from where they choose to sit.',
      lesson: ['6:5 blackjack costs about 1.4%. No count overcomes it.', 'Continuous shuffling machines make counting worthless.', 'How deep the dealer deals matters most: 5 of 6 decks is worth more than twice 4 of 6.', 'Swings are huge. Keep hundreds of bets of bankroll.'],
      gate: 'Answer 6 scouting questions, all right: pick the beatable table and size a safe bankroll.',
      pass: '"You can count, and you know where to do it. You\'re done with me."',
      practice: [{ type: 'scout', n: 4, label: 'Practice questions' }], checkout: [{ type: 'scout', n: 6 }], refresh: [{ type: 'scout', n: 3 }] },
  ];
  var GUESS_EDGE = -0.02;

  // ---------- saved progress ----------
  var DEF = { at: 0, passed: {}, fails: {}, refresh: null, cool: {}, rusty: {}, attempts: {}, pace: {}, pro: false, proBest: 0, deckBest: 0, demotions: 0, sims: 0, timeMs: 0,
    checks: [0, 0], bets: [0, 0], plays: [0, 0], talk: [0, 0], practiced: 0, started: 0 };
  var P = Object.assign(JSON.parse(JSON.stringify(DEF)), C.load('journey', {}));
  function save() { C.save('journey', P); }
  function proven() { var e = GUESS_EDGE; for (var i = 0; i < CH.length; i++) if (P.passed[i]) e = CH[i].edge; return e; }
  function cleared() { return Object.keys(P.passed).length; }
  function locked(i) { return i > P.at; }
  function coolLeft(i) { return Math.max(0, (P.cool[i] || 0) - Date.now()); }
  var WEEK = 7 * 864e5;

  // ---------- view state ----------
  var view = { page: 'map', ch: 0 }, visible = false, run = null, last = null, tickTimer = null;
  function room() { return $('jrRoom'); }
  function pct(x, d) { return (x > 0 ? '+' : x < 0 ? '−' : '') + Math.abs(x * 100).toFixed(d == null ? 1 : d) + '%'; }

  // ---------- edge meter ----------
  var EMIN = -0.025, EMAX = 0.0175;
  function ePos(x) { return Math.max(0, Math.min(100, (x - EMIN) / (EMAX - EMIN) * 100)); }
  function meterHtml(big) {
    var e = proven(), next = CH[Math.min(P.at, CH.length - 1)];
    var ticks = CH.map(function (c, i) { return '<i class="jr-tick' + (P.passed[i] ? ' got' : '') + '" style="left:' + ePos(c.edge) + '%" title="' + c.venue + ': ' + pct(c.edge) + '"></i>'; }).join('');
    return '<div class="jr-meter' + (big ? ' big' : '') + '"><div class="jr-meter-top"><span>Your edge</span><b class="' + (e > 0 ? 'up' : 'down') + '">' + pct(e) + '</b></div>' +
      '<div class="jr-gauge" role="img" aria-label="Your proven edge is ' + pct(e) + '"><span class="jr-zero" style="left:' + ePos(0) + '%"></span>' + ticks +
      '<span class="jr-fill" style="width:' + ePos(e) + '%"></span><span class="jr-needle" style="left:' + ePos(e) + '%"></span></div>' +
      '<div class="jr-meter-axis"><span>House wins</span><span>Even</span><span>You win</span></div>' +
      (big ? '<p class="jr-meter-note">' + (P.passed[CH.length - 1] ? 'Every chapter cleared. ' : next.edge !== e && !P.passed[P.at] ? 'Clear ' + next.venue.toLowerCase() + ' to move it to <b>' + pct(next.edge) + '</b>. ' : 'The meter starts to climb at the riverboat, where you first bet with the count. ') + 'Edge per dollar bet, from Edge Up\'s own simulation of a good 6-deck game with 75% of the shoe dealt.</p>' : '') + '</div>';
  }

  // ---------- pages ----------
  function render() {
    if (!visible) return;
    clearInterval(tickTimer); tickTimer = null;
    var h = view.page === 'run' ? '' : view.page === 'chapter' ? chapterHtml(view.ch) : view.page === 'sim' ? simHtml() : view.page === 'reality' ? realityHtml() : mapHtml();
    if (view.page === 'run') return; // the runner draws itself
    room().innerHTML = h; wire();
    if (view.page === 'chapter' && coolLeft(view.ch)) tickTimer = setInterval(function () { if (!coolLeft(view.ch)) render(); else { var el = $('jrCool'); if (el) el.textContent = Math.ceil(coolLeft(view.ch) / 1000) + 's'; } }, 1000);
  }
  function head(sub) {
    return '<header class="jr-head"><div><span class="cr-kicker">Card counting story mode</span><h1>From the kitchen table to the Strip</h1>' + (sub ? '<p class="jr-sub">' + sub + '</p>' : '') + '</div>' + meterHtml(false) + '</header>';
  }
  function status(i) {
    if (P.refresh === i) return ['refresh', 'Refresher due'];
    if (P.passed[i]) return P.rusty[i] ? ['rusty', 'Rusty'] : Date.now() - P.passed[i] > WEEK ? ['due', 'Due for review'] : ['done', 'Cleared'];
    if (locked(i)) return ['locked', 'Locked'];
    return ['now', 'You are here'];
  }
  function mapHtml() {
    var stops = CH.map(function (c, i) {
      var s = status(i);
      return '<button class="jr-stop ' + s[0] + '" data-ch="' + i + '"' + (s[0] === 'locked' ? ' aria-disabled="true"' : '') + '><span class="jr-num">' + (s[0] === 'done' || s[0] === 'due' ? '✓' : i) + '</span>' +
        '<span class="jr-stop-txt"><b>' + c.venue + '</b><small>' + c.skill + '</small></span><span class="jr-stop-edge">' + pct(c.edge) + '</span><span class="jr-badge">' + s[1] + '</span></button>';
    }).join('');
    var intro = !P.started ? '<div class="cr-panel jr-intro"><h2>Card counting is hard. That\'s the point.</h2><p>This is a nine-chapter climb, from basic strategy at a kitchen table to counting a fast shoe on the Strip while a pit boss chats you up. Each chapter ends in a checkout with a strict bar. Fail one twice in a row and you go back a step for a short refresher. Practice is always free and never counts against you.</p><p>Already counting? The <a class="link" href="#count">free trainer</a> lets you drill anything in any order.</p></div>' : '';
    return head('Ruth, a retired counter, will take you from your first hand to the Strip. ' + cleared() + ' of ' + CH.length + ' chapters cleared.') + intro +
      '<div class="jr-layout"><nav class="jr-road" aria-label="Chapters">' + stops + '</nav><aside class="jr-aside">' + meterHtml(true) +
      '<div class="jr-tools"><button class="jr-tool" data-page="sim"><b>1,000 shoes</b><span>Watch a counter and a flat bettor play the same cards.</span></button>' +
      '<button class="jr-tool" data-page="reality"><b>Reality check</b><span>Bankroll, swings, and what casinos do about counters.</span></button>' +
      '<a class="jr-tool" href="#count"><b>Free trainer</b><span>Any drill, any order, no gates.</span></a>' +
      '<button class="jr-tool" id="jrStats"><b>Your stats</b><span>Checkouts, count checks, bets and plays.</span></button></div></aside></div>' +
      '<p class="cr-foot">Practice tool only, play money. Counting in your head is legal. Using a device to count at a casino table is not.</p>';
  }
  function lastAttempt(i) { var a = P.attempts[i]; return a && a.length ? a[a.length - 1] : null; }
  function chapterHtml(i) {
    var c = CH[i], s = status(i), a = lastAttempt(i), cool = coolLeft(i), owed = P.refresh !== null && P.refresh < i && i === P.at;
    var isReview = !!P.passed[i] && P.refresh !== i;
    var mode = P.refresh === i ? 'refresh' : isReview ? 'review' : 'checkout';
    var testParts = mode === 'refresh' ? c.refresh : c.checkout;
    var btn;
    if (owed) btn = '<p class="jr-lock">Pass the refresher at <button class="link" data-ch="' + P.refresh + '">' + CH[P.refresh].venue + '</button> first. Your progress here is kept.</p>';
    else if (cool) btn = '<button class="btn primary big" disabled>Ready in <span id="jrCool">' + Math.ceil(cool / 1000) + 's</span></button><p class="cr-tip">A short break helps. Practice is open meanwhile.</p>';
    else btn = '<button class="btn primary big" data-go="' + mode + '">' + (mode === 'refresh' ? 'Take the refresher' : mode === 'review' ? 'Review checkout' : 'Take the checkout') + '</button>';
    var fails = P.fails[i] || 0;
    var hist = (P.attempts[i] || []).slice(-8).map(function (x) { return '<i class="' + (x.ok ? 'y' : 'n') + '" title="' + new Date(x.t).toLocaleDateString() + '"></i>'; }).join('');
    return '<div class="jr-crumb"><button class="link" data-page="map">All chapters</button></div>' +
      '<header class="jr-chead"><span class="jr-cnum">Chapter ' + i + '</span><h1>' + c.venue + '</h1><p class="jr-skill">' + c.skill + '</p></header>' +
      '<div class="jr-layout"><section class="jr-main">' +
      '<details class="jr-story" open><summary>Ruth</summary><p>' + c.story + '</p></details>' +
      '<div class="cr-panel"><h2>What you\'ll learn</h2><ul class="cr-list">' + c.lesson.map(function (l) { return '<li>' + l + '</li>'; }).join('') + '</ul>' +
      '<div class="cr-actions">' + c.practice.map(function (p, k) { return '<button class="btn" data-practice="' + k + '">' + p.label + '</button>'; }).join('') + '</div>' +
      practiceNote(c) + '</div>' +
      '<div class="cr-panel jr-check' + (s[0] === 'done' ? ' passed' : '') + '"><h2>' + (mode === 'refresh' ? 'Refresher' : 'Checkout') + '</h2><p class="jr-gate">' + (mode === 'refresh' ? 'A shorter version: ' + gateShort(testParts) : c.gate) + '</p>' +
      (mode === 'checkout' && fails ? '<p class="jr-warn">One failed attempt. Fail the next one too and Ruth sends you back to ' + (i ? CH[i - 1].venue.toLowerCase() : 'the start of this chapter') + ' for a refresher.</p>' : '') +
      (mode === 'review' ? '<p class="cr-tip">You cleared this chapter. Reviews keep the skill fresh. A failed review marks it rusty but never takes the chapter away.</p>' : '') +
      btn + (a ? '<div class="jr-last ' + (a.ok ? 'ok' : 'miss') + '"><small>Last attempt</small><b>' + (a.ok ? 'Passed' : 'Not yet') + '</b><span>' + a.detail + '</span></div>' : '') +
      (hist ? '<div class="cr-dots" aria-label="Recent attempts">' + hist + '</div>' : '') + '</div>' +
      '</section><aside class="jr-aside">' + meterHtml(true) + '<div class="jr-after"><small>Clearing this chapter</small><b>' + pct(c.edge) + '</b><span>' + (c.edge > 0 ? 'edge for the player' : 'house edge you\'re still paying') + '</span></div></aside></div>';
  }
  function gateShort(parts) {
    return parts.map(function (p) {
      return p.type === 'bs' ? p.n + ' hands, all right.' : p.type === 'tags' ? p.n + ' cards tagged, no mistakes.' : p.type === 'deck' ? 'one deck at the checkout pace.' : p.type === 'tray' ? p.n + ' trays right.' :
        p.type === 'idx' ? p.n + ' count plays, all right.' : p.type === 'shoe' ? p.rounds + ' rounds, all right.' : p.n + ' questions, all right.';
    }).join(' ');
  }
  function practiceNote(c) {
    var ad = c.practice.filter(function (p) { return p.adaptive; })[0];
    if (!ad) return '<p class="cr-tip">Practice never counts against you.</p>';
    var ms = P.pace[ad.adaptive] || ad.start;
    return '<p class="cr-tip">Practice adjusts its pace to keep you right about 85% of the time. Your pace now: ' + (ms / 1000).toFixed(2) + ' s a card' + (ad.type === 'deck' ? ', about ' + Math.round(ms * 51 / 1000) + ' s a deck' : '') + '. Practice never counts against you.</p>';
  }

  // ---------- runner ----------
  // run = { ch, mode: practice|checkout|refresh|review, parts, k, ok, notes, start, aborted, resolve, log }
  function abortRun() { if (run) { run.aborted = true; if (run.resolve) { var r = run.resolve; run.resolve = null; r(null); } if (run.talkT) clearTimeout(run.talkT); } run = null; }
  function wait(ms) {
    var my = run;
    return new Promise(function (res, rej) { setTimeout(function () { if (!my || my.aborted || run !== my) rej('abort'); else res(); }, ms); });
  }
  function askFor() { var my = run; return new Promise(function (res, rej) { my.resolve = function (v) { my.resolve = null; if (my.aborted) rej('abort'); else res(v); }; }); }
  function stage(html) { room().innerHTML = html; wireRun(); }
  function runHead() {
    var c = CH[run.ch], label = run.mode === 'practice' ? 'Practice' : run.mode === 'refresh' ? 'Refresher' : run.mode === 'review' ? 'Review' : 'Checkout';
    var parts = run.parts.length > 1 ? ' · part ' + (run.k + 1) + ' of ' + run.parts.length : '';
    return '<div class="jr-runhead"><div><small>' + c.venue + '</small><b>' + label + parts + '</b></div><button class="btn small" id="jrQuit">' + (run.mode === 'practice' ? 'Done' : 'Stop') + '</button></div>';
  }
  function wireRun() {
    var q = $('jrQuit');
    if (q) q.onclick = function () {
      var m = run && run.mode;
      if (m && m !== 'practice' && run.k >= 0 && !run.over) { C.openModal('<h2>Stop the ' + (m === 'refresh' ? 'refresher' : m) + '?</h2><p>Stopping counts as a failed attempt.</p>', '<button class="btn primary" id="jrQuitYes">Stop</button>'); $('jrQuitYes').onclick = function () { C.closeModal(); finish(false, 'Stopped partway through.'); }; return; }
      abortRun(); view.page = 'chapter'; render();
    };
    room().querySelectorAll('[data-a]').forEach(function (b) { b.onclick = function () { if (run && run.resolve) run.resolve(b.dataset.a); }; });
    room().querySelectorAll('[data-step]').forEach(function (b) { b.onclick = function () { var o = $(b.dataset.for), v = +(o.dataset.v || 0) + +b.dataset.step; o.dataset.v = v; o.textContent = signed(v); }; });
  }
  function start(ch, mode, practiceIdx) {
    abortRun();
    var c = CH[ch];
    run = { ch: ch, mode: mode, parts: mode === 'practice' ? [c.practice[practiceIdx]] : mode === 'refresh' ? c.refresh : c.checkout, k: 0, start: Date.now(), notes: [] };
    if (!P.started) { P.started = Date.now(); save(); }
    view.page = 'run';
    var my = run;
    (async function () {
      for (my.k = 0; my.k < my.parts.length; my.k++) {
        var res = await EX[my.parts[my.k].type](my.parts[my.k]);
        if (my.mode === 'practice') return;
        if (!res.ok) return finish(false, res.detail, res.replay);
        my.notes.push(res.detail);
        if (my.k < my.parts.length - 1) { stage(runHead() + '<div class="cr-panel jr-between"><h2>Part ' + (my.k + 1) + ' passed</h2><p>' + res.detail + '</p><div class="cr-actions"><button class="btn primary big" data-a="go">Next part</button></div></div>'); await askFor(); }
      }
      finish(true, my.notes.join(' '));
    })().catch(function (e) { if (e !== 'abort') console.error(e); });
  }
  function finish(ok, detail, replay, silent) {
    var my = run; if (!my) return;
    my.over = true;
    var ch = my.ch, c = CH[ch], mode = my.mode;
    P.timeMs += Date.now() - my.start;
    (P.attempts[ch] = P.attempts[ch] || []).push({ t: Date.now(), ok: ok, mode: mode, detail: detail });
    if (P.attempts[ch].length > 30) P.attempts[ch].shift();
    var msg = '', title = '';
    if (mode === 'review') {
      if (ok) { P.passed[ch] = Date.now(); delete P.rusty[ch]; title = 'Still sharp'; msg = 'Review passed. ' + c.venue + ' stays cleared.'; }
      else { P.rusty[ch] = true; title = 'A little rusty'; msg = 'Not this time. The chapter stays cleared and is marked rusty until you pass a review. Practice helps.'; }
    } else if (mode === 'refresh') {
      if (ok) { var back = P.at; P.refresh = null; P.fails[back] = 0; title = 'Refresher passed'; msg = '"Good. Back to ' + CH[back].venue.toLowerCase() + '." The checkout there is open again.'; }
      else { P.cool[ch] = Date.now() + 60000; title = 'Not yet'; msg = 'Try the refresher again after a short break. Practice is open.'; }
    } else if (ok) {
      P.passed[ch] = Date.now(); P.fails[ch] = 0; delete P.rusty[ch];
      if (P.at === ch) P.at = Math.min(CH.length - 1, ch + 1);
      if (ch === CH.length - 1) P.at = CH.length - 1;
      title = 'Checkout passed'; msg = c.pass;
    } else {
      P.fails[ch] = (P.fails[ch] || 0) + 1;
      P.cool[ch] = Date.now() + (ch >= 5 ? 120000 : 60000);
      title = 'Not yet';
      if (P.fails[ch] >= 2 && ch > 0) { P.refresh = ch - 1; P.demotions++; P.fails[ch] = 0; msg = 'Two misses in a row. Ruth sends you back to ' + CH[ch - 1].venue.toLowerCase() + ' for a short refresher. "No shame in it. Everyone gets sent back." Your progress here is kept.'; }
      else if (P.fails[ch] >= 2) { P.fails[ch] = 0; msg = '"Slow down and practice a few hands." Practice until it feels easy, then try again.'; }
      else msg = 'One miss. Practice a little and try again. Miss twice in a row and you\'ll go back a step for a refresher.';
    }
    save();
    run = null; my.aborted = true; if (my.resolve) my.resolve(null);
    view.page = 'chapter';
    if (silent) return;
    render();
    var html = '<h2>' + title + '</h2><p>' + msg + '</p><p class="jr-detail">' + detail + '</p>' + (ok && mode === 'checkout' ? '<div class="jr-after"><small>Your edge now</small><b>' + pct(proven()) + '</b></div>' : '') + (replay || '');
    C.openModal(html, ok && mode === 'checkout' && ch < CH.length - 1 ? '<button class="btn primary" id="jrNext">On to ' + CH[ch + 1].venue + '</button>' : '');
    var n = $('jrNext'); if (n) n.onclick = function () { C.closeModal(); view.ch = ch + 1; render(); };
  }
  function adapt(part, ok) {
    if (!part.adaptive || run.mode !== 'practice') return;
    var ms = P.pace[part.adaptive] || part.start;
    ms = ok ? ms * 0.96 : ms * 1.15;
    P.pace[part.adaptive] = Math.round(Math.max(300, Math.min(1600, ms))); save();
  }
  function paceOf(part) { return part.ms || P.pace[part.adaptive] || part.start || 700; }
  function practiced() { P.practiced++; save(); }

  // ---------- exercises ----------
  var EX = {}, dbg = {};

  // Basic strategy hands, graded by Edge Up's engine for these exact rules.
  var BS_RULES = { h17: false, das: true, surrender: true, bjPays: 1.5, decks: 6 };
  function bsHand() {
    var kind = C.randInt(10), v;
    if (kind < 2) { var p = 1 + C.randInt(10); v = [p, p]; }
    else if (kind < 4) v = [1, 2 + C.randInt(8)];
    else { do { v = [2 + C.randInt(9), 2 + C.randInt(9)]; } while (v[0] === v[1] || v[0] + v[1] < 8 || v[0] + v[1] > 17); }
    return { v: v, up: 1 + C.randInt(10) };
  }
  function bsAnalyze(hd) {
    var hard = hd.v[0] + hd.v[1], ace = hd.v.indexOf(1) >= 0;
    var st = { hard: hard, ace: ace, total: BJ.eff(hard, ace), soft: BJ.isSoft(hard, ace), twoCards: true, pairRank: hd.v[0] === hd.v[1] ? hd.v[0] : null, afterSplit: false, canResplit: true };
    return new BJ.Engine(BS_RULES, hd.v.concat([hd.up])).analyze(st, hd.up);
  }
  EX.bs = async function (part) {
    var n = part.n || Infinity, right = 0;
    for (var k = 0; k < n; k++) {
      var hd = bsHand(), a = bsAnalyze(hd), cards = hd.v.map(cardOf), upc = cardOf(hd.up);
      C.resetSeen('jrB');
      var tbl = '<div class="dy-table"><div><small>Dealer</small><div class="hand spread">' + C.cardHtml(upc, { key: 'jrBu' + k }) + '<div class="card back"></div></div></div><div><small>You</small><div class="hand spread">' + cards.map(function (c, j) { return C.cardHtml(c, { key: 'jrBy' + k + j }); }).join('') + '</div></div></div>';
      var moves = ['hit', 'stand', 'double', 'split', 'surrender'].filter(function (id) { return a.moves.some(function (m) { return m.id === id; }); });
      var prog = part.n ? '<small class="cr-n">Hand ' + (k + 1) + ' of ' + n + '</small>' : '<small class="cr-n">' + right + ' right so far</small>';
      stage(runHead() + '<div class="cr-panel"><div class="cr-pad">' + tbl + prog + '</div><div class="cr-units jr-moves">' + moves.map(function (id) { return '<button class="btn" data-a="' + id + '">' + id.charAt(0).toUpperCase() + id.slice(1) + '</button>'; }).join('') + '</div></div>');
      var ans = await askFor();
      var mv = a.moves.filter(function (m) { return m.id === ans; })[0], ok = mv.ev >= a.best.ev - 1e-9;
      if (ok) right++;
      if (run.mode === 'practice') { practiced(); }
      if (!ok && run.mode !== 'practice') return { ok: false, detail: right + ' of ' + n + ' right. Hand ' + (k + 1) + ': ' + handLabel(hd) + ' is <b>' + a.best.label.toLowerCase() + '</b>, not ' + ans + '.' };
      if (run.mode === 'practice' || !ok) {
        stage(runHead() + '<div class="cr-panel"><div class="cr-pad">' + tbl + '</div><p class="cr-line ' + (ok ? 'ok' : 'miss') + '"><b>' + a.best.label + '.</b> ' + (ok ? 'Right.' : 'You chose ' + ans + '. That gives up ' + ((a.best.ev - mv.ev) * 100).toFixed(1) + '% of your bet on average.') + '</p><div class="cr-actions"><button class="btn primary" data-a="next">Next hand</button></div></div>');
        await askFor();
      }
    }
    return { ok: true, detail: n + ' of ' + n + ' hands right.' };
  };
  function handLabel(hd) { var h = hand(hd.v); return (hd.v[0] === hd.v[1] ? 'a pair of ' + vName(hd.v[0]) + 's' : (h.soft ? 'soft ' : 'hard ') + h.t) + ' vs ' + vName(hd.up); }

  // Card values: tap +1, 0 or −1 for each card.
  EX.tags = async function (part) {
    var deck = deckOf(1).slice(0, part.n), sum = 0;
    for (var k = 0; k < deck.length; k++) {
      var c = deck[k], want = hl(c);
      C.resetSeen('jrT');
      stage(runHead() + '<div class="cr-panel"><div class="cr-pad"><div class="hand spread cr-flash">' + C.cardHtml(c, { key: 'jrT' + k }) + '</div><div class="cr-prog"><i style="width:' + Math.round(k / deck.length * 100) + '%"></i>' + (part.ms ? '<i class="jr-timer" style="animation-duration:' + part.ms + 'ms"></i>' : '') + '</div><small class="cr-n">' + (k + 1) + ' of ' + deck.length + '</small></div>' +
        '<div class="jr-tagbtns"><button class="btn" data-a="1">+1</button><button class="btn" data-a="0">0</button><button class="btn" data-a="-1">−1</button></div><p class="cr-tip key-hint">Keys: 1 for +1, 2 for 0, 3 for −1.</p></div>');
      var timer = null, my = run;
      if (part.ms && run.mode !== 'practice') timer = setTimeout(function () { if (my.resolve) my.resolve('late'); }, part.ms);
      var ans = await askFor(); clearTimeout(timer);
      if (ans === 'late') return { ok: false, detail: k + ' of ' + deck.length + ' tagged before time ran out on card ' + (k + 1) + '.' };
      var ok = +ans === want; sum += want;
      if (run.mode === 'practice') {
        practiced();
        if (!ok) { stage(runHead() + '<div class="cr-panel"><div class="cr-pad"><div class="hand spread">' + C.cardHtml(c) + '</div></div><p class="cr-line miss">That card is <b>' + signed(want) + '</b>. ' + tagRule(c) + '</p><div class="cr-actions"><button class="btn primary" data-a="next">Next card</button></div></div>'); await askFor(); }
      } else if (!ok) return { ok: false, detail: k + ' of ' + deck.length + ' right. Card ' + (k + 1) + ' was ' + RN(c) + ', which counts ' + signed(want) + '.' };
    }
    if (run.mode === 'practice') { stage(runHead() + '<div class="cr-panel"><h2>Done</h2><p>' + deck.length + ' cards. Run it again or take the checkout when it feels automatic.</p><div class="cr-actions"><button class="btn primary" data-a="again">Again</button></div></div>'); await askFor(); return EX.tags(part); }
    stage(runHead() + '<div class="cr-panel"><div class="cr-pad"><h2>What did the whole deck add up to?</h2>' + stepperHtml('jrSum') + '<button class="btn primary big" data-a="sum">Check</button></div></div>');
    await askFor();
    var got = +($('jrSum').dataset.v || 0);
    if (got !== sum) return { ok: false, detail: 'All 52 cards tagged right, but the deck adds up to ' + signed(sum) + ', not ' + signed(got) + '. Every Hi-Lo deck does.' };
    return { ok: true, detail: 'All ' + deck.length + ' cards right, and the deck adds up to 0.' };
  };
  function RN(c) { var r = c >> 2; return ['a 2', 'a 3', 'a 4', 'a 5', 'a 6', 'a 7', 'an 8', 'a 9', 'a 10', 'a Jack', 'a Queen', 'a King', 'an Ace'][r]; }
  function tagRule(c) { var t = hl(c); return t > 0 ? '2 to 6 are +1.' : t < 0 ? '10s, faces and Aces are −1.' : '7, 8 and 9 are 0.'; }
  function stepperHtml(id) { return '<div class="cr-stepper"><button class="btn" data-step="-1" data-for="' + id + '" aria-label="Minus one">−</button><output id="' + id + '" data-v="0">0</output><button class="btn" data-step="1" data-for="' + id + '" aria-label="Plus one">+</button></div>'; }

  // Deck countdown: flash a deck with a few cards held back, then enter the running count.
  EX.deck = async function (part) {
    var times = part.times || 1, streak = 0;
    for (var t = 0; t < times; t++) {
      var ms = paceOf(part), deck = deckOf(1), n = 52 - (2 + C.randInt(7)), seq = deck.slice(0, n), T = part.sys === 'ko' ? ko : hl;
      stage(runHead() + '<div class="cr-panel"><div class="cr-pad cr-pad-idle"><p>' + n + ' cards at ' + (ms / 1000).toFixed(2) + ' s each, about ' + Math.round(ms * n / 1000) + ' seconds.' + (times > 1 ? ' Deck ' + (t + 1) + ' of ' + times + '.' : '') + '</p><button class="btn primary big" data-a="go">Deal</button></div></div>');
      await askFor();
      var t0 = Date.now();
      stage(runHead() + '<div class="cr-panel"><div class="cr-pad" id="jrFlash"></div></div>');
      for (var k = 0; k < n; k++) {
        C.resetSeen('jrD');
        var fl = $('jrFlash'); if (fl) fl.innerHTML = '<div class="hand spread cr-flash">' + C.cardHtml(seq[k], { key: 'jrD' + k }) + '</div><div class="cr-prog"><i style="width:' + Math.round((k + 1) / n * 100) + '%"></i></div><small class="cr-n">' + (k + 1) + ' of ' + n + (times > 1 ? ' · deck ' + (t + 1) + ' of ' + times : '') + '</small>';
        await wait(ms);
      }
      var secs = (Date.now() - t0) / 1000;
      stage(runHead() + '<div class="cr-panel"><div class="cr-pad"><h2>Running count?</h2>' + stepperHtml('jrRc') + '<button class="btn primary big" data-a="rc">Check</button><small class="cr-n key-hint">Arrow keys work too. Enter to check.</small></div></div>');
      await askFor();
      var got = +($('jrRc').dataset.v || 0), truth = seq.reduce(function (a, c) { return a + T(c); }, 0), ok = got === truth;
      var rep = replayHtml(seq, T, part.sys === 'ko' ? 0 : 0, [{ at: n - 1, ok: ok, got: got, truth: truth }]);
      adapt(part, ok);
      if (ok && !part.pro) P.deckBest = P.deckBest ? Math.min(P.deckBest, secs * 52 / n) : secs * 52 / n;
      if (run.mode === 'practice') {
        practiced();
        if (part.pro) { if (ok) streak++; else streak = 0; P.proBest = Math.max(P.proBest, streak); if (streak >= 10) P.pro = true; save(); }
        stage(runHead() + '<div class="cr-panel"><div class="cr-result ' + (ok ? 'ok' : 'miss') + '"><b>' + signed(truth) + '</b><div><h2>' + (ok ? 'Right on.' : 'You had ' + signed(got) + '.') + '</h2><p>' + n + ' cards in ' + secs.toFixed(1) + ' seconds.' + (part.pro ? ' Pro streak: ' + streak + ' of 10.' + (P.pro ? ' Pro badge earned.' : '') : ' Next pace: ' + (paceOf(part) / 1000).toFixed(2) + ' s a card.') + '</p></div></div>' +
          '<div class="cr-actions"><button class="btn primary" data-a="again">Deal again</button></div>' + rep + '</div>');
        await askFor(); t = -1; if (!part.pro) streak = 0; continue;
      }
      if (!ok) return { ok: false, detail: (times > 1 ? 'Deck ' + (t + 1) + ' of ' + times + ': ' : '') + 'the count was ' + signed(truth) + ', you had ' + signed(got) + '.', replay: rep };
    }
    return { ok: true, detail: times + ' deck' + (times > 1 ? 's' : '') + ' counted right at ' + Math.round(paceOf(part) * 52 / 1000) + ' seconds a deck.' };
  };

  // Discard trays: estimate decks left, then the true count.
  function trayHtml(left) { return '<div class="jr-tray-wrap">' + CT.tray(left, 6).replace(/<small>.*?<\/small>/g, '') + '<div class="jr-tray-lbl"><span>Shoe</span><span>Discards</span></div></div>'; }
  EX.tray = async function (part) {
    var n = part.n, right = 0;
    for (var k = 0; k < n; k++) {
      var left = Math.round((0.7 + C.random() * 4.6) * 10) / 10, rc = C.randInt(21) - 8;
      if (rc === 0) rc = 5;
      var opts = []; for (var d = 0.5; d <= 5.5; d += 0.5) opts.push(d);
      var top = runHead() + '<div class="cr-panel"><div class="cr-pad cr-tcpad">' + trayHtml(left) + '<div class="cr-read"><div><small>Running count</small><b>' + signed(rc) + '</b></div></div></div><small class="cr-n">Tray ' + (k + 1) + ' of ' + n + '. A 6-deck shoe.</small>';
      stage(top + '<h3>About how many decks are left in the shoe?</h3><div class="cr-units">' + opts.map(function (o) { return '<button class="btn" data-a="' + o + '">' + o + '</button>'; }).join('') + '</div></div>');
      var est = +(await askFor()), estOk = Math.abs(est - left) <= 0.5;
      stage(top + '<p class="cr-line ' + (estOk ? 'ok' : 'miss') + '">' + left.toFixed(1) + ' decks left. ' + (estOk ? 'Close enough.' : 'You said ' + est + '.') + '</p><h3>True count?</h3>' + stepperHtml('jrTc') + '<div class="cr-actions"><button class="btn primary" data-a="tc">Check</button></div></div>');
      await askFor();
      var got = +($('jrTc').dataset.v || 0), okSet = tcSet(rc, left).concat(estOk ? tcSet(rc, est) : []), tcOk = okSet.indexOf(got) >= 0, ok = estOk && tcOk;
      if (ok) right++;
      var exp = signed(rc) + ' ÷ ' + left.toFixed(1) + ' = ' + (rc / left).toFixed(2) + ', a true count of <b>' + signed(Math.trunc(rc / left)) + '</b>.';
      if (run.mode === 'practice') {
        practiced();
        stage(top + '<p class="cr-line ' + (ok ? 'ok' : 'miss') + '">' + exp + ' ' + (ok ? 'Right.' : estOk ? 'You had ' + signed(got) + '.' : 'Your deck estimate was more than half a deck off.') + '</p><div class="cr-actions"><button class="btn primary" data-a="next">Next tray</button></div></div>');
        await askFor(); if (k === n - 1) k = -1; continue;
      }
      if (!ok) return { ok: false, detail: right + ' of ' + n + ' trays right. Tray ' + (k + 1) + ': ' + (estOk ? exp + ' You had ' + signed(got) + '.' : left.toFixed(1) + ' decks were left and you said ' + est + '.') };
    }
    return { ok: true, detail: n + ' of ' + n + ' trays right.' };
  };

  // Count-play flashcards.
  function playCards(p) {
    if (p.ins) { var a; do { a = [2 + C.randInt(9), 2 + C.randInt(9)]; } while (a[0] + a[1] === 21); return a; }
    return p.cards.slice();
  }
  EX.idx = async function (part) {
    var list = part.all ? C.shuffle(PLAYS.slice()) : null, n = part.all ? PLAYS.length : part.n, right = 0;
    for (var k = 0; k < n; k++) {
      var p = list ? list[k] : rnd(PLAYS), tc = p.i - 3 + C.randInt(7), want = tc >= p.i ? p.hi : p.lo;
      C.resetSeen('jrI');
      var tbl = '<div class="cr-tcbadge">True count <b>' + signed(tc) + '</b></div><div class="dy-table"><div><small>Dealer</small><div class="hand spread">' + C.cardHtml(cardOf(p.u), { key: 'jrIu' + k }) + '<div class="card back"></div></div></div><div><small>You</small><div class="hand spread">' + playCards(p).map(function (v, j) { return C.cardHtml(cardOf(v), { key: 'jrIy' + k + j }); }).join('') + '</div></div></div>';
      var opts = C.shuffle([p.lo, p.hi]);
      stage(runHead() + '<div class="cr-panel"><div class="cr-pad">' + tbl + '<small class="cr-n">' + (k + 1) + ' of ' + n + '</small></div><h3>' + (p.ins ? 'The dealer shows an Ace. Insurance?' : 'Your play?') + '</h3><div class="cr-actions">' + opts.map(function (o) { return '<button class="btn" data-a="' + o + '">' + o + '</button>'; }).join('') + '</div></div>');
      var ans = await askFor(), ok = ans === want;
      P.plays[0]++; if (ok) { P.plays[1]++; right++; } save();
      var why = '<b>' + want + '.</b> The index for ' + p.name + ' is <b>' + signed(p.i) + '</b>: ' + p.hi.toLowerCase() + ' at ' + signed(p.i) + ' or higher, ' + p.lo.toLowerCase() + ' below.';
      if (run.mode === 'practice') {
        practiced();
        stage(runHead() + '<div class="cr-panel"><div class="cr-pad">' + tbl + '</div><p class="cr-line ' + (ok ? 'ok' : 'miss') + '">' + (ok ? 'Right. ' : 'You chose ' + ans.toLowerCase() + '. ') + why + '</p><div class="cr-actions"><button class="btn primary" data-a="next">Next</button></div>' + playsTable() + '</div>');
        await askFor(); if (k === n - 1) k = -1; continue;
      }
      if (!ok) return { ok: false, detail: right + ' of ' + n + ' right. ' + why };
    }
    return { ok: true, detail: 'All ' + n + ' count plays right.' };
  };
  function playsTable() {
    return '<details class="cr-replay"><summary>All count plays</summary><table class="stat-table"><thead><tr><th>Hand</th><th>Index</th><th>At or above</th><th>Below</th></tr></thead><tbody>' +
      PLAYS.map(function (x) { return '<tr><td>' + x.name + '</td><td>' + signed(x.i) + '</td><td>' + x.hi + '</td><td>' + x.lo + '</td></tr>'; }).join('') + '</tbody></table><p class="legend">Hi-Lo, 6 decks, dealer stands on soft 17. Surrender plays need late surrender.</p></details>';
  }

  // ---------- the shoe ----------
  var CUT = 234; // 75% of a 6-deck shoe
  function newShoe(S) { S.shoe = deckOf(6); S.pos = 0; S.rc = S.sys === 'ko' ? KO_IRC : 0; S.shoeNo = (S.shoeNo || 0) + 1; }
  function decksLeft(S) { return (312 - S.pos) / 52; }
  function draw(S, seat, hidden) {
    var c = S.shoe[S.pos++], T = S.sys === 'ko' ? ko : hl;
    if (!hidden) { S.rc += T(c); S.log.push({ c: c, rc: S.rc, r: S.round }); }
    seat.cards.push({ c: c, down: !!hidden });
    return c;
  }
  function reveal(S, seat) { var T = S.sys === 'ko' ? ko : hl; seat.cards.forEach(function (x) { if (x.down) { x.down = false; S.rc += T(x.c); S.log.push({ c: x.c, rc: S.rc, r: S.round }); } }); }
  // Move cards with the values we need into the next deal positions (used to set up count-play spots).
  function rig(S, needs) {
    needs.forEach(function (nd) {
      var at = S.pos + nd.off;
      for (var j = S.pos; j < S.shoe.length; j++) {
        if (needs.some(function (o) { return S.pos + o.off === j && o !== nd; })) continue;
        if (val(S.shoe[j]) === nd.v) { var x = S.shoe[at]; S.shoe[at] = S.shoe[j]; S.shoe[j] = x; return; }
      }
    });
  }
  function seatsHtml(S) {
    function cardsOf(seat, id) { return seat.cards.map(function (x, j) { return C.cardHtml(x.c, { key: 'jrS' + S.round + id + j, hidden: x.down, cls: 'sm' }); }).join(''); }
    var you = S.seats[2];
    return '<div class="jr-felt"><div class="jr-dealer"><small>Dealer</small><div class="hand spread">' + cardsOf(S.dealer, 'd') + '</div></div>' +
      '<div class="jr-seats">' + S.seats.map(function (s, i) {
        return '<div class="jr-seat' + (i === 2 ? ' you' : '') + '"><small>' + s.name + (i === 2 && S.betNow ? ' · ' + (S.betNow === 'sit' ? 'sitting out' : S.betNow + ' unit' + (S.betNow > 1 ? 's' : '')) : '') + '</small><div class="hand spread">' + cardsOf(s, 's' + i) + '</div></div>';
      }).join('') + '</div>' + (S.flash ? '<div class="jr-flashmsg">' + S.flash + '</div>' : '') + '</div>' +
      '<div class="jr-shoebar"><span>Shoe ' + S.shoeNo + '</span><span>Round ' + (S.round) + ' of ' + S.rounds + '</span>' + (S.mode !== 'practice' ? '' : '<span>Pace ' + (S.ms / 1000).toFixed(2) + ' s a card</span>') + '</div>';
  }
  // Full redraw when a question appears; during dealing only the felt changes, so buttons never flicker.
  function shoeStage(S, below) {
    stage(runHead() + '<div class="cr-panel jr-shoe"><div id="jrFelt">' + seatsHtml(S) + '</div><div id="jrTalk">' + talkHtml(S) + '</div><div id="jrBelow">' + (below || '') + '</div></div>');
    wireTalk(S);
  }
  function feltOnly(S) {
    var f = $('jrFelt'); if (!f) { shoeStage(S); return; }
    f.innerHTML = seatsHtml(S);
    var b = $('jrBelow'); if (b && b.innerHTML) b.innerHTML = '';
  }
  function talkHtml(S) {
    var t = S.talk; if (!t) return '';
    return '<div class="jr-talk"><b>Pit boss</b><p>' + t.q + '</p><div class="cr-actions">' + t.opts.map(function (o, i) { return '<button class="btn small" data-talk="' + i + '">' + o + '</button>'; }).join('') + '</div><i class="jr-timer" style="animation-duration:' + t.ms + 'ms;animation-delay:-' + (Date.now() - t.t0) + 'ms"></i></div>';
  }
  function rampHtml(S) {
    if (S.sys === 'ko') return '<table class="cr-ramp"><tr><th>Running count</th><td>Below −4</td><td>−4 to −1</td><td>0 to +3</td><td>+4 or more</td></tr><tr><th>Bet</th><td>1</td><td>2</td><td>4</td><td>8</td></tr></table>';
    return '<table class="cr-ramp"><tr><th>True count</th>' + (S.leave ? '<td>−1 or less</td><td>0 to +1</td>' : '<td>+1 or less</td>') + '<td>+2</td><td>+3</td><td>+4</td><td>+5 or more</td></tr><tr><th>Bet</th>' + (S.leave ? '<td>Leave</td>' : '') + '<td>1</td><td>2</td><td>4</td><td>8</td><td>12</td></tr></table>';
  }
  var TALK = [
    function (S) { return { q: 'Evening! How many decks are you folks playing with tonight?', opts: ['Six', 'Two', 'One'], right: 0 }; },
    function (S) { var up = S.prevUp; if (!up) return null; var o = C.shuffle([up, up === 10 ? 9 : 10, up === 1 ? 7 : 1].filter(function (v, i, a) { return a.indexOf(v) === i; })); return { q: 'Tough one last hand. What was the dealer showing?', opts: o.map(vName), right: o.indexOf(up) }; },
    function () { var a = 8 + C.randInt(9), b = 5 + C.randInt(9), o = C.shuffle([a + b, a + b + 1, a + b - 2]); return { q: 'My kid\'s homework is killing me. What\'s ' + a + ' plus ' + b + '?', opts: o.map(String), right: o.indexOf(a + b) }; },
    function () { return { q: 'Can I get you anything from the bar?', opts: ['Coffee, thanks', 'Just water', 'I\'m fine'], any: true }; },
    function () { return { q: 'Where are you visiting from?', opts: ['Out of town', 'Just down the road', 'Here for work'], any: true }; },
    function () { return { q: 'You having any luck tonight?', opts: ['A little', 'Up and down', 'Not really'], any: true }; },
  ];
  function startTalk(S) {
    var q = null; while (!q) q = rnd(TALK)(S);
    q.ms = 7000; q.t0 = Date.now(); S.talk = q; S.talksAsked++;
    var el = $('jrTalk'); if (el) { el.innerHTML = talkHtml(S); wireTalk(S); }
    var my = run;
    run.talkT = setTimeout(function () { if (run !== my || !S.talk) return; S.talk = null; S.talkFail = 'The pit boss asked a question and you didn\'t answer in time.'; P.talk[0]++; save(); var e2 = $('jrTalk'); if (e2) e2.innerHTML = ''; }, q.ms);
  }
  function wireTalk(S) {
    room().querySelectorAll('[data-talk]').forEach(function (b) {
      b.onclick = function () {
        var t = S.talk; if (!t) return;
        clearTimeout(run.talkT); S.talk = null;
        var ok = t.any || +b.dataset.talk === t.right;
        P.talk[0]++; if (ok) P.talk[1]++; save();
        if (!ok) S.talkFail = 'The pit boss asked "' + t.q + '" and you said ' + t.opts[+b.dataset.talk].toLowerCase() + '. Stay friendly and sharp.';
        var el = $('jrTalk'); if (el) el.innerHTML = '';
      };
    });
  }
  async function show(S, ms) { feltOnly(S); await wait(ms); }

  // A countable failure in the shoe: stop in a checkout, explain in practice.
  async function shoeMiss(S, text, extra) {
    if (S.mode !== 'practice') { S.fail = text; return true; }
    shoeStage(S, '<p class="cr-line miss">' + text + '</p><div class="cr-actions"><button class="btn primary" data-a="next">Keep going</button></div>' + (extra || ''));
    await askFor(); return false;
  }
  async function countCheck(S) {
    var decks = decksLeft(S), T = S.sys;
    shoeStage(S, '<div class="jr-ask"><h3>Count check: running count?</h3>' + stepperHtml('jrRc') + '<div class="cr-actions"><button class="btn primary" data-a="rc">Check</button></div></div>');
    await askFor();
    var got = +($('jrRc').dataset.v || 0), ok = got === S.rc;
    S.checks.push({ at: S.log.length - 1, ok: ok, got: got, truth: S.rc });
    P.checks[0]++; if (ok) P.checks[1]++; save();
    if (!ok) { S.badCheck = S.checks.length - 1; if (await shoeMiss(S, 'Count check: the running count was <b>' + signed(S.rc) + '</b>, you had ' + signed(got) + '.' + (S.mode === 'practice' ? ' The replay below shows where it slipped. Practice carries on with the correct count.' : ''), S.mode === 'practice' ? shoeReplay(S, T === 'ko' ? ko : hl) : '')) return false; S.badCheck = null; return true; }
    if (T === 'ko') { if (S.mode === 'practice') { shoeStage(S, '<p class="cr-line ok">Running count ' + signed(S.rc) + '. Right.</p><div class="cr-actions"><button class="btn primary" data-a="next">Keep going</button></div>'); await askFor(); } return true; }
    shoeStage(S, '<div class="jr-ask"><div class="jr-askrow">' + trayHtml(decks) + '<div><p class="cr-line ok">Running count ' + signed(S.rc) + '. Right.</p><h3>True count?</h3>' + stepperHtml('jrTc') + '<div class="cr-actions"><button class="btn primary" data-a="tc">Check</button></div></div></div></div>');
    await askFor();
    var tg = +($('jrTc').dataset.v || 0), set = tcSet(S.rc, decks).concat(tcSet(S.rc, Math.round(decks * 2) / 2)), tok = set.indexOf(tg) >= 0;
    if (!tok) return !(await shoeMiss(S, 'True count: ' + signed(S.rc) + ' ÷ ' + decks.toFixed(1) + ' decks left = ' + (S.rc / decks).toFixed(2) + ', so <b>' + signed(Math.trunc(S.rc / decks)) + '</b>. You had ' + signed(tg) + '.'));
    if (S.mode === 'practice') { var e = -0.005 + 0.005 * Math.trunc(S.rc / decks); shoeStage(S, '<p class="cr-line ok">True count ' + signed(Math.trunc(S.rc / decks)) + '. Right. Your edge on the next hand is about <b>' + pct(e) + '</b>.</p><div class="cr-actions"><button class="btn primary" data-a="next">Keep going</button></div>'); await askFor(); }
    return true;
  }
  async function placeBet(S) {
    var opts = S.sys === 'ko' ? [1, 2, 4, 8] : [1, 2, 4, 8, 12];
    shoeStage(S, '<div class="jr-ask"><h3>Your bet</h3><div class="cr-units">' + (S.leave ? '<button class="btn" data-a="leave">Leave</button>' : '') + opts.map(function (u) { return '<button class="btn" data-a="' + u + '">' + u + '</button>'; }).join('') + '</div>' + (S.showRamp ? rampHtml(S) : '<p class="cr-tip">Units. The ramp isn\'t shown in a checkout.</p>') + '</div>');
    var ans = await askFor(), ok, want, why;
    if (S.sys === 'ko') { want = koBet(S.rc); ok = +ans === want; why = 'At a running count of ' + signed(S.rc) + ' the KO ramp says <b>' + want + ' unit' + (want > 1 ? 's' : '') + '</b>.'; }
    else {
      var set = tcSet(S.rc, decksLeft(S)), allow = set.map(function (t) { return S.leave && t <= -1 ? 'leave' : String(hiBet(t)); });
      ok = allow.indexOf(ans) >= 0; var t0 = Math.trunc(S.rc / decksLeft(S)); want = S.leave && t0 <= -1 ? 'leave' : hiBet(t0);
      why = 'True count ' + signed(t0) + ' (' + signed(S.rc) + ' with ' + decksLeft(S).toFixed(1) + ' decks left): ' + (want === 'leave' ? '<b>leave the table</b>.' : 'bet <b>' + want + ' unit' + (want > 1 ? 's' : '') + '</b>.');
    }
    P.bets[0]++; if (ok) P.bets[1]++; save();
    S.betsMade++; if (ok) S.betsRight++;
    if (!ok && await shoeMiss(S, 'Bet: ' + why + ' You ' + (ans === 'leave' ? 'left' : 'bet ' + ans) + '.')) return null;
    return ans;
  }
  async function playSpot(S, spot) {
    var tcs = tcSet(S.rc, decksLeft(S)), t0 = Math.trunc(S.rc / decksLeft(S));
    var wants = tcs.map(function (t) { return t >= spot.i ? spot.hi : spot.lo; });
    var opts = C.shuffle([spot.lo, spot.hi]);
    shoeStage(S, '<div class="jr-ask"><h3>' + (spot.ins ? 'Dealer shows an Ace. Insurance?' : 'Your ' + spot.name.split(' vs ')[0] + ' vs the dealer\'s ' + vName(spot.u) + '. Your play?') + '</h3><div class="cr-actions">' + opts.map(function (o) { return '<button class="btn" data-a="' + o + '">' + o + '</button>'; }).join('') + '</div></div>');
    var ans = await askFor(), ok = wants.indexOf(ans) >= 0;
    P.plays[0]++; if (ok) P.plays[1]++; save();
    S.playsMade++; if (ok) S.playsRight++;
    if (!ok && await shoeMiss(S, spot.name + ' at a true count of ' + signed(t0) + ': <b>' + (t0 >= spot.i ? spot.hi : spot.lo).toLowerCase() + '</b>. The index is ' + signed(spot.i) + '.')) return null;
    if (S.mode === 'practice' && ok) S.flash = 'Count play: ' + ans.toLowerCase() + '. Right.';
    return ans;
  }
  function autoPlay(S, seat, up) {
    var ch = ShoeSim.chart ? ShoeSim.chart() : null, v = seat.cards.map(function (x) { return val(x.c); });
    for (var guard = 0; guard < 6; guard++) {
      var h = hand(v); if (h.t >= 17 && !h.soft || h.t >= 19) return 'stand';
      var code = 'H';
      if (ch) code = h.soft ? ch.soft[up][h.t] : ch.hard[up][Math.max(4, h.t)];
      if (!code || h.t > 21) return 'bust';
      if (code.charAt(0) === 'D' && v.length === 2) return 'double';
      if (code.charAt(0) === 'R' && v.length === 2) return 'surrender';
      if (code === 'S' || code === 'Ds' || code === 'Rs') return 'stand';
      return 'hit';
    }
    return 'stand';
  }
  EX.shoe = async function (part) {
    var ms = paceOf(part);
    var S = { sys: part.sys, mode: run.mode, rounds: part.rounds, round: 0, ms: ms, leave: !!part.leave, bet: !!part.bet, showRamp: run.mode === 'practice' && part.ramp,
      log: [], checks: [], betsMade: 0, betsRight: 0, playsMade: 0, playsRight: 0, talksAsked: 0, badCheck: null };
    newShoe(S); dbg.S = S;
    S.seats = [{ name: 'Player 1', cards: [] }, { name: 'Player 2', cards: [] }, { name: 'You', cards: [] }]; S.dealer = { cards: [] };
    var spotRounds = {}, talkRounds = {};
    if (part.idx) { var pool = []; for (var r = 2; r <= part.rounds; r++) pool.push(r); C.shuffle(pool).slice(0, part.idx).forEach(function (r) { spotRounds[r] = 1; }); }
    if (part.talk) { var pool2 = []; for (var r2 = 2; r2 <= part.rounds; r2++) pool2.push(r2); C.shuffle(pool2).slice(0, part.talk).forEach(function (r) { talkRounds[r] = 1; }); }
    var nextCheck = 2 + C.randInt(3);
    {
      stage(runHead() + '<div class="cr-panel"><div class="cr-pad cr-pad-idle"><h2>' + (S.sys === 'ko' ? 'KO, 6 decks. Start the count at −20.' : 'Hi-Lo, 6 decks. Start the count at 0.') + '</h2><p>' + part.rounds + ' rounds at ' + (ms / 1000).toFixed(2) + ' s a card. Two other players at the table, and every card counts, including theirs.' + (part.bet ? ' Bet before each round.' : '') + (part.leave ? ' Leave when the true count is −1 or lower; you\'ll walk to a fresh shoe.' : '') + (part.idx ? ' Some hands are count plays.' : '') + (part.talk ? ' The pit boss will chat with you while the cards keep coming.' : '') + ' The dealer reshuffles after about three quarters of the shoe.</p><button class="btn primary big" data-a="go">Start</button></div></div>');
      await askFor();
    }
    var lastFresh = false;
    for (S.round = 1; S.round <= S.rounds; S.round++) {
      S.flash = '';
      if (S.pos >= CUT) { newShoe(S); S.flash = 'Shuffle. A fresh shoe: the count starts again at ' + signed(S.sys === 'ko' ? KO_IRC : 0) + '.'; await show(S, 1400); S.flash = ''; }
      S.seats.forEach(function (s) { s.cards = []; }); S.dealer.cards = []; S.betNow = null; C.resetSeen('jrS'); S.prevUp = S.lastUp;
      if (S.round >= nextCheck && !lastFresh) { nextCheck = S.round + 3 + C.randInt(3); if (!(await countCheck(S))) break; }
      lastFresh = false;
      if (S.bet) {
        var b = await placeBet(S); if (b === null) break;
        if (b === 'leave') { newShoe(S); lastFresh = true; S.flash = 'You leave and find a fresh shoe. The count starts again at 0.'; await show(S, 1500); continue; }
        S.betNow = b;
      }
      var spot = spotRounds[S.round] ? rnd(PLAYS) : null;
      if (spot) {
        var pv = playCards(spot);
        rig(S, [{ off: 2, v: pv[0] }, { off: 3, v: spot.u }, { off: 6, v: pv[1] }]);
      }
      if (talkRounds[S.round]) setTimeout(function () { if (run && !S.fail) startTalk(S); }, ms * 3);
      // deal: one card each, dealer up, second card each, dealer hole
      for (var i = 0; i < 3; i++) { draw(S, S.seats[i]); await show(S, ms); }
      draw(S, S.dealer); S.lastUp = val(S.dealer.cards[0].c); await show(S, ms);
      for (var i2 = 0; i2 < 3; i2++) { draw(S, S.seats[i2]); await show(S, ms); }
      draw(S, S.dealer, true); await show(S, ms);
      var up = val(S.dealer.cards[0].c), hole = val(S.dealer.cards[1].c), dbj = (up === 1 && hole === 10) || (up === 10 && hole === 1);
      if (spot && spot.ins) { if ((await playSpot(S, spot)) === null) break; spot = null; }
      if (S.talkFail && S.mode !== 'practice') { S.fail = S.talkFail; break; }
      if (dbj) { reveal(S, S.dealer); S.flash = 'Dealer blackjack.'; await show(S, ms * 2); continue; }
      // players act
      for (var p = 0; p < 3; p++) {
        var seat = S.seats[p], v = seat.cards.map(function (x) { return val(x.c); });
        if (hand(v).t === 21) continue;
        var act;
        if (p === 2 && spot) {
          var a = await playSpot(S, spot); if (a === null) { S.stop = true; break; }
          act = a.toLowerCase(); if (act === 'take insurance' || act === 'no insurance') act = 'stand';
          if (act === 'split') { S.flash = 'You split: one more card to each ten.'; draw(S, seat); await show(S, ms); draw(S, seat); await show(S, ms); S.flash = ''; continue; }
        } else act = p === 2 ? autoPlay(S, seat, up) : null;
        if (p !== 2) { var target = 12 + C.randInt(6); while (hand(seat.cards.map(function (x) { return val(x.c); })).t < target) { draw(S, seat); await show(S, ms); } continue; }
        if (act === 'double') { draw(S, seat); await show(S, ms); continue; }
        if (act === 'surrender') { S.flash = 'You surrender half your bet.'; await show(S, ms); S.flash = ''; continue; }
        if (act === 'hit') { draw(S, seat); await show(S, ms); while (autoPlay(S, seat, up) === 'hit') { draw(S, seat); await show(S, ms); } }
      }
      if (S.stop || S.fail) break;
      if (S.talkFail && S.mode !== 'practice') { S.fail = S.talkFail; break; }
      reveal(S, S.dealer); await show(S, ms);
      var live = S.seats.some(function (s) { return hand(s.cards.map(function (x) { return val(x.c); })).t <= 21; });
      if (live) while (hand(S.dealer.cards.map(function (x) { return val(x.c); })).t < 17) { draw(S, S.dealer); await show(S, ms); }
      await wait(Math.max(1000, ms * 1.6)); // let the last cards sit before the dealer sweeps them
      if (S.talkFail && S.mode !== 'practice') { S.fail = S.talkFail; break; }
      if (S.talkFail && S.mode === 'practice') { var tf = S.talkFail; S.talkFail = null; if (await shoeMiss(S, tf)) break; }
    }
    if (run.talkT) clearTimeout(run.talkT); S.talk = null;
    var T = S.sys === 'ko' ? ko : hl;
    var rep = shoeReplay(S, T);
    var score = (S.checks.length ? S.checks.filter(function (x) { return x.ok; }).length + ' of ' + S.checks.length + ' count checks' : '') + (S.betsMade ? ', ' + S.betsRight + ' of ' + S.betsMade + ' bets' : '') + (S.playsMade ? ', ' + S.playsRight + ' of ' + S.playsMade + ' count plays' : '') + ' right';
    adapt(part, !S.fail && S.checks.every(function (x) { return x.ok; }) && S.betsRight === S.betsMade && S.playsRight === S.playsMade);
    if (S.mode === 'practice') {
      practiced();
      stage(runHead() + '<div class="cr-panel"><h2>Practice done</h2><p>' + score.replace(/^, /, '') + '. Next pace: ' + (paceOf(part) / 1000).toFixed(2) + ' s a card.</p><div class="cr-actions"><button class="btn primary" data-a="again">Play again</button></div>' + rep + '</div>');
      await askFor(); return EX.shoe(part);
    }
    if (S.fail) return { ok: false, detail: 'Round ' + S.round + ' of ' + S.rounds + '. ' + S.fail + ' Before that: ' + score.replace(/^, /, '') + '.', replay: rep };
    return { ok: true, detail: S.rounds + ' rounds: ' + score.replace(/^, /, '') + '.' };
  };

  // Shoe replay: running count after every card, rounds separated, the slip window marked.
  function shoeReplay(S, T) {
    var bad = S.badCheck != null ? S.checks[S.badCheck] : null, prevOk = -1;
    if (bad) { for (var i = S.badCheck - 1; i >= 0; i--) if (S.checks[i].ok) { prevOk = S.checks[i].at; break; } }
    var shown = S.log.slice(-140), off = S.log.length - shown.length, lastR = null;
    var cells = shown.map(function (x, k) {
      var idx = k + off, inWin = bad && idx > prevOk && idx <= bad.at, sep = x.r !== lastR ? '<span class="jr-rsep">R' + x.r + '</span>' : ''; lastR = x.r;
      var chk = S.checks.filter(function (q) { return q.at === idx; })[0];
      return sep + '<div class="cr-rv' + (inWin ? ' jr-win' : '') + '">' + C.cardHtml(x.c, { cls: 'sm' }) + '<small>' + signed(x.rc) + '</small>' + (chk ? '<em class="' + (chk.ok ? 'ok' : 'miss') + '">' + (chk.ok ? 'checked' : 'you: ' + signed(chk.got)) + '</em>' : '') + '</div>';
    }).join('');
    var hint = bad ? '<p class="cr-tip">You were off by ' + signed(bad.got - bad.truth) + '. The slip is somewhere in the highlighted cards, after your last correct check. ' + offHint(bad.got - bad.truth) + '</p>' : '';
    return '<details class="cr-replay"' + (bad ? ' open' : '') + '><summary>Shoe replay: the count after every card</summary>' + hint + '<div class="cr-rvs">' + cells + '</div>' + (off ? '<p class="cr-tip">Showing the last ' + shown.length + ' cards.</p>' : '') + '</details>';
  }
  function offHint(d) {
    if (d === 1 || d === 2) return 'Too high: a common slip is counting a 7, 8 or 9 as a low card, or missing a ten-value card.';
    if (d === -1 || d === -2) return 'Too low: a common slip is missing a small card, often in another player\'s hand or the dealer\'s hits.';
    return 'A big miss usually means a whole hand went uncounted. Watch the other players and the dealer\'s hole card.';
  }
  function replayHtml(seq, T, startRc, checks) {
    var rc = startRc;
    var bad = checks.filter(function (x) { return !x.ok; })[0];
    return '<details class="cr-replay"' + (bad ? ' open' : '') + '><summary>Replay: the count after every card</summary>' + (bad ? '<p class="cr-tip">You were off by ' + signed(bad.got - bad.truth) + '. ' + offHint(bad.got - bad.truth) + '</p>' : '') +
      '<div class="cr-rvs">' + seq.map(function (c) { rc += T(c); return '<div class="cr-rv">' + C.cardHtml(c, { cls: 'sm' }) + '<small>' + signed(rc) + '</small></div>'; }).join('') + '</div></details>';
  }

  // Scouting: game selection and bankroll.
  var TABLES = {
    good: ['6 decks, dealer stands on soft 17, double after split, surrender. The dealer cuts off about one deck.', '6 decks, dealer stands on soft 17, double after split. The dealer deals 5 of 6 decks.', '2 decks, dealer stands on soft 17, double after split. The dealer deals about 75% before shuffling.'],
    bad: [['6 decks, blackjack pays 6:5, dealer stands on soft 17. Deep cut.', '6:5 blackjack costs about 1.4%. No count beats it.'],
      ['A continuous shuffling machine: cards go back in after every hand.', 'With a continuous shuffler the count never builds, so counting is worthless.'],
      ['8 decks, dealer hits soft 17, no surrender. The dealer cuts off 3 decks.', 'Dealing only 5 of 8 decks with poor rules leaves almost no edge to find.'],
      ['6 decks, dealer hits soft 17, no surrender. The dealer cuts off 2 decks.', 'Cutting off a third of the shoe with poor rules makes the edge tiny.'],
      ['Online blackjack, the deck reshuffled every hand.', 'Online games reshuffle every hand, so there\'s nothing to count.']],
  };
  var SCOUT_Q = [
    function () { var good = rnd(TABLES.good), bads = C.shuffle(TABLES.bad.slice()).slice(0, 3); var opts = C.shuffle([[good, 1]].concat(bads.map(function (b) { return [b[0], 0, b[1]]; }))); return { q: 'Which table should a counter sit at?', opts: opts.map(function (o) { return o[0]; }), right: opts.findIndex(function (o) { return o[1]; }), why: 'Good rules and a deep deal are what make a count worth keeping.' }; },
    function () { var o = ['About $2,000', 'About $5,000', 'About $20,000', 'About $100,000']; return { q: 'You\'ll bet $25 units with a 1-to-12 spread. About how much bankroll keeps your chance of going broke near 5%?', opts: o, right: 2, why: 'Counters need roughly 600 to 1,100 units. At $25 a unit, that\'s about $15,000 to $27,000.' }; },
    function () { var o = ['The dealer deals 5 of 6 decks', 'The dealer deals 4 of 6 decks']; return { q: 'Same rules, two tables. Which one is worth more than twice as much to a counter?', opts: o, right: 0, why: 'Deeper deals mean more hands at high counts. Going from 4 to 5 of 6 decks more than doubles the edge.' }; },
    function () { var o = ['Almost nothing. Swings are about 20 times the hourly win.', 'Your counting must be off.', 'The casino is cheating.']; return { q: 'You counted perfectly for 10 hours and you\'re down $2,000. What does that tell you?', opts: o, right: 0, why: 'One hour\'s swing is about 20 times the expected win. Even perfect counters lose plenty of sessions.' }; },
    function () { var o = ['6:5 blackjack', 'Dealer hits soft 17']; return { q: 'Which rule hurts a counter more?', opts: o, right: 0, why: '6:5 costs about 1.4%. Hitting soft 17 costs about 0.2%.' }; },
    function () { var o = ['Flat bet, or leave and come back another day', 'Raise your bets to win it back faster', 'Argue that counting is legal']; return { q: 'The pit boss tells you that you can play, but only flat bets. What do you do?', opts: o, right: 0, why: 'Without a bet spread, the count earns almost nothing. Stay polite and play elsewhere.' }; },
    function () { var o = ['Yes. It\'s mental skill, not cheating.', 'No. It\'s a crime.']; return { q: 'In the US, is counting cards in your head legal?', opts: o, right: 0, why: 'Counting in your head is legal. Casinos can still refuse your action, and any device at the table is illegal.' }; },
  ];
  EX.scout = async function (part) {
    var order = C.shuffle(SCOUT_Q.slice(1)).slice(0, part.n - 1); order.unshift(SCOUT_Q[0]);
    if (part.n >= 6) order[order.length - 1] = SCOUT_Q[0];
    for (var k = 0; k < part.n; k++) {
      var q = order[k % order.length]();
      stage(runHead() + '<div class="cr-panel"><small class="cr-n">Question ' + (k + 1) + ' of ' + part.n + '</small><h2>' + q.q + '</h2><div class="jr-opts">' + q.opts.map(function (o, i) { return '<button class="btn" data-a="' + i + '">' + o + '</button>'; }).join('') + '</div></div>');
      var ans = +(await askFor()), ok = ans === q.right;
      if (run.mode === 'practice') {
        practiced();
        stage(runHead() + '<div class="cr-panel"><h2>' + q.q + '</h2><p class="cr-line ' + (ok ? 'ok' : 'miss') + '"><b>' + q.opts[q.right] + '</b> ' + (ok ? 'Right. ' : '') + q.why + '</p><div class="cr-actions"><button class="btn primary" data-a="next">Next</button></div></div>');
        await askFor(); if (k === part.n - 1) { order = C.shuffle(SCOUT_Q.slice()); k = -1; } continue;
      }
      if (!ok) return { ok: false, detail: k + ' of ' + part.n + ' right. ' + q.q + ' <b>' + q.opts[q.right] + '</b> ' + q.why };
    }
    return { ok: true, detail: 'All ' + part.n + ' scouting questions right.' };
  };

  // ---------- 1,000 shoes ----------
  var sim = { spread: 12, leave: true, indexes: true, pen: 0.75, unit: 25, res: null, running: false };
  function simHtml() {
    var r = sim.res;
    var opt = function (key, label, list) { return '<div class="cr-seg"><span>' + label + '</span><div>' + list.map(function (o) { return '<button data-sim="' + key + '" data-v="' + o[1] + '" class="' + (String(sim[key]) === String(o[1]) ? 'on' : '') + '">' + o[0] + '</button>'; }).join('') + '</div></div>'; };
    var h = '<div class="jr-crumb"><button class="link" data-page="map">All chapters</button></div><header class="jr-chead"><h1>1,000 shoes</h1><p class="jr-skill">A counter and a flat bettor sit at the same table and see the same cards. The counter bets with the count; the flat bettor bets one unit every hand with perfect basic strategy.</p></header>' +
      '<div class="cr-panel">' + opt('spread', 'Bet spread', [['1 to 8', 8], ['1 to 12', 12]]) + opt('leave', 'At −1 or lower', [['Keep playing', false], ['Leave', true]]) + opt('indexes', 'Count plays', [['Off', false], ['On', true]]) + opt('pen', 'Dealt before shuffle', [['4 of 6 decks', 0.67], ['4.5 of 6', 0.75], ['5 of 6', 0.83]]) + opt('unit', 'Unit', [['$10', 10], ['$25', 25], ['$100', 100]]) +
      '<div class="cr-actions"><button class="btn primary big" id="jrSimGo"' + (sim.running ? ' disabled' : '') + '>' + (sim.running ? 'Dealing…' : r ? 'Run another 1,000 shoes' : 'Deal 1,000 shoes') + '</button><span class="cr-n" id="jrSimProg"></span></div></div>';
    if (r) h += simResultHtml(r);
    else h += '<p class="cr-tip">About 40,000 hands, roughly 400 hours at a busy table. Every shoe is shuffled fresh, and every hand is played out in full.</p>';
    return h;
  }
  function simResultHtml(r) {
    var a = ShoeSim.summarize(r.counter), b = ShoeSim.summarize(r.flat), u = sim.unit;
    var tile = function (lbl, v, sub) { return '<div class="stat-tile"><span>' + lbl + '</span><b>' + v + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; };
    return '<div class="cr-panel"><h2>What happened</h2>' + simChart(r) +
      '<div class="jr-simcols"><div><h3><i class="jr-key c"></i>Counter</h3><div class="stat-grid">' + tile('Result', money(Math.round(a.net * u), { plus: true })) + tile('Edge', pct(a.edge, 2), 'per dollar bet') + tile('Shoes lost', Math.round(a.losingShoes * 100) + '%') + tile('Worst drop', money(-Math.round(a.drawdown * u))) + '</div></div>' +
      '<div><h3><i class="jr-key f"></i>Flat bettor</h3><div class="stat-grid">' + tile('Result', money(Math.round(b.net * u), { plus: true })) + tile('Edge', pct(b.edge, 2), 'per dollar bet') + tile('Shoes lost', Math.round(b.losingShoes * 100) + '%') + tile('Worst drop', money(-Math.round(b.drawdown * u))) + '</div></div></div>' +
      '<p>The counter played ' + a.hands.toLocaleString() + ' hands with an average bet of ' + money(Math.round(a.avgBet * u)) + '.' + (sim.leave ? ' The flat bettor played ' + b.hands.toLocaleString() + ', because the counter gets up whenever the count turns bad.' : '') + ' ' + (a.net > b.net ? 'This run, counting paid.' : 'This run, the counter still trailed. That happens: luck over 1,000 shoes can swamp an edge this size.') + ' Run it a few times and watch how different the lines look.</p>' +
      '<p class="cr-tip">The long run, from Edge Up\'s simulation of millions of hands at these rules: flat basic strategy loses about 0.4% to 0.5%. Counting with a 1-to-8 spread wins about 0.4%; with a 1-to-12 spread and leaving at −1, about 1.1%; add count plays and 5 of 6 decks dealt, about 1.5%. These are per dollar bet.</p></div>';
  }
  function simChart(r) {
    var W = 720, H = 240, pad = { l: 64, r: 16, t: 14, b: 28 }, u = sim.unit;
    var ca = [0], fa = [0]; r.counter.shoes.forEach(function (x) { ca.push(Math.round(ca[ca.length - 1] + x * u)); }); r.flat.shoes.forEach(function (x) { fa.push(Math.round(fa[fa.length - 1] + x * u)); });
    var all = ca.concat(fa), lo = Math.min.apply(null, all), hi = Math.max.apply(null, all); if (hi === lo) hi = lo + 1;
    var span = hi - lo, step = Math.pow(10, Math.floor(Math.log10(span / 4))); [1, 2, 5, 10].some(function (m) { if (span / (step * m) <= 5) { step *= m; return true; } });
    lo = Math.floor(lo / step) * step; hi = Math.ceil(hi / step) * step;
    var x = function (i) { return pad.l + i / (ca.length - 1) * (W - pad.l - pad.r); }, y = function (v) { return pad.t + (hi - v) / (hi - lo) * (H - pad.t - pad.b); };
    var path = function (arr) { var s = ''; for (var i = 0; i < arr.length; i += 2) s += (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(arr[i]).toFixed(1); return s + 'L' + x(arr.length - 1).toFixed(1) + ' ' + y(arr[arr.length - 1]).toFixed(1); };
    var grid = ''; for (var g = lo; g <= hi + 1e-9; g += step) grid += '<line x1="' + pad.l + '" x2="' + (W - pad.r) + '" y1="' + y(g) + '" y2="' + y(g) + '" class="' + (Math.abs(g) < 1e-9 ? 'jr-g0' : 'jr-g') + '"/><text x="' + (pad.l - 8) + '" y="' + (y(g) + 4) + '" class="jr-gt" text-anchor="end">' + money(g) + '</text>';
    var xt = [0, 250, 500, 750, 1000].map(function (s) { return '<text x="' + x(s) + '" y="' + (H - 8) + '" class="jr-gt" text-anchor="' + (s === 1000 ? 'end' : s ? 'middle' : 'start') + '">' + (s ? s.toLocaleString() + ' shoes' : '0') + '</text>'; }).join('');
    var last = ca.length - 1;
    return '<div class="jr-chart" id="jrChart" data-n="' + last + '"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Running result over 1,000 shoes: counter ' + money(ca[last]) + ', flat bettor ' + money(fa[last]) + '">' + grid + xt +
      '<path d="' + path(fa) + '" class="jr-lf"/><path d="' + path(ca) + '" class="jr-lc"/><line id="jrCross" class="jr-cross" y1="' + pad.t + '" y2="' + (H - pad.b) + '" x1="-10" x2="-10"/></svg>' +
      '<div class="jr-legend"><span><i class="jr-key c"></i>Counter ' + money(ca[last], { plus: true }) + '</span><span><i class="jr-key f"></i>Flat bettor ' + money(fa[last], { plus: true }) + '</span></div><div class="jr-tip" id="jrTip" hidden></div></div>' +
      '<script type="application/json" id="jrChartData">' + JSON.stringify({ c: ca, f: fa, l: pad.l, r: pad.r, W: W }) + '</script>';
  }
  function wireChart() {
    var box = $('jrChart'), dataEl = $('jrChartData'); if (!box || !dataEl) return;
    var d = JSON.parse(dataEl.textContent), svg = box.querySelector('svg'), cross = $('jrCross'), tip = $('jrTip');
    function move(e) {
      var rect = svg.getBoundingClientRect(), px = (e.clientX - rect.left) / rect.width * d.W;
      var i = Math.round((px - d.l) / (d.W - d.l - d.r) * (d.c.length - 1)); if (i < 0 || i >= d.c.length) { leave(); return; }
      var xx = d.l + i / (d.c.length - 1) * (d.W - d.l - d.r);
      cross.setAttribute('x1', xx); cross.setAttribute('x2', xx);
      tip.hidden = false; tip.innerHTML = '<b>After ' + i + ' shoe' + (i === 1 ? '' : 's') + '</b><span><i class="jr-key c"></i>Counter ' + money(d.c[i], { plus: true }) + '</span><span><i class="jr-key f"></i>Flat ' + money(d.f[i], { plus: true }) + '</span>';
      var left = (xx / d.W) * rect.width; tip.style.left = Math.min(rect.width - 170, Math.max(0, left + 12)) + 'px';
    }
    function leave() { cross.setAttribute('x1', -10); cross.setAttribute('x2', -10); tip.hidden = true; }
    svg.addEventListener('pointermove', move); svg.addEventListener('pointerleave', leave);
  }
  function runSim() {
    if (sim.running) return; sim.running = true; render();
    var res = { counter: { net: 0, wagered: 0, hands: 0, shoes: [] }, flat: { net: 0, wagered: 0, hands: 0, shoes: [] } }, done = 0;
    function chunk() {
      if (!visible || view.page !== 'sim') { sim.running = false; return; }
      var r = ShoeSim.run({ shoes: 50, pen: sim.pen, spread: sim.spread, leave: sim.leave, indexes: sim.indexes, rand: C.random });
      ['counter', 'flat'].forEach(function (k) { res[k].net += r[k].net; res[k].wagered += r[k].wagered; res[k].hands += r[k].hands; res[k].shoes = res[k].shoes.concat(r[k].shoes); });
      done += 50; var pg = $('jrSimProg'); if (pg) pg.textContent = done + ' of 1,000 shoes';
      if (done < 1000) setTimeout(chunk, 0);
      else { sim.res = res; sim.running = false; P.sims++; save(); render(); }
    }
    setTimeout(chunk, 30);
  }

  // ---------- reality check ----------
  function realityHtml() {
    return '<div class="jr-crumb"><button class="link" data-page="map">All chapters</button></div><header class="jr-chead"><h1>Reality check</h1><p class="jr-skill">What card counting is really like, in numbers.</p></header>' +
      '<div class="cr-panel"><h2>The edge is small</h2><p>A good counter in a good 6-deck game wins about 0.5% to 1.5% of what they bet. That\'s about 1 to 2.5 units per 100 hands: roughly $10 to $40 an hour at $10 to $25 units.</p>' +
      '<h2>The swings are huge</h2><p>One hour\'s swing is about 20 times one hour\'s expected win. Even a perfect counter wins only about 56% of 500-hand sessions. It can take hundreds of hours before skill clearly shows through the luck. Try the <button class="link" data-page="sim">1,000 shoes simulation</button> and see.</p>' +
      '<h2>You need a real bankroll</h2><p>To keep the chance of going broke near 5%, counters keep roughly 600 to 1,100 betting units. At $25 a unit that\'s $15,000 to $27,000 set aside just for blackjack.</p>' +
      '<h2>Casinos fight back</h2><p>Counting in your head is legal in the US. But casinos can ask you to flat bet, shuffle early, or stop dealing to you. Many games now pay 6:5, use continuous shufflers or cut off deep, and counting can\'t beat those.</p>' +
      '<h2>What doesn\'t work</h2><ul class="cr-list"><li>Online blackjack reshuffles every hand.</li><li>Continuous shuffling machines.</li><li>6:5 blackjack.</li><li>Any device at the table: it\'s illegal.</li></ul>' +
      '<p class="cr-tip">Edge Up is play money and for learning only. You must be of legal gambling age to play at a casino. If gambling stops being fun, call or text 1-800-GAMBLER.</p></div>';
  }

  // ---------- wiring ----------
  function wire() {
    var r = room();
    r.querySelectorAll('[data-ch]').forEach(function (b) { b.onclick = function () { var i = +b.dataset.ch; if (locked(i) && P.refresh !== i) { C.toast('Clear ' + CH[P.at].venue.toLowerCase() + ' first.', '', 2200); return; } view.page = 'chapter'; view.ch = i; render(); window.scrollTo(0, 0); }; });
    r.querySelectorAll('[data-page]').forEach(function (b) { b.onclick = function () { view.page = b.dataset.page; render(); window.scrollTo(0, 0); }; });
    r.querySelectorAll('[data-practice]').forEach(function (b) { b.onclick = function () { start(view.ch, 'practice', +b.dataset.practice); }; });
    r.querySelectorAll('[data-go]').forEach(function (b) { b.onclick = function () { start(view.ch, b.dataset.go); }; });
    r.querySelectorAll('[data-sim]').forEach(function (b) { b.onclick = function () { var v = b.dataset.v; sim[b.dataset.sim] = v === 'true' ? true : v === 'false' ? false : +v; if (b.dataset.sim !== 'unit') sim.res = null; render(); }; });
    var g = $('jrSimGo'); if (g) g.onclick = runSim;
    var st = $('jrStats'); if (st) st.onclick = function () { if (root.Lobby && root.Lobby.openStats) root.Lobby.openStats('journey'); };
    wireChart();
  }
  document.addEventListener('keydown', function (e) {
    if (!visible || !run || $('modal').open) return;
    var t1 = room().querySelector('.jr-tagbtns');
    if (t1 && ['1', '2', '3'].indexOf(e.key) >= 0) { e.preventDefault(); if (run.resolve) run.resolve(e.key === '1' ? '1' : e.key === '2' ? '0' : '-1'); return; }
    var o = room().querySelector('.cr-stepper output'); if (!o) return;
    if (e.key === 'ArrowUp' || e.key === '+' || e.key === '=') { e.preventDefault(); o.dataset.v = +(o.dataset.v || 0) + 1; o.textContent = signed(+o.dataset.v); }
    else if (e.key === 'ArrowDown' || e.key === '-') { e.preventDefault(); o.dataset.v = +(o.dataset.v || 0) - 1; o.textContent = signed(+o.dataset.v); }
    else if (e.key === 'Enter') { var b = room().querySelector('.cr-stepper ~ .btn.primary, .cr-stepper ~ .cr-actions .btn.primary'); if (b) { e.preventDefault(); b.click(); } }
  });

  // ---------- stats ----------
  function statsHtml() {
    var p = function (a) { return a[0] ? Math.round(100 * a[1] / a[0]) + '%' : '–'; };
    var tries = 0, passes = 0; Object.keys(P.attempts).forEach(function (k) { P.attempts[k].forEach(function (a) { if (a.mode !== 'practice') { tries++; if (a.ok) passes++; } }); });
    var rows = CH.map(function (c, i) {
      var at = (P.attempts[i] || []), ok = at.filter(function (a) { return a.ok; }).length, s = status(i)[1];
      return '<tr><td>' + i + '. ' + c.venue + '</td><td>' + s + '</td><td>' + (at.length ? ok + ' of ' + at.length : '–') + '</td></tr>';
    }).join('');
    return '<div class="stat-grid"><div class="stat-tile"><span>Chapters cleared</span><b>' + cleared() + ' of ' + CH.length + '</b></div><div class="stat-tile"><span>Your edge</span><b>' + pct(proven()) + '</b></div>' +
      '<div class="stat-tile"><span>Checkouts passed</span><b>' + passes + ' of ' + tries + '</b></div><div class="stat-tile"><span>Sent back</span><b>' + P.demotions + '</b></div></div>' +
      '<h3>In the shoe</h3><table class="stat-table"><tbody><tr><td>Count checks right</td><td>' + p(P.checks) + ' <small>(' + P.checks[0] + ')</small></td></tr><tr><td>Bets on the ramp</td><td>' + p(P.bets) + ' <small>(' + P.bets[0] + ')</small></td></tr>' +
      '<tr><td>Count plays right</td><td>' + p(P.plays) + ' <small>(' + P.plays[0] + ')</small></td></tr><tr><td>Pit boss answered</td><td>' + p(P.talk) + ' <small>(' + P.talk[0] + ')</small></td></tr>' +
      '<tr><td>Fastest clean deck</td><td>' + (P.deckBest ? P.deckBest.toFixed(1) + ' s' : '–') + '</td></tr><tr><td>Pro badge (10 decks at 20 s)</td><td>' + (P.pro ? 'Earned' : 'Best streak ' + P.proBest + ' of 10') + '</td></tr>' +
      '<tr><td>Practice reps</td><td>' + P.practiced + '</td></tr><tr><td>Time in checkouts</td><td>' + Math.round(P.timeMs / 60000) + ' min</td></tr><tr><td>1,000-shoe runs</td><td>' + P.sims + '</td></tr></tbody></table>' +
      '<h3>By chapter</h3><table class="stat-table"><thead><tr><th>Chapter</th><th>Status</th><th>Checkouts passed</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p><a class="link" href="#journey" id="statsToJourney">Open story mode</a></p>';
  }
  // Small lobby card.
  function lobbyCard() {
    var c = CH[P.at], done = cleared() === CH.length;
    return '<a class="jr-strip" href="#journey"><div><span class="jr-strip-kicker">Card counting story mode</span><h2>From the kitchen table to the Strip</h2><p>' + (P.started ? (done ? 'Every chapter cleared. Keep your skills sharp with reviews.' : 'Chapter ' + P.at + ': ' + c.venue + '. ' + c.skill + '.') : 'Nine chapters, strict checkouts, and a retired counter named Ruth. Card counting is hard. Prove it one venue at a time.') + '</p></div>' +
      meterHtml(false) + '<span class="btn primary">' + (P.started ? 'Continue' : 'Start the story') + '</span></a>';
  }

  C.register('journey', {
    enter: function () { visible = true; document.body.classList.add('in-count'); if (view.page === 'run' && !run) view.page = 'map'; render(); },
    leave: function () { visible = false; document.body.classList.remove('in-count'); clearInterval(tickTimer); if (run && run.mode !== 'practice' && !run.over) finish(false, 'Left the table partway through.', '', true); abortRun(); if (view.page === 'run') view.page = 'chapter'; },
    canLeave: function () { return true; },
  });
  root.Journey = { statsHtml: statsHtml, lobbyCard: lobbyCard, PLAYS: PLAYS, CH: CH };
  if (location.hostname === 'localhost') root.Journey._dbg = dbg; // test hook, local only
})(this);
