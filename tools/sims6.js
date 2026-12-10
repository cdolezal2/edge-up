#!/usr/bin/env node
/*
 * Sixth batch of numbers: loss per hour by game and bet, baccarat exactly (8 decks, every card in order,
 * cards removed as dealt), and poker rake by pot size. Everything here is exact arithmetic or enumeration.
 */
'use strict';

// ---------- Baccarat, exact ----------
// Card values 0..9 with counts for 8 decks (10s and faces are 0). Deal order: P1 B1 P2 B2, then third cards.
function baccarat(decks = 8) {
  const cnt = new Array(10).fill(4 * decks); cnt[0] = 16 * decks;
  let left = 52 * decks;
  const res = { bank: 0, player: 0, tie: 0, natP: 0, natB: 0, natAny: 0, pDraws: 0, bDraws: 0, bothStand: 0, byP: [], byB: [] };
  for (let t = 0; t < 10; t++) { res.byP.push({ p: 0, win: 0, lose: 0, tie: 0, draw: 0 }); res.byB.push({ p: 0, win: 0, lose: 0, tie: 0 }); }
  function take(v) { const p = cnt[v] / left; cnt[v]--; left--; return p; }
  function put(v) { cnt[v]++; left++; }
  function bankDraws(b, p3) {
    if (p3 < 0) return b <= 5;
    if (b <= 2) return true;
    if (b === 3) return p3 !== 8;
    if (b === 4) return p3 >= 2 && p3 <= 7;
    if (b === 5) return p3 >= 4 && p3 <= 7;
    if (b === 6) return p3 === 6 || p3 === 7;
    return false;
  }
  function settle(w, p, b, p0, b0, pd, bd) {
    const r = res.byP[p0], q = res.byB[b0];
    if (p > b) { res.player += w; r.win += w; q.lose += w; }
    else if (b > p) { res.bank += w; r.lose += w; q.win += w; }
    else { res.tie += w; r.tie += w; q.tie += w; }
    if (pd) { res.pDraws += w; r.draw += w; }
    if (bd) res.bDraws += w;
    if (!pd && !bd) res.bothStand += w;
  }
  for (let a = 0; a < 10; a++) { const pa = take(a); if (!pa) { put(a); continue; }
    for (let b = 0; b < 10; b++) { const pb = take(b); if (!pb) { put(b); continue; }
      for (let c = 0; c < 10; c++) { const pc = take(c); if (!pc) { put(c); continue; }
        for (let d = 0; d < 10; d++) { const pd = take(d); if (!pd) { put(d); continue; }
          const w4 = pa * pb * pc * pd, P = (a + c) % 10, B = (b + d) % 10;
          res.byP[P].p += w4; res.byB[B].p += w4;
          if (P >= 8 || B >= 8) {
            if (P >= 8) res.natP += w4; if (B >= 8) res.natB += w4; res.natAny += w4;
            settle(w4, P, B, P, B, false, false);
          } else if (P <= 5) {
            for (let e = 0; e < 10; e++) { const pe = take(e); if (!pe) { put(e); continue; }
              const P3 = (P + e) % 10, w5 = w4 * pe;
              if (bankDraws(B, e)) {
                for (let f = 0; f < 10; f++) { const pf = cnt[f] / left; if (pf) settle(w5 * pf, P3, (B + f) % 10, P, B, true, true); }
              } else settle(w5, P3, B, P, B, true, false);
              put(e);
            }
          } else if (bankDraws(B, -1)) {
            for (let f = 0; f < 10; f++) { const pf = cnt[f] / left; if (pf) settle(w4 * pf, P, (B + f) % 10, P, B, false, true); }
          } else settle(w4, P, B, P, B, false, false);
          put(d); }
        put(c); }
      put(b); }
    put(a); }
  const evBank = res.bank * 0.95 - res.player, evPlayer = res.player - res.bank, evTie = res.tie * 8 - (1 - res.tie);
  return Object.assign(res, { evBank, evPlayer, evTie });
}

// ---------- Loss per hour ----------
// Average loss per hour = bet x decisions per hour x house edge. Paces are the ones every other guide uses.
function lossTable(bjEdge, bj65, bac) {
  return [
    { id: 'bj', name: 'Blackjack, basic strategy', sub: '3:2, 6 decks', edge: bjEdge, pace: 70 },
    { id: 'bj65', name: 'Blackjack, 6:5 payout', sub: '6 decks', edge: bj65, pace: 70 },
    { id: 'bank', name: 'Baccarat, Banker', sub: '5% commission', edge: -bac.evBank, pace: 70 },
    { id: 'player', name: 'Baccarat, Player', sub: '', edge: -bac.evPlayer, pace: 70 },
    { id: 'pass', name: 'Craps, pass line', sub: 'odds add no cost', edge: 7 / 495, pace: 30 },
    { id: 'rou1', name: 'Roulette, single zero', sub: '', edge: 1 / 37, pace: 40 },
    { id: 'rou2', name: 'Roulette, double zero', sub: '', edge: 2 / 38, pace: 40 },
    { id: 'tie', name: 'Baccarat, Tie (8 to 1)', sub: '', edge: -bac.evTie, pace: 70 },
  ];
}

// ---------- Poker rake ----------
// A typical live structure: 10% of the pot up to a $5 cap, plus $1 for a bad-beat jackpot, taken only from
// pots that see a flop. Per player assumes 9 players and 30 hands an hour.
function rake(pots = [10, 20, 30, 40, 50, 60, 80, 100, 150, 200], pct = 0.10, cap = 5, jp = 1, hands = 30, players = 9, bb = 2) {
  return pots.map(pot => {
    const take = Math.min(pot * pct, cap) + jp, hour = take * hands, perPlayer = hour / players;
    return { pot, take, share: take / pot, hour, perPlayer, bb100: take * 100 / players / bb };
  });
}

function all(bjEdge, bj65) {
  const bac = baccarat(8), bac6 = baccarat(6);
  return { bac, bac6, loss: lossTable(bjEdge, bj65, bac), rake: rake() };
}
module.exports = { all, baccarat, rake };
if (require.main === module) {
  const b = baccarat(8);
  console.log('banker', b.bank.toFixed(6), 'player', b.player.toFixed(6), 'tie', b.tie.toFixed(6));
  console.log('edges bank', (-b.evBank * 100).toFixed(4), 'player', (-b.evPlayer * 100).toFixed(4), 'tie', (-b.evTie * 100).toFixed(4));
  console.log('natural any', b.natAny.toFixed(5), 'P nat', b.natP.toFixed(5), 'B nat', b.natB.toFixed(5), 'P draws', b.pDraws.toFixed(5), 'B draws', b.bDraws.toFixed(5), 'both stand', b.bothStand.toFixed(5));
  b.byP.forEach((r, t) => console.log('P two-card', t, (r.p * 100).toFixed(2), 'win', (r.win / r.p * 100).toFixed(1), 'lose', (r.lose / r.p * 100).toFixed(1), 'tie', (r.tie / r.p * 100).toFixed(1)));
  console.log(rake().map(r => r.pot + ':' + r.take + ':' + r.perPlayer.toFixed(2) + ':' + r.bb100.toFixed(1)).join(' '));
}
