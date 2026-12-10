/*
 * Numbers for the fifth batch: doubling for less, blackjack in the long run, dice control, biased roulette
 * wheels, la partage / en prison. All exact or closed-form; nothing random.
 */
'use strict';
const BJ = require('../js/engine.js');
const S2 = require('./sims2.js');
const US = { h17: true, das: true, surrender: false, bjPays: 1.5, decks: 6 };

// Normal distribution helpers
function Phi(z) { const t = 1 / (1 + 0.2316419 * Math.abs(z)), d = 0.3989423 * Math.exp(-z * z / 2); const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274)))); return z > 0 ? 1 - p : p; }
// Rolls/spins needed to tell a rate p1 from the fair rate p0: 95% confidence (one-sided), 80% power.
function needed(p0, p1) { const za = 1.645, zb = 0.8416; return Math.ceil(Math.pow((za * Math.sqrt(p0 * (1 - p0)) + zb * Math.sqrt(p1 * (1 - p1))) / Math.abs(p0 - p1), 2)); }

// ---------- Doubling for less ----------
// Doubling for a fraction f of your bet gets exactly one card, so it earns (1 + f) × the one-card value.
// That's a straight line in f, so the best choice is always all (f = 1) or nothing.
function doubleLess() {
  const e = new BJ.Engine(US);
  return [['Hard 11', 11, false, 6], ['Hard 10', 10, false, 9], ['Hard 9', 9, false, 3], ['Soft 18 (A,7)', 8, true, 3], ['Soft 13 (A,2)', 3, true, 6], ['Hard 11', 11, false, 1]].map(([name, hard, ace, up]) => {
    const a = e.analyze({ hard, ace, pairRank: null, twoCards: true }, up), g = id => a.moves.find(m => m.id === id).ev;
    const one = g('double') / 2, other = Math.max(g('hit'), g('stand'));
    return { name, up, full: g('double'), half: 1.5 * one, other, otherId: g('hit') > g('stand') ? 'hit' : 'stand' };
  });
}

// ---------- Blackjack in the long run ----------
function longRun() {
  const bj = S2.bjRound(US), mu = bj.ev, sd = bj.sd, pace = 70;
  const exact = S2.aheadExact(S2.games(bj)[0], 2000, 10, [1, 2, 4]); // $2,000 and $10 bets: running out within 4 hours is negligible
  const hrs = [1, 4, 10, 40, 100, 400, 1000];
  const normal = h => Phi(mu * Math.sqrt(h * pace) / sd);
  // A counter: +1% on average with about twice the swings per round (bigger bets at high counts)
  const counter = h => Phi(0.01 * Math.sqrt(h * pace) / (2 * sd));
  const tenK = Math.round(Math.pow(1.645 * sd / Math.abs(mu), 2) / pace); // hours until the house is ahead 95% of the time
  return { mu, sd, exact, rows: hrs.map(h => ({ h, ahead: h <= 4 ? exact[h] : normal(h), counter: counter(h), expected: mu * 10 * pace * h, spread: sd * 10 * Math.sqrt(pace * h) })), tenK };
}

// ---------- Dice control ----------
// If a shooter could make 7 rarer (other totals keep their usual proportions), what would the pass line be
// worth? SRR = rolls per seven; random dice are 6.
function passEV(p7) {
  const base = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1].map(w => w / 36), k = (1 - p7) / (1 - 6 / 36), p = base.map((x, i) => i === 7 ? p7 : x * k);
  let ev = p[7] + p[11] - p[2] - p[3] - p[12];
  [4, 5, 6, 8, 9, 10].forEach(n => { ev += p[n] * (p[n] - p[7]) / (p[n] + p[7]); });
  return ev;
}
function dice() {
  const rows = [6, 6.2, 6.4, 6.6, 7, 7.5, 8].map(srr => ({ srr, ev: passEV(1 / srr), rolls: srr === 6 ? null : needed(1 / 6, 1 / srr) }));
  let lo = 6, hi = 8; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; if (passEV(1 / m) < 0) lo = m; else hi = m; }
  return { rows, breakEven: lo, rollsBreakEven: needed(1 / 6, 1 / lo), perHour: 100 };
}

// ---------- Roulette: biased wheels and dealer signature ----------
function wheel() {
  const p0 = 1 / 38, rows = [1.05, 1.1, 1.2, 1.5, 2].map(m => { const p = p0 * m; return { m, edge: 36 * p - 1, spins: needed(p0, p) }; });
  const breakEven = 1 / 36, beM = breakEven / p0;
  // A section of the wheel (say 8 neighbouring pockets) landing more often: spins to tell
  const sec = [1.05, 1.1, 1.2].map(m => ({ m, spins: needed(8 / 38, 8 / 38 * m) }));
  return { rows, beM, spinsBE: needed(p0, breakEven), sec, pace: 40 };
}

// ---------- La partage, en prison, surrender ----------
function partage() {
  // En prison, single imprisonment: on a zero the bet is held for one spin; a win returns it, anything else
  // loses it. EV = (1/37) × (−19/37) = −19/1369.
  return { eu: 1 / 37, euPartage: 1 / 74, enPrison: 19 / 1369, us: 2 / 38, usSurrender: 1 / 38, triple: 3 / 39 };
}

function all() { return { dl: doubleLess(), lr: longRun(), dice: dice(), wheel: wheel(), part: partage() }; }
module.exports = { all };
if (require.main === module) console.log(JSON.stringify(all(), (k, v) => typeof v === 'number' ? +v.toPrecision(5) : v, 1));
