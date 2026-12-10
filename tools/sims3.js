/*
 * Numbers for the third batch of guides: what doubling, splitting and surrender are worth, hit vs stand on
 * soft 17, splitting 10s, craps shooters, the odds bet, buy vs place, the Iron Cross, roulette streaks and
 * repeats, and how much money to bring. Exact where possible; simulations use a fixed seed.
 */
'use strict';
const BJ = require('../js/engine.js');
const S2 = require('./sims2.js');
const US = { h17: true, das: true, surrender: false, bjPays: 1.5, decks: 6 };

// ---------- Blackjack: what each option is worth over the whole game ----------
// For every starting deal (cards removed in order, as in gameEV), the gain from the best play over the best
// play without that option. Summed with each deal's chance, that's what the option is worth to you.
function optionValues(rules) {
  const base = new BJ.Engine(rules), worth = { double: 0, split: 0, surrender: 0 }, hands = { double: {}, split: {}, surrender: {} };
  for (let up = 1; up <= 10; up++) {
    const P1 = new BJ.Engine(rules, [up]).P;
    for (let c1 = 1; c1 <= 10; c1++) {
      const P2 = new BJ.Engine(rules, [up, c1]).P;
      for (let c2 = c1; c2 <= 10; c2++) {
        const pr = base.P[up] * P1[c1] * P2[c2] * (c1 === c2 ? 1 : 2); if (!pr) continue;
        if ((c1 === 1 && c2 === 10)) continue;
        const e = new BJ.Engine(rules, [up, c1, c2]), pD = up === 1 ? e.P[10] : up === 10 ? e.P[1] : 0;
        const a = e.analyze({ hard: c1 + c2, ace: c1 === 1, pairRank: c1 === c2 ? c1 : null, twoCards: true }, up);
        const ev = id => { const m = a.moves.find(x => x.id === id); return m ? m.ev : -Infinity; };
        const without = id => Math.max(...a.moves.filter(m => m.id !== id).map(m => m.ev));
        ['double', 'split', 'surrender'].forEach(id => {
          const g = ev(id) - without(id); if (!(g > 0)) return;
          const w = pr * (1 - pD) * g; worth[id] += w;
          const soft = c1 === 1 && c2 !== 1;
          const key = id === 'split' ? `${c1 === 1 ? 'A' : c1},${c2 === 1 ? 'A' : c2}` : soft ? `Soft ${c2 + 11}` : `Hard ${c1 + c2}`;
          const k2 = key + '|' + up; hands[id][k2] = (hands[id][k2] || 0) + w;
        });
      }
    }
  }
  return { worth, hands };
}

// Chart: the best play for every starting hand under a rule set, using a representative two-card hand.
function chart(rules) {
  const e = new BJ.Engine(rules), ups = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1], out = {};
  for (let t = 5; t <= 17; t++) out['Hard ' + t] = ups.map(u => e.chartCode({ hard: t, ace: false, pairRank: null, twoCards: true }, u));
  for (let t = 13; t <= 20; t++) out['Soft ' + t] = ups.map(u => e.chartCode({ hard: t - 10, ace: true, pairRank: null, twoCards: true }, u));
  for (let r = 1; r <= 10; r++) out[(r === 1 ? 'A' : r) + ',' + (r === 1 ? 'A' : r)] = ups.map(u => e.chartCode({ hard: r === 1 ? 2 : 2 * r, ace: r === 1, pairRank: r, twoCards: true }, u));
  return out;
}
// Gain of each double / split over the next-best play, per up card, for the guide tables.
function gainTable(kind) {
  const e = new BJ.Engine(US), ups = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1], rows = [];
  const states = kind === 'double'
    ? [[9, false], [10, false], [11, false], [3, true], [4, true], [5, true], [6, true], [7, true], [8, true], [9, true]].map(([h, a]) => ({ name: a ? 'Soft ' + (h + 10) + ' (A,' + (h - 1) + ')' : 'Hard ' + h, short: a ? 'A,' + (h - 1) : String(h), st: { hard: h, ace: a, pairRank: null, twoCards: true } }))
    : [1, 2, 3, 4, 6, 7, 8, 9].map(r => ({ name: (r === 1 ? 'A' : r) + ',' + (r === 1 ? 'A' : r), short: (r === 1 ? 'A' : r) + ',' + (r === 1 ? 'A' : r), st: { hard: r === 1 ? 2 : 2 * r, ace: r === 1, pairRank: r, twoCards: true } }));
  states.forEach(s => rows.push({ name: s.name, short: s.short, cells: ups.map(u => {
    const a = e.analyze(s.st, u), m = a.moves.find(x => x.id === kind), rest = Math.max(...a.moves.filter(x => x.id !== kind).map(x => x.ev));
    return { up: u, gain: m.ev - rest, best: a.best.id === kind, alt: a.moves.filter(x => x.id !== kind).reduce((p, q) => q.ev > p.ev ? q : p).id };
  }) }));
  return rows;
}
function tens() {
  const e = new BJ.Engine(US);
  return [2, 3, 4, 5, 6, 7, 8, 9, 10, 1].map(u => { const a = e.analyze({ hard: 20, ace: false, pairRank: 10, twoCards: true }, u); const g = id => a.moves.find(m => m.id === id).ev; return { up: u, stand: g('stand'), split: g('split') }; });
}

