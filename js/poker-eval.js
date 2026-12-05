/*
 * Texas Hold'em hand evaluator and equity calculator.
 * Cards are integers 0..51: rank = c >> 2 (0 = deuce .. 12 = ace), suit = c & 3.
 */
(function (root) {
  'use strict';
  var RANK_CH = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  var RANK_NAME = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
  var PLURAL = ['Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Sevens', 'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings', 'Aces'];
  var CATS = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush'];
  var B = 371293; // 13^5

  function rank(c) { return c >> 2; }
  function suit(c) { return c & 3; }

  // Highest straight in a 13-bit rank mask; returns top rank or -1. Handles A-2-3-4-5.
  function straightHigh(mask) {
    for (var h = 12; h >= 4; h--) if (((mask >> (h - 4)) & 31) === 31) return h;
    if ((mask & 0x100F) === 0x100F) return 3; // A,2,3,4,5
    return -1;
  }
  function score(cat, ks) { var s = cat * B, m = 28561; for (var i = 0; i < 5; i++) { s += (ks[i] || 0) * m; m /= 13; } return s; }

  // Best 5-card hand from 5..7 cards. Returns a comparable number (higher wins).
  function evaluate(cards) {
    var counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], suitMask = [0, 0, 0, 0], suitCnt = [0, 0, 0, 0], mask = 0, i;
    for (i = 0; i < cards.length; i++) {
      var r = cards[i] >> 2, s = cards[i] & 3;
      counts[r]++; suitMask[s] |= 1 << r; suitCnt[s]++; mask |= 1 << r;
    }
    for (s = 0; s < 4; s++) if (suitCnt[s] >= 5) {
      var sf = straightHigh(suitMask[s]);
      if (sf >= 0) return score(8, [sf]);
      var fl = []; for (r = 12; r >= 0 && fl.length < 5; r--) if (suitMask[s] & (1 << r)) fl.push(r);
      var flushScore = score(5, fl);
      break;
    }
    var quads = -1, trips = [], pairs = [], singles = [];
    for (r = 12; r >= 0; r--) {
      if (counts[r] === 4) quads = r; else if (counts[r] === 3) trips.push(r); else if (counts[r] === 2) pairs.push(r); else if (counts[r] === 1) singles.push(r);
    }
    if (quads >= 0) { var k = -1; for (r = 12; r >= 0; r--) if (r !== quads && counts[r]) { k = r; break; } return score(7, [quads, k]); }
    if (trips.length && (trips.length > 1 || pairs.length)) { var pr = trips.length > 1 ? Math.max(trips[1], pairs[0] === undefined ? -1 : pairs[0]) : pairs[0]; return score(6, [trips[0], pr]); }
    if (flushScore) return flushScore;
    var st = straightHigh(mask); if (st >= 0) return score(4, [st]);
    if (trips.length) return score(3, [trips[0]].concat(singles.slice(0, 2)));
    if (pairs.length >= 2) { var kick = singles.concat(pairs.slice(2)).sort(function (a, b) { return b - a; })[0]; return score(2, [pairs[0], pairs[1], kick]); }
    if (pairs.length) return score(1, [pairs[0]].concat(singles.slice(0, 3)));
    return score(0, singles.slice(0, 5));
  }
  function category(sc) { return Math.floor(sc / B); }
  function describe(sc) {
    var cat = category(sc), rest = sc - cat * B, ks = [];
    for (var m = 28561; m >= 1; m /= 13) { ks.push(Math.floor(rest / m)); rest -= ks[ks.length - 1] * m; }
    switch (cat) {
      case 8: return ks[0] === 12 ? 'Royal flush' : 'Straight flush, ' + RANK_NAME[ks[0]] + ' high';
      case 7: return 'Four ' + PLURAL[ks[0]];
      case 6: return 'Full house, ' + PLURAL[ks[0]] + ' full of ' + PLURAL[ks[1]];
      case 5: return 'Flush, ' + RANK_NAME[ks[0]] + ' high';
      case 4: return 'Straight, ' + RANK_NAME[ks[0]] + ' high';
      case 3: return 'Three ' + PLURAL[ks[0]];
      case 2: return 'Two pair, ' + PLURAL[ks[0]] + ' and ' + PLURAL[ks[1]];
      case 1: return 'Pair of ' + PLURAL[ks[0]];
      default: return RANK_NAME[ks[0]] + ' high';
    }
  }

  // Monte Carlo equity against nOpp opponents holding random cards.
  // rnd: optional random source in [0, 1); the Daily passes a seeded one so every player sees the same numbers.
  function equity(hole, board, nOpp, iters, rnd) {
    rnd = rnd || Math.random;
    var used = {}, deck = [], i, j;
    hole.concat(board).forEach(function (c) { used[c] = 1; });
    for (i = 0; i < 52; i++) if (!used[i]) deck.push(i);
    var need = 5 - board.length, win = 0, tie = 0, eq = 0, D = deck.length;
    var mine = hole.concat(board), full = new Array(7), opp = new Array(7);
    for (var it = 0; it < iters; it++) {
      // partial Fisher-Yates for the cards we need
      var take = need + 2 * nOpp;
      for (i = 0; i < take; i++) { j = i + Math.floor(rnd() * (D - i)); var t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
      var b = board.concat(deck.slice(0, need));
      var my = evaluate(hole.concat(b)), best = 0, ties = 0, beaten = false;
      for (var o = 0; o < nOpp; o++) {
        var os = evaluate([deck[need + 2 * o], deck[need + 2 * o + 1]].concat(b));
        if (os > my) { beaten = true; break; }
        if (os === my) ties++;
      }
      if (beaten) continue;
      if (ties) { tie++; eq += 1 / (ties + 1); } else { win++; eq += 1; }
    }
    return { win: win / iters, tie: tie / iters, equity: eq / iters };
  }

  // Draw outs for teaching: cards that complete a flush or straight on the next card.
  function outs(hole, board) {
    if (board.length < 3 || board.length > 4) return null;
    var cards = hole.concat(board), cur = evaluate(cards), curCat = category(cur), used = {}, res = { flush: 0, straight: 0, total: 0, cards: [] };
    cards.forEach(function (c) { used[c] = 1; });
    for (var c = 0; c < 52; c++) {
      if (used[c]) continue;
      var ns = evaluate(cards.concat([c])), nc = category(ns);
      if (nc > curCat && (nc === 4 || nc === 5 || nc === 8) && curCat < 4) {
        // skip cards that put the straight/flush on the board itself, where everyone shares it
        if (board.length === 4 && category(evaluate(board.concat([c]))) >= nc) continue;
        res.total++; if (nc === 5 || nc === 8) res.flush++; else res.straight++;
      }
    }
    return res;
  }

  // Preflop starting-hand tier (1 = premium .. 5 = fold), a simplified version of standard charts.
  function startingTier(hole) {
    var a = rank(hole[0]), b = rank(hole[1]), hi = Math.max(a, b), lo = Math.min(a, b), suited = suit(hole[0]) === suit(hole[1]), pair = a === b;
    var A = 12, K = 11, Q = 10, J = 9, T = 8;
    if (pair && hi >= J) return 1;
    if (hi === A && lo === K) return 1;
    if (pair && hi >= 7) return 2;
    if (hi === A && lo >= J && (suited || lo === Q)) return 2;
    if (hi === K && lo === Q && suited) return 2;
    if (pair) return 3;
    if (hi === A && suited) return 3;
    if (hi === A && lo >= T) return 3;
    if (suited && hi >= T && lo >= T - 1 && hi - lo <= 2) return 3;
    if (hi === K && lo >= J) return 3;
    if (suited && hi - lo === 1 && lo >= 3) return 4;
    if (suited && hi >= J && lo >= 7) return 4;
    if (hi >= T && lo >= T) return 4;
    return 5;
  }
  function handCode(hole) {
    var a = rank(hole[0]), b = rank(hole[1]), hi = Math.max(a, b), lo = Math.min(a, b);
    var ch = function (r) { return r === 8 ? 'T' : RANK_CH[r]; };
    return ch(hi) + ch(lo) + (a === b ? '' : suit(hole[0]) === suit(hole[1]) ? 's' : 'o');
  }

  root.Poker = { evaluate: evaluate, category: category, describe: describe, equity: equity, outs: outs, startingTier: startingTier, handCode: handCode, rank: rank, suit: suit, RANK_CH: RANK_CH, CATS: CATS };
  if (typeof module !== 'undefined' && module.exports) module.exports = root.Poker;
})(typeof window !== 'undefined' ? window : this);
