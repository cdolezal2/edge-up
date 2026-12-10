/*
 * Numbers for the "time and money" guides: blackjack's exact result mix, losing streaks, dealer bust odds,
 * how long a bankroll lasts at each game, the chance of leaving ahead, the royal flush drought, and
 * Three Card Poker's dealer-qualify rate. Exact where it can be (engine, enumeration); simulated with a
 * fixed seed where it can't, so the pages don't change from build to build.
 */
'use strict';
const BJ = require('../js/engine.js');
const VD = require('./vp-data.json');

function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- Blackjack: the result of one round, exactly, by amount won or lost ----------
// Every dealer card and both player cards come out of a 6-deck shoe in order (as in gameEV). Doubles win
// or lose 2 units; a split is counted as two hands with the split's own win/push/lose chances.
function bjRound(rules) {
  const base = new BJ.Engine(rules), d = { '-2': 0, '-1': 0, '0': 0, '1': 0, '1.5': 0, '2': 0 };
  let win = 0, push = 0, lose = 0, dbl = 0, split = 0, bjs = 0;
  const add = (k, p) => { d[k] += p; };
  for (let up = 1; up <= 10; up++) {
    const P1 = new BJ.Engine(rules, [up]).P;
    for (let c1 = 1; c1 <= 10; c1++) {
      const P2 = new BJ.Engine(rules, [up, c1]).P;
      for (let c2 = c1; c2 <= 10; c2++) {
        const pr = base.P[up] * P1[c1] * P2[c2] * (c1 === c2 ? 1 : 2); if (!pr) continue;
        const e = new BJ.Engine(rules, [up, c1, c2]), pD = up === 1 ? e.P[10] : up === 10 ? e.P[1] : 0;
        if (c1 === 1 && c2 === 10) { add('1.5', pr * (1 - pD)); add('0', pr * pD); win += pr * (1 - pD); push += pr * pD; bjs += pr; continue; }
        add('-1', pr * pD); lose += pr * pD;
        const q = pr * (1 - pD), b = e.analyze({ hard: c1 + c2, ace: c1 === 1, pairRank: c1 === c2 ? c1 : null, twoCards: true }, up).best;
        const unit = b.id === 'double' || b.id === 'split' ? 2 : 1;
        if (b.id === 'double') dbl += q; if (b.id === 'split') split += q;
        add(String(unit), q * b.win); add('0', q * b.push); add(String(-unit), q * b.lose);
        win += q * b.win; push += q * b.push; lose += q * b.lose;
      }
    }
  }
  // Splits and doubles are simplified above; move a sliver between +1 and -1 so the mix has the exact house edge.
  const raw = Object.keys(d).reduce((s, k) => s + d[k] * +k, 0), fix = (base.gameEV() - raw) / 2;
  d['1'] += fix; d['-1'] -= fix; win += fix; lose -= fix;
  const ev = Object.keys(d).reduce((s, k) => s + d[k] * +k, 0), ex2 = Object.keys(d).reduce((s, k) => s + d[k] * k * k, 0);
  return { dist: d, win, push, lose, double: dbl, split, blackjack: bjs, ev, sd: Math.sqrt(ex2 - ev * ev), exactEV: base.gameEV() };
}

// ---------- Dealer bust and final totals by up card, both soft-17 rules ----------
function dealerTable() {
  const out = {};
  [['h17', true], ['s17', false]].forEach(([k, h17]) => {
    const e = new BJ.Engine({ h17, decks: 6 });
    out[k] = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1].map(u => {
      const o = e.dealerOutcomes(u); // after the dealer has checked for blackjack
      const pbj = u === 1 ? e.P[10] : u === 10 ? e.P[1] : 0;
      return { up: u, t17: o[0], t18: o[1], t19: o[2], t20: o[3], t21: o[4], bust: o[5], bj: pbj };
    });
  });
  return out;
}

