#!/usr/bin/env node
/*
 * Exact analysis of more video poker games: the bonus family (quads paid by rank and kicker) and Deuces
 * Wild. Same method as vp-math.js: every deal reduced to one of 134,459 suit patterns, all 32 holds scored
 * exactly by inclusion-exclusion over subset tables. Results cached in tools/vp-multi.json.
 * Recompute with: VP_RECALC=1 node tools/vp-multi.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const OUT = path.join(__dirname, 'vp-multi.json');

// ---------- Hand categories ----------
const BONUS_CATS = ['Nothing', 'Jacks or better', 'Two pair', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four 5s through Kings', 'Four 2s, 3s or 4s', 'Four 2s, 3s or 4s with an A, 2, 3 or 4', 'Four Aces', 'Four Aces with a 2, 3 or 4', 'Straight flush', 'Royal flush'];
const DEUCES_CATS = ['Nothing', 'Three of a kind', 'Straight', 'Flush', 'Full house', 'Four of a kind', 'Straight flush', 'Five of a kind', 'Wild royal flush', 'Four deuces', 'Natural royal flush'];
const cnt = new Int8Array(13);
function bits13(m) { let n = 0; while (m) { n += m & 1; m >>= 1; } return n; }

function catBonus(h) {
  let mask = 0; for (let i = 0; i < 5; i++) { cnt[h[i] >> 2] = 0; }
  for (let i = 0; i < 5; i++) { const r = h[i] >> 2; cnt[r]++; mask |= 1 << r; }
  const s = h[0] & 3, flush = h.every(c => (c & 3) === s), b = bits13(mask);
  if (b === 5) {
    const low = mask & -mask, straight = mask / low === 31 || mask === 0x100f;
    if (straight && flush) return mask === 0x1f00 ? 13 : 12;
    if (flush) return 5; if (straight) return 4; return 0;
  }
  let q = -1, k = -1, mx = 0, pr = -1;
  for (let i = 0; i < 5; i++) { const r = h[i] >> 2; if (cnt[r] > mx) mx = cnt[r]; if (cnt[r] === 4) q = r; if (cnt[r] === 1) k = r; if (cnt[r] === 2) pr = r; }
  if (b === 4) return pr >= 9 ? 1 : 0;
  if (b === 3) return mx === 3 ? 3 : 2;
  if (mx === 4) {
    if (q === 12) return k <= 2 ? 11 : 10;
    if (q <= 2) return k === 12 || k <= 2 ? 9 : 8;
    return 7;
  }
  return 6;
}
function catDeuces(h) {
  let d = 0, mask = 0, suit = -1, flush = true, dup = false, mx = 0, pairs = 0;
  for (let r = 0; r < 13; r++) cnt[r] = 0;
  for (let i = 0; i < 5; i++) {
    const r = h[i] >> 2; if (r === 0) { d++; continue; }
    if (mask & (1 << r)) dup = true; mask |= 1 << r; cnt[r]++;
    const s = h[i] & 3; if (suit < 0) suit = s; else if (s !== suit) flush = false;
  }
  if (d === 4) return 9;
  for (let r = 1; r < 13; r++) { if (cnt[r] > mx) mx = cnt[r]; if (cnt[r] === 2) pairs++; }
  const royalRanks = (mask & ~0x1f00) === 0; // only T J Q K A
  // Straight with wilds: distinct naturals that fit in five consecutive ranks (A can be low: A,3,4,5 + wild 2)
  let straight = false;
  if (!dup) {
    const nat = []; for (let r = 1; r < 13; r++) if (mask & (1 << r)) nat.push(r);
    if (!nat.length) straight = true;
    else if (nat[nat.length - 1] - nat[0] <= 4) straight = true;
    else if (mask & (1 << 12)) { const lowMask = mask & ~(1 << 12); if ((lowMask & ~0x0e) === 0) straight = true; } // A with only 3,4,5
  }
  if (d === 0 && flush && royalRanks && straight) return 10;
  if (d > 0 && flush && royalRanks && !dup) return 8;
  if (mx + d === 5) return 7;
  if (flush && straight) return 6;
  if (mx + d >= 4) return 5;
  if ((d === 0 && mx === 3 && pairs === 1) || (d === 1 && pairs === 2)) return 4;
  if (flush) return 3;
  if (straight) return 2;
  if (mx + d >= 3) return 1;
  return 0;
}

// ---------- Pay tables (per coin, 5 coins) ----------
const GAMES = {
  bonus: {
    cats: BONUS_CATS, cat: catBonus,
    tables: {
      'Jacks or Better 9/6': [0, 1, 2, 3, 4, 6, 9, 25, 25, 25, 25, 25, 50, 800],
      'Jacks or Better 8/5': [0, 1, 2, 3, 4, 5, 8, 25, 25, 25, 25, 25, 50, 800],
      'Bonus Poker 8/5': [0, 1, 2, 3, 4, 5, 8, 25, 40, 40, 80, 80, 50, 800],
      'Bonus Poker 7/5': [0, 1, 2, 3, 4, 5, 7, 25, 40, 40, 80, 80, 50, 800],
      'Bonus Poker Deluxe 8/6': [0, 1, 1, 3, 4, 6, 8, 80, 80, 80, 80, 80, 50, 800],
      'Bonus Poker Deluxe 8/5': [0, 1, 1, 3, 4, 5, 8, 80, 80, 80, 80, 80, 50, 800],
      'Double Bonus 10/7': [0, 1, 1, 3, 5, 7, 10, 50, 80, 80, 160, 160, 50, 800],
      'Double Bonus 9/7': [0, 1, 1, 3, 5, 7, 9, 50, 80, 80, 160, 160, 50, 800],
      'Double Bonus 9/6/4': [0, 1, 1, 3, 4, 6, 9, 50, 80, 80, 160, 160, 50, 800],
      'Double Double Bonus 9/6': [0, 1, 1, 3, 4, 6, 9, 50, 80, 160, 160, 400, 50, 800],
      'Double Double Bonus 9/5': [0, 1, 1, 3, 4, 5, 9, 50, 80, 160, 160, 400, 50, 800],
      'Double Double Bonus 8/5': [0, 1, 1, 3, 4, 5, 8, 50, 80, 160, 160, 400, 50, 800],
    },
  },
  deuces: {
    cats: DEUCES_CATS, cat: catDeuces,
    tables: {
      'Deuces Wild, full pay': [0, 1, 2, 2, 3, 5, 9, 15, 25, 200, 800],
      'Deuces Wild, NSU': [0, 1, 2, 3, 4, 4, 10, 16, 25, 200, 800],
      'Deuces Wild, 25/15/9/4/4/3/2': [0, 1, 2, 3, 4, 4, 9, 15, 25, 200, 800],
      'Deuces Wild, 25/15/9/4/3/2/2': [0, 1, 2, 2, 3, 4, 9, 15, 25, 200, 800],
    },
  },
};

function compute() {
  const B = []; for (let n = 0; n <= 52; n++) { B[n] = []; for (let k = 0; k <= 5; k++) B[n][k] = k === 0 ? 1 : n === 0 ? 0 : B[n - 1][k - 1] + B[n - 1][k]; }
  const colex = s => { let r = 0; for (let i = 0; i < s.length; i++) r += B[s[i]][i + 1]; return r; };
  // Suit patterns (shared by both families: every category here depends on suits only through flushes).
  const PERMS = []; (function p(a, l) { if (!l.length) return PERMS.push(a); l.forEach((x, i) => p(a.concat(x), l.filter((_, j) => j !== i))); })([], [0, 1, 2, 3]);
  const classes = new Map();
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) {
    let best = Infinity, bestHand = null;
    for (const P of PERMS) { const h = [a, b, c, d, e].map(x => (x & ~3) | P[x & 3]).sort((x, y) => x - y), k = colex(h); if (k < best) { best = k; bestHand = h; } }
    const cl = classes.get(best); if (cl) cl.w++; else classes.set(best, { h: bestHand, w: 1 });
  }
  const res = { classes: classes.size, total: 2598960, games: {} };
  for (const fam of Object.keys(GAMES)) {
    const G = GAMES[fam], NC = G.cats.length;
    const T = [0, 1, 2, 3, 4].map(k => new Uint32Array(B[52][k] * NC)), hand = [0, 0, 0, 0, 0];
    for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) {
      hand[0] = a; hand[1] = b; hand[2] = c; hand[3] = d; hand[4] = e; const cat = G.cat(hand);
      for (let m = 0; m < 31; m++) { const s = []; for (let i = 0; i < 5; i++) if (m & (1 << i)) s.push(hand[i]); T[s.length][colex(s) * NC + cat]++; }
    }
    const names = Object.keys(G.tables), out = {};
    names.forEach(n => { out[n] = { ret: 0, final: new Array(NC).fill(0), dealt: new Array(NC).fill(0), byDeuces: [0, 0, 0, 0, 0].map(() => ({ w: 0, ev: 0 })), sd: 0, ex2: 0 }; });
    for (const { h, w } of classes.values()) {
      const dealtCat = G.cat(h), holds = [];
      for (let m = 0; m < 32; m++) {
        const H = [], Dd = []; for (let i = 0; i < 5; i++) (m & (1 << i) ? H : Dd).push(h[i]);
        const cn = new Float64Array(NC);
        for (let sm = 0; sm < (1 << Dd.length); sm++) {
          const U = H.slice(); let sign = 1;
          for (let i = 0; i < Dd.length; i++) if (sm & (1 << i)) { U.push(Dd[i]); sign = -sign; }
          U.sort((x, y) => x - y);
          if (U.length === 5) cn[G.cat(U)] += sign;
          else { const base = colex(U) * NC, t = T[U.length]; for (let c = 0; c < NC; c++) cn[c] += sign * t[base + c]; }
        }
        const n = B[47][5 - H.length]; for (let c = 0; c < NC; c++) cn[c] /= n;
        holds.push(cn);
      }
      const nD = h.filter(c => (c >> 2) === 0).length;
      for (const name of names) {
        const pays = G.tables[name], o = out[name]; let best = -1, bp = null;
        for (const p of holds) { let ev = 0, e2 = 0; for (let c = 0; c < NC; c++) { ev += p[c] * pays[c]; } if (ev > best + 1e-12) { best = ev; bp = p; } }
        o.ret += best * w; o.dealt[dealtCat] += w;
        for (let c = 0; c < NC; c++) { o.final[c] += bp[c] * w; o.ex2 += bp[c] * pays[c] * pays[c] * w; }
        if (fam === 'deuces') { o.byDeuces[nD].w += w; o.byDeuces[nD].ev += best * w; }
      }
    }
    names.forEach(n => {
      const o = out[n]; o.ret /= res.total; o.final = o.final.map(x => x / res.total); o.dealt = o.dealt.map(x => x / res.total);
      o.ex2 /= res.total; o.sd = Math.sqrt(o.ex2 - o.ret * o.ret); delete o.ex2;
      if (fam === 'deuces') o.byDeuces.forEach(x => { x.ev /= x.w || 1; x.p = x.w / res.total; }); else delete o.byDeuces;
      o.pays = G.tables[n];
    });
    res.games[fam] = { cats: G.cats, tables: out };
  }
  return res;
}

// ---------- One hand, exactly: every hold, every draw ----------
function analyzeHand(fam, table, hand) {
  const G = GAMES[fam], pays = G.tables[table], rest = []; for (let c = 0; c < 52; c++) if (!hand.includes(c)) rest.push(c);
  const out = [];
  for (let m = 0; m < 32; m++) {
    const H = []; for (let i = 0; i < 5; i++) if (m & (1 << i)) H.push(hand[i]);
    const k = 5 - H.length, idx = []; let tot = 0, ev = 0;
    (function rec(start, depth) {
      if (depth === k) { const h = H.concat(idx.map(i => rest[i])); ev += pays[G.cat(h)]; tot++; return; }
      for (let i = start; i < rest.length; i++) { idx.push(i); rec(i + 1, depth + 1); idx.pop(); }
    })(0, 0);
    out.push({ held: H, ev: ev / tot });
  }
  return out.sort((a, b) => b.ev - a.ev);
}

// Worked examples for the guides: every hold of a given hand, cached so the build doesn't redo them.
const EX = path.join(__dirname, 'vp-examples.json');
let exCache = null;
const RK = '23456789TJQKA', SU = 'shdc';
function example(fam, table, str) {
  if (!exCache) exCache = fs.existsSync(EX) ? JSON.parse(fs.readFileSync(EX, 'utf8')) : {};
  const key = fam + '|' + table + '|' + str;
  if (!exCache[key]) {
    const hand = str.split(' ').map(c => RK.indexOf(c[0]) * 4 + SU.indexOf(c[1]));
    const a = analyzeHand(fam, table, hand);
    exCache[key] = a.slice(0, 3).map(x => ({ held: x.held.map(c => RK[c >> 2] + SU[c & 3]), ev: x.ev }));
    fs.writeFileSync(EX, JSON.stringify(exCache, null, 1));
  }
  return exCache[key];
}

function data() {
  if (!process.env.VP_RECALC && fs.existsSync(OUT)) return JSON.parse(fs.readFileSync(OUT, 'utf8'));
  const t0 = Date.now(), res = compute();
  fs.writeFileSync(OUT, JSON.stringify(res));
  console.log('Video poker (more games) done in ' + Math.round((Date.now() - t0) / 1000) + 's');
  return res;
}
module.exports = { data, analyzeHand, example, GAMES, catBonus, catDeuces };
if (require.main === module) {
  const d = data();
  for (const fam of Object.keys(d.games)) for (const [n, o] of Object.entries(d.games[fam].tables)) console.log(n.padEnd(32), (o.ret * 100).toFixed(4) + '%', 'sd', o.sd.toFixed(2));
}
