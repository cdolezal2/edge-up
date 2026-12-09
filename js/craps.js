/*
 * Craps table: pass/don't pass with odds, come/don't come, place bets, field, hardways and props.
 * Payouts are rounded down to whole dollars like a real table, and every edge shown is computed from the
 * actual payout for the actual amount bet.
 */
(function () {
  'use strict';
  var C = Core, $ = C.$, money = C.money, wallet = C.wallet;

  var WAYS = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
  var POINTS = [4, 5, 6, 8, 9, 10];
  var PLACE_PAY = { 4: 9 / 5, 5: 7 / 5, 6: 7 / 6, 8: 7 / 6, 9: 7 / 5, 10: 9 / 5 };
  var ODDS_PAY = { 4: 2, 5: 3 / 2, 6: 6 / 5, 8: 6 / 5, 9: 3 / 2, 10: 2 };
  var MAX_ODDS = { 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3 };
  var HARD_PAY = { 4: 7, 6: 9, 8: 9, 10: 7 };
  var PROPS = {
    any7: { label: 'Any 7', pay: 4, wins: function (t) { return t === 7; } },
    anycraps: { label: 'Any craps', pay: 7, wins: function (t) { return t === 2 || t === 3 || t === 12; } },
    aces: { label: 'Aces (2)', pay: 30, wins: function (t) { return t === 2; } },
    acedeuce: { label: 'Ace-deuce (3)', pay: 15, wins: function (t) { return t === 3; } },
    yo: { label: 'Yo (11)', pay: 15, wins: function (t) { return t === 11; } },
    twelve: { label: 'Twelve', pay: 30, wins: function (t) { return t === 12; } },
  };
  var LINE_MIN = 5;
  function floorPay(stake, ratio) { return Math.floor(stake * ratio + 1e-9); }

  var S = { point: null, bets: newBets() };
  function newBets() { return { pass: 0, dp: 0, passOdds: 0, dpOdds: 0, come: 0, dc: 0, comeOn: {}, dcOn: {}, place: {}, hard: {}, field: 0, any7: 0, anycraps: 0, aces: 0, acedeuce: 0, yo: 0, twelve: 0 }; }
  var undo = [], rolling = false, visible = false, chips, history = C.load('crHistory', []), dice = [3, 4];
  var placeEdge = {}; // path -> edge recorded when the money went down (for stats)

  // ---------- bet access by path ("pass", "place.6", "hard.8", "comeOn.5") ----------
  function get(b, path) { var p = path.split('.'); return p.length === 1 ? b[p[0]] || 0 : (b[p[0]][p[1]] || 0); }
  function set(b, path, v) { var p = path.split('.'); if (p.length === 1) b[p[0]] = v; else if (v) b[p[0]][p[1]] = v; else delete b[p[0]][p[1]]; }
  function allPaths(b) {
    var out = [];
    ['pass', 'dp', 'passOdds', 'dpOdds', 'come', 'dc', 'field'].concat(Object.keys(PROPS)).forEach(function (k) { if (b[k]) out.push(k); });
    ['comeOn', 'dcOn', 'place', 'hard'].forEach(function (g) { Object.keys(b[g]).forEach(function (n) { if (b[g][n]) out.push(g + '.' + n); }); });
    return out;
  }
  function label(path) {
    var p = path.split('.'), n = p[1];
    return {
      pass: 'Pass line', dp: 'Don\'t pass', passOdds: 'Pass odds', dpOdds: 'Don\'t pass odds (lay)', come: 'Come', dc: 'Don\'t come', field: 'Field',
      comeOn: 'Come bet on ' + n, dcOn: 'Don\'t come on ' + n, place: 'Place ' + n, hard: 'Hard ' + n,
    }[p[0]] || PROPS[p[0]].label;
  }
  function total(b) { return allPaths(b || S.bets).reduce(function (s, p) { return s + get(S.bets, p); }, 0); }

  // ---------- resolving a roll (pure on a state object) ----------
  function resolve(st, d1, d2) {
    var t = d1 + d2, hardRoll = d1 === d2, b = st.bets, on = st.point !== null;
    var r = { net: 0, back: 0, wagered: 0, events: [] };
    function win(path, profit, down) { var stake = get(b, path); r.net += profit; r.back += profit + (down ? stake : 0); r.wagered += stake; r.events.push({ path: path, amt: profit, stake: stake }); if (down) set(b, path, 0); }
    function lose(path) { var stake = get(b, path); r.net -= stake; r.wagered += stake; r.events.push({ path: path, amt: -stake, stake: stake }); set(b, path, 0); }
    function push(path) { var stake = get(b, path); r.back += stake; r.wagered += stake; r.events.push({ path: path, amt: 0, stake: stake }); set(b, path, 0); }

    // one-roll bets
    if (b.field) { if (t === 2) win('field', b.field * 2, true); else if (t === 12) win('field', b.field * 3, true); else if ([3, 4, 9, 10, 11].indexOf(t) >= 0) win('field', b.field, true); else lose('field'); }
    Object.keys(PROPS).forEach(function (k) { if (b[k]) { if (PROPS[k].wins(t)) win(k, b[k] * PROPS[k].pay, true); else lose(k); } });
    // hardways and place bets are off on the come-out roll
    if (on) {
      Object.keys(b.hard).forEach(function (n) { n = +n; if (t === 7) lose('hard.' + n); else if (t === n) { if (hardRoll) win('hard.' + n, b.hard[n] * HARD_PAY[n], false); else lose('hard.' + n); } });
      Object.keys(b.place).forEach(function (n) { n = +n; if (t === 7) lose('place.' + n); else if (t === n) win('place.' + n, floorPay(b.place[n], PLACE_PAY[n]), false); });
    }
    // come bets already on numbers (they work on every roll)
    Object.keys(b.comeOn).forEach(function (n) { n = +n; if (t === 7) lose('comeOn.' + n); else if (t === n) win('comeOn.' + n, b.comeOn[n], true); });
    Object.keys(b.dcOn).forEach(function (n) { n = +n; if (t === 7) win('dcOn.' + n, b.dcOn[n], true); else if (t === n) lose('dcOn.' + n); });
    // come / don't come waiting in the box
    if (b.come) { if (t === 7 || t === 11) win('come', b.come, true); else if (t === 2 || t === 3 || t === 12) lose('come'); else { b.comeOn[t] = (b.comeOn[t] || 0) + b.come; r.events.push({ path: 'come', moved: t }); b.come = 0; } }
    if (b.dc) { if (t === 2 || t === 3) win('dc', b.dc, true); else if (t === 12) push('dc'); else if (t === 7 || t === 11) lose('dc'); else { b.dcOn[t] = (b.dcOn[t] || 0) + b.dc; r.events.push({ path: 'dc', moved: t }); b.dc = 0; } }
    // line bets
    if (!on) {
      if (t === 7 || t === 11) { if (b.pass) win('pass', b.pass, true); if (b.dp) lose('dp'); }
      else if (t === 2 || t === 3) { if (b.pass) lose('pass'); if (b.dp) win('dp', b.dp, true); }
      else if (t === 12) { if (b.pass) lose('pass'); if (b.dp) push('dp'); }
      else { st.point = t; r.newPoint = t; }
    } else if (t === st.point) {
      if (b.pass) win('pass', b.pass, true); if (b.passOdds) win('passOdds', floorPay(b.passOdds, ODDS_PAY[t]), true);
      if (b.dp) lose('dp'); if (b.dpOdds) lose('dpOdds');
      st.point = null; r.pointMade = true;
    } else if (t === 7) {
      if (b.pass) lose('pass'); if (b.passOdds) lose('passOdds');
      if (b.dp) win('dp', b.dp, true); if (b.dpOdds) win('dpOdds', floorPay(b.dpOdds, 1 / ODDS_PAY[st.point]), true);
      st.point = null; r.sevenOut = true;
    }
    return r;
  }
  function clone(st) { return JSON.parse(JSON.stringify(st)); }

  // ---------- odds for teaching ----------
  // Chance the bet wins / loses before it's decided, from the current state, plus the payout per $1 for this stake.
  function betOdds(path, st) {
    st = st || S; var p = path.split('.'), k = p[0], n = +p[1], amt = get(st.bets, path), pt = st.point, w, l, pay;
    var COME_OUT_WIN = 244 / 495, DP_WIN = 949 / 1980, DP_PUSH = 1 / 36;
    switch (k) {
      case 'pass': if (pt) { w = WAYS[pt] / (WAYS[pt] + 6); } else w = COME_OUT_WIN; l = 1 - w; pay = 1; break;
      case 'come': w = COME_OUT_WIN; l = 1 - w; pay = 1; break;
      case 'dp': if (pt) { w = 6 / (WAYS[pt] + 6); l = 1 - w; } else { w = DP_WIN; l = 1 - w - DP_PUSH; } pay = 1; break;
      case 'dc': w = DP_WIN; l = 1 - w - DP_PUSH; pay = 1; break;
      case 'passOdds': w = WAYS[pt] / (WAYS[pt] + 6); l = 1 - w; pay = floorPay(amt, ODDS_PAY[pt]) / amt; break;
      case 'dpOdds': w = 6 / (WAYS[pt] + 6); l = 1 - w; pay = floorPay(amt, 1 / ODDS_PAY[pt]) / amt; break;
      case 'comeOn': w = WAYS[n] / (WAYS[n] + 6); l = 1 - w; pay = 1; break;
      case 'dcOn': w = 6 / (WAYS[n] + 6); l = 1 - w; pay = 1; break;
      case 'place': w = WAYS[n] / (WAYS[n] + 6); l = 1 - w; pay = floorPay(amt, PLACE_PAY[n]) / amt; break;
      case 'hard': w = 1 / (WAYS[n] + 6); l = 1 - w; pay = HARD_PAY[n]; break;
      case 'field': w = 16 / 36; l = 20 / 36; pay = (14 + 2 + 3) / 16; break; // average payout: 2 pays 2x, 12 pays 3x
      default: var ways = 0; for (var t = 2; t <= 12; t++) if (PROPS[k].wins(t)) ways += WAYS[t]; w = ways / 36; l = 1 - w; pay = PROPS[k].pay;
    }
    var e = -(w * pay - l);
    // Line and come bets are judged over their whole life (the point-stage odds alone would look scary or rosy).
    if (k === 'pass' || k === 'come' || k === 'comeOn') e = 0.0141;
    if (k === 'dp' || k === 'dc' || k === 'dcOn') e = 0.0136;
    return { win: w, lose: l, edge: Math.abs(e) < 1e-9 ? 0 : e };
  }
  // Edge of a bet of `amt` at `path` if placed now (used to warn about bad amounts).
  function edgeIfPlaced(path, amt) { var st = clone(S); set(st.bets, path, amt); return betOdds(path, st).edge; }

  // ---------- placing ----------
  function canPlace(path) {
    var k = path.split('.')[0], on = S.point !== null, b = S.bets;
    if ((k === 'pass' || k === 'dp') && on) return k === 'pass' ? 'The pass line only takes bets on the come-out roll. Use Come to make the same bet now.' : 'Don\'t pass only takes bets on the come-out roll. Use Don\'t Come.';
    if ((k === 'come' || k === 'dc') && !on) return 'Come bets open once a point is set. On the come-out roll, use the pass line.';
    if (k === 'passOdds') { if (!on || !b.pass) return 'Odds go behind a pass line bet after the point is set.'; }
    if (k === 'dpOdds') { if (!on || !b.dp) return 'Lay odds go behind a don\'t pass bet after the point is set.'; }
    return '';
  }
  function place(path) {
    if (rolling) return;
    var why = canPlace(path); if (why) { C.toast(why, 'bad', 3200); return; }
    var amt = chips.value(), cur = get(S.bets, path), k = path.split('.')[0];
    if (k === 'passOdds' || k === 'dpOdds') {
      var max = k === 'passOdds' ? S.bets.pass * MAX_ODDS[S.point] : S.bets.dp * 6;
      if (cur >= max) { C.toast('That\'s the table maximum: ' + (k === 'passOdds' ? MAX_ODDS[S.point] + '× your pass line' : '6× your don\'t pass') + '.', 'bad'); return; }
      amt = Math.min(amt, max - cur);
    }
    if (!wallet.take(amt)) { C.toast('Not enough chips.', 'bad', 1600); return; }
    set(S.bets, path, cur + amt);
    placeEdge[path] = betOdds(path).edge;
    undo.push({ path: path, amount: amt });
    landPath = path; render(); landPath = null;
    var target = $('crBoard').querySelector('[data-chip-path="' + path + '"]') || $('crBoard').querySelector('[data-bet="' + path + '"]');
    C.flyChip($('crChips').querySelector('.chip.selected'), target, amt);
  }
  function removable(path) {
    var k = path.split('.')[0];
    if (k === 'pass' && S.point !== null) return false; // a pass line bet is a contract once the point is set
    if (k === 'comeOn') return false;
    return true;
  }
  function takeDown() {
    var n = 0;
    allPaths(S.bets).forEach(function (p) { if (removable(p)) { wallet.give(get(S.bets, p)); set(S.bets, p, 0); n++; } });
    if (S.bets.dp === 0 && S.bets.dpOdds) { wallet.give(S.bets.dpOdds); S.bets.dpOdds = 0; }
    undo = []; render();
    if (!n) C.toast('Nothing to take down. Pass line and come bets on a number stay up until they win or lose.', '', 3000);
  }

  // ---------- rebet ----------
  // Puts back bets you had out before the last roll that are missing now, as long as they can be placed.
  var lastBets = [];
  function rebetPlan() {
    var plan = [];
    lastBets.forEach(function (lb) {
      var k = lb.path.split('.')[0];
      if (k === 'comeOn' || k === 'dcOn') return; // the dealer moves these; you can't place them directly
      if (canPlace(lb.path)) return;
      var cur = get(S.bets, lb.path), add = lb.amt - cur;
      if (k === 'passOdds') add = Math.min(add, S.bets.pass * MAX_ODDS[S.point] - cur);
      if (k === 'dpOdds') add = Math.min(add, S.bets.dp * 6 - cur);
      if (add > 0) plan.push({ path: lb.path, amt: add });
    });
    return plan;
  }
  function rebet() {
    if (rolling) return;
    var plan = rebetPlan(); if (!plan.length) return;
    // Line bets first, so odds behind them become legal.
    plan.sort(function (a, b) { return /Odds/.test(a.path) - /Odds/.test(b.path); });
    var need = plan.reduce(function (s, p) { return s + p.amt; }, 0);
    if (need > wallet.balance) { C.toast('Rebet needs ' + money(need) + '. You have ' + money(wallet.balance) + '.', 'bad', 2400); return; }
    plan.forEach(function (p) {
      wallet.take(p.amt); set(S.bets, p.path, get(S.bets, p.path) + p.amt);
      placeEdge[p.path] = betOdds(p.path).edge; undo.push({ path: p.path, amount: p.amt });
    });
    render();
  }

  // ---------- rolling ----------
  async function roll() {
    if (rolling) return;
    var b = S.bets;
    if (!total()) { C.toast('Place a bet first. New players should start with the Pass Line.', 'bad', 2600); return; }
    var lineLow = ['pass', 'dp', 'come', 'dc'].filter(function (k) { return b[k] && b[k] < LINE_MIN; });
    if (lineLow.length) { C.toast('Line bets have a ' + money(LINE_MIN) + ' minimum.', 'bad'); return; }
    rolling = true; C.hideToast(); render();
    lastBets = allPaths(S.bets).map(function (p) { return { path: p, amt: get(S.bets, p) }; });
    var d1 = 1 + C.randInt(6), d2 = 1 + C.randInt(6);
    var el = $('crDice'); el.classList.add('rolling');
    for (var i = 0; i < 7; i++) { dice = [1 + Math.floor(Math.random() * 6), 1 + Math.floor(Math.random() * 6)]; renderDice(); await C.sleep(80); }
    el.classList.remove('rolling');
    dice = [d1, d2]; renderDice();
    C.tally('craps', 'rolls'); C.tally('craps', 't' + (d1 + d2));
    var wasPoint = S.point;
    var r = resolve(S, d1, d2);
    wallet.give(r.back);
    if (r.wagered > 0) {
      C.recordRound('craps', { wagered: r.wagered, net: r.net, edge: weightedEdge(r) });
    }
    history.unshift({ t: d1 + d2, h: d1 === d2 }); history = history.slice(0, 16); C.save('crHistory', history);
    undo = [];
    var call = callout(d1, d2, wasPoint, r);
    var lines = r.events.filter(function (e) { return !e.moved; }).map(function (e) { return label(e.path) + ' ' + (e.amt > 0 ? '+' + money(e.amt) : e.amt < 0 ? money(e.amt) : 'push'); });
    C.toast('<b>' + call + '</b>' + (lines.length ? '<br>' + lines.join(' · ') : ''), r.net > 0 ? 'good' : r.net < 0 ? 'bad' : '', 4200);
    rolling = false; render();
    C.checkBroke(1);
  }
  // Money-weighted house edge of the bets this roll decided, using each bet's edge when it was placed.
  function weightedEdge(r) {
    var w = 0, m = 0;
    r.events.forEach(function (e) { var ed = placeEdge[e.path]; if (e.moved || typeof ed !== 'number' || !e.stake) return; w += Math.max(ed, 0) * e.stake; m += e.stake; });
    return m ? w / m : 0;
  }
  function callout(d1, d2, wasPoint, r) {
    var t = d1 + d2, names = { 2: 'Aces', 3: 'Ace-deuce', 11: 'Yo-eleven', 12: 'Twelve, craps' };
    var s = t + (d1 === d2 && t >= 4 && t <= 10 ? ' the hard way' : '') + (names[t] ? ' (' + names[t] + ')' : '') + '.';
    if (r.newPoint) s += ' The point is ' + t + '.';
    else if (r.pointMade) s += ' Winner! Point made.';
    else if (r.sevenOut) s += ' Seven out.';
    else if (wasPoint === null && (t === 7 || t === 11)) s += ' Front-line winner.';
    else if (wasPoint === null) s += ' Craps.';
    return s;
  }

  // ---------- teaching ----------
  function nextRollTable() {
    var groups = {};
    for (var a = 1; a <= 6; a++) for (var b = 1; b <= 6; b++) {
      var r = resolve(clone(S), a, b), t = a + b, key = t + (a === b && t >= 4 && t <= 10 && Object.keys(S.bets.hard).length ? 'h' : '');
      groups[key] = groups[key] || { t: t, hard: key.slice(-1) === 'h', ways: 0, net: r.net };
      groups[key].ways++;
    }
    return Object.keys(groups).map(function (k) { return groups[k]; }).sort(function (x, y) { return x.t - y.t || (x.hard ? 1 : -1); });
  }
  // ---------- bet sizes ----------
  // Tables can't pay cents, so a payout that doesn't come out even is rounded down. These are the amounts that pay in full.
  function sizeEdge(n, ratio, amt, lay) {
    var w = lay ? 6 / (WAYS[n] + 6) : WAYS[n] / (WAYS[n] + 6);
    return -(w * floorPay(amt, ratio) - (1 - w) * amt) / amt;
  }
  var SIZES = [
    ['Place 6 or 8', 6, 7 / 6, '7 to 6', 6, false, 5],
    ['Place 5 or 9', 5, 7 / 5, '7 to 5', 5, false, 6],
    ['Place 4 or 10', 4, 9 / 5, '9 to 5', 5, false, 6],
    ['Odds on 6 or 8', 6, 6 / 5, '6 to 5', 5, false, 6],
    ['Odds on 5 or 9', 5, 3 / 2, '3 to 2', 2, false, 5],
    ['Odds on 4 or 10', 4, 2, '2 to 1', 1, false, 0],
    ['Lay odds on 6 or 8', 6, 5 / 6, '5 to 6', 6, true, 5],
    ['Lay odds on 5 or 9', 5, 2 / 3, '2 to 3', 3, true, 5],
    ['Lay odds on 4 or 10', 4, 1 / 2, '1 to 2', 2, true, 5],
  ];
  function sizesHtml() {
    var pct = function (x) { return x < 1e-9 ? '0%' : (x * 100).toFixed(2) + '%'; };
    var rows = SIZES.map(function (r) {
      var good = r[4] === 1 ? 'Any amount' : 'Multiples of $' + r[4], unit = r[4] === 1 ? 10 : r[4] * Math.max(1, Math.round(5 / r[4]));
      var ex = r[6] ? money(r[6]) + ' pays ' + money(floorPay(r[6], r[2])) + ', edge ' + pct(sizeEdge(r[1], r[2], r[6], r[5])) : 'Always pays in full';
      return '<tr><td>' + r[0] + '</td><td>' + r[3] + '</td><td><b>' + good + '</b><br><small>' + money(unit) + ' pays ' + money(floorPay(unit, r[2])) + ', edge ' + pct(sizeEdge(r[1], r[2], unit, r[5])) + '</small></td><td><small>' + ex + '</small></td></tr>';
    }).join('');
    return '<h2>Bet sizes that pay in full</h2><p>A craps table can\'t pay cents, so when a payout doesn\'t come out even, it gets rounded down. That quietly raises the house edge. Bet these amounts and you get paid every cent.</p>' +
      '<table class="stat-table"><thead><tr><th>Bet</th><th>Pays</th><th>Bet in</th><th>Wrong amount</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '<h3>Easy way to remember</h3><ul><li><b>6 and 8 come in sixes</b> when you place them, and in fives when you take odds.</li><li><b>Everything else you place comes in fives.</b></li><li><b>Odds on 5 and 9 need even amounts</b>, since 3 to 2 on an odd amount leaves half a dollar.</li><li><b>Laying odds</b> (behind don\'t pass) works the other way: sixes on 6 and 8, threes on 5 and 9, twos on 4 and 10.</li></ul>' +
      '<p class="legend">Odds bets have no house edge when they\'re paid in full, which is why rounding matters most there. The pass line and come bets pay even money, so any amount works.</p>';
  }
  $('crSizes').onclick = function () { C.openModal(sizesHtml()); };
  document.addEventListener('click', function (e) { if (e.target.closest && e.target.closest('[data-crsizes]')) C.openModal(sizesHtml()); });

  function tips() {
    var b = S.bets, out = [], on = S.point !== null;
    if (!total()) {
      out.push(on ? '<b>The point is ' + S.point + '.</b> You can\'t join the pass line now, but a <b>Come</b> bet works the same way starting from the next roll. <b>Place the 6 or 8</b> (bet $6 at a time) is also a good low-edge bet.'
        : '<b>Start with the Pass Line.</b> It\'s one of the best bets in the casino (1.41% house edge). Once a point is set, add <b>Odds</b> behind it: the only bet in the casino with no house edge at all.');
      return out;
    }
    if (on && b.pass && b.passOdds < b.pass * MAX_ODDS[S.point]) out.push('<b>Add odds behind your pass line</b> (up to ' + money(b.pass * MAX_ODDS[S.point] - b.passOdds) + ' more). Odds have zero house edge, so they pull your overall edge down.');
    if (on && b.dp && b.dpOdds < b.dp * 6) out.push('<b>You can lay odds behind don\'t pass</b> (up to ' + money(b.dp * 6 - b.dpOdds) + ' more). Like pass odds, they carry no house edge.');
    [6, 8].forEach(function (n) { var a = b.place[n]; if (a && a % 6) out.push('<b>Bet the ' + n + ' in multiples of $6.</b> Your ' + money(a) + ' gets paid ' + money(floorPay(a, 7 / 6)) + ' because the table can\'t pay cents. That raises the edge to ' + C.pct(edgeIfPlaced('place.' + n, a), 2) + ' (it\'s 1.52% in $6 units). <button class="link" data-crsizes>See bet sizes</button>'); });
    [4, 5, 9, 10].forEach(function (n) { var a = b.place[n]; if (a && a % 5) out.push('<b>Bet the ' + n + ' in multiples of $5</b> to get the full payout. <button class="link" data-crsizes>See bet sizes</button>'); });
    if (b.passOdds && on && ODDS_PAY[S.point] !== 2 && floorPay(b.passOdds, ODDS_PAY[S.point]) !== b.passOdds * ODDS_PAY[S.point]) out.push('<b>Round your odds bet</b> so it pays in whole dollars (even amounts on 5/9, multiples of $5 on 6/8). Otherwise the table shorts you a few cents. <button class="link" data-crsizes>See bet sizes</button>');
    if (b.dpOdds && on && floorPay(b.dpOdds, 1 / ODDS_PAY[S.point]) !== b.dpOdds / ODDS_PAY[S.point]) out.push('<b>Round your lay bet</b> so it pays in whole dollars (multiples of $' + { 4: 2, 10: 2, 5: 3, 9: 3, 6: 6, 8: 6 }[S.point] + ' against the ' + S.point + '). <button class="link" data-crsizes>See bet sizes</button>');
    if (b.pass && b.dp) out.push('<b>Pass and don\'t pass cancel each other.</b> The only roll that matters is a come-out 12, where pass loses and don\'t pass only pushes. It\'s pure cost.');
    if (!on && b.pass && b.anycraps) out.push('<b>Hedging with Any Craps</b> protects your pass line from a come-out 2, 3 or 12, but you\'re paying an 11.1% edge to insure a 1.41% bet. Over time the insurance costs more than it saves.');
    if (b.field && b.place[5] && b.place[6] && b.place[8]) out.push('<b>This is the Iron Cross</b>: field plus place 5, 6 and 8 wins on every roll except 7. It feels safe, but 7 is the most common roll (17%) and wipes out all four bets at once.');
    var props = Object.keys(PROPS).some(function (k) { return b[k]; }) || Object.keys(b.hard).length;
    if (props) out.push('<b>Center bets</b> (any 7, hardways, yo, craps) carry 9 to 17% house edges. They\'re fun, but they\'re where the casino makes its money.');
    if (b.field) out.push('The <b>field</b> wins 16 of 36 rolls. With 2 paying double and 12 paying triple, its edge is 2.78%.');
    return out;
  }
  function renderCoach() {
    var el = $('crCoach');
    if (!C.teach()) { el.hidden = true; return; }
    el.hidden = false;
    var paths = allPaths(S.bets), html = '<div class="coach-head"><span class="rec">' + (S.point ? 'Point is ' + S.point : 'Come-out roll') + '</span><span class="sub">' +
      (S.point ? 'shooter wants ' + S.point + ' before 7 (' + C.pct(WAYS[S.point] / (WAYS[S.point] + 6)) + ' chance)' : '7 or 11 wins the pass line, 2, 3 or 12 loses') + '</span></div>';
    if (paths.length) {
      var rows = nextRollTable(), help = 0, hurt = 0;
      rows.forEach(function (g) { if (g.net > 0.001) help += g.ways; else if (g.net < -0.001) hurt += g.ways; });
      html += '<div class="roll-grid">' + rows.map(function (g) {
        return '<div class="rg ' + (g.net > 0.001 ? 'up' : g.net < -0.001 ? 'down' : '') + '"><b>' + g.t + (g.hard ? 'H' : '') + '</b><small>' + C.pct(g.ways / 36) + '</small><span>' + (Math.abs(g.net) < 0.001 ? '—' : money(g.net, { plus: true })) + '</span></div>';
      }).join('') + '</div>';
      var tw = 0, te = 0;
      var trs = paths.map(function (p) {
        var o = betOdds(p), a = get(S.bets, p); tw += a; te += o.edge * a;
        var active = !(S.point === null && (p.indexOf('place.') === 0 || p.indexOf('hard.') === 0));
        return '<tr><td>' + label(p) + (active ? '' : ' <small>(off this roll)</small>') + '</td><td>' + money(a) + '</td><td>' + C.pct(o.win) + '</td><td class="' + (o.edge > 0.05 ? 'warn' : o.edge < 0 ? 'good' : '') + '">' + (o.edge < -0.0001 ? 'You +' + C.pct(-o.edge, 1) : C.pct(o.edge, 2)) + '</td></tr>';
      }).join('');
      var t = tips();
      html += '<p class="coach-line">The next roll helps you ' + C.pct(help / 36) + ' of the time and hurts you ' + C.pct(hurt / 36) + '. Your bets cost <b>' + (te / tw < 0 ? 'nothing: they lean your way' : C.pct(te / tw, 2)) + '</b> combined.</p>' + (t.length ? '<p class="coach-line">' + t[0] + '</p>' : '') +
        '<details class="coach-more"><summary>Your bets</summary><table class="moves"><thead><tr><th>Bet</th><th>Amount</th><th>Wins</th><th>House edge</th></tr></thead><tbody>' + trs + '</tbody></table>' +
        (Object.keys(S.bets.hard).length ? '<p class="ins">H = rolled as a pair.</p>' : '') +
        (t.length > 1 ? '<ul class="tips">' + t.slice(1).map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>' : '') + '</details>';
    } else {
      var t0 = tips();
      if (t0.length) html += '<p class="coach-line">' + t0[0] + '</p>';
    }
    el.innerHTML = html;
  }

  // ---------- board ----------
  function cellChip(path, extraLabel) {
    var a = get(S.bets, path); if (!a) return '';
    var land = path === landPath ? ' land' : '';
    return '<span class="table-chip inline ' + chipClass(a) + land + '" data-chip-path="' + path + '">' + (extraLabel || '') + shortMoney(a) + '</span>';
  }
  var landPath = null;
  function chipClass(a) { return a >= 500 ? 'c500' : a >= 100 ? 'c100' : a >= 25 ? 'c25' : a >= 5 ? 'c5' : 'c1'; }
  function shortMoney(a) { return a >= 1000 ? (a / 1000).toFixed(a % 1000 ? 1 : 0) + 'k' : String(a); }

  function buildBoard() {
    var on = S.point !== null, b = S.bets;
    var nums = POINTS.map(function (n) {
      var name = n === 6 ? 'SIX' : n === 9 ? 'NINE' : n;
      return '<button class="cr-num' + (S.point === n ? ' is-point' : '') + '" data-bet="place.' + n + '">' +
        (S.point === n ? '<span class="puck on">ON</span>' : '') + '<span class="num">' + name + '</span>' +
        '<span class="stack-row">' + cellChip('place.' + n) + cellChip('comeOn.' + n, 'C ') + cellChip('dcOn.' + n, 'DC ') + '</span></button>';
    }).join('');
    var hard = [6, 10, 8, 4].map(function (n) { return '<button class="cr-prop" data-bet="hard.' + n + '"><b>Hard ' + n + '</b><small>' + HARD_PAY[n] + ' to 1</small>' + cellChip('hard.' + n) + '</button>'; }).join('');
    var props = ['any7', 'anycraps', 'aces', 'acedeuce', 'yo', 'twelve'].map(function (k) { return '<button class="cr-prop' + (k === 'any7' ? ' wide' : k === 'anycraps' ? ' wide' : '') + '" data-bet="' + k + '"><b>' + PROPS[k].label + '</b><small>' + PROPS[k].pay + ' to 1</small>' + cellChip(k) + '</button>'; }).join('');
    $('crBoard').innerHTML =
      '<div class="cr-main">' +
        '<div class="cr-row cr-points"><button class="cr-dc" data-bet="dc"><span>DON\'T COME</span><small>Bar 12</small>' + cellChip('dc') + (on ? '' : '<span class="puck off">OFF</span>') + '</button>' + nums + '</div>' +
        '<button class="cr-row cr-come" data-bet="come"><span>COME</span>' + cellChip('come') + '</button>' +
        '<button class="cr-row cr-field" data-bet="field"><span>FIELD</span><small>2 pays double · 3 · 4 · 9 · 10 · 11 · 12 pays triple</small>' + cellChip('field') + '</button>' +
        '<div class="cr-row cr-line"><button class="cr-dp" data-bet="dp"><span>DON\'T PASS BAR</span><small>12 pushes</small>' + cellChip('dp') + '</button>' +
          '<button class="cr-odds' + (on && b.dp ? '' : ' disabled') + '" data-bet="dpOdds"><span>Lay odds</span>' + cellChip('dpOdds') + '</button></div>' +
        '<div class="cr-row cr-line"><button class="cr-pass" data-bet="pass"><span>PASS LINE</span>' + cellChip('pass') + '</button>' +
          '<button class="cr-odds' + (on && b.pass ? '' : ' disabled') + '" data-bet="passOdds"><span>Odds</span><small>' + (on ? MAX_ODDS[S.point] + '× max' : '') + '</small>' + cellChip('passOdds') + '</button></div>' +
      '</div>' +
      '<div class="cr-center"><div class="label">One roll &amp; hardways</div><div class="cr-props">' + hard + props + '</div></div>';
    $('crBoard').querySelectorAll('[data-bet]').forEach(function (el) { el.onclick = function () { place(el.dataset.bet); }; });
  }

  function renderDice() {
    function face(n) { var pips = { 1: [5], 2: [1, 9], 3: [1, 5, 9], 4: [1, 3, 7, 9], 5: [1, 3, 5, 7, 9], 6: [1, 3, 4, 6, 7, 9] }[n]; var h = ''; for (var i = 1; i <= 9; i++) h += '<span' + (pips.indexOf(i) >= 0 ? ' class="pip-on"' : '') + '></span>'; return '<div class="die">' + h + '</div>'; }
    $('crDice').innerHTML = face(dice[0]) + face(dice[1]);
  }

  function render() {
    buildBoard(); renderDice();
    $('crTotal').textContent = money(total());
    $('crRoll').disabled = rolling || !total();
    $('crUndo').disabled = rolling || !undo.length;
    $('crClear').disabled = rolling;
    $('crRebet').disabled = rolling || !rebetPlan().length;
    $('crStatus').innerHTML = S.point ? '<span class="puck on">ON</span> Point is <b>' + S.point + '</b>' : '<span class="puck off">OFF</span> Come-out roll';
    $('crHistory').innerHTML = history.map(function (h) { return '<span class="hist ' + (h.t === 7 ? 'red' : 'black') + '">' + h.t + '</span>'; }).join('');
    $('crEdge').textContent = 'House edge 0% to 16.7%, depending on the bet';
    renderCoach();
  }

  // ---------- wiring ----------
  chips = C.chipRack($('crChips'), [1, 5, 25, 100, 500], null, 5);
  $('crRoll').onclick = roll;
  $('crRebet').onclick = rebet;
  $('crClear').onclick = function () { if (!rolling) takeDown(); };
  $('crUndo').onclick = function () {
    if (rolling || !undo.length) return;
    var u = undo.pop(); wallet.give(u.amount); set(S.bets, u.path, get(S.bets, u.path) - u.amount); render();
  };
  C.onChange(function () { if (visible) render(); });
  document.addEventListener('keydown', function (e) { if (visible && !$('modal').open && e.key === 'Enter') { e.preventDefault(); roll(); } });

  if (/debug/.test(location.search)) window.CRC = { state: S, resolve: resolve, betOdds: betOdds, clone: clone };

  // Closing or reloading the page returns every chip on the layout.
  window.addEventListener('pagehide', function () { allPaths(S.bets).forEach(function (p) { wallet.give(get(S.bets, p)); }); S.bets = newBets(); });

  C.register('craps', {
    // A fresh table every visit: no roll history carried over from last time.
    enter: function () { visible = true; history = []; C.save('crHistory', history); undo = []; render(); C.firstVisitGuide('craps'); },
    // Leaving returns every bet still on the layout (contract bets block leaving, see canLeave).
    leave: function () { visible = false; if (!rolling) { allPaths(S.bets).forEach(function (p) { wallet.give(get(S.bets, p)); }); S.bets = newBets(); S.point = null; undo = []; } },
    canLeave: function () {
      if (rolling) return false;
      if (S.point !== null && (S.bets.pass || Object.keys(S.bets.comeOn).length)) return 'Your pass line or come bet is still working. Keep rolling until it wins or loses.';
      return true;
    },
    busy: function () { return rolling; },
  });
})();