// ---------- Losing streaks ----------
// Hands that push don't count either way: a streak is losing hands with no win in between.
function streaks(r) {
  const q = r.lose / (r.win + r.lose);
  const inRow = n => Math.pow(q, n);
  // Chance of at least one streak of n or more losses within `hands` rounds (pushes neither break nor extend).
  function inSession(n, hands) {
    let s = new Array(n).fill(0); s[0] = 1; let hit = 0;
    for (let h = 0; h < hands; h++) {
      const t = new Array(n).fill(0);
      for (let k = 0; k < n; k++) {
        if (!s[k]) continue;
        t[k] += s[k] * r.push; t[0] += s[k] * r.win;
        if (k + 1 >= n) hit += s[k] * r.lose; else t[k + 1] += s[k] * r.lose;
      }
      s = t;
    }
    return hit;
  }
  return { q, rows: [3, 5, 7, 8, 10, 12].map(n => ({ n, now: inRow(n), oneIn: 1 / inRow(n), hour: inSession(n, 70), four: inSession(n, 280), forty: inSession(n, 2800) })) };
}

// ---------- Bankroll sessions at each game ----------
// Each game is a list of [net result per unit bet, chance]. Pace is rounds per hour at a typical table.
function games(bj) {
  const VPAY = [0, 1, 2, 3, 4, 6, 9, 25, 50, 800]; // 9/6 Jacks or Better per coin, final hands in VD.final order
  return [
    { id: 'blackjack', name: 'Blackjack, basic strategy', pace: 70, bet: 1, outs: Object.keys(bj.dist).map(k => [+k, bj.dist[k]]) },
    { id: 'baccarat', name: 'Baccarat, Banker', pace: 70, bet: 1, outs: [[0.95, 0.458597], [-1, 0.446247], [0, 0.095156]] },
    { id: 'craps', name: 'Craps, pass line', pace: 30, bet: 1, outs: [[1, 244 / 495], [-1, 251 / 495]] }, // about 100 rolls an hour, 3.4 rolls a decision
    { id: 'videopoker', name: 'Video poker, 9/6 Jacks or Better', pace: 600, bet: 1, outs: VD.final.map((p, i) => [VPAY[i] - 1, p]) },
    { id: 'roulette', name: 'Roulette, red (double zero)', pace: 40, bet: 1, outs: [[1, 18 / 38], [-1, 20 / 38]] },
  ].map(g => { const ev = g.outs.reduce((s, o) => s + o[0] * o[1], 0); return Object.assign(g, { ev, lossPerHour: -ev * g.pace }); });
}
// Exact chance of being ahead after each number of hours, starting with `bankroll` and flat-betting `bet`
// until the money no longer covers a bet. Every outcome is a whole number of lattice steps, so the
// bankroll's distribution can be carried forward round by round instead of simulated.
function aheadExact(g, bankroll, bet, hours) {
  const unit = g.outs.every(o => Math.abs(o[0] * 2 - Math.round(o[0] * 2)) < 1e-9) ? 0.5 : 0.05;
  const steps = g.outs.map(o => [Math.round(o[0] / unit), o[1]]), last = Math.max(...hours) * g.pace;
  const start = Math.round(bankroll / bet / unit), need = Math.round(1 / unit), lo = Math.min(...steps.map(x => x[0]));
  const cap = start + Math.round(last / unit) + 10; // above this you can't fall back to even in the time left
  let cur = new Float64Array(cap + 1); cur[start] = 1; const out = {};
  for (let r = 1; r <= last; r++) {
    const nx = new Float64Array(cap + 1);
    for (let i = 0; i <= cap; i++) {
      const p = cur[i]; if (!p) continue;
      if (i < need) { nx[i] += p; continue; } // out of money: stays put
      for (const [d, q] of steps) { let j = i + d; if (j > cap) j = cap; if (j < 0) j = 0; nx[j] += p * q; }
    }
    cur = nx;
    if (hours.includes(r / g.pace)) { let a = 0; for (let i = start + 1; i <= cap; i++) a += cur[i]; out[r / g.pace] = a; }
  }
  return out;
}
function sampler(outs) { const cum = []; let c = 0; outs.forEach(o => { c += o[1]; cum.push([c, o[0]]); }); return r => { r *= c; for (let i = 0; i < cum.length; i++) if (r < cum[i][0]) return cum[i][1]; return cum[cum.length - 1][1]; }; }
function sessions(g, bankroll, bet, seed, n) {
  const R = rng(seed), draw = sampler(g.outs), cap = 12 * g.pace; // stop at 12 hours
  const life = [], aheadAt = { 1: 0, 2: 0, 4: 0 };
  for (let s = 0; s < n; s++) {
    let b = bankroll, i = 0;
    for (; i < cap && b >= bet; i++) {
      b += draw(R()) * bet;
      const h = (i + 1) / g.pace; if (h === 1 || h === 2 || h === 4) { if (b > bankroll) aheadAt[h]++; }
    }
    life.push(i / g.pace);
  }
  life.sort((a, b) => a - b);
  const pct = p => life[Math.min(life.length - 1, Math.floor(p * life.length))];
  return { median: pct(0.5), p10: pct(0.1), p90: pct(0.9), last4: life.filter(h => h >= 4).length / n, broke: life.filter(h => h < 12).length / n, ahead: aheadExact(g, bankroll, bet, [1, 2, 4]) };
}

