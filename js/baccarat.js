/*
 * Baccarat (punto banco): 8-deck shoe, standard third-card rules, 5% commission on Banker wins, Tie pays 8 to 1.
 * Exact 8-deck odds: Banker 45.86%, Player 44.62%, Tie 9.52%. House edge: Banker 1.06%, Player 1.24%, Tie 14.36%.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$, money = C.money, wallet = C.wallet;

  var MIN = 5, DECKS = 8;
  var ODDS = { banker: 0.458597, player: 0.446247, tie: 0.095156 };
  var EDGE = { banker: 0.010579, player: 0.012351, tie: 0.143596 };
  var PAYS = { player: 1, banker: 0.95, tie: 8 };
  var NAME = { player: 'Player', banker: 'Banker', tie: 'Tie' };

  function val(c) { var r = c >> 2; return r === 12 ? 1 : r >= 8 ? 0 : r + 2; } // A = 1, 10/J/Q/K = 0
  function total(cards) { return cards.reduce(function (s, c) { return s + val(c); }, 0) % 10; }
  // Banker's third-card rule, given the Player's third card value (or null if Player stood).
  function bankerDraws(b, p3) {
    if (p3 === null) return b <= 5;
    if (b <= 2) return true;
    if (b === 3) return p3 !== 8;
    if (b === 4) return p3 >= 2 && p3 <= 7;
    if (b === 5) return p3 >= 4 && p3 <= 7;
    if (b === 6) return p3 === 6 || p3 === 7;
    return false;
  }

  // ---------- state ----------
  var shoe = [], shoeSize = 0, bets = { player: 0, tie: 0, banker: 0 }, undo = [], lastBets = null;
  var P = [], B = [], dealing = false, outcome = null, road = C.load('bcRoad', []), visible = false, chips, roundWager = 0, landSpot = null;
  function newShoe() {
    shoe = [];
    for (var d = 0; d < DECKS; d++) for (var i = 0; i < 52; i++) shoe.push(i);
    C.shuffle(shoe); shoeSize = shoe.length;
    road = []; C.save('bcRoad', road);
  }
  function draw() { return shoe.pop(); }
  function totalBets() { return bets.player + bets.tie + bets.banker; }

  function place(spot) {
    if (dealing) return;
    if (outcome) { outcome = null; P = []; B = []; }
    var amt = chips.value();
    if (!wallet.take(amt)) { C.toast('Not enough chips.', 'bad', 1600); return; }
    bets[spot] += amt; undo.push({ spot: spot, amt: amt }); landSpot = spot;
    render();
    C.flyChip($('bcChips').querySelector('.chip.selected'), $('bcStack-' + spot), amt);
  }
  function clearBets() { if (dealing) return; ['player', 'tie', 'banker'].forEach(function (k) { wallet.give(bets[k]); bets[k] = 0; }); undo = []; render(); }

  async function deal() {
    if (dealing) return;
    if (!totalBets() && lastBets) { rebet(); if (!totalBets()) return; }
    if (totalBets() < MIN) { C.toast('This table has a ' + money(MIN) + ' minimum. Tap Player, Banker or Tie to bet.', 'bad', 2600); return; }
    if (!shoe.length || shoe.length < 16) { newShoe(); C.toast('New shoe: 8 decks, freshly shuffled.', '', 1800); }
    dealing = true; outcome = null; roundWager = totalBets(); lastBets = Object.assign({}, bets); undo = [];
    C.resetSeen('bc'); C.hideToast();
    P = []; B = []; render();
    var gap = 380;
    P.push(draw()); render(); await C.sleep(gap);
    B.push(draw()); render(); await C.sleep(gap);
    P.push(draw()); render(); await C.sleep(gap);
    B.push(draw()); render(); await C.sleep(gap + 150);
    var pt = total(P), bt = total(B), natural = pt >= 8 || bt >= 8, p3 = null;
    if (!natural) {
      if (pt <= 5) { P.push(draw()); p3 = val(P[2]); render(); await C.sleep(gap + 100); }
      if (bankerDraws(total(B), p3)) { B.push(draw()); render(); await C.sleep(gap + 100); }
    }
    settle(natural);
  }

  function settle(natural) {
    var pt = total(P), bt = total(B), win = pt > bt ? 'player' : bt > pt ? 'banker' : 'tie';
    var back = 0, lines = [];
    ['player', 'banker', 'tie'].forEach(function (k) {
      var b = bets[k]; if (!b) return;
      if (k === win) { var profit = Math.floor(b * PAYS[k] * 100 + 1e-6) / 100; back += b + profit; lines.push([NAME[k], profit]); }
      else if (win === 'tie' && k !== 'tie') { back += b; lines.push([NAME[k], 0]); }
      else lines.push([NAME[k], -b]);
    });
    wallet.give(back);
    var net = C.round2(back - roundWager);
    var edgeMoney = bets.player * EDGE.player + bets.banker * EDGE.banker + bets.tie * EDGE.tie;
    C.recordRound('baccarat', { wagered: roundWager, net: net, edge: roundWager ? edgeMoney / roundWager : 0 });
    C.tally('baccarat', 'hands'); C.tally('baccarat', win);
    road.push(win === 'player' ? 'P' : win === 'banker' ? 'B' : 'T'); if (road.length > 60) road.shift(); C.save('bcRoad', road);
    outcome = { win: win, pt: pt, bt: bt, natural: natural, lines: lines, net: net };
    bets = { player: 0, tie: 0, banker: 0 };
    dealing = false; roundWager = 0;
    render();
    C.checkBroke(MIN);
  }

  function rebet() {
    if (dealing || !lastBets || totalBets()) return;
    var need = lastBets.player + lastBets.tie + lastBets.banker;
    if (need > wallet.balance) { C.toast('Rebet needs ' + money(need) + '.', 'bad'); return; }
    if (outcome) { outcome = null; P = []; B = []; }
    ['player', 'tie', 'banker'].forEach(function (k) { if (lastBets[k]) { wallet.take(lastBets[k]); bets[k] = lastBets[k]; undo.push({ spot: k, amt: lastBets[k] }); } });
    render();
  }

  // ---------- rendering ----------
  function render() {
    $('bcPlayer').innerHTML = P.map(function (c, i) { return C.cardHtml(c, { key: 'bcP' + i, cls: i === 2 ? 'third' : '' }); }).join('');
    $('bcBanker').innerHTML = B.map(function (c, i) { return C.cardHtml(c, { key: 'bcB' + i, cls: i === 2 ? 'third' : '' }); }).join('');
    $('bcPTotal').textContent = P.length ? total(P) : '';
    $('bcBTotal').textContent = B.length ? total(B) : '';
    ['player', 'tie', 'banker'].forEach(function (k) {
      $('bcStack-' + k).innerHTML = C.chipStack(bets[k], { small: true, land: landSpot === k });
      document.querySelector('.bac-spot.' + k).classList.toggle('won', !!(outcome && outcome.win === k));
    });
    landSpot = null;
    var r = $('bcResult');
    if (outcome) {
      var head = outcome.win === 'tie' ? 'Tie, ' + outcome.pt + ' to ' + outcome.bt : NAME[outcome.win] + ' wins, ' + Math.max(outcome.pt, outcome.bt) + ' to ' + Math.min(outcome.pt, outcome.bt);
      r.innerHTML = '<b class="bac-head ' + outcome.win + '">' + head + (outcome.natural ? ' (natural)' : '') + '</b>' +
        outcome.lines.map(function (l) { return '<span class="tc-line ' + (l[1] > 0 ? 'win' : l[1] < 0 ? 'lose' : 'push') + '"><b>' + l[0] + '</b> ' + (l[1] ? money(l[1], { plus: true }) : 'push') + '</span>'; }).join('') +
        (outcome.lines.length ? '<span class="tc-net ' + (outcome.net > 0 ? 'win' : outcome.net < 0 ? 'lose' : '') + '">' + (outcome.net ? 'Net ' + money(outcome.net, { plus: true }) : 'Even') + '</span>' : '');
    } else r.innerHTML = '';
    $('bcRoad').innerHTML = road.slice(-30).map(function (x) { return '<span class="hist bac-' + x + '">' + x + '</span>'; }).join('') || '<span class="muted-road">New shoe</span>';
    $('bcTotal').textContent = money(totalBets());
    $('bcDeal').disabled = dealing;
    $('bcUndo').disabled = dealing || !undo.length;
    $('bcClear').disabled = dealing || !totalBets();
    $('bcRebet').disabled = dealing || !lastBets || totalBets() > 0;
    $('bcEdge').textContent = 'House edge 1.06% on Banker, 1.24% on Player, 14.36% on Tie';
    renderCoach();
  }
  function streak() {
    var nt = road.filter(function (x) { return x !== 'T'; }); if (!nt.length) return null;
    var last = nt[nt.length - 1], n = 0;
    for (var i = nt.length - 1; i >= 0 && nt[i] === last; i--) n++;
    return { who: last === 'B' ? 'Banker' : 'Player', n: n };
  }
  function renderCoach() {
    var el = $('bcCoach');
    if (!C.teach()) { el.hidden = true; return; }
    el.hidden = false;
    var rows = ['banker', 'player', 'tie'].map(function (k) {
      return '<tr class="' + (k === 'banker' ? 'best' : '') + '"><td>' + NAME[k] + (k === 'banker' ? ' <span class="tag">Best</span>' : '') + (bets[k] ? ' <small>' + money(bets[k]) + ' on it</small>' : '') + '</td><td>' + C.pct(ODDS[k], 1) + '</td><td>' + (k === 'banker' ? '0.95 to 1' : k === 'tie' ? '8 to 1' : '1 to 1') + '</td><td class="' + (k === 'tie' ? 'warn' : '') + '">' + (EDGE[k] * 100).toFixed(2) + '%</td></tr>';
    }).join('');
    var tips = [];
    if (bets.tie) tips.push('<b>The Tie bet</b> pays 8 to 1 but hits only 9.5% of the time. That\'s a 14.36% house edge, more than ten times the Banker bet.');
    if (bets.player && bets.banker) tips.push('<b>Betting both sides</b> cancels out: one wins, one loses, and you pay the commission or the edge on both. It only makes the casino money.');
    if (bets.player && !bets.banker) tips.push('<b>Player</b> is a fine bet at 1.24%, but Banker is better even after the 5% commission, because Banker wins more often.');
    var s = streak();
    if (s && s.n >= 3) tips.push('<b>' + s.who + ' has won ' + s.n + ' in a row.</b> That doesn\'t change the next hand. Casinos hand out score cards and show "roads" because players chase patterns, but the odds stay the same every hand.');
    var line = tips.length ? tips[0] : 'Banker wins most often and costs the least, even after the 5% commission. On a tie, Player and Banker bets push.';
    el.innerHTML = '<div class="coach-head"><span class="rec">Coach: bet Banker</span><span class="sub">no decisions after the deal, so the bet is the whole game</span></div>' +
      C.picRows(['banker', 'player', 'tie'].map(function (k) { return { name: NAME[k] + (bets[k] ? ' <small>(yours)</small>' : ''), best: k === 'banker', frac: EDGE[k] / EDGE.tie, cls: k === 'tie' ? 'l' : 'w', text: (EDGE[k] * 100).toFixed(2) + '%' }; }), 'House edge: what the casino keeps per $100 bet') +
      '<p class="coach-line">' + line + '</p>';
    document.querySelectorAll('.bac-spot[data-bet]').forEach(function (b) {
      var k = b.dataset.bet, em = b.querySelector('.spot-odds');
      if (!em) { em = document.createElement('em'); em.className = 'spot-odds'; b.insertBefore(em, b.querySelector('.bac-stack')); }
      em.textContent = C.hints() ? 'wins ' + C.pct(ODDS[k], 1) + ' · edge ' + (EDGE[k] * 100).toFixed(2) + '%' : '';
    });
  }
  function rulesHtml() {
    return '<h2>Baccarat drawing rules</h2><p>Nobody decides anything once the cards are out. The dealer follows these rules.</p>' +
      '<h3>Card values</h3><p>Aces count 1, 2 through 9 count face value, and 10, J, Q and K count 0. Only the last digit of the total counts: 7 + 8 = 15 counts as 5.</p>' +
      '<h3>Naturals</h3><p>If either hand totals 8 or 9 on the first two cards, both hands stand.</p>' +
      '<h3>Player</h3><p>Draws a third card on 0–5. Stands on 6 or 7.</p>' +
      '<h3>Banker</h3><p>If Player stood, Banker draws on 0–5 and stands on 6 or 7. If Player drew, Banker follows the Player\'s third card:</p>' +
      '<table class="stat-table"><thead><tr><th>Banker total</th><th>Draws when Player\'s third card is</th></tr></thead><tbody>' +
      '<tr><td>0–2</td><td>Anything</td></tr><tr><td>3</td><td>Anything but 8</td></tr><tr><td>4</td><td>2–7</td></tr><tr><td>5</td><td>4–7</td></tr><tr><td>6</td><td>6–7</td></tr><tr><td>7</td><td>Stands</td></tr></tbody></table>';
  }

  // ---------- wiring ----------
  chips = C.chipRack($('bcChips'), [1, 5, 25, 100, 500], null, 5);
  document.querySelectorAll('.bac-spot').forEach(function (b) { b.onclick = function () { place(b.dataset.bet); }; });
  $('bcDeal').onclick = deal;
  $('bcClear').onclick = clearBets;
  $('bcRebet').onclick = rebet;
  $('bcUndo').onclick = function () { if (dealing || !undo.length) return; var u = undo.pop(); bets[u.spot] -= u.amt; wallet.give(u.amt); render(); };
  $('bcRules').onclick = function () { C.openModal(rulesHtml()); };
  document.addEventListener('keydown', function (e) { if (visible && !$('modal').open && e.key === 'Enter') { e.preventDefault(); deal(); } });
  C.onChange(function () { if (visible) render(); });
  // Closing or reloading returns chips still on the layout (or out in a hand that didn't finish).
  window.addEventListener('pagehide', function () {
    if (dealing && roundWager) { wallet.give(roundWager); roundWager = 0; bets = { player: 0, tie: 0, banker: 0 }; }
    else if (totalBets()) { wallet.give(totalBets()); bets = { player: 0, tie: 0, banker: 0 }; }
  });

  C.register('baccarat', {
    enter: function () { visible = true; render(); C.firstVisitGuide('baccarat'); },
    leave: function () { visible = false; if (!dealing && totalBets()) clearBets(); },
    fresh: function () { if (dealing) return; if (totalBets()) clearBets(); P = []; B = []; outcome = null; lastBets = null; undo = []; },
    canLeave: function () { return !dealing; },
    busy: function () { return dealing; },
  });
  root.Baccarat = { total: total, bankerDraws: bankerDraws, val: val };
})(this);
