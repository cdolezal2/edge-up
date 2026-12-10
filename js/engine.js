/*
 * Blackjack strategy engine — exact combinatorial analysis (no simulation, no lookup tables).
 *
 * Model: "infinite deck" card probabilities (each rank 1/13, ten-valued cards 4/13).
 * This is the standard model used for basic strategy; it matches 6- and 8-deck
 * basic strategy charts almost exactly. Dealer peeks for blackjack (US rules), so
 * every player decision is evaluated GIVEN the dealer does not have blackjack.
 *
 * Ranks are 1..10 (1 = Ace, 10 = any ten-valued card).
 * All EVs are in units of the original bet (+1 = win one bet, -0.5 = surrender).
 */
(function (root) {
  'use strict';

  var P_INF = [0, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 1 / 13, 4 / 13];

  // Card probabilities for a shoe of `decks` decks with `removed` ranks taken out
  // (the player's cards and dealer upcard). decks = 0 -> infinite deck.
  function shoeProbs(decks, removed) {
    if (!decks) return P_INF.slice();
    var n = [0]; for (var r = 1; r <= 10; r++) n.push(decks * (r === 10 ? 16 : 4));
    (removed || []).forEach(function (r) { if (n[r] > 0) n[r]--; });
    var tot = n.reduce(function (a, b) { return a + b; }, 0);
    return n.map(function (x) { return x / tot; });
  }

  var DEFAULT_RULES = {
    h17: false,        // dealer hits soft 17
    das: true,         // double after split
    surrender: true,   // late surrender
    bjPays: 1.5,       // 1.5 = 3:2, 1.2 = 6:5
    decks: 6,          // 0 = infinite deck
  };

  function eff(hard, ace) { return ace && hard + 10 <= 21 ? hard + 10 : hard; }
  function isSoft(hard, ace) { return ace && hard + 10 <= 21; }

  // ---------- Dealer ----------
  // Returns array [P17, P18, P19, P20, P21, Pbust]
  function makeDealer(rules, P) {
    var memo = {};
    function dist(hard, ace) {
      var key = hard + (ace ? 'a' : '');
      if (memo[key]) return memo[key];
      var t = eff(hard, ace);
      var out = [0, 0, 0, 0, 0, 0];
      if (t > 21) { out[5] = 1; }
      else if (t >= 17 && !(rules.h17 && t === 17 && isSoft(hard, ace))) { out[t - 17] = 1; }
      else {
        for (var c = 1; c <= 10; c++) {
          var d = dist(hard + c, ace || c === 1);
          for (var i = 0; i < 6; i++) out[i] += P[c] * d[i];
        }
      }
      memo[key] = out;
      return out;
    }
    var upMemo = {};
    return function dealerGivenUp(up) {
      if (upMemo[up]) return upMemo[up];
      var out = [0, 0, 0, 0, 0, 0];
      var excl = up === 10 ? 1 : up === 1 ? 10 : 0; // no dealer blackjack (peeked)
      var norm = 1 - (excl ? P[excl] : 0);
      for (var c = 1; c <= 10; c++) {
        if (c === excl) continue;
        var d = dist(up + c, up === 1 || c === 1);
        for (var i = 0; i < 6; i++) out[i] += (P[c] / norm) * d[i];
      }
      upMemo[up] = out;
      return out;
    };
  }

  // ---------- Player ----------
  // An outcome is { ev, win, push, lose } (probabilities per hand; ev in bets).
  function outcome(ev, w, p, l) { return { ev: ev, win: w, push: p, lose: l }; }
  function addScaled(acc, o, k) {
    acc.ev += k * o.ev; acc.win += k * o.win; acc.push += k * o.push; acc.lose += k * o.lose;
  }

  // removed: ranks known to be out of the shoe (player cards + dealer upcard).
  function Engine(rules, removed) {
    this.rules = Object.assign({}, DEFAULT_RULES, rules || {});
    this.P = shoeProbs(this.rules.decks, removed);
    this.removed = (removed || []).slice();
    var P = this.P;
    this.dealer = makeDealer(this.rules, P);
    this._stand = {}; this._best = {}; this._hit = {};
  }

  Engine.prototype.dealerOutcomes = function (up) { return this.dealer(up); };

  Engine.prototype.stand = function (total, up) {
    var key = total + ':' + up;
    if (this._stand[key]) return this._stand[key];
    var o;
    if (total > 21) o = outcome(-1, 0, 0, 1);
    else {
      var d = this.dealer(up), w = d[5], p = 0, l = 0;
      for (var i = 0; i < 5; i++) {
        var dt = 17 + i;
        if (total > dt) w += d[i]; else if (total === dt) p += d[i]; else l += d[i];
      }
      o = outcome(w - l, w, p, l);
    }
    this._stand[key] = o;
    return o;
  };

  // Best of stand/hit for a hand that may no longer double/split/surrender.
  Engine.prototype.bestNoDouble = function (hard, ace, up) {
    var t = eff(hard, ace);
    if (t > 21) return outcome(-1, 0, 0, 1);
    var key = hard + (ace ? 'a' : '') + ':' + up;
    if (this._best[key]) return this._best[key];
    var s = this.stand(t, up);
    var o = s;
    if (t < 21) {
      var h = this.hit(hard, ace, up);
      if (h.ev > s.ev) o = h;
    }
    this._best[key] = o;
    return o;
  };

  // EV of taking one card then playing optimally (stand/hit only).
  Engine.prototype.hit = function (hard, ace, up) {
    var key = hard + (ace ? 'a' : '') + ':' + up;
    if (this._hit[key]) return this._hit[key];
    var acc = outcome(0, 0, 0, 0);
    for (var c = 1; c <= 10; c++) addScaled(acc, this.bestNoDouble(hard + c, ace || c === 1, up), this.P[c]);
    this._hit[key] = acc;
    return acc;
  };

  // Take exactly one card, then must stand. EV doubled.
  Engine.prototype.double = function (hard, ace, up) {
    var acc = outcome(0, 0, 0, 0);
    for (var c = 1; c <= 10; c++) addScaled(acc, this.stand(eff(hard + c, ace || c === 1), up), this.P[c]);
    acc.ev *= 2;
    return acc;
  };

  // Value of one post-split hand starting from a single card of rank r.
  // No re-splitting (conservative; resplitting adds a few hundredths of a percent).
  Engine.prototype.splitHand = function (r, up) {
    var acc = outcome(0, 0, 0, 0);
    for (var c = 1; c <= 10; c++) {
      var hard = r + c, ace = r === 1 || c === 1, o;
      if (r === 1) o = this.stand(eff(hard, ace), up); // split aces: one card only
      else {
        o = this.bestNoDouble(hard, ace, up);
        if (this.rules.das && eff(hard, ace) < 21) {
          var d = this.double(hard, ace, up);
          if (d.ev > o.ev) o = d;
        }
      }
      addScaled(acc, o, this.P[c]);
    }
    return acc;
  };

  // Exact stand and hit for one hand: every card the player and dealer draw comes out of the shoe.
  // The fast model above only removes the cards already on the table, which is enough except in
  // near-ties like 16 vs 10, where which small cards you hold decides the play.
  // Returns null for an infinite deck. Only used for hard totals, where these cases live.
  Engine.prototype.exactHitStand = function (hard, ace, up) {
    var decks = this.rules.decks, h17 = this.rules.h17;
    if (!decks) return null;
    var n = [0]; for (var r = 1; r <= 10; r++) n.push(decks * (r === 10 ? 16 : 4));
    this.removed.forEach(function (r) { if (n[r] > 0) n[r]--; });
    var dm = {}, pm = {};
    function dist(hd, ac, first) {
      var k = n.join(',') + '|' + hd + (ac ? 'a' : '') + (first ? 'f' : '');
      if (dm[k]) return dm[k];
      var t = eff(hd, ac), out = [0, 0, 0, 0, 0, 0];
      if (t > 21) out[5] = 1;
      else if (t >= 17 && !(h17 && t === 17 && isSoft(hd, ac))) out[t - 17] = 1;
      else {
        var excl = first ? (up === 10 ? 1 : up === 1 ? 10 : 0) : 0, tot = 0, c, i; // dealer peeked: no blackjack
        for (c = 1; c <= 10; c++) if (c !== excl) tot += n[c];
        for (c = 1; c <= 10; c++) {
          if (c === excl || !n[c]) continue;
          var w = n[c] / tot; n[c]--;
          var d = dist(hd + c, ac || c === 1, false); n[c]++;
          for (i = 0; i < 6; i++) out[i] += w * d[i];
        }
      }
      dm[k] = out; return out;
    }
    function stand(t) {
      if (t > 21) return outcome(-1, 0, 0, 1);
      var d = dist(up, up === 1, true), w = d[5], p = 0, l = 0;
      for (var i = 0; i < 5; i++) { var dt = 17 + i; if (t > dt) w += d[i]; else if (t === dt) p += d[i]; else l += d[i]; }
      return outcome(w - l, w, p, l);
    }
    function best(hd, ac) {
      var t = eff(hd, ac);
      if (t > 21) return outcome(-1, 0, 0, 1);
      var k = n.join(',') + '|' + hd + (ac ? 'a' : '');
      if (pm[k]) return pm[k];
      var s = stand(t), o = s;
      if (t < 21) { var h = hit(hd, ac); if (h.ev > s.ev) o = h; }
      pm[k] = o; return o;
    }
    function hit(hd, ac) {
      var tot = 0, acc = outcome(0, 0, 0, 0), c;
      for (c = 1; c <= 10; c++) tot += n[c];
      for (c = 1; c <= 10; c++) {
        if (!n[c]) continue;
        var p = n[c] / tot; n[c]--;
        addScaled(acc, best(hd + c, ac || c === 1), p); n[c]++;
      }
      return acc;
    }
    return { stand: stand(eff(hard, ace)), hit: hit(hard, ace) };
  };

  /**
   * Analyze a decision.
   * state: { hard, ace, pairRank (rank or null), twoCards (bool), afterSplit (bool), canResplit (bool) }
   * returns { moves: [{id, label, ev, win, push, lose, available}], best }
   */
  Engine.prototype.analyze = function (state, up) {
    var r = this.rules, moves = [];
    var t = eff(state.hard, state.ace);
    var s = this.stand(t, up), h = t < 21 ? this.hit(state.hard, state.ace, up) : null;
    // rules.exact: settle near-ties on hard 12-16 with the exact, card-by-card math
    if (r.exact && h && !isSoft(state.hard, state.ace) && t >= 12 && Math.abs(h.ev - s.ev) < 0.015) {
      var x = this.exactHitStand(state.hard, state.ace, up);
      if (x) { s = x.stand; h = x.hit; }
    }
    moves.push(Object.assign({ id: 'stand', label: 'Stand' }, s));
    if (h) moves.push(Object.assign({ id: 'hit', label: 'Hit' }, h));
    var canDouble = state.twoCards && t < 21 && (!state.afterSplit || r.das) && !state.splitAces;
    if (canDouble) moves.push(Object.assign({ id: 'double', label: 'Double' }, this.double(state.hard, state.ace, up)));
    if (state.twoCards && state.pairRank && (!state.afterSplit || state.canResplit)) {
      var sh = this.splitHand(state.pairRank, up);
      moves.push({ id: 'split', label: 'Split', ev: 2 * sh.ev, win: sh.win, push: sh.push, lose: sh.lose, perHand: sh.ev });
    }
    if (r.surrender && state.twoCards && !state.afterSplit) moves.push({ id: 'surrender', label: 'Surrender', ev: -0.5, win: 0, push: 0, lose: 1 });
    var best = moves.reduce(function (a, b) { return b.ev > a.ev + 1e-12 ? b : a; });
    moves.sort(function (a, b) { return b.ev - a.ev; });
    return { moves: moves, best: best };
  };

  // Chance that one more card busts the hand.
  Engine.prototype.bustChance = function (hard, ace) {
    var p = 0;
    for (var c = 1; c <= 10; c++) if (eff(hard + c, ace || c === 1) > 21) p += this.P[c];
    return p;
  };

  // Chart code for a starting hand: H S D Ds P R(h) Rs, etc.
  Engine.prototype.chartCode = function (state, up) {
    var a = this.analyze(state, up);
    var byId = {}; a.moves.forEach(function (m) { byId[m.id] = m; });
    var fallback = byId.hit && byId.hit.ev > byId.stand.ev ? 'h' : 's';
    switch (a.best.id) {
      case 'stand': return 'S';
      case 'hit': return 'H';
      case 'double': return fallback === 'h' ? 'D' : 'Ds';
      case 'split': return 'P';
      case 'surrender': return fallback === 'h' ? 'Rh' : 'Rs';
    }
  };

  // Player edge for the whole game (all starting hands), counting blackjacks.
  // Expected value of one round with perfect basic strategy (composition-dependent), off the top of a
  // fresh shoe. The dealer's up card and your two cards come out of the shoe in order, and each hand is
  // played knowing those three cards are gone, so a 1-deck game and a 6-deck game come out differently.
  // Splits aren't re-split, which costs a few hundredths of a percent against casinos that allow it.
  Engine.prototype.gameEV = function () {
    if (this._gameEV !== undefined) return this._gameEV;
    var rules = this.rules, base = this.removed, total = 0;
    if (!rules.decks) { // infinite deck: the shoe never changes
      for (var u0 = 1; u0 <= 10; u0++) for (var a0 = 1; a0 <= 10; a0++) for (var b0 = 1; b0 <= 10; b0++) total += this.P[u0] * this.P[a0] * this.P[b0] * roundEV(this, u0, a0, b0);
      return (this._gameEV = total);
    }
    for (var up = 1; up <= 10; up++) {
      var P1 = new Engine(rules, base.concat([up])).P;
      for (var c1 = 1; c1 <= 10; c1++) {
        var P2 = new Engine(rules, base.concat([up, c1])).P;
        for (var c2 = c1; c2 <= 10; c2++) {
          var pr = this.P[up] * P1[c1] * P2[c2] * (c1 === c2 ? 1 : 2); // either order of the two cards
          if (!pr) continue;
          total += pr * roundEV(new Engine(rules, base.concat([up, c1, c2])), up, c1, c2);
        }
      }
    }
    return (this._gameEV = total);
  };
  function roundEV(e, up, c1, c2) {
    var pDbj = up === 1 ? e.P[10] : up === 10 ? e.P[1] : 0;
    if ((c1 === 1 && c2 === 10) || (c1 === 10 && c2 === 1)) return (1 - pDbj) * e.rules.bjPays;
    var st = { hard: c1 + c2, ace: c1 === 1 || c2 === 1, pairRank: c1 === c2 ? c1 : null, twoCards: true };
    return -pDbj + (1 - pDbj) * e.analyze(st, up).best.ev;
  }

  var api = { Engine: Engine, shoeProbs: shoeProbs, eff: eff, isSoft: isSoft, DEFAULT_RULES: DEFAULT_RULES };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.BJ = api;
})(this);