// ---------- Video poker: royal flush ----------
function royal() {
  const p = VD.final[9], hands = [10000, 20000, 40000, 80000, 120000, 160000];
  return { p, oneIn: 1 / p, rows: hands.map(n => ({ n, hours: n / 600, none: Math.pow(1 - p, n) })), half: Math.log(0.5) / Math.log(1 - p) };
}

// ---------- Three Card Poker: how often the dealer qualifies (queen high or better) ----------
function threeCard() {
  const rank = c => c >> 2, suit = c => c & 3;
  function cls(a, b, c) { // 5 straight flush, 4 trips, 3 straight, 2 flush, 1 pair, 0 high card; plus top card
    const r = [rank(a), rank(b), rank(c)].sort((x, y) => y - x), fl = suit(a) === suit(b) && suit(b) === suit(c);
    const st = (r[0] - r[1] === 1 && r[1] - r[2] === 1) || (r[0] === 12 && r[1] === 1 && r[2] === 0);
    if (r[0] === r[1] && r[1] === r[2]) return 4; if (st && fl) return 5; if (st) return 3; if (fl) return 2;
    if (r[0] === r[1] || r[1] === r[2]) return 1; return 0;
  }
  const qual = (a, b, c) => cls(a, b, c) > 0 || Math.max(rank(a), rank(b), rank(c)) >= 10; // Q = rank 10 (2 is 0)
  let n = 0, q = 0; const byTop = { Q: 0, K: 0, A: 0, made: 0 };
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) {
    n++; if (!qual(a, b, c)) continue; q++;
    if (cls(a, b, c) > 0) byTop.made++; else byTop['QKA'[Math.max(rank(a), rank(b), rank(c)) - 10]]++;
  }
  // Given your own three cards: the dealer's chance with those removed, for a few hands.
  function given(mine) {
    let m = 0, k = 0;
    for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) {
      if (mine.includes(a) || mine.includes(b) || mine.includes(c)) continue; m++; if (qual(a, b, c)) k++;
    }
    return k / m;
  }
  const C = (r, s) => r * 4 + s; // r: 0 = 2 ... 12 = A
  return {
    total: n, qualify: q, rate: q / n, byTop,
    given: [['A-K-Q of mixed suits', [C(12, 0), C(11, 1), C(10, 2)]], ['Q-6-4', [C(10, 0), C(4, 1), C(2, 2)]], ['A pair of 2s', [C(0, 0), C(0, 1), C(7, 2)]], ['7-5-3 of mixed suits', [C(5, 0), C(3, 1), C(1, 2)]]].map(([name, cards]) => ({ name, rate: given(cards) })),
  };
}

function all() {
  const rules = { h17: true, das: true, surrender: false, bjPays: 1.5, decks: 6 };
  const bj = bjRound(rules), gs = games(bj);
  const bank = gs.map((g, i) => ({ g, s10: sessions(g, 200, g.id === 'videopoker' ? 1.25 : 10, 7001 + i, 20000), s25: sessions(g, 200, g.id === 'videopoker' ? 5 : 25, 9001 + i, 20000), s5: sessions(g, 200, g.id === 'videopoker' ? 1.25 : 5, 8001 + i, 20000) }));
  return { bj, bjS17: bjRound(Object.assign({}, rules, { h17: false })), dealer: dealerTable(), streaks: streaks(bj), games: gs, bank, royal: royal(), tc: threeCard() };
}
module.exports = { all, bjRound, games, rng, sampler, aheadExact };
if (require.main === module) { const t = Date.now(); const a = all(); console.log(JSON.stringify(a, (k, v) => typeof v === 'number' ? +v.toPrecision(5) : k === 'outs' ? undefined : v, 1).slice(0, 6000)); console.log(Date.now() - t, 'ms'); }