// ---------- Craps ----------
const WAYS = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1]; // ways to roll 2..12 out of 36
function shooter() {
  // States: 0 = come-out, else the point. The shooter's turn ends on a seven-out.
  let st = { 0: 1 }, done = [], points = 0, rolls = 0;
  const pmf = [];
  for (let r = 1; r <= 400; r++) {
    const nx = {}; let end = 0;
    for (const k in st) {
      const p = st[k], pt = +k;
      for (let s = 2; s <= 12; s++) {
        const q = p * WAYS[s] / 36;
        if (pt === 0) { if ([4, 5, 6, 8, 9, 10].includes(s)) nx[s] = (nx[s] || 0) + q; else nx[0] = (nx[0] || 0) + q; }
        else if (s === 7) end += q;
        else if (s === pt) { nx[0] = (nx[0] || 0) + q; points += q; }
        else nx[pt] = (nx[pt] || 0) + q;
      }
    }
    pmf.push(end); st = nx;
  }
  const mean = pmf.reduce((s, p, i) => s + p * (i + 1), 0);
  let c = 0, median = 0; for (let i = 0; i < pmf.length; i++) { c += pmf[i]; if (c >= 0.5) { median = i + 1; break; } }
  const atLeast = n => 1 - pmf.slice(0, n - 1).reduce((s, p) => s + p, 0);
  // Points made per shooter: each point-cycle ends in a made point with chance q, else seven-out.
  const pMake = (6 / 36 * 1 / 3 + 8 / 36 * 2 / 5 + 10 / 36 * 5 / 11) / (24 / 36); // given a point is set
  const pts = n => Math.pow(pMake, n) * (1 - pMake);
  return { mean, median, pmf, atLeast: [5, 10, 20, 30, 50].map(n => ({ n, p: atLeast(n) })), oneRoll: pmf[0], pMake, points: [0, 1, 2, 3, 4, 5].map(n => ({ n, p: pts(n), atLeast: Math.pow(pMake, n) })), avgPoints: pMake / (1 - pMake) };
}
function oddsBet() {
  const pass = 7 / 495; // house edge of pass line per bet
  const mk = (name, m4, m5, m6) => { const extra = (6 * m4 + 8 * m5 + 10 * m6) / 36; return { name, extra, edge: pass / (1 + extra), m: [m4, m5, m6] }; };
  const rows = [mk('Pass line alone', 0, 0, 0), mk('1x odds', 1, 1, 1), mk('2x odds', 2, 2, 2), mk('3-4-5x odds', 3, 4, 5), mk('5x odds', 5, 5, 5), mk('10x odds', 10, 10, 10), mk('100x odds', 100, 100, 100)];
  // Spread of one pass-line decision, in units of the flat bet, with odds behind it.
  rows.forEach(r => {
    const [m4, m5, m6] = r.m; let e2 = 0, e1 = 0;
    const add = (p, x) => { e1 += p * x; e2 += p * x * x; };
    add(8 / 36, 1); add(4 / 36, -1);
    [[4, 3, m4, 2], [5, 4, m5, 1.5], [6, 5, m6, 1.2]].forEach(([n, ways, m, pay]) => {
      const pp = 2 * ways / 36, win = ways / (ways + 6);
      add(pp * win, 1 + m * pay); add(pp * (1 - win), -1 - m);
    });
    r.sd = Math.sqrt(e2 - e1 * e1);
  });
  return rows;
}
function buyPlace() {
  const pw = 1 / 3; // a 4 or 10 before a 7
  return [5, 10, 15, 20, 25, 30, 40, 50, 75, 100].map(b => {
    const placePay = Math.floor(b * 9 / 5), vig = Math.max(1, Math.floor(b * 0.05));
    const place = (pw * placePay - (1 - pw) * b) / b;
    const buyWin = (pw * (2 * b - vig) - (1 - pw) * b) / b; // commission only when it wins
    const buyUp = (pw * 2 * b - (1 - pw) * b - vig) / b; // commission paid up front
    return { b, placePay, vig, place, buyWin, buyUp };
  });
}
function ironCross() {
  // $5 field, $5 place 5, $6 place 6, $6 place 8; points already set so the place bets are working.
  const field = twelve => { let ev = 0; for (let s = 2; s <= 12; s++) { const p = WAYS[s] / 36; ev += p * ([3, 4, 9, 10, 11].includes(s) ? 1 : s === 2 ? 2 : s === 12 ? twelve : -1); } return ev; };
  const place = (n, pay) => WAYS[n] / 36 * pay - 6 / 36; // per $1, per roll
  const rows = [2, 3].map(t => {
    const evRoll = 5 * field(t) + 5 * place(5, 7 / 5) + 6 * place(6, 7 / 6) + 6 * place(8, 7 / 6);
    const onTable = 22, resolved = 5 + 5 * (10 / 36) + 6 * (11 / 36) * 2;
    return { twelve: t, evRoll, perRollOnTable: -evRoll / onTable, perResolved: -evRoll / resolved, perHour: -evRoll * 100, fieldEdge: -field(t) };
  });
  const winRoll = 30 / 36;
  // Win or lose amount on each roll ($5 field paying 2x on 2 and 12)
  const by = [];
  for (let s = 2; s <= 12; s++) { let net = [3, 4, 9, 10, 11].includes(s) ? 5 : s === 2 || s === 12 ? 10 : -5; if (s === 5) net += 7; if (s === 6 || s === 8) net += 7; if (s === 7) net = -22; by.push({ s, p: WAYS[s] / 36, net }); }
  return { rows, winRoll, by, passLossHour: 7 / 495 * 10 * 30 };
}

