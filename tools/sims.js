/*
 * Simulations for the Playbook guides that can't be worked out in closed form:
 * roulette betting systems over real sessions, and baccarat streaks in real 8-deck shoes.
 * A fixed seed keeps every build identical.
 */
'use strict';
function rng(seed) { let a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

// ---------- Roulette: even-money bets (red) on a double-zero wheel ----------
// Each session: $1,000 bankroll, $5 base bet, $500 table maximum, 100 spins (about 2.5 hours), or until broke.
const RL = { bank: 1000, unit: 5, max: 500, spins: 100, sessions: 40000, pWin: 18 / 38 };
const SYSTEMS = {
  flat: { name: 'Flat betting', what: 'The same $5 every spin.', init: () => ({}), bet: () => 5, after: () => {} },
  martingale: { name: 'Martingale', what: 'Double after every loss, back to $5 after a win.', init: () => ({ b: 5 }), bet: s => s.b, after: (s, won) => { s.b = won ? 5 : s.b * 2; } },
  paroli: { name: 'Paroli (reverse Martingale)', what: 'Double after a win, up to three wins in a row, then back to $5.', init: () => ({ b: 5, run: 0 }), bet: s => s.b, after: (s, won) => { if (won && s.run < 2) { s.run++; s.b *= 2; } else { s.run = 0; s.b = 5; } } },
  dalembert: { name: "D'Alembert", what: 'Add $5 after a loss, take $5 off after a win.', init: () => ({ b: 5 }), bet: s => s.b, after: (s, won) => { s.b = Math.max(5, s.b + (won ? -5 : 5)); } },
  fibonacci: { name: 'Fibonacci', what: 'Move one step up 1, 1, 2, 3, 5, 8… after a loss, two steps back after a win.', init: () => ({ i: 0 }), bet: s => 5 * FIB[s.i], after: (s, won) => { s.i = won ? Math.max(0, s.i - 2) : Math.min(FIB.length - 1, s.i + 1); } },
  labouchere: { name: 'Labouchere', what: 'Write 1-2-3-4. Bet the two end numbers added up; cross them off after a win, add the bet to the end after a loss.', init: () => ({ l: [1, 2, 3, 4] }), bet: s => { if (!s.l.length) s.l = [1, 2, 3, 4]; return 5 * (s.l.length === 1 ? s.l[0] : s.l[0] + s.l[s.l.length - 1]); }, after: (s, won, b) => { if (won) { s.l.shift(); s.l.pop(); } else s.l.push(b / 5); } },
};
const FIB = [1, 1, 2, 3, 5, 8, 13, 21, 34, 55, 89, 144, 233];
function roulette() {
  const out = {};
  Object.keys(SYSTEMS).forEach((k, ki) => {
    const sys = SYSTEMS[k], r = rng(1000 + ki);
    let ahead = 0, broke = 0, sumNet = 0, sumBet = 0, worst = 0, capped = 0;
    for (let n = 0; n < RL.sessions; n++) {
      let bank = RL.bank, st = sys.init(), hitMax = false;
      for (let i = 0; i < RL.spins; i++) {
        let b = sys.bet(st);
        if (b > RL.max) { b = RL.max; hitMax = true; }
        if (b > bank) b = bank;
        if (b < 5) break;
        const won = r() < RL.pWin;
        bank += won ? b : -b; sumBet += b;
        sys.after(st, won, b);
        if (k === 'martingale' && st.b > RL.max) { st.b = 5; hitMax = true; } // the table won't take the next double: start over
      }
      const net = bank - RL.bank;
      if (net > 0) ahead++; if (bank < 5) broke++; if (hitMax) capped++;
      sumNet += net; worst = Math.min(worst, net);
    }
    out[k] = { name: sys.name, what: sys.what, ahead: ahead / RL.sessions, broke: broke / RL.sessions, capped: capped / RL.sessions, avg: sumNet / RL.sessions, perSpinBet: sumBet / RL.sessions, edge: -sumNet / sumBet, worst };
  });
  return { setup: RL, systems: out };
}

// ---------- Baccarat: streaks in 8-deck shoes ----------
function baccarat() {
  const r = rng(77), shoes = 60000;
  const after = []; for (let k = 0; k <= 6; k++) after.push({ n: 0, b: 0 }); // after k Player wins in a row (ties skipped), how often Banker wins next
  let longestSum = 0, hands = 0, bank = 0, play = 0, tie = 0;
  const deck = []; for (let d = 0; d < 8; d++) for (let rk = 1; rk <= 13; rk++) for (let s = 0; s < 4; s++) deck.push(rk >= 10 ? 0 : rk);
  for (let sh = 0; sh < shoes; sh++) {
    for (let i = deck.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = deck[i]; deck[i] = deck[j]; deck[j] = t; }
    let p = 0, cut = deck.length - 14, run = 0, runSide = '', longest = 0, pRun = 0;
    while (p < cut) {
      const P = [deck[p++], deck[p++]], B = [deck[p++], deck[p++]];
      let pt = (P[0] + P[1]) % 10, bt = (B[0] + B[1]) % 10, p3 = -1;
      if (pt < 8 && bt < 8) {
        if (pt <= 5) { p3 = deck[p++]; pt = (pt + p3) % 10; }
        let draw;
        if (p3 < 0) draw = bt <= 5;
        else draw = bt <= 2 || (bt === 3 && p3 !== 8) || (bt === 4 && p3 >= 2 && p3 <= 7) || (bt === 5 && p3 >= 4 && p3 <= 7) || (bt === 6 && (p3 === 6 || p3 === 7));
        if (draw) bt = (bt + deck[p++]) % 10;
      }
      hands++;
      const res = pt > bt ? 'P' : bt > pt ? 'B' : 'T';
      if (res === 'T') { tie++; continue; }
      const k = Math.min(pRun, 6); after[k].n++; if (res === 'B') after[k].b++;
      if (res === 'B') bank++; else play++;
      pRun = res === 'P' ? pRun + 1 : 0;
      run = res === runSide ? run + 1 : 1; runSide = res; longest = Math.max(longest, run);
    }
    longestSum += longest;
  }
  return { shoes, hands, banker: bank / hands, player: play / hands, tie: tie / hands, afterPlayer: after.map(a => a.b / a.n), longestAvg: longestSum / shoes };
}
module.exports = { roulette, baccarat };
if (require.main === module) { console.time('sims'); console.log(JSON.stringify(roulette(), null, 1)); console.log(JSON.stringify(baccarat(), null, 1)); console.timeEnd('sims'); }
