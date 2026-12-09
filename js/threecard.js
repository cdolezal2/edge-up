/*
 * Three Card Poker: Ante/Play against the dealer, plus the Pair Plus side bet.
 * The coach's numbers are exact: every one of the 18,424 hands the dealer could hold is checked.
 * Rules: dealer qualifies with queen-high or better. Ante bonus 1-4-5. Pair Plus 40-30-6-4-1.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$, money = C.money, wallet = C.wallet;

  var MIN = 5;
  var CAT = ['High card', 'Pair', 'Flush', 'Straight', 'Three of a kind', 'Straight flush'];
  var ANTE_BONUS = { 3: 1, 4: 4, 5: 5 };           // straight, trips, straight flush
  var PAIR_PLUS = { 1: 1, 2: 4, 3: 6, 4: 30, 5: 40 }; // pair, flush, straight, trips, straight flush
  var RN = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];

  // ---------- hand ranking (3 cards; a straight beats a flush in this game) ----------
  function rank3(cards) {
    var r = cards.map(function (c) { return c >> 2; }).sort(function (a, b) { return b - a; });
    var flush = (cards[0] & 3) === (cards[1] & 3) && (cards[1] & 3) === (cards[2] & 3);
    var wheel = r[0] === 12 && r[1] === 1 && r[2] === 0; // A-2-3, the lowest straight
    var straight = (r[0] - 1 === r[1] && r[1] - 1 === r[2]) || wheel;
    var top = wheel ? 1 : r[0], cat, tb;
    if (straight && flush) { cat = 5; tb = top; }
    else if (r[0] === r[2]) { cat = 4; tb = r[0]; }
    else if (straight) { cat = 3; tb = top; }
    else if (flush) { cat = 2; tb = r[0] * 169 + r[1] * 13 + r[2]; }
    else if (r[0] === r[1] || r[1] === r[2]) { var pr = r[1], k = r[0] === r[1] ? r[2] : r[0]; cat = 1; tb = pr * 13 + k; }
    else { cat = 0; tb = r[0] * 169 + r[1] * 13 + r[2]; }
    return { cat: cat, v: cat * 2197 + tb, high: r[0], r: r };
  }
  function qualifies(h) { return h.cat >= 1 || h.high >= 10; } // queen-high or better
  function handText(cards) {
    var h = rank3(cards);
    if (h.cat === 0) return RN[h.r[0]] + '-' + RN[h.r[1]] + '-' + RN[h.r[2]] + ' high';
    if (h.cat === 1) return 'Pair of ' + RN[h.r[1]] + 's';
    return CAT[h.cat];
  }

  // Exact odds of playing this hand, by checking every dealer hand from the 49 unseen cards.
  var cache = {};
  function analyze(hand) {
    var key = hand.slice().sort(function (a, b) { return a - b; }).join(',');
    if (cache[key]) return cache[key];
    var me = rank3(hand), deck = [];
    for (var c = 0; c < 52; c++) if (hand.indexOf(c) < 0) deck.push(c);
    var n = 0, noQ = 0, win = 0, tie = 0, lose = 0;
    for (var i = 0; i < 49; i++) for (var j = i + 1; j < 49; j++) for (var k = j + 1; k < 49; k++) {
      var d = rank3([deck[i], deck[j], deck[k]]); n++;
      if (!qualifies(d)) noQ++; else if (me.v > d.v) win++; else if (me.v === d.v) tie++; else lose++;
    }
    var bonus = ANTE_BONUS[me.cat] || 0;
    var o = { noQ: noQ / n, win: win / n, tie: tie / n, lose: lose / n, bonus: bonus, me: me };
    o.evPlay = o.noQ * 1 + o.win * 2 - o.lose * 2 + bonus; // per ante; folding is -1
    o.play = o.evPlay > -1;
    cache[key] = o;
    return o;
  }

  // Chance the dealer qualifies, over all 22,100 hands (for the fairness check).
  var DEALER_QUAL = (function () { var q = 0, n = 0; for (var a = 0; a < 52; a++) for (var b = a + 1; b < 52; b++) for (var c = b + 1; c < 52; c++) { n++; if (qualifies(rank3([a, b, c]))) q++; } return q / n; })();

  // ---------- state ----------
  var phase = 'bet', bets = { ante: 0, pp: 0 }, last = null, you = [], dealer = [], played = false, roundWager = 0, visible = false, chips, result = null;
  var deck = [];
  function newDeck() { deck = []; for (var i = 0; i < 52; i++) deck.push(i); C.shuffle(deck); } // fresh deck every hand, like a shuffling machine

  // ---------- betting ----------
  function addBet(spot, el) {
    if (phase !== 'bet') return;
    if (result) { result = null; bets = { ante: 0, pp: 0 }; you = []; dealer = []; }
    var amt = chips.value();
    if (amt > wallet.balance - totalBets() + 1e-9) { C.toast('Not enough chips.', 'bad', 1600); return; }
    bets[spot] += amt; landSpot = spot; render();
    C.flyChip($('tcChips').querySelector('.chip.selected'), $('tcStack-' + spot), amt);
  }
  var landSpot = null;
  function totalBets() { return bets.ante + bets.pp; }

  async function deal() {
    if (phase !== 'bet') return;
    if (result) { // "Deal" after a finished hand repeats the same bets
      result = null;
      if (!bets.ante && last) bets = { ante: last.ante, pp: last.pp };
    }
    if (bets.ante < MIN) { C.toast('The ante has a ' + money(MIN) + ' minimum. Tap Ante to bet.', 'bad', 2400); return; }
    if (totalBets() > wallet.balance) { C.toast('Not enough chips for those bets.', 'bad'); return; }
    wallet.take(totalBets()); roundWager = totalBets(); last = { ante: bets.ante, pp: bets.pp };
    newDeck(); C.resetSeen('tc'); C.hideToast();
    you = []; dealer = []; played = false; phase = 'dealing'; render();
    for (var i = 0; i < 3; i++) { you.push(deck.pop()); render(); await C.sleep(170); dealer.push(deck.pop()); render(); await C.sleep(170); }
    C.tally('threecard', 'hands');
    if (rank3(you).cat >= 1) C.tally('threecard', 'pairUp');
    phase = 'decide'; render();
  }

  async function decide(choice) {
    if (phase !== 'decide' || $('modal').open) return;
    if (choice === 'play' && wallet.balance < bets.ante) { C.toast('You need ' + money(bets.ante) + ' more to play. Fold, or add chips.', 'bad', 2600); return; }
    var a = analyze(you), correct = (choice === 'play') === a.play || Math.abs(a.evPlay + 1) < 0.003;
    C.recordDecision('threecard', correct, Math.abs(a.evPlay + 1) * bets.ante);
    if (!correct) C.addMistake('threecard', you.slice().sort(function (x, y) { return x - y; }).join('.'), { kind: 'playfold', hand: you.slice() }, choice, a.play ? 'play' : 'fold');
    phase = 'resolving'; render();
    if (C.feedback()) {
      if (correct) { if (C.teach()) C.toast('Correct. ' + (a.play ? 'Play' : 'Fold') + ' is the better choice.', 'good', 1500); }
      else if (C.prefs.autoExplain) await C.openModal(whyHtml(you, choice), '<label class="check"><input type="checkbox" id="autoExplainBoxTc" checked> Explain automatically when I make a mistake</label>');
      else { C.toast('Not the best choice. <button class="btn small" id="toastWhy">Why?</button>', 'bad', 6000); $('toastWhy').onclick = function () { C.openModal(whyHtml(you, choice)); }; }
    }
    if (choice === 'play') {
      wallet.take(bets.ante); roundWager += bets.ante; played = true;
      render(); C.flyChip($('tcPlay'), $('tcStack-play'), bets.ante);
    }
    await C.sleep(350);
    phase = 'reveal'; render(); await C.sleep(450);
    settle();
  }

  function settle() {
    var me = rank3(you), d = rank3(dealer), q = qualifies(d), lines = [], back = 0, ante = bets.ante;
    if (q) C.tally('threecard', 'dealerQual');
    if (!played) lines.push(['Ante', -ante, 'Folded']);
    else {
      var bonus = (ANTE_BONUS[me.cat] || 0) * ante;
      if (!q) { back += ante * 2 + ante; lines.push(['Ante', ante, 'Dealer doesn\'t qualify']); lines.push(['Play', 0, 'Push']); }
      else if (me.v > d.v) { back += ante * 4; lines.push(['Ante', ante, 'You beat the dealer']); lines.push(['Play', ante, '']); }
      else if (me.v === d.v) { back += ante * 2; lines.push(['Ante', 0, 'Tie']); lines.push(['Play', 0, 'Push']); }
      else { lines.push(['Ante', -ante, 'Dealer wins']); lines.push(['Play', -ante, '']); }
      if (bonus) { back += bonus; lines.push(['Ante bonus', bonus, CAT[me.cat]]); }
    }
    if (bets.pp) {
      var pay = PAIR_PLUS[me.cat] || 0;
      if (pay) { back += bets.pp * (pay + 1); lines.push(['Pair Plus', bets.pp * pay, CAT[me.cat] + ' pays ' + pay + ' to 1']); }
      else lines.push(['Pair Plus', -bets.pp, 'No pair']);
    }
    wallet.give(back);
    var net = back - roundWager;
    var edgeMoney = ante * 0.0337 + bets.pp * 0.0232;
    C.recordRound('threecard', { wagered: roundWager, net: net, edge: roundWager ? edgeMoney / roundWager : 0 });
    result = { net: net, lines: lines, qual: q, dealerText: handText(dealer), youText: handText(you) };
    phase = 'bet'; roundWager = 0;
    render();
    C.checkBroke(MIN);
  }

  // ---------- explanations ----------
  function oddsRows(a) {
    return '<table class="moves"><thead><tr><th>If you play</th><th>Chance</th></tr></thead><tbody>' +
      '<tr><td>Dealer doesn\'t qualify (ante wins, play pushes)</td><td>' + C.pct(a.noQ) + '</td></tr>' +
      '<tr><td>You beat the dealer (both bets win)</td><td>' + C.pct(a.win) + '</td></tr>' +
      (a.tie > 0.0005 ? '<tr><td>Tie (both bets push)</td><td>' + C.pct(a.tie) + '</td></tr>' : '') +
      '<tr><td>Dealer beats you (both bets lose)</td><td>' + C.pct(a.lose) + '</td></tr></tbody></table>';
  }
  function verdict(a) {
    var winAny = a.noQ + a.win;
    if (a.bonus) return 'A ' + CAT[a.me.cat].toLowerCase() + ' also earns the ante bonus whether or not you win, so playing is easy.';
    if (a.play) return 'Folding loses your ante every time. Playing, at least your ante wins ' + C.pct(winAny) + ' of the time, and you lose both bets only ' + C.pct(a.lose) + ' of the time. On average that costs less than folding.';
    return 'Playing doubles what you risk, and the dealer beats this hand ' + C.pct(a.lose) + ' of the time. Losing both bets that often costs more on average than just giving up the ante.';
  }
  // One line for the coach.
  function line(hand, a) {
    var t = handText(hand);
    if (a.bonus) return 'A ' + CAT[a.me.cat].toLowerCase() + ' earns the ante bonus even if you lose. Always play it.';
    if (a.me.cat > 0) return t + ' beats queen-6-4. Play: your ante wins or pushes ' + C.pct(a.noQ + a.win + a.tie) + ' of the time.';
    return 'Your ' + t + ' is ' + (a.play ? 'queen-6-4 or better, so play.' : 'below queen-6-4, so fold.') + ' Playing, the dealer beats you ' + C.pct(a.lose) + ' of the time.';
  }
  var RULE = 'Play queen-6-4 or better. Fold anything lower.';
  // Average result per $100 ante, for the picture: folding always loses the ante.
  function picture(a, bestPlay) {
    var play = a.evPlay * 100, fold = -100, max = Math.max(Math.abs(play), 100);
    function row(name, v, best) { return { name: name, best: best, frac: Math.abs(v) / max, cls: v >= 0 ? 'w' : 'l', text: (v >= 0 ? '+$' : '−$') + Math.abs(v).toFixed(2) }; }
    return C.picRows([row('Play', play, bestPlay), row('Fold', fold, !bestPlay)], 'Average result per $100 ante');
  }
  function whyHtml(hand, choice) {
    var a = analyze(hand), best = a.play ? 'Play' : 'Fold', mine = choice === 'play' ? 'Play' : 'Fold', gap = Math.abs(a.evPlay + 1) * 100;
    return '<h2 class="bad-h">' + best + ' beats ' + mine.toLowerCase() + '</h2>' +
      '<p class="situation">Your ' + handText(hand) + '</p>' + picture(a, a.play) +
      '<p>' + line(hand, a) + '</p>' + C.costPill('Costs $' + gap.toFixed(2) + ' per $100 ante', gap < 1) + C.ruleBox(RULE);
  }

  // ---------- rendering ----------
  function stackHtml(spot, amt) { return C.chipStack(amt, { small: true, land: landSpot === spot }); }
  function render() {
    var showDealer = phase === 'reveal' || (phase === 'bet' && result);
    $('tcDealer').innerHTML = dealer.map(function (c, i) { return C.cardHtml(c, { key: 'tcD' + i, hidden: !showDealer }); }).join('');
    $('tcYou').innerHTML = you.map(function (c, i) { return C.cardHtml(c, { key: 'tcY' + i }); }).join('');
    $('tcDealerRank').textContent = showDealer && dealer.length ? handText(dealer) : '';
    $('tcYouRank').textContent = you.length === 3 ? handText(you) : '';
    $('tcStack-ante').innerHTML = stackHtml('ante', bets.ante);
    $('tcStack-pp').innerHTML = stackHtml('pp', bets.pp);
    $('tcStack-play').innerHTML = played ? C.chipStack(bets.ante, { small: true, land: false }) : '';
    landSpot = null;
    $('tcSpot-play').classList.toggle('off', !played);
    var r = $('tcResult');
    if (result) {
      r.innerHTML = (result.qual ? '' : '<div class="tc-note">Dealer has ' + result.dealerText.toLowerCase() + ' and doesn\'t qualify.</div>') +
        result.lines.map(function (l) { return '<span class="tc-line ' + (l[1] > 0 ? 'win' : l[1] < 0 ? 'lose' : 'push') + '"><b>' + l[0] + '</b> ' + (l[1] ? money(l[1], { plus: true }) : 'push') + (l[2] ? ' <small>' + l[2] + '</small>' : '') + '</span>'; }).join('') +
        '<div class="tc-net ' + (result.net > 0 ? 'win' : result.net < 0 ? 'lose' : '') + '">' + (result.net ? 'Net ' + money(result.net, { plus: true }) : 'Even') + '</div>';
    } else r.innerHTML = '';
    $('tcBetRow').hidden = phase !== 'bet';
    $('tcActRow').hidden = phase !== 'decide';
    $('tcTotal').textContent = money(totalBets());
    $('tcDeal').textContent = result ? 'Deal again' : 'Deal';
    $('tcDeal').disabled = !result && bets.ante < MIN;
    $('tcClear').disabled = !totalBets();
    $('tcEdge').textContent = 'House edge 3.37% on the ante with best play';
    var a = phase === 'decide' ? analyze(you) : null;
    var tip = !!(a && C.hints());
    C.btnOdds($('tcPlay'), 'Play (' + money(bets.ante) + ')', tip ? 'ante wins ' + C.pct(a.noQ + a.win) : '', tip && a.play);
    C.btnOdds($('tcFold'), 'Fold', tip ? 'lose ' + money(bets.ante) : '', tip && !a.play);
    renderCoach(a);
  }
  function renderCoach(a) {
    var el = $('tcCoach');
    if (!C.teach()) { el.hidden = true; return; }
    if (phase === 'decide' && a) {
      if (!C.hints()) { el.hidden = true; return; }
      el.hidden = false;
      el.innerHTML = '<div class="coach-head"><span class="rec">Coach: ' + (a.play ? 'Play' : 'Fold') + '</span><span class="sub">your ' + handText(you) + '</span></div>' +
        '<p class="coach-line">' + line(you, a) + '</p>';
      return;
    }
    if (phase === 'bet') {
      el.hidden = false;
      el.innerHTML = '<div class="coach-head"><span class="rec">Before you bet</span></div>' +
        '<p>The <b>ante</b> carries a 3.37% house edge with best play. <b>Pair Plus</b> pays on your own hand alone (a pair or better wins), with a 2.32% edge at this table. Some casinos pay only 3 to 1 on a flush, which raises it to 7.28%, so check the sign.</p>' +
        '<p class="ins">Tap Ante (and Pair Plus if you like) to place chips, then Deal. The one decision comes after you see your cards.</p>';
      return;
    }
    el.hidden = true;
  }
  function paysHtml() {
    return '<h2>Three Card Poker payouts</h2><h3>Ante bonus</h3><p>Paid when you play, even if the dealer wins.</p>' +
      '<table class="stat-table"><tbody><tr><td>Straight flush</td><td>5 to 1</td></tr><tr><td>Three of a kind</td><td>4 to 1</td></tr><tr><td>Straight</td><td>1 to 1</td></tr></tbody></table>' +
      '<h3>Pair Plus</h3><p>Pays on your hand alone. The dealer\'s cards don\'t matter.</p>' +
      '<table class="stat-table"><thead><tr><th>Hand</th><th>Pays</th><th>Chance</th></tr></thead><tbody><tr><td>Straight flush</td><td>40 to 1</td><td>0.22%</td></tr><tr><td>Three of a kind</td><td>30 to 1</td><td>0.24%</td></tr><tr><td>Straight</td><td>6 to 1</td><td>3.26%</td></tr><tr><td>Flush</td><td>4 to 1</td><td>4.96%</td></tr><tr><td>Pair</td><td>1 to 1</td><td>16.94%</td></tr></tbody></table>' +
      '<p class="legend">House edge: ante 3.37% with best play, Pair Plus 2.32% with this table.</p>';
  }

  // ---------- wiring ----------
  chips = C.chipRack($('tcChips'), [5, 25, 100, 500], null, 5);
  $('tcSpot-ante').onclick = function () { addBet('ante'); };
  $('tcSpot-pp').onclick = function () { addBet('pp'); };
  $('tcClear').onclick = function () { if (phase !== 'bet') return; if (result) { result = null; you = []; dealer = []; played = false; } bets = { ante: 0, pp: 0 }; render(); };
  $('tcDeal').onclick = deal;
  $('tcPlay').onclick = function () { decide('play'); };
  $('tcFold').onclick = function () { decide('fold'); };
  $('tcPays').onclick = function () { C.openModal(paysHtml()); };
  $('modalFoot').addEventListener('change', function (e) { if (e.target.id === 'autoExplainBoxTc') C.setPref('autoExplain', e.target.checked); });
  document.addEventListener('keydown', function (e) {
    if (!visible || $('modal').open) return;
    var k = e.key.toLowerCase();
    if (phase === 'bet' && k === 'enter') { e.preventDefault(); deal(); }
    else if (phase === 'decide' && k === 'p') decide('play');
    else if (phase === 'decide' && k === 'f') decide('fold');
  });
  C.onChange(function () { if (visible) render(); });
  // Closing or reloading mid-hand returns the money you had out (the hand is void).
  window.addEventListener('pagehide', function () { if (phase !== 'bet' && roundWager) { wallet.give(roundWager); roundWager = 0; } });

  C.register('threecard', {
    enter: function () { visible = true; render(); C.firstVisitGuide('threecard'); },
    leave: function () { visible = false; if (phase === 'bet' && !result && totalBets()) { bets = { ante: 0, pp: 0 }; } },
    fresh: function () { if (phase !== 'bet') return; you = []; dealer = []; result = null; played = false; bets = { ante: 0, pp: 0 }; last = null; },
    canLeave: function () { return phase === 'bet'; },
    busy: function () { return phase !== 'bet'; },
  });
  root.ThreeCard = { line: line, picture: picture, RULE: RULE, analyze: analyze, rank3: rank3, handText: handText, whyHtml: whyHtml, verdict: verdict, oddsRows: oddsRows, DEALER_QUAL: DEALER_QUAL };
})(this);
