#!/usr/bin/env node
/*
 * Exact Jacks or Better analysis over every deal, for the Playbook and the app's house-edge numbers.
 * Every 5-card deal is reduced to one of 134,459 suit patterns; for each, all 32 holds are scored exactly
 * by counting draws (inclusion-exclusion over subset tables). Takes about a minute, so the result is
 * cached in tools/vp-data.json. Recompute with: VP_RECALC=1 node tools/vp-math.js
 */
'use strict';
const fs = require('fs');
const path = require('path');
const V = require('../js/vp-engine.js');
const OUT = path.join(__dirname, 'vp-data.json');

// The simple strategy taught in the app and Playbook, best first. Each entry is a list of hold kinds.
const SIMPLE = [
  ['royal5', 'sf5', 'quads'], ['r4'], ['fullhouse', 'flush5', 'straight5', 'trips'], ['sf4'], ['twopair'], ['highpair'],
  ['r3'], ['f4'], ['lowpair'], ['os4'], ['r2'], ['sf3'], ['hh2', 'hh3'], ['rt'], ['h1'], ['none'],
];

function compute() {
  const B = []; for (let n = 0; n <= 52; n++) { B[n] = []; for (let k = 0; k <= 5; k++) B[n][k] = k === 0 ? 1 : n === 0 ? 0 : B[n - 1][k - 1] + B[n - 1][k]; }
  const colex = s => { let r = 0; for (let i = 0; i < s.length; i++) r += B[s[i]][i + 1]; return r; };
  // T[k][colex(subset)*10 + cat] = how many 5-card hands containing the k-card subset have that category (k < 5).
  const T = [0, 1, 2, 3, 4].map(k => new Uint32Array(B[52][k] * 10));
  const hand = [0, 0, 0, 0, 0];
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) {
    const cat = V.cat5(a, b, c, d, e); hand[0] = a; hand[1] = b; hand[2] = c; hand[3] = d; hand[4] = e;
    for (let m = 0; m < 31; m++) { const s = []; for (let i = 0; i < 5; i++) if (m & (1 << i)) s.push(hand[i]); T[s.length][colex(s) * 10 + cat]++; }
  }
  // Suit patterns.
  const PERMS = []; (function p(a, l) { if (!l.length) return PERMS.push(a); l.forEach((x, i) => p(a.concat(x), l.filter((_, j) => j !== i))); })([], [0, 1, 2, 3]);
  const classes = new Map();
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) for (let d = c + 1; d < 52; d++) for (let e = d + 1; e < 52; e++) {
    let best = Infinity, bestHand = null;
    for (const P of PERMS) {
      const h = [a, b, c, d, e].map(x => (x & ~3) | P[x & 3]).sort((x, y) => x - y), k = colex(h);
      if (k < best) { best = k; bestHand = h; }
    }
    const cl = classes.get(best); if (cl) cl.w++; else classes.set(best, { h: bestHand, w: 1 });
  }
  const paySets = {}; Object.keys(V.TABLES).forEach(t => { paySets[t + '|5'] = V.paysFor(t, 5); paySets[t + '|1'] = V.paysFor(t, 1); });
  const res = { classes: classes.size, total: 2598960, ret: {}, final: new Array(10).fill(0), simpleRet: 0, kinds: {}, conflicts: {}, examples: {}, dealt: new Array(10).fill(0) };
  Object.keys(paySets).forEach(k => { res.ret[k] = 0; });
  const rank = {}; SIMPLE.forEach((g, i) => g.forEach(k => { rank[k] = i; }));
  for (const { h, w } of classes.values()) {
    res.dealt[V.cat5(h[0], h[1], h[2], h[3], h[4])] += w;
    const holds = [];
    for (let m = 0; m < 32; m++) {
      const H = [], D = []; for (let i = 0; i < 5; i++) (m & (1 << i) ? H : D).push(h[i]);
      const cnt = new Float64Array(10);
      for (let sm = 0; sm < (1 << D.length); sm++) {
        const U = H.slice(); let sign = 1;
        for (let i = 0; i < D.length; i++) if (sm & (1 << i)) { U.push(D[i]); sign = -sign; }
        if (U.length === 5) { U.sort((x, y) => x - y); cnt[V.cat5(U[0], U[1], U[2], U[3], U[4])] += sign; }
        else { U.sort((x, y) => x - y); const base = colex(U) * 10, t = T[U.length]; for (let c = 0; c < 10; c++) cnt[c] += sign * t[base + c]; }
      }
      const n = B[47][5 - H.length]; for (let c = 0; c < 10; c++) cnt[c] /= n;
      holds.push({ m, H, p: cnt, kind: V.kind(H) });
    }
    for (const key of Object.keys(paySets)) {
      const pays = paySets[key]; let bestEv = -1, bestH = null;
      for (const x of holds) { let ev = 0; for (let c = 0; c < 10; c++) ev += x.p[c] * pays[c]; x.ev = ev; if (ev > bestEv + 1e-12) { bestEv = ev; bestH = x; } }
      res.ret[key] += bestEv * w;
      if (key === '9/6|5') {
        for (let c = 0; c < 10; c++) res.final[c] += bestH.p[c] * w;
        // Kind stats and conflicts for 9/6, 5 coins.
        const ks = res.kinds[bestH.kind] || (res.kinds[bestH.kind] = { w: 0, ev: 0 });
        ks.w += w; ks.ev += bestEv * w;
        const sorted = holds.slice().sort((x, y) => y.ev - x.ev);
        const ru = sorted.find(x => x.kind !== bestH.kind && x.kind !== 'other');
        if (ru) { const key2 = bestH.kind + '>' + ru.kind; const cf = res.conflicts[key2] || (res.conflicts[key2] = { w: 0, gap: 0, ex: null }); cf.w += w; cf.gap += (bestEv - ru.ev) * w; if (!cf.ex || Math.abs(bestEv - ru.ev) < cf.exGap) { cf.ex = h; cf.exGap = Math.abs(bestEv - ru.ev); } }
        if (!res.examples[bestH.kind] && bestH.kind !== 'other') res.examples[bestH.kind] = h;
        // Simple strategy: best-ranked kind available, best hold of that kind.
        let pick = null;
        for (const x of holds) { const r = rank[x.kind]; if (r === undefined) continue; if (!pick || r < rank[pick.kind] || (r === rank[pick.kind] && x.ev > pick.ev)) pick = x; }
        res.simpleRet += pick.ev * w;
      }
    }
  }
  Object.keys(res.ret).forEach(k => { res.ret[k] /= res.total; });
  res.simpleRet /= res.total;
  res.final = res.final.map(x => x / res.total);
  res.dealt = res.dealt.map(x => x / res.total);
  Object.values(res.kinds).forEach(k => { k.ev /= k.w; k.p = k.w / res.total; });
  Object.values(res.conflicts).forEach(c => { c.gap /= c.w; delete c.exGap; });
  return res;
}

function data() {
  if (!process.env.VP_RECALC && fs.existsSync(OUT)) return JSON.parse(fs.readFileSync(OUT, 'utf8'));
  const t0 = Date.now(), res = compute();
  fs.writeFileSync(OUT, JSON.stringify(res, null, 1));
  console.log('Video poker analysis done in ' + Math.round((Date.now() - t0) / 1000) + 's');
  return res;
}
module.exports = { data, SIMPLE };
if (require.main === module) {
  const d = data();
  console.log('classes', d.classes, 'returns', JSON.stringify(d.ret), 'simple', d.simpleRet);
}