// ---------- Roulette ----------
function roulette() {
  const p = 18 / 38;
  // Chance that the longest run of one colour (red or black, zeros break runs) in n spins is at least k.
  function longest(n, k) {
    // state: current run length of the colour last seen (0 after a zero or at start); absorb at k
    let s = new Array(k).fill(0); s[0] = 1; let hit = 0;
    for (let i = 0; i < n; i++) {
      const t = new Array(k).fill(0);
      for (let r = 0; r < k; r++) {
        if (!s[r]) continue;
        t[0] += s[r] * 2 / 38; // a zero
        if (r === 0) { t[1 % k] += s[r] * 36 / 38; if (k === 1) hit += s[r] * 36 / 38; continue; }
        // same colour continues the run, the other colour starts a new run of 1
        if (r + 1 >= k) hit += s[r] * p; else t[r + 1] += s[r] * p;
        t[1] += s[r] * p;
      }
      s = t;
    }
    return hit;
  }
  const spins = { hour: 40, night: 160, week: 1120 };
  const streak = [5, 7, 8, 10, 12, 15].map(k => ({ k, red: Math.pow(p, k), night: longest(spins.night, k), hour: longest(spins.hour, k), week: longest(spins.week, k) }));
  let med = 0; for (let k = 1; k < 40; k++) if (longest(spins.night, k) >= 0.5) med = k;
  // Repeats
  const noRepeat = n => { let q = 1; for (let i = 0; i < n; i++) q *= (38 - i) / 38; return q; };
  const repeatWithin = [5, 8, 10, 15, 20].map(n => ({ n, p: 1 - noRepeat(n) }));
  const missing = n => 38 * Math.pow(37 / 38, n);
  const drought = [38, 76, 100, 150, 200].map(n => ({ n, p: Math.pow(37 / 38, n) }));
  // Chance that some number sits out the whole night (160 spins): inclusion-exclusion
  let some = 0; for (let j = 1; j <= 38; j++) { let c = 1; for (let i = 0; i < j; i++) c = c * (38 - i) / (i + 1); some += (j % 2 ? 1 : -1) * c * Math.pow((38 - j) / 38, 160); }
  return { p, streak, medianNight: med, repeatWithin, backToBack: 1 / 38, backToBackNight: 159 / 38, missing38: missing(38), missingNight: missing(160), drought, someSleeper: some, half: Math.ceil(Math.log(0.5) / Math.log(37 / 38)) };
}

