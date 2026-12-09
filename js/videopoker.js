/*
 * Video poker: Jacks or Better. Bet 1 to 5 coins, deal five, hold any of them, draw once.
 * The coach is exact: every hold is scored against every possible draw (vp-engine.js).
 * Returns with perfect play are computed over all 2,598,960 deals by tools/vp-math.js.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$, money = C.money, wallet = C.wallet, E = root.VPE;

  // Return with perfect play: [1 to 4 coins (royal pays 250 each), 5 coins (royal pays 4,000)]. From tools/vp-data.json.
  var RET = { '9/6': [0.983735, 0.995439], '8/5': [0.960635, 0.972984], '7/5': [0.949117, 0.961472], '6/5': [0.937600, 0.949961] };
  var DEALT_PAY = 0.206275; // chance the first five cards already pay (jacks or better or more)
  var DENOMS = [1, 5, 25];
  var KIND = {
    royal5: 'Royal flush', sf5: 'Straight flush', quads: 'Four of a kind', fullhouse: 'Full house', flush5: 'Flush', straight5: 'Straight', trips: 'Three of a kind',
    twopair: 'Two pair', highpair: 'High pair (jacks or better)', lowpair: 'Low pair (2s to 10s)', r4: '4 to a royal flush', sf4: '4 to a straight flush', r3: '3 to a royal flush',
    f4: '4 to a flush', os4: '4 to an open-ended straight', is4: '4 to an inside straight', sf3: '3 to a straight flush', r2: '2 suited high cards', hh2: '2 unsuited high cards', hh3: '3 unsuited high cards',
    rt: 'Suited 10 with a J, Q or K', h1: 'One high card', none: 'Draw five new cards', other: 'Something else',
  };
  // The simple strategy, best first (matches tools/vp-math.js).
  var SIMPLE = [
    ['Royal flush, straight flush, four of a kind', 'Keep them.'], ['4 to a royal flush', 'Even breaking up a flush or straight.'], ['Full house, flush, straight, three of a kind', 'Keep the made hand.'],
    ['4 to a straight flush', ''], ['Two pair', 'Draw one card.'], ['High pair (jacks or better)', 'It already pays.'], ['3 to a royal flush', 'Beats 4 to a flush or a low pair.'],
    ['4 to a flush', ''], ['Low pair (2s to 10s)', 'Beats 4 to a straight and lone high cards.'], ['4 to an open-ended straight', 'Like 5-6-7-8. Not inside straights.'],
    ['2 suited high cards', 'Like the queen and jack of hearts.'], ['3 to a straight flush', ''], ['2 unsuited high cards', 'With three, keep the two lowest.'],
    ['Suited 10 with a J, Q or K', ''], ['One high card', ''], ['Nothing', 'Draw five new cards.'],
  ];

  // ---------- state ----------
  var phase = 'bet', table = C.load('vpTable', '9/6'), coins = 5, denom = 1, hand = [], held = [false, false, false, false, false];
  var deck = [], result = null, analysis = null, visible = false, roundWager = 0, dealtHand = null;
  if (!E.TABLES[table]) table = '9/6';
  function bet() { return coins * denom; }
  function pays() { return E.paysFor(table, coins); }
  function ret() { return RET[table][coins >= 5 ? 1 : 0]; }
  function mask() { var m = 0; held.forEach(function (h, i) { if (h) m |= 1 << i; }); return m; }

  async function deal() {
    if (phase !== 'bet') return;
    if (bet() > wallet.balance + 1e-9) { C.toast('Not enough chips for ' + money(bet()) + '. Bet fewer coins or a smaller coin.', 'bad', 2600); return; }
    wallet.take(bet()); roundWager = bet();
    deck = []; for (var i = 0; i < 52; i++) deck.push(i); C.shuffle(deck);
    hand = deck.splice(0, 5); held = [false, false, false, false, false]; result = null; analysis = null;
    dealtHand = hand.slice();
    C.resetSeen('vp'); C.hideToast();
    phase = 'dealing'; render();
    C.tally('videopoker', 'hands');
    if (E.cat5(hand[0], hand[1], hand[2], hand[3], hand[4]) >= 1) C.tally('videopoker', 'dealtPay');
    await C.sleep(260);
    analysis = E.analyze(hand, table, coins);
    phase = 'hold'; render();
  }
  function toggle(i) {
    if (phase !== 'hold') return;
    held[i] = !held[i]; render();
  }
  async function draw() {
    if (phase !== 'hold' || $('modal').open) return;
    var m = mask(), best = analysis[0], mine = E.evOf(analysis, m);
    var correct = mine.ev >= best.ev - 1e-9, cost = Math.max(0, best.ev - mine.ev) * bet();
    C.recordDecision('videopoker', correct, cost);
    if (!correct) C.addMistake('videopoker', dealtHand.slice().sort(function (a, b) { return a - b; }).join('.') + '|' + table, { kind: 'hold', hand: dealtHand.slice(), table: table, coins: coins, denom: denom }, m, best.mask);
    phase = 'drawing'; render();
    if (C.feedback()) {
      if (correct) { if (C.teach()) C.toast('Right hold.', 'good', 1200); }
      else if (C.prefs.autoExplain) await C.openModal(whyHtml(dealtHand, m, table, coins, denom), '<label class="check"><input type="checkbox" id="autoExplainBoxVp" checked> Explain automatically when I make a mistake</label>');
      else { C.toast('Not the best hold. <button class="btn small" id="toastWhy">Why?</button>', 'bad', 6000); var h = dealtHand.slice(), t = table, c = coins, dn = denom; $('toastWhy').onclick = function () { C.openModal(whyHtml(h, m, t, c, dn)); }; }
    }
    for (var i = 0; i < 5; i++) if (!held[i]) { hand[i] = deck.shift(); C.resetSeen('vpC' + i); render(); await C.sleep(110); }
    settle();
  }
  function settle() {
    var cat = E.cat5(hand[0], hand[1], hand[2], hand[3], hand[4]), win = pays()[cat] * coins * denom;
    if (win) wallet.give(win);
    var net = win - roundWager;
    C.recordRound('videopoker', { wagered: roundWager, net: net, edge: 1 - ret() });
    result = { cat: cat, win: win, net: net, bet: roundWager };
    phase = 'bet'; roundWager = 0; render();
    C.checkBroke(denom);
  }

  // ---------- explanations ----------
  function holdRow(h, b, cls, tagTxt) {
    var pay = 0; for (var i = 1; i < 10; i++) if (b.pays[i]) pay += h.p[i];
    return '<tr class="' + (cls || '') + '"><td>' + h.label + (tagTxt ? ' <span class="tag">' + tagTxt + '</span>' : '') + '</td><td>' + C.pct(pay) + '</td><td>' + money(C.round2(h.ev * b.bet)) + '</td></tr>';
  }
  function holdsTable(list, b, mine) {
    var seen = {}, rows = list.filter(function (h) { return h === mine || (!seen[h.label] && (seen[h.label] = 1)); }).slice(0, 4);
    if (mine && rows.indexOf(mine) < 0) rows.push(mine);
    return '<table class="moves"><thead><tr><th>Hold</th><th>Ends in a win</th><th>Average back on ' + money(b.bet) + '</th></tr></thead><tbody>' +
      rows.map(function (h, i) { return holdRow(h, b, i === 0 ? 'best' : h === mine ? 'mine' : '', i === 0 ? 'Best' : h === mine ? 'Yours' : ''); }).join('') + '</tbody></table>';
  }
  function rankOf(kind) {
    var map = { royal5: 0, sf5: 0, quads: 0, r4: 1, fullhouse: 2, flush5: 2, straight5: 2, trips: 2, sf4: 3, twopair: 4, highpair: 5, r3: 6, f4: 7, lowpair: 8, os4: 9, r2: 10, sf3: 11, hh2: 12, hh3: 12, rt: 13, h1: 14, none: 15 };
    return map[kind] === undefined ? null : map[kind];
  }
  function tip(best, mine) {
    var kb = E.kind(best.held), km = E.kind(mine.held), rb = rankOf(kb), rm = rankOf(km);
    if (kb === km) return 'Both are ' + KIND[kb].toLowerCase() + ', but these cards draw better. Cards that could also make a straight or flush, or fewer high cards of other suits thrown away, tip it.';
    if (rb !== null && rm !== null && rb < rm) return '<b>' + KIND[kb] + '</b> sits above <b>' + KIND[km].toLowerCase() + '</b> on the strategy list.';
    if (rm === null) return 'Holding extra cards that can\'t help (a kicker, or a card of another suit) only takes away draws. Keep just the cards that work together.';
    return 'This is one of the close spots where the exact math overrules the simple list.';
  }
  function ruleFor(best, mine) {
    var kb = E.kind(best.held), km = E.kind(mine.held), rb = rankOf(kb), rm = rankOf(km);
    if (kb !== km && rb !== null && rm !== null && rb < rm) return KIND[kb] + ' beats ' + KIND[km].toLowerCase() + '.';
    if (kb === km) return 'Same kind of hold: keep the cards that could also make a straight or flush.';
    if (rm === null) return 'Keep only cards that work together. Never hold a kicker.';
    return 'Close spot: the exact math beats the simple list here.';
  }
  function holdPic(rows, b) {
    var max = Math.max(b.bet, rows.reduce(function (m, r) { return Math.max(m, r.h.ev * b.bet); }, 0));
    return C.picRows(rows.map(function (r) { return { name: r.name, best: r.best, frac: r.h.ev * b.bet / max, cls: r.best ? 'w' : 'g', text: money(C.round2(r.h.ev * b.bet)) + ' back' }; }), 'Average paid back on your ' + money(b.bet) + ' bet');
  }
  function whyHtml(h, m, t, c, dn) {
    var list = E.analyze(h, t, c), best = list[0], mine = E.evOf(list, m), b = { bet: c * (dn || 1), pays: E.paysFor(t, c) };
    var gap = (best.ev - mine.ev) * b.bet;
    return '<h2 class="bad-h">' + best.label + ' beats ' + (m ? lowerFirst(mine.label) : 'drawing five') + '</h2>' +
      '<div class="vp-mini">' + h.map(function (x, i) { return '<div class="vp-mini-c' + (best.mask & (1 << i) ? ' on' : '') + '">' + C.cardHtml(x, { cls: 'sm' }) + '<small>' + (best.mask & (1 << i) ? 'Hold' : '') + '</small></div>'; }).join('') + '</div>' +
      holdPic([{ name: m ? 'Yours' : 'Draw five', h: mine }, { name: 'Best', h: best, best: true }], b) +
      C.costPill('Costs ' + money(C.round2(gap)) + ' a hand', gap < 0.05) + C.ruleBox(ruleFor(best, mine));
  }
  function lowerFirst(x) { return x.charAt(0).toLowerCase() + x.slice(1); }
  function strategyHtml() {
    return '<h2>Jacks or Better strategy</h2><p>Look at your five cards and hold the first thing on this list you have. It\'s within a few hundredths of a percent of perfect play on a 9/6 machine.</p>' +
      '<table class="stat-table vp-strat"><tbody>' + SIMPLE.map(function (s, i) { return '<tr><td>' + (i + 1) + '</td><td><b>' + s[0] + '</b>' + (s[1] ? '<br><small>' + s[1] + '</small>' : '') + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<p class="legend">High cards are jacks, queens, kings and aces. Never hold a kicker next to a pair, and never hold a lone 10 or lower.</p>' +
      '<p><a class="link" href="playbook/videopoker/strategy.html">Every line, with the exact numbers</a></p>';
  }
  function paysHtml() {
    var rows = Object.keys(E.TABLES).map(function (k) { var T = E.TABLES[k]; return '<tr' + (k === table ? ' class="on"' : '') + '><td>' + T.name + '</td><td>' + T.pays[6] + ' / ' + T.pays[5] + '</td><td>' + (RET[k][1] * 100).toFixed(2) + '%</td><td>' + ((1 - RET[k][1]) * 100).toFixed(2) + '%</td></tr>'; }).join('');
    return '<h2>Pick the machine, not the luck</h2><p>Every Jacks or Better machine looks the same. The only difference is what the full house and flush pay, printed on the glass. That one line moves the house edge more than anything you do.</p>' +
      '<table class="stat-table"><thead><tr><th>Machine</th><th>Full house / flush</th><th>Returns</th><th>House edge</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<p class="legend">With perfect play and 5 coins bet. With fewer coins the royal pays 250 per coin instead of 800, which costs about 1.2% more on every machine.</p>';
  }

  // ---------- rendering ----------
  function render() {
    if (!visible) return;
    var p = pays(), lit = result && result.cat ? result.cat : -1;
    var rows = [9, 8, 7, 6, 5, 4, 3, 2, 1].map(function (cat) {
      return '<tr class="' + (cat === lit ? 'lit' : '') + '"><th>' + E.CATS[cat] + '</th>' + [1, 2, 3, 4, 5].map(function (n) {
        var v = (cat === 9 && n === 5 ? E.ROYAL_MAX : E.TABLES[table].pays[cat]) * n;
        return '<td class="' + (n === coins ? 'col' : '') + '">' + v.toLocaleString() + '</td>';
      }).join('') + '</tr>';
    }).join('');
    $('vpPays').innerHTML = '<tbody>' + rows + '</tbody>';
    var showHint = phase === 'hold' && C.hints() && analysis;
    var bestMask = analysis ? analysis[0].mask : 0;
    $('vpHand').innerHTML = (hand.length ? hand : [null, null, null, null, null]).map(function (c, i) {
      var face = c === null || phase === 'dealing' && false ? '<div class="card back"></div>' : C.cardHtml(c, { key: 'vpC' + i + '-' + c });
      var hint = showHint && (bestMask & (1 << i)) ? ' hint' : '';
      return '<button class="vp-card' + (held[i] ? ' held' : '') + hint + '" data-i="' + i + '"' + (phase === 'hold' ? '' : ' tabindex="-1"') + ' aria-pressed="' + held[i] + '" aria-label="Card ' + (i + 1) + (held[i] ? ', held' : '') + '">' + face + '<span class="vp-held">Held</span></button>';
    }).join('');
    $('vpHand').querySelectorAll('.vp-card').forEach(function (b) { b.onclick = function () { toggle(+b.dataset.i); }; });
    var msg = '';
    if (phase === 'hold') msg = 'Tap the cards to hold, then Draw.';
    else if (result) {
      // the net for the hand, big and signed, then what paid
      var n = result.net, kind = n > 0 ? 'up' : n < 0 ? 'down' : 'even';
      var big = n > 0 ? '+' + money(n) : n < 0 ? '−' + money(-n) : 'Even';
      var what = result.cat ? '<b>' + E.CATS[result.cat] + '</b> pays ' + money(result.win) + ' on your ' + money(result.bet) + ' bet' + (n === 0 ? ': you get your bet back.' : '.') : 'No paying hand. You lose your ' + money(result.bet) + ' bet.';
      msg = '<span class="vp-net ' + kind + '">' + big + '</span><span class="vp-what">' + what + '</span>';
    }
    else if (phase === 'bet') msg = 'Bet ' + coins + ' coin' + (coins > 1 ? 's' : '') + ' of ' + money(denom) + ', then Deal.';
    $('vpMsg').innerHTML = msg;
    $('vpMsg').className = 'vp-msg' + (result ? ' done' : '') + (result && result.cat ? ' win' : '');
    var scr = $('vpHand').parentNode, won = !!(result && result.net > 0);
    scr.classList.toggle('won', won); scr.classList.toggle('big', won && result.cat >= 5);
    scr.classList.toggle('lost', !!(result && result.net < 0));
    $('vpCoinsN').textContent = coins;
    $('vpBetAmt').textContent = money(bet());
    var dl = phase === 'hold' || phase === 'drawing' ? 'Draw' : result ? 'Deal again' : 'Deal';
    var mineH = phase === 'hold' && analysis && C.hints() ? E.evOf(analysis, mask()) : null;
    C.btnOdds($('vpDeal'), dl, mineH ? 'your hold: ' + money(C.round2(mineH.ev * bet())) + ' back' : '', false);
    $('vpDeal').disabled = phase === 'dealing' || phase === 'drawing';
    var betting = phase === 'bet';
    ['vpBetOne', 'vpBetMax'].forEach(function (id) { $(id).disabled = !betting; });
    $('vpDenoms').classList.toggle('locked', !betting);
    $('vpTable').value = table; $('vpTable').disabled = !betting;
    $('vpEdge').textContent = 'House edge ' + ((1 - ret()) * 100).toFixed(2) + '% with perfect play';
    renderCoach();
  }
  function renderCoach() {
    var el = $('vpCoach');
    if (!C.teach()) { el.hidden = true; return; }
    if (phase === 'hold' && analysis) {
      if (!C.hints()) { el.hidden = true; return; }
      var best = analysis[0], mine = E.evOf(analysis, mask());
      el.hidden = false;
      var next = analysis.filter(function (h) { return h.label !== best.label; })[0];
      el.innerHTML = '<div class="coach-head"><span class="rec">Coach: ' + (best.mask ? 'hold ' + lowerFirst(best.label) : 'draw five new cards') + '</span><span class="sub">the cards outlined in gold</span></div>' +
        '<p class="coach-line">It pays back ' + money(C.round2(best.ev * bet())) + ' of your ' + money(bet()) + ' bet on average' + (next ? '. The next best hold, ' + lowerFirst(next.label) + ', pays ' + money(C.round2(next.ev * bet())) : '') + '.</p>';
      return;
    }
    if (phase === 'bet') {
      el.hidden = false;
      var under = coins < 5;
      el.innerHTML = '<div class="coach-head"><span class="rec">Before you deal</span><span class="sub">' + E.TABLES[table].name + '</span></div>' +
        '<p>This machine pays back <b>' + (ret() * 100).toFixed(2) + '%</b> with perfect play, so the house keeps ' + ((1 - ret()) * 100).toFixed(2) + '% of what you bet. ' +
        (under ? 'You\'re betting ' + coins + ' coin' + (coins > 1 ? 's' : '') + ', so a royal flush pays 250 per coin. At 5 coins it pays 800 per coin, worth about 1.2% on every bet. Play fewer dollars per coin before you play fewer coins.' : 'Five coins unlocks the 4,000-coin royal flush. Always bet max coins; pick a smaller coin if the bet is too big.') + '</p>' +
        (table !== '9/6' ? '<p>A full-pay 9/6 machine pays back ' + (RET['9/6'][1] * 100).toFixed(2) + '%. Finding one is worth more than anything you can do at this one.</p>' : '') +
        '<p class="ins">After the deal, tap the cards you want to keep and draw once. The coach scores all 32 ways to hold your hand.</p>';
      return;
    }
    el.hidden = true;
  }

  // ---------- wiring ----------
  $('vpDenoms').innerHTML = DENOMS.map(function (v) { return '<button class="chip c' + v + '" data-v="' + v + '">' + money(v) + '</button>'; }).join('');
  function paintDenom() { $('vpDenoms').querySelectorAll('.chip').forEach(function (b) { b.classList.toggle('selected', +b.dataset.v === denom); }); }
  $('vpDenoms').querySelectorAll('.chip').forEach(function (b) { b.onclick = function () { if (phase !== 'bet') return; denom = +b.dataset.v; paintDenom(); render(); }; });
  paintDenom();
  $('vpTable').innerHTML = Object.keys(E.TABLES).map(function (k) { return '<option value="' + k + '">' + E.TABLES[k].name + '</option>'; }).join('');
  $('vpTable').onchange = function () { if (phase !== 'bet') return; table = $('vpTable').value; C.save('vpTable', table); result = null; render(); };
  $('vpBetOne').onclick = function () { if (phase !== 'bet') return; coins = coins >= 5 ? 1 : coins + 1; render(); };
  $('vpBetMax').onclick = function () { if (phase !== 'bet') return; coins = 5; deal(); };
  $('vpDeal').onclick = function () { if (phase === 'hold') draw(); else deal(); };
  $('vpStrategy').onclick = function () { C.openModal(strategyHtml()); };
  $('vpMachines').onclick = function () { C.openModal(paysHtml()); };
  $('modalFoot').addEventListener('change', function (e) { if (e.target.id === 'autoExplainBoxVp') C.setPref('autoExplain', e.target.checked); });
  document.addEventListener('keydown', function (e) {
    if (!visible || $('modal').open || e.metaKey || e.ctrlKey || e.altKey) return;
    if (phase === 'hold' && e.key >= '1' && e.key <= '5') { toggle(+e.key - 1); return; }
    if (e.key === 'Enter' && (phase === 'bet' || phase === 'hold')) { e.preventDefault(); if (phase === 'hold') draw(); else deal(); }
  });
  C.onChange(function () { if (visible) render(); });
  window.addEventListener('pagehide', function () { if (phase !== 'bet' && roundWager) { wallet.give(roundWager); roundWager = 0; } });

  C.register('videopoker', {
    enter: function () { visible = true; render(); C.firstVisitGuide('videopoker'); },
    leave: function () { visible = false; },
    fresh: function () { if (phase !== 'bet') return; hand = []; held = [false, false, false, false, false]; result = null; analysis = null; dealtHand = null; },
    canLeave: function () { return phase === 'bet'; },
    busy: function () { return phase !== 'bet'; },
  });
  root.VideoPoker = { whyHtml: whyHtml, strategyHtml: strategyHtml, KIND: KIND, RET: RET, DEALT_PAY: DEALT_PAY, holdsTable: holdsTable };
})(this);
