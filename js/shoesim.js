/*
 * Shoe simulator for the counting story: two players at one 6-deck table share every card.
 * Seat 1 counts (Hi-Lo bet ramp, optional count plays and leaving at -1). Seat 2 flat-bets one unit
 * with basic strategy. Rules: 6 decks, dealer stands on soft 17, double after split, late surrender,
 * blackjack pays 3:2. Basic strategy comes from Edge Up's own engine so it matches the rest of the site.
 * Works in the browser (ShoeSim) and in Node (module.exports) for checking the numbers.
 */
(function (root) {
  'use strict';
  var BJref = typeof module !== 'undefined' && module.exports ? require('./engine.js') : root.BJ;
  var RULES = { h17: false, das: true, surrender: true, bjPays: 1.5, decks: 6 };

  // ---------- basic strategy chart from the engine ----------
  var chart = null;
  function buildChart() {
    if (chart) return chart;
    var e = new BJref.Engine(RULES, []), hard = {}, soft = {}, pair = {};
    for (var u = 1; u <= 10; u++) {
      hard[u] = {}; soft[u] = {}; pair[u] = {};
      for (var t = 4; t <= 21; t++) hard[u][t] = e.chartCode({ hard: t, ace: false, pairRank: null, twoCards: true }, u);
      for (var s = 12; s <= 21; s++) soft[u][s] = e.chartCode({ hard: s - 10, ace: true, pairRank: null, twoCards: true }, u);
      for (var r = 1; r <= 10; r++) pair[u][r] = e.chartCode({ hard: r === 1 ? 2 : 2 * r, ace: r === 1, pairRank: r, twoCards: true, canResplit: true }, u);
    }
    return (chart = { hard: hard, soft: soft, pair: pair });
  }

  // ---------- count plays (Hi-Lo, 6 decks, S17): Illustrious 18 and Fab 4 ----------
  // act at or above the index; below it the basic strategy play stands.
  var DEV = [
    { t: 16, u: 10, i: 0, act: 'S' }, { t: 15, u: 10, i: 4, act: 'S' }, { pr: 10, u: 5, i: 5, act: 'P' }, { pr: 10, u: 6, i: 4, act: 'P' },
    { t: 10, u: 10, i: 4, act: 'D' }, { t: 12, u: 3, i: 2, act: 'S' }, { t: 12, u: 2, i: 3, act: 'S' }, { t: 11, u: 1, i: 1, act: 'D' },
    { t: 9, u: 2, i: 1, act: 'D' }, { t: 10, u: 1, i: 4, act: 'D' }, { t: 9, u: 7, i: 3, act: 'D' }, { t: 16, u: 9, i: 5, act: 'S' },
    { t: 13, u: 2, i: -1, act: 'H', below: true }, { t: 12, u: 4, i: 0, act: 'H', below: true }, { t: 12, u: 5, i: -2, act: 'H', below: true },
    { t: 12, u: 6, i: -1, act: 'H', below: true }, { t: 13, u: 3, i: -2, act: 'H', below: true },
  ];
  var FAB = [{ t: 14, u: 10, i: 3 }, { t: 15, u: 10, i: 0 }, { t: 15, u: 9, i: 2 }, { t: 15, u: 1, i: 1 }];

  // ---------- cards: values 1 (Ace) to 10 ----------
  function newShoe(rand) {
    var s = [];
    for (var d = 0; d < 6; d++) for (var v = 1; v <= 13; v++) for (var k = 0; k < 4; k++) s.push(v > 10 ? 10 : v);
    for (var i = s.length - 1; i > 0; i--) { var j = Math.floor(rand() * (i + 1)), x = s[i]; s[i] = s[j]; s[j] = x; }
    return s;
  }
  function hilo(v) { return v >= 2 && v <= 6 ? 1 : v === 1 || v === 10 ? -1 : 0; }
  function total(h) { var t = 0, a = false; for (var i = 0; i < h.length; i++) { t += h[i]; if (h[i] === 1) a = true; } return a && t + 10 <= 21 ? { t: t + 10, soft: true } : { t: t, soft: false }; }

  // Ramps: units by whole true count.
  var RAMPS = {
    8: function (tc) { return tc <= 1 ? 1 : tc === 2 ? 2 : tc === 3 ? 4 : tc === 4 ? 6 : 8; },
    12: function (tc) { return tc <= 1 ? 1 : tc === 2 ? 2 : tc === 3 ? 4 : tc === 4 ? 8 : 12; },
  };

  /**
   * opts: { shoes, pen (fraction dealt, e.g. .75), spread (8 or 12), leave (bool), indexes (bool), rand, onShoe(i) }
   * Returns per-shoe results for both seats plus totals.
   */
  function run(opts) {
    var ch = buildChart(), rand = opts.rand || Math.random, ramp = RAMPS[opts.spread || 8];
    var res = { counter: { net: 0, wagered: 0, hands: 0, shoes: [] }, flat: { net: 0, wagered: 0, hands: 0, shoes: [] } };
    var shoeN = opts.shoes || 1000, cut = Math.round(312 * (opts.pen || 0.75));
    for (var sh = 0; sh < shoeN; sh++) {
      var shoe = newShoe(rand), pos = 0, rc = 0, sat = true, cNet = 0, fNet = 0;
      var draw = function () { var v = shoe[pos++]; rc += hilo(v); return v; };
      while (pos < cut) {
        var tc = Math.trunc(rc / Math.max(0.5, (312 - pos) / 52));
        if (opts.leave && sat && tc <= -1) sat = false; // the counter gets up and leaves this shoe
        var seats = [];
        if (sat) seats.push({ who: 'counter', bet: ramp(tc), count: true });
        seats.push({ who: 'flat', bet: 1, count: false });
        // deal: one card each, dealer up, second card each, dealer hole
        seats.forEach(function (s) { s.hands = [{ c: [draw()], bet: s.bet }]; });
        var up = draw();
        seats.forEach(function (s) { s.hands[0].c.push(draw()); });
        var hole = shoe[pos++]; // counted when it's turned over
        var dealerBJ = (up === 1 && hole === 10) || (up === 10 && hole === 1);
        seats.forEach(function (s) {
          var R = res[s.who]; R.hands++; R.wagered += s.bet; s.net = 0;
          // insurance for the counter at +3 or more
          if (up === 1 && s.count && opts.indexes && tc >= 3) { R.wagered += s.bet / 2; s.net += dealerBJ ? s.bet : -s.bet / 2; }
          var h = s.hands[0].c, pbj = total(h).t === 21;
          if (pbj) { s.net += dealerBJ ? 0 : 1.5 * s.bet; s.done = true; }
          else if (dealerBJ) { s.net -= s.bet; s.done = true; }
        });
        if (!dealerBJ) {
          seats.forEach(function (s) {
            if (s.done) return;
            var R = res[s.who];
            for (var hi = 0; hi < s.hands.length; hi++) {
              var H = s.hands[hi];
              while (true) {
                var two = H.c.length === 2, tt = total(H.c), t = tt.t;
                if (t >= 21 || H.splitAce) break;
                var code;
                var isPair = two && H.c[0] === H.c[1] && s.hands.length < 4;
                if (isPair && !(H.c[0] === 1 && s.hands.length > 1)) code = ch.pair[up][H.c[0]]; else code = null;
                if (code && code !== 'P') code = null;
                if (!code) code = tt.soft ? ch.soft[up][t] : ch.hard[up][t];
                // count plays
                if (s.count && opts.indexes && !tt.soft) {
                  if (two && s.hands.length === 1) for (var f = 0; f < FAB.length; f++) { var F = FAB[f]; if (F.t === t && F.u === up) { code = tc >= F.i ? 'R' : (code.charAt(0) === 'R' ? (code === 'Rs' ? 'S' : 'H') : code); } }
                  for (var d = 0; d < DEV.length; d++) {
                    var D = DEV[d];
                    if (D.pr) { if (isPair && H.c[0] === D.pr && D.u === up && tc >= D.i) code = 'P'; continue; }
                    if (D.t !== t || D.u !== up || code === 'R') continue;
                    if (D.act === 'D') { if (two && tc >= D.i) code = 'D'; }
                    else if (D.below) code = tc >= D.i ? 'S' : 'H';
                    else code = tc >= D.i ? 'S' : 'H';
                  }
                }
                var canD = two && (s.hands.length === 1 || RULES.das);
                var canR = two && s.hands.length === 1;
                if (code === 'P' && isPair) {
                  var a = H.c[0];
                  s.hands.splice(hi + 1, 0, { c: [a, draw()], bet: H.bet, splitAce: a === 1 });
                  H.c = [a, draw()]; if (a === 1) H.splitAce = true;
                  R.wagered += H.bet; continue;
                }
                if (code.charAt(0) === 'R') { if (canR) { H.surr = true; break; } code = code === 'Rs' ? 'S' : 'H'; }
                if (code.charAt(0) === 'D') { if (canD) { R.wagered += H.bet; H.bet *= 2; H.c.push(draw()); break; } code = code === 'Ds' ? 'S' : 'H'; }
                if (code === 'S') break;
                H.c.push(draw());
              }
            }
          });
        }
        rc += hilo(hole);
        // dealer plays if anyone is still alive
        var dh = [up, hole], live = false;
        if (!dealerBJ) seats.forEach(function (s) { if (!s.done) s.hands.forEach(function (H) { if (!H.surr && total(H.c).t <= 21) live = true; }); });
        if (live) while (total(dh).t < 17) dh.push(draw());
        var dt = total(dh).t;
        seats.forEach(function (s) {
          if (!s.done) s.hands.forEach(function (H) {
            if (H.surr) { s.net -= H.bet / 2; return; }
            var t = total(H.c).t;
            if (t > 21) s.net -= H.bet; else if (dt > 21 || t > dt) s.net += H.bet; else if (t < dt) s.net -= H.bet;
          });
          res[s.who].net += s.net;
          if (s.who === 'counter') cNet += s.net; else fNet += s.net;
        });
      }
      res.counter.shoes.push(cNet); res.flat.shoes.push(fNet);
      if (opts.onShoe) opts.onShoe(sh);
    }
    return res;
  }

  // Summary numbers for one seat.
  function summarize(R) {
    var n = R.shoes.length, mean = R.net / n, v = 0, lose = 0, cum = 0, peak = 0, dd = 0;
    R.shoes.forEach(function (x) { v += (x - mean) * (x - mean); if (x < 0) lose++; cum += x; peak = Math.max(peak, cum); dd = Math.max(dd, peak - cum); });
    return { edge: R.wagered ? R.net / R.wagered : 0, per100: R.hands ? 100 * R.net / R.hands : 0, net: R.net, hands: R.hands, wagered: R.wagered,
      losingShoes: n ? lose / n : 0, sdShoe: n > 1 ? Math.sqrt(v / (n - 1)) : 0, drawdown: dd, avgBet: R.hands ? R.wagered / R.hands : 0 };
  }

  var api = { chart: buildChart, run: run, summarize: summarize, RAMPS: RAMPS, DEV: DEV, FAB: FAB, RULES: RULES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ShoeSim = api;
})(this);
