/*
 * Video poker math (Jacks or Better). Works in the browser (window.VPE) and in Node (require).
 * Cards are 0..51: rank = c >> 2 (0 = deuce ... 12 = ace), suit = c & 3.
 * analyze() checks every possible draw for all 32 ways to hold a hand, so the best hold is exact.
 */
(function (root) {
  'use strict';
  // Hand categories, lowest first. Payouts are per coin.
  var CATS = ['Nothing', 'Jacks or better', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush'];
  var TABLES = {
    '9/6': { id: '9/6', name: '9/6 Jacks or Better', short: 'Full pay', pays: [0, 1, 2, 3, 4, 6, 9, 25, 50, 250] },
    '8/5': { id: '8/5', name: '8/5 Jacks or Better', short: 'Common on the Strip', pays: [0, 1, 2, 3, 4, 5, 8, 25, 50, 250] },
    '7/5': { id: '7/5', name: '7/5 Jacks or Better', short: 'Short pay', pays: [0, 1, 2, 3, 4, 5, 7, 25, 50, 250] },
    '6/5': { id: '6/5', name: '6/5 Jacks or Better', short: 'Worst pay', pays: [0, 1, 2, 3, 4, 5, 6, 25, 50, 250] },
  };
  var ROYAL_MAX = 800; // per coin, only when you bet 5 coins
  function paysFor(table, coins) { var p = TABLES[table].pays.slice(); if (coins >= 5) p[9] = ROYAL_MAX; return p; }

  var cnt = new Int8Array(13);
  // Category of a five-card hand (index into CATS).
  function cat5(a, b, c, d, e) {
    var ra = a >> 2, rb = b >> 2, rc = c >> 2, rd = d >> 2, re = e >> 2;
    var mask = (1 << ra) | (1 << rb) | (1 << rc) | (1 << rd) | (1 << re);
    var flush = (a & 3) === (b & 3) && (b & 3) === (c & 3) && (c & 3) === (d & 3) && (d & 3) === (e & 3);
    var bits = mask - ((mask >> 1) & 0x5555); bits = (bits & 0x3333) + ((bits >> 2) & 0x3333); bits = (bits + (bits >> 4)) & 0x0f0f; bits = (bits + (bits >> 8)) & 0x1f;
    if (bits === 5) {
      var low = mask & -mask, straight = mask / low === 31 || mask === 0x100f;
      if (straight && flush) return mask === 0x1f00 ? 9 : 8;
      if (flush) return 5;
      if (straight) return 4;
      return 0;
    }
    if (bits === 4) { // one pair: is it jacks or better?
      cnt[ra] = 0; cnt[rb] = 0; cnt[rc] = 0; cnt[rd] = 0; cnt[re] = 0;
      cnt[ra]++; cnt[rb]++; cnt[rc]++; cnt[rd]++; cnt[re]++;
      var pr = cnt[ra] === 2 ? ra : cnt[rb] === 2 ? rb : cnt[rc] === 2 ? rc : rd;
      return pr >= 9 ? 1 : 0;
    }
    cnt[ra] = 0; cnt[rb] = 0; cnt[rc] = 0; cnt[rd] = 0; cnt[re] = 0;
    cnt[ra]++; cnt[rb]++; cnt[rc]++; cnt[rd]++; cnt[re]++;
    var mx = Math.max(cnt[ra], cnt[rb], cnt[rc], cnt[rd], cnt[re]);
    if (bits === 3) return mx === 3 ? 3 : 2;
    return mx === 4 ? 7 : 6;
  }

  // For one hold, how many of the possible draws end in each category.
  function holdCounts(held, rest) {
    var out = new Float64Array(10), n = rest.length, k = 5 - held.length, i, j, l, m, o;
    var h0 = held[0], h1 = held[1], h2 = held[2], h3 = held[3];
    if (k === 0) out[cat5(held[0], held[1], held[2], held[3], held[4])] = 1;
    else if (k === 1) for (i = 0; i < n; i++) out[cat5(h0, h1, h2, h3, rest[i])]++;
    else if (k === 2) for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) out[cat5(h0, h1, h2, rest[i], rest[j])]++;
    else if (k === 3) for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) for (l = j + 1; l < n; l++) out[cat5(h0, h1, rest[i], rest[j], rest[l])]++;
    else if (k === 4) for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) for (l = j + 1; l < n; l++) { var ri = rest[i], rj = rest[j], rl = rest[l]; for (m = l + 1; m < n; m++) out[cat5(h0, ri, rj, rl, rest[m])]++; }
    else for (i = 0; i < n; i++) for (j = i + 1; j < n; j++) for (l = j + 1; l < n; l++) { var a = rest[i], b = rest[j], c = rest[l]; for (m = l + 1; m < n; m++) { var d = rest[m]; for (o = m + 1; o < n; o++) out[cat5(a, b, c, d, rest[o])]++; } }
    var tot = 0; for (i = 0; i < 10; i++) tot += out[i];
    for (i = 0; i < 10; i++) out[i] /= tot;
    return out;
  }

  // Every way to hold this hand, with the chance of each final hand. Cached by the five cards.
  var cache = {}, cacheKeys = [];
  function holdsFor(hand) {
    var key = hand.slice().sort(function (x, y) { return x - y; }).join(',') + '|' + hand.join(',');
    if (cache[key]) return cache[key];
    var rest = []; for (var c = 0; c < 52; c++) if (hand.indexOf(c) < 0) rest.push(c);
    var list = [];
    for (var mask = 0; mask < 32; mask++) {
      var held = []; for (var i = 0; i < 5; i++) if (mask & (1 << i)) held.push(hand[i]);
      list.push({ mask: mask, held: held, p: holdCounts(held, rest) });
    }
    cache[key] = list; cacheKeys.push(key);
    if (cacheKeys.length > 40) delete cache[cacheKeys.shift()];
    return list;
  }
  /** All 32 holds sorted best first. ev = average coins back per coin bet (1.00 means you get your bet back). */
  function analyze(hand, table, coins) {
    var pays = paysFor(table || '9/6', coins || 5);
    var out = holdsFor(hand).map(function (h) {
      var ev = 0; for (var i = 0; i < 10; i++) ev += h.p[i] * pays[i];
      return { mask: h.mask, held: h.held, p: h.p, ev: ev, label: label(h.held) };
    });
    out.sort(function (a, b) { return b.ev - a.ev || popc(a.mask) - popc(b.mask); });
    return out;
  }
  function popc(m) { var n = 0; while (m) { n += m & 1; m >>= 1; } return n; }
  function evOf(list, mask) { for (var i = 0; i < list.length; i++) if (list[i].mask === mask) return list[i]; return null; }

  // ---------- describing a hold in words ----------
  var RW = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'Jack', 'Queen', 'King', 'Ace'];
  var RS = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  function plural(r) { return r === 4 ? 'Sixes' : RW[r] + 's'; }
  function label(held) {
    var k = held.length;
    if (k === 0) return 'Draw five new cards';
    var ranks = held.map(function (c) { return c >> 2; }).sort(function (a, b) { return b - a; });
    var suited = held.every(function (c) { return (c & 3) === (held[0] & 3); });
    var counts = {}; ranks.forEach(function (r) { counts[r] = (counts[r] || 0) + 1; });
    var groups = Object.keys(counts).map(Number).sort(function (a, b) { return counts[b] - counts[a] || b - a; });
    if (k === 5) {
      var cat = cat5(held[0], held[1], held[2], held[3], held[4]);
      return cat ? 'Keep the ' + CATS[cat].toLowerCase().replace('jacks or better', 'pair of ' + plural(groups[0]).toLowerCase()) : 'Keep all five';
    }
    var distinct = groups.length;
    if (k === 1) return ranks[0] >= 9 ? 'One high card (' + RW[ranks[0]] + ')' : 'Just the ' + RW[ranks[0]];
    if (distinct === 1) return k === 2 ? 'Pair of ' + plural(ranks[0]) : k === 3 ? 'Three ' + plural(ranks[0]).toLowerCase() : 'Four ' + plural(ranks[0]).toLowerCase();
    if (k === 4 && distinct === 2 && counts[groups[0]] === 2) return 'Two pair';
    if (k === 4 && distinct === 2) return 'Three ' + plural(groups[0]).toLowerCase() + ' and a ' + RS[groups[1]];
    if (distinct < k) return 'Pair of ' + plural(groups[0]) + ' with ' + groups.slice(1).map(function (r) { return RS[r]; }).join(', ');
    var hi = ranks[0], lo = ranks[ranks.length - 1];
    var aceLow = ranks[0] === 12 && ranks.slice(1).every(function (r) { return r <= 3; });
    var span = aceLow ? (ranks.length > 1 ? ranks[1] + 1 : 0) : hi - lo; // A counts as 1 when it plays low
    var straighty = span <= 4;
    var royal = ranks.every(function (r) { return r >= 8; });
    var names = ranks.map(function (r) { return RS[r]; }).join('-');
    var highs = ranks.filter(function (r) { return r >= 9; }).length;
    if (suited && k >= 3 && royal) return k + ' to a royal flush (' + names + ')';
    if (suited && k >= 3 && straighty) return k + ' to a straight flush (' + names + ')';
    if (suited && k >= 3) return k + ' to a flush (' + names + ')';
    if (k === 4 && straighty) {
      var open = span === 3 && !aceLow && hi !== 12;
      return '4 to ' + (open ? 'an open-ended' : 'an inside') + ' straight (' + names + ')';
    }
    if (k === 2 && suited && royal) return 'Two suited ' + (highs === 2 ? 'high cards' : 'royal cards') + ' (' + names + ')';
    if (highs === k) return k === 2 ? 'Two high cards (' + names + ')' : k + ' high cards (' + names + ')';
    return 'Hold ' + names + (suited ? ', suited' : '');
  }

  // The kind of hold, without the specific ranks (used for strategy charts).
  function kind(held) {
    var k = held.length;
    if (k === 0) return 'none';
    var ranks = held.map(function (c) { return c >> 2; }).sort(function (a, b) { return b - a; });
    var suited = held.every(function (c) { return (c & 3) === (held[0] & 3); });
    var counts = {}; ranks.forEach(function (r) { counts[r] = (counts[r] || 0) + 1; });
    var g = Object.keys(counts).map(Number).sort(function (a, b) { return counts[b] - counts[a] || b - a; }), distinct = g.length;
    if (k === 5) return ({ 9: 'royal5', 8: 'sf5', 7: 'quads', 6: 'fullhouse', 5: 'flush5', 4: 'straight5' })[cat5(held[0], held[1], held[2], held[3], held[4])] || 'other';
    if (k === 1) return ranks[0] >= 9 ? 'h1' : 'other';
    if (distinct === 1) return k === 2 ? (ranks[0] >= 9 ? 'highpair' : 'lowpair') : k === 3 ? 'trips' : 'quads';
    if (k === 4 && distinct === 2 && counts[g[0]] === 2) return 'twopair';
    if (distinct < k) return 'other';
    var aceLow = ranks[0] === 12 && ranks.slice(1).every(function (r) { return r <= 3; });
    var span = aceLow ? ranks[1] + 1 : ranks[0] - ranks[k - 1], straighty = span <= 4;
    var royal = ranks.every(function (r) { return r >= 8; }), highs = ranks.filter(function (r) { return r >= 9; }).length;
    if (k >= 3 && suited) return royal ? 'r' + k : straighty ? 'sf' + k : k === 4 ? 'f4' : 'other';
    if (k === 4) return straighty ? (span === 3 && !aceLow && ranks[0] !== 12 ? 'os4' : 'is4') : 'other';
    if (k === 3) return highs === 3 ? 'hh3' : 'other';
    if (k === 2) {
      if (suited && highs === 2) return 'r2';
      if (suited && ranks[1] === 8 && ranks[0] >= 9 && ranks[0] <= 11) return 'rt';
      return highs === 2 ? 'hh2' : 'other';
    }
    return ranks[0] >= 9 ? 'h1' : 'other';
  }

  var api = { CATS: CATS, TABLES: TABLES, ROYAL_MAX: ROYAL_MAX, paysFor: paysFor, cat5: cat5, holdCounts: holdCounts, analyze: analyze, evOf: evOf, label: label, kind: kind, popc: popc, RW: RW, RS: RS };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.VPE = api;
})(this);
