/*
 * Numbers for the fourth batch: 6 Card Bonus (exact), Hold'em multiway and matchup odds, sets and flush
 * draws, baccarat sessions, short-coining video poker, 6:5 per hour, players per table, and whether a bad
 * third-base player costs you (a seeded shoe simulation with common random numbers).
 */
'use strict';
const BJ = require('../js/engine.js');
const Poker = require('../js/poker-eval.js');
const VD = require('./vp-data.json');
const S2 = require('./sims2.js');
const US = { h17: true, das: true, surrender: false, bjPays: 1.5, decks: 6 };
const comb = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };

// ---------- Three Card Poker 6 Card Bonus: best five of six cards, every one of C(52,6) ----------
function sixCard() {
  const cnt = new Array(10).fill(0), c = new Array(6); // 0..8 categories, 9 = royal
  for (c[0] = 0; c[0] < 47; c[0]++) for (c[1] = c[0] + 1; c[1] < 48; c[1]++) for (c[2] = c[1] + 1; c[2] < 49; c[2]++)
    for (c[3] = c[2] + 1; c[3] < 50; c[3]++) for (c[4] = c[3] + 1; c[4] < 51; c[4]++) for (c[5] = c[4] + 1; c[5] < 52; c[5]++) {
      const s = Poker.evaluate(c), k = Poker.category(s);
      cnt[k]++;
    }
  // Royals: a straight flush whose high card is an Ace. Count directly: 4 suits × the other card choices.
  // Six cards containing a royal: 4 × 47 (any sixth card). None of those can hold a second, better hand.
  const royal = 4 * 47; cnt[8] -= royal; cnt[9] = royal;
  const total = comb(52, 6);
  const names = ['High card', 'Pair', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Royal flush'];
  const p = cnt.map(x => x / total);
  const tables = [
    ['1000-200-100-20-15-10-7', [0, 0, 0, 7, 10, 15, 20, 100, 200, 1000]],
    ['1000-200-100-20-15-10-5', [0, 0, 0, 5, 10, 15, 20, 100, 200, 1000]],
    ['1000-200-50-25-20-15-5', [0, 0, 0, 5, 15, 20, 25, 50, 200, 1000]],
    ['1000-200-100-25-15-10-5', [0, 0, 0, 5, 10, 15, 25, 100, 200, 1000]],
  ].map(([n, pay]) => { const ev = p.reduce((s, x, i) => s + x * (pay[i] ? pay[i] : -1), 0); return { name: n, pay, edge: -ev, hit: p.slice(3).reduce((a, b) => a + b, 0) }; });
  return { cnt, total, p, names, tables };
}

// ---------- Hold'em ----------
const RC = '23456789TJQKA';
const card = s => RC.indexOf(s[0]) * 4 + 'shdc'.indexOf(s[1]);
function seeded(key) { let a = 0; for (const ch of key) a = (a * 31 + ch.charCodeAt(0)) >>> 0; return S2.rng(a); }
function multiway() {
  const hands = [['Pocket Aces', ['As', 'Ah']], ['Pocket Kings', ['Ks', 'Kh']], ['Pocket Queens', ['Qs', 'Qh']], ['Ace-King suited', ['As', 'Ks']], ['Ace-King offsuit', ['As', 'Kh']], ['Pocket 7s', ['7s', '7h']], ['Seven-deuce offsuit', ['7s', '2h']]];
  return hands.map(([name, cs]) => ({ name, by: [1, 2, 3, 4, 5, 6, 7, 8].map(n => { const r = Poker.equity(cs.map(card), [], n, n <= 2 ? 60000 : 30000, seeded(name + n)); return { n, win: r.win, tie: r.tie, eq: r.equity }; }) }));
}
// Every board for a heads-up all-in, exactly. Returns win/tie for each side, and how the second hand wins.
function headsUp(a, b) {
  const used = new Set(a.concat(b)), deck = []; for (let i = 0; i < 52; i++) if (!used.has(i)) deck.push(i);
  let n = 0, wa = 0, wb = 0, t = 0; const how = new Array(9).fill(0); const bd = new Array(5);
  const D = deck.length;
  for (let i = 0; i < D; i++) for (let j = i + 1; j < D; j++) for (let k = j + 1; k < D; k++) for (let l = k + 1; l < D; l++) for (let m = l + 1; m < D; m++) {
    bd[0] = deck[i]; bd[1] = deck[j]; bd[2] = deck[k]; bd[3] = deck[l]; bd[4] = deck[m];
    const sa = Poker.evaluate(a.concat(bd)), sb = Poker.evaluate(b.concat(bd)); n++;
    if (sa > sb) wa++; else if (sb > sa) { wb++; how[Poker.category(sb)]++; } else t++;
  }
  return { n, a: wa / n, b: wb / n, tie: t / n, how: how.map(x => x / n) };
}
function sets() {
  const flop = 1 - comb(48, 3) / comb(50, 3); // set or quads on the flop
  const byRiver = 1 - comb(48, 5) / comb(50, 5);
  // A flopped set against one random hand: equity to the river (simulated, seeded).
  const R = seeded('set'), hole = [card('7s'), card('7h')], board = [card('7d'), card('Kc'), card('2s')];
  const vsRandom = Poker.equity(hole, board, 1, 200000, R);
  const vsTwo = Poker.equity(hole, board, 2, 100000, seeded('set2'));
  // Set over set: both players hold different pocket pairs; chance both flop a set.
  const both = (3 * 3 * 44) / comb(48, 3); // one of your 2 remaining, one of theirs 2... exact below
  // exact: your rank has 2 left, theirs 2 left, 44 others. Both hit = choose 1 of yours, 1 of theirs, 1 other, or other combos (yours 2? impossible with quads aside)
  const bothExact = (2 * 2 * 44 + 2 * 1 * 2 + 1 * 2 * 2) / comb(48, 3);
  // Chance a random other hand is a higher pocket pair, for a given pair: say 7s: 7 higher ranks × 6 combos / 1225
  const higherPair = r => (12 - r) * 6 / comb(50, 2);
  return { flop, byRiver, vsRandom, vsTwo, bothExact, oneIn: 1 / flop, higherPair77: higherPair(5) };
}
function flushDraw() {
  const turn = 9 / 47, river = 9 / 46, either = 1 - (38 / 47) * (37 / 46), turnOnly = 9 / 46;
  // With two suited cards: chance the flop brings exactly two of your suit (a draw), or three (a flush)
  const drawFlop = comb(11, 2) * 39 / comb(50, 3), flushFlop = comb(11, 3) / comb(50, 3);
  const suitedFlush = 1 - [0, 1, 2].reduce((s, k) => s + comb(11, k) * comb(39, 5 - k), 0) / comb(50, 5); // by the river
  const oesd = 1 - (39 / 47) * (38 / 46), gut = 1 - (43 / 47) * (42 / 46), combo = 1 - (32 / 47) * (31 / 46);
  return { turn, river, either, turnOnly, drawFlop, flushFlop, suitedFlush, oesd, gut, combo };
}

// ---------- Baccarat ----------
function baccarat() {
  const B = 0.458597, P = 0.446247, Tt = 0.095156;
  const bankerG = { id: 'banker', name: 'Banker', pace: 70, outs: [[0.95, B], [-1, P], [0, Tt]] };
  const playerG = { id: 'player', name: 'Player', pace: 70, outs: [[1, P], [-1, B], [0, Tt]] };
  const tieG = { id: 'tie', name: 'Tie (8 to 1)', pace: 70, outs: [[8, Tt], [-1, 1 - Tt]] };
  const res = [bankerG, playerG, tieG].map(g => {
    const ev = g.outs.reduce((s, o) => s + o[0] * o[1], 0), ahead = S2.aheadExact(g, 200, 10, [1, 2, 4]);
    return { id: g.id, name: g.name, ev, ahead, perHour25: -ev * 25 * 70 };
  });
  // Streaks: chance of n Banker wins in a row from the next hand (ties skipped)
  const q = B / (B + P);
  return { B, P, T: Tt, res, bankerNoTie: q, streak: [3, 5, 7, 10].map(n => ({ n, banker: Math.pow(q, n), player: Math.pow(1 - q, n) })) };
}

// ---------- Video poker: short-coining ----------
function shortCoin() {
  return ['9/6', '8/5', '7/5', '6/5'].map(t => ({ t, five: VD.ret[t + '|5'], one: VD.ret[t + '|1'] }));
}

// ---------- Blackjack: 6:5 vs 3:2, and players per table ----------
function sixFive() {
  const ev = r => -new BJ.Engine(Object.assign({}, US, r)).gameEV();
  return { e32: ev({}), e65: ev({ bjPays: 1.2 }), e65_1d: ev({ bjPays: 1.2, decks: 1 }), e32_1d: ev({ decks: 1 }), e32s17: ev({ h17: false }), e65s17: ev({ bjPays: 1.2, h17: false }), e11: ev({ bjPays: 1 }) };
}
// Rounds per hour by number of players: the commonly used table-game estimates (one dealer, shoe game).
const PACE = [[1, 209], [2, 139], [3, 105], [4, 84], [5, 70], [6, 60], [7, 52]];

// ---------- Third base: does a bad player at the end of the table cost you? ----------
// Two seats from one 6-deck shoe, cut at 75%. You (first base) play basic strategy. Third base plays either
// basic strategy or badly (never hits a hard 12 to 16, never doubles or splits). The same shoes are dealt in
// both runs, so any difference in your result comes from third base alone.
function thirdBase(N) {
  const E = new BJ.Engine(US), cache = {};
  function best(hard, ace, pair, two, afterSplit, up) {
    const k = hard + ',' + ace + ',' + pair + ',' + two + ',' + afterSplit + ',' + up; if (cache[k]) return cache[k];
    const a = E.analyze({ hard, ace, pairRank: pair, twoCards: two, afterSplit }, up);
    let mv = a.moves.filter(m => m.id !== 'surrender'); if (afterSplit) mv = mv.filter(m => m.id !== 'split');
    return (cache[k] = mv.reduce((x, y) => y.ev > x.ev ? y : x).id);
  }
  const tot = cs => { const h = cs.reduce((a, b) => a + b, 0); return cs.includes(1) && h + 10 <= 21 ? h + 10 : h; };
  function run(bad) {
    const R = S2.rng(777); let shoe = [], pos = 0;
    const newShoe = () => { shoe = []; for (let d = 0; d < 6; d++) for (let r = 1; r <= 13; r++) for (let s = 0; s < 4; s++) shoe.push(Math.min(r, 10)); for (let i = shoe.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); const t = shoe[i]; shoe[i] = shoe[j]; shoe[j] = t; } pos = 0; };
    newShoe(); const draw = () => shoe[pos++];
    function play(cs, up, afterSplit, splitAces, isBad) {
      if (splitAces) return [cs, 1]; // split Aces: the one card each was already dealt
      for (;;) {
        const h = cs.reduce((a, b) => a + b, 0), ace = cs.includes(1), t = tot(cs); if (t >= 21) return [cs, 1];
        let mv = best(h, ace, null, cs.length === 2, afterSplit, up);
        if (isBad) { const soft = ace && h + 10 <= 21; mv = !soft && t >= 12 ? 'stand' : mv === 'double' ? 'hit' : mv; if (soft && t >= 18) mv = 'stand'; }
        if (mv === 'stand') return [cs, 1]; if (mv === 'double' && cs.length === 2) { cs.push(draw()); return [cs, 2]; } cs.push(draw());
      }
    }
    function seat(c1, c2, up, isBad) {
      if (c1 === c2 && !isBad && best(c1 + c2, c1 === 1, c1, true, false, up) === 'split') { const sa = c1 === 1; return [[c1, draw()], [c2, draw()]].map(h => play(h, up, true, sa, false)); }
      return [play([c1, c2], up, false, false, isBad)];
    }
    let net = 0, sq = 0;
    for (let n = 0; n < N; n++) {
      if (pos > 234) newShoe();
      const a1 = draw(), b1 = draw(), up = draw(), a2 = draw(), b2 = draw(), hole = draw();
      const bj = (x, y) => (x === 1 && y === 10) || (x === 10 && y === 1), dbj = bj(up, hole);
      let r;
      if (dbj) r = bj(a1, a2) ? 0 : -1;
      else if (bj(a1, a2)) { r = 1.5; if (!bj(b1, b2)) seat(b1, b2, up, bad); }
      else {
        const mine = seat(a1, a2, up, false); if (!bj(b1, b2)) seat(b1, b2, up, bad); // third base plays after you
        const live = mine.some(([cs]) => tot(cs) <= 21);
        let dt = 0; if (live) { const cs = [up, hole]; for (;;) { const h = cs.reduce((a, b) => a + b, 0), soft = cs.includes(1) && h + 10 <= 21, t = soft ? h + 10 : h; if (t > 21) { dt = 22; break; } if (t > 17 || (t === 17 && !soft)) { dt = t; break; } cs.push(draw()); } }
        r = 0; for (const [cs, m] of mine) { const t = tot(cs); if (t > 21) r -= m; else if (dt > 21 || t > dt) r += m; else if (t < dt) r -= m; }
      }
      net += r; sq += r * r;
    }
    return { ev: net / N, se: Math.sqrt(sq / N - (net / N) ** 2) / Math.sqrt(N) };
  }
  const good = run(false), badR = run(true);
  return { N, good, bad: badR };
}

function all(opts) {
  opts = opts || {};
  const t = Date.now(), log = s => { if (opts.verbose) console.error(s, Date.now() - t, 'ms'); };
  const six = sixCard(); log('six');
  const mw = multiway(); log('multiway');
  const akk = headsUp([card('As'), card('Ah')], [card('Kd'), card('Kc')]); log('AA KK');
  const akk2 = headsUp([card('As'), card('Ah')], [card('Ks'), card('Kh')]); log('AA KK same suits');
  const st = sets(), fd = flushDraw(), bac = baccarat(); log('misc');
  const tb = thirdBase(opts.tbN || 10000000); log('third base');
  return { six, mw, akk, akk2, sets: st, flush: fd, bac, coin: shortCoin(), sixFive: sixFive(), PACE, tb };
}
module.exports = { all, thirdBase };
if (require.main === module) { const a = all({ verbose: true, tbN: +process.argv[2] || 2000000 }); console.log(JSON.stringify(a, (k, v) => typeof v === 'number' ? +v.toPrecision(5) : v)); }