// ---------- How much money to bring ----------
// For each game and bet, the deepest you'd fall below your starting point over a trip of H hours of play.
// The bankroll you need for a given safety level is that drawdown at the matching percentile.
function bankroll() {
  const gs = S2.games(S2.bjRound(US)), R = S2.rng(424242), out = [];
  const plans = [['blackjack', 10], ['blackjack', 25], ['baccarat', 25], ['craps', 10], ['roulette', 10], ['videopoker', 1.25]];
  plans.forEach(([id, bet]) => {
    const g = gs.find(x => x.id === id), draw = S2.sampler(g.outs), res = {};
    [4, 8, 12].forEach(H => {
      const n = 8000, dd = [], rounds = H * g.pace;
      for (let s = 0; s < n; s++) { let b = 0, lo = 0; for (let i = 0; i < rounds; i++) { b += draw(R()) * bet; if (b < lo) lo = b; } dd.push(-lo); }
      dd.sort((a, b) => a - b);
      const q = x => dd[Math.min(n - 1, Math.floor(x * n))];
      res[H] = { p50: q(0.5), p90: q(0.9), p95: q(0.95), expLoss: -g.ev * bet * rounds };
    });
    out.push({ id, name: g.name, bet, pace: g.pace, res });
  });
  return out;
}

function all() {
  const ov = optionValues(US), ovS = optionValues(Object.assign({}, US, { surrender: true }));
  const cH = chart(US), cS = chart(Object.assign({}, US, { h17: false }));
  const diffs = []; Object.keys(cH).forEach(k => cH[k].forEach((c, i) => { if (c !== cS[k][i]) diffs.push({ hand: k, up: [2, 3, 4, 5, 6, 7, 8, 9, 10, 1][i], h17: c, s17: cS[k][i] }); }));
  const ev = r => -new BJ.Engine(r).gameEV();
  return {
    edge: { h17: ev(US), s17: ev(Object.assign({}, US, { h17: false })), h17ls: ev(Object.assign({}, US, { surrender: true })), s17ls: ev(Object.assign({}, US, { h17: false, surrender: true })) },
    worth: ov.worth, surrenderWorth: ovS.worth.surrender, surrenderHands: ovS.hands.surrender, chartSur: chart(Object.assign({}, US, { surrender: true })),
    doubles: gainTable('double'), splits: gainTable('split'), tens: tens(), diffs,
    shooter: shooter(), odds: oddsBet(), buy: buyPlace(), iron: ironCross(), roul: roulette(), bank: bankroll(),
  };
}
module.exports = { all };
if (require.main === module) { const t = Date.now(); const a = all(); a.shooter.pmf = a.shooter.pmf.slice(0, 5); console.log(JSON.stringify(a, (k, v) => typeof v === 'number' ? +v.toPrecision(4) : v)); console.log(Date.now() - t, 'ms'); }
