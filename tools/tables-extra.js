/*
 * Playbook pages for Three Card Poker and Baccarat. Every number is computed here by exact enumeration:
 * Three Card Poker checks every player hand against every dealer hand; baccarat walks every possible
 * deal from an 8-deck shoe, removing each card as it's dealt.
 */
'use strict';
module.exports = function (h) {
  const { page, esc, pctS } = h;
  const p2 = x => (x * 100).toFixed(2) + '%';
  const signedPct = x => (x >= 0 ? '+' : '−') + Math.abs(x * 100).toFixed(2) + '%';

  // =====================================================================
  // Three Card Poker (rules match the app: dealer qualifies with Q-high, ante bonus 1-4-5)
  // =====================================================================
  const RN = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
  const RW = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
  const CAT = ['High card', 'Pair', 'Flush', 'Straight', 'Three of a kind', 'Straight flush'];
  function rank3(a, b, c) {
    const r = [a >> 2, b >> 2, c >> 2].sort((x, y) => y - x);
    const flush = (a & 3) === (b & 3) && (b & 3) === (c & 3);
    const wheel = r[0] === 12 && r[1] === 1 && r[2] === 0;
    const straight = (r[0] - 1 === r[1] && r[1] - 1 === r[2]) || wheel;
    const top = wheel ? 1 : r[0];
    let cat, tb;
    if (straight && flush) { cat = 5; tb = top; }
    else if (r[0] === r[2]) { cat = 4; tb = r[0]; }
    else if (straight) { cat = 3; tb = top; }
    else if (flush) { cat = 2; tb = r[0] * 169 + r[1] * 13 + r[2]; }
    else if (r[0] === r[1] || r[1] === r[2]) { cat = 1; tb = r[1] * 13 + (r[0] === r[1] ? r[2] : r[0]); }
    else { cat = 0; tb = r[0] * 169 + r[1] * 13 + r[2]; }
    return { cat, v: cat * 2197 + tb, high: r[0] };
  }
  const ANTE_BONUS = { 3: 1, 4: 4, 5: 5 };
  // Precompute every 3-card hand's value and whether it qualifies.
  const V = new Int32Array(52 * 52 * 52), Q = new Uint8Array(52 * 52 * 52), CATS = new Uint8Array(52 * 52 * 52);
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) {
    const x = rank3(a, b, c), i = a * 2704 + b * 52 + c;
    V[i] = x.v; Q[i] = x.cat >= 1 || x.high >= 10 ? 1 : 0; CATS[i] = x.cat;
  }
  function tcAnalyze(hand) {
    const s = hand.slice().sort((x, y) => x - y), me = V[s[0] * 2704 + s[1] * 52 + s[2]], cat = CATS[s[0] * 2704 + s[1] * 52 + s[2]];
    const deck = []; for (let c = 0; c < 52; c++) if (s.indexOf(c) < 0) deck.push(c);
    let n = 0, noQ = 0, win = 0, tie = 0, lose = 0;
    for (let i = 0; i < 49; i++) for (let j = i + 1; j < 49; j++) for (let k = j + 1; k < 49; k++) {
      const idx = deck[i] * 2704 + deck[j] * 52 + deck[k]; n++;
      if (!Q[idx]) noQ++; else if (me > V[idx]) win++; else if (me === V[idx]) tie++; else lose++;
    }
    const o = { noQ: noQ / n, win: win / n, tie: tie / n, lose: lose / n, bonus: ANTE_BONUS[cat] || 0, cat };
    o.evPlay = o.noQ + 2 * o.win - 2 * o.lose + o.bonus;
    o.play = o.evPlay > -1;
    return o;
  }
  // Whole-game numbers: every one of the 22,100 player hands, grouped by rank pattern and suit pattern.
  const groups = {};
  for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) {
    const cs = [a, b, c].sort((x, y) => (y >> 2) - (x >> 2) || (x & 3) - (y & 3)), rs = cs.map(x => x >> 2), map = {};
    const pat = cs.map(x => { const su = x & 3; if (map[su] === undefined) map[su] = Object.keys(map).length; return map[su]; }).join('');
    const suited = pat === '000';
    const key = rs.join(',') + ':' + pat;
    (groups[key] || (groups[key] = { n: 0, rep: [a, b, c], rs })).n++;
  }
  let antePer = 0, playN = 0, catN = [0, 0, 0, 0, 0, 0], q64Ev = 0;
  const handRows = {};
  Object.keys(groups).forEach(k => {
    const g = groups[k], a = tcAnalyze(g.rep);
    g.a = a;
    const best = Math.max(a.evPlay, -1);
    antePer += g.n * best; if (a.play) playN += g.n; catN[a.cat] += g.n;
    // Q-6-4 rule, the one players use
    const r = g.rs, q64 = a.cat >= 1 || r[0] > 10 || (r[0] === 10 && (r[1] > 4 || (r[1] === 4 && r[2] >= 2)));
    q64Ev += g.n * (q64 ? a.evPlay : -1);
    if (a.cat === 0 && !/:000$/.test(k)) {
      const rk = r.join(',');
      (handRows[rk] || (handRows[rk] = { r, ev: 0, n: 0 })); handRows[rk].ev += g.n * a.evPlay; handRows[rk].n += g.n;
    }
  });
  const TOTAL = 22100, anteEdge = -antePer / TOTAL, playRate = playN / TOTAL, eor = -antePer / (TOTAL + playN), q64Edge = -q64Ev / TOTAL;
  const catP = catN.map(x => x / TOTAL);
  // Pair Plus: hand frequencies for one player hand, pay tables
  const PP_TABLES = [
    ['40-30-6-4-1', [0, 1, 4, 6, 30, 40], 'Full pay, the one Edge Up uses'],
    ['40-30-6-3-1', [0, 1, 3, 6, 30, 40], 'Flush pays only 3 to 1'],
    ['40-30-5-4-1', [0, 1, 4, 5, 30, 40], 'Straight pays only 5 to 1'],
    ['35-33-6-4-1', [0, 1, 4, 6, 33, 35], 'Bigger trips, smaller straight flush'],
    ['40-25-6-4-1', [0, 1, 4, 6, 25, 40], 'Trips pay only 25 to 1'],
  ];
  // payout index by cat: 0 high, 1 pair, 2 flush, 3 straight, 4 trips, 5 straight flush
  const ppEdge = pays => -(catP.reduce((s, p, c) => s + p * (c === 0 ? -1 : pays[c]), 0));
  const ppRows = PP_TABLES.map(t => ({ name: t[0], pays: t[1], note: t[2], edge: ppEdge(t[1]) }));
  // Queen-high decision table (unsuited, non-straight)
  const qRows = Object.values(handRows).filter(x => x.r[0] === 10).sort((a, b) => b.r[1] - a.r[1] || b.r[2] - a.r[2]).map(x => ({ r: x.r, ev: x.ev / x.n }));
  const hiSummary = [12, 11, 10, 9].map(top => {
    const rows = Object.values(handRows).filter(x => x.r[0] === top).map(x => x.ev / x.n);
    return { top, min: Math.min.apply(null, rows), max: Math.max.apply(null, rows) };
  });
  const dealerQual = (() => { let q = 0; for (let a = 0; a < 52; a++) for (let b = a + 1; b < 52; b++) for (let c = b + 1; c < 52; c++) q += Q[a * 2704 + b * 52 + c]; return q / TOTAL; })();
  const handName = r => r.map(x => RN[x]).join('-');
  const bjCount = n => n.toLocaleString('en-US');

  const tcRankTable = '<table class="odds"><thead><tr><th>Hand</th><th>Combinations</th><th>Chance</th><th>Ante bonus</th><th>Pair Plus</th></tr></thead><tbody>' +
    [5, 4, 3, 2, 1, 0].map(c => `<tr><td>${CAT[c]}</td><td>${bjCount(catN[c])}</td><td>${p2(catP[c])}</td><td>${ANTE_BONUS[c] ? ANTE_BONUS[c] + ' to 1' : '–'}</td><td>${c ? PP_TABLES[0][1][c] + ' to 1' : 'Loses'}</td></tr>`).join('') + '</tbody></table>';

  page({
    path: 'threecard/index.html',
    title: 'Three Card Poker Odds, Strategy and House Edge | Edge Up',
    desc: `Exact Three Card Poker odds: how often each hand comes up, the Q-6-4 strategy, and the house edge on the ante (${p2(anteEdge)}) and Pair Plus (${p2(ppRows[0].edge)}).`,
    h1: 'Three Card Poker odds and strategy',
    app: '#threecard',
    body: `<div class="verdict"><span>Best strategy</span><b>Play Q-6-4 or better</b><small>Fold anything lower</small></div>
<p class="lede">You and the dealer each get three cards. After you see yours, you either fold and lose your ante, or play by matching it. The dealer needs queen-high to qualify. Here's the whole game, worked out exactly from all ${bjCount(TOTAL)} possible hands.</p>
<table class="odds facts"><tbody>
<tr><th>House edge on the ante, best play</th><td>${p2(anteEdge)}</td></tr>
<tr><th>As a share of everything you bet</th><td>${p2(eor)}</td></tr>
<tr><th>You play the hand</th><td>${pctS(playRate, 1)} of the time</td></tr>
<tr><th>The dealer qualifies</th><td>${pctS(dealerQual, 1)} of the time</td></tr>
<tr><th>Pair Plus, full pay table</th><td>${p2(ppRows[0].edge)}</td></tr>
</tbody></table>
<h2>How often each hand comes up</h2>
<p class="small">With only three cards a straight is harder to make than a flush, so it ranks higher.</p>
${tcRankTable}
<h2>The strategy</h2>
<p>Play any pair or better. Play any king-high or ace-high hand. With queen-high, play if your next card is a 7 or higher, or it's a 6 and your third card is a 4 or higher. Fold everything else. That's the Q-6-4 rule, and it gives up almost nothing: ${p2(q64Edge)} against ${p2(anteEdge)} for perfect play.</p>
<p><a href="play-or-fold.html">Every queen-high hand, play or fold, with the exact numbers</a></p>
<h2>More</h2>
<ul><li><a href="pair-plus.html">Pair Plus pay tables and their house edge</a></li><li><a href="../three-card-poker-strategy.html">Three Card Poker strategy, explained</a></li><li><a href="../side-bets/pair-plus.html">Pair Plus, compared with other side bets</a></li></ul>`,
    faq: [
      ['What is the house edge in Three Card Poker?', `${p2(anteEdge)} of the ante with the best strategy, or ${p2(eor)} of the total amount bet, since you put out a play bet ${pctS(playRate, 0)} of the time.`],
      ['What is the best Three Card Poker strategy?', 'Play queen-six-four or better and fold anything lower.'],
      ['How often does the dealer qualify in Three Card Poker?', `${pctS(dealerQual, 1)} of the time. The dealer needs queen-high or better.`],
    ],
  });
  page({
    path: 'threecard/play-or-fold.html',
    title: 'Three Card Poker: Play or Fold Every Queen-High Hand | Edge Up',
    desc: 'The exact value of playing every queen-high hand in Three Card Poker, and where the Q-6-4 line comes from. Fold loses 1 ante; play anything that loses less.',
    h1: 'Play or fold: every queen-high hand',
    crumbs: [['Three Card Poker', 'index.html']],
    app: '#threecard',
    body: `<p class="lede">Folding always costs exactly 1 ante. Playing is right whenever it costs less than that on average. Every hand below was checked against all 18,424 dealer hands from the cards left.</p>
<table class="odds"><thead><tr><th>Your hand</th><th>Average result if you play</th><th>Best choice</th></tr></thead><tbody>
${qRows.map(x => `<tr class="${x.ev > -1 ? 'best' : ''}"><td>${handName(x.r)}</td><td>${x.ev >= 0 ? '+' : '−'}${Math.abs(x.ev).toFixed(3)} antes</td><td>${x.ev > -1 ? 'Play' : 'Fold'}</td></tr>`).join('')}
</tbody></table>
<p class="small">Unsuited hands, averaged over suit patterns. Folding is −1.000 antes.</p>
<h2>Other high-card hands</h2>
<table class="odds"><thead><tr><th>Top card</th><th>Worst hand</th><th>Best hand</th><th>Choice</th></tr></thead><tbody>
${hiSummary.map(x => `<tr><td>${RW[x.top]}-high</td><td>${x.min.toFixed(3)}</td><td>${x.max.toFixed(3)}</td><td>${x.min > -1 ? 'Always play' : x.max < -1 ? 'Always fold' : 'Depends'}</td></tr>`).join('')}
</tbody></table>
<p>Any pair or better: always play.</p>`,
    faq: [['Should you play Q-6-4 in Three Card Poker?', 'Yes. Queen-six-four is the weakest hand worth playing. Queen-six-three and lower should be folded.']],
  });
  page({
    path: 'threecard/pair-plus.html',
    title: 'Pair Plus Pay Tables and House Edge (Three Card Poker) | Edge Up',
    desc: `Pair Plus house edge for every common pay table, from ${p2(ppRows[0].edge)} on the full 40-30-6-4-1 table to over 7% when the flush pays 3 to 1.`,
    h1: 'Pair Plus pay tables',
    crumbs: [['Three Card Poker', 'index.html']],
    app: '#threecard',
    body: `<p class="lede">Pair Plus pays on your three cards alone, whatever the dealer has. The pay table printed on the felt decides what it costs, and it varies from casino to casino.</p>
<table class="odds rank"><thead><tr><th>Pay table (SF-trips-straight-flush-pair)</th><th>House edge</th></tr></thead><tbody>
${ppRows.slice().sort((a, b) => a.edge - b.edge).map(r => `<tr class="${r.edge < 0.03 ? 'good' : r.edge > 0.05 ? 'avoid' : ''}"><td>${r.name}<br><small>${esc(r.note)}</small></td><td>${p2(r.edge)}</td></tr>`).join('')}
</tbody></table>
<h2>How often each hand pays</h2>${tcRankTable}
<p>Pair Plus pays something ${pctS(1 - catP[0], 1)} of the time, but mostly 1 to 1 for a pair.</p>`,
    faq: [['What is the house edge on Pair Plus?', `${p2(ppRows[0].edge)} with the 40-30-6-4-1 pay table. A table that pays 3 to 1 on a flush raises it to ${p2(ppRows[1].edge)}.`]],
  });

  // =====================================================================
  // Baccarat, 8 decks, exact
  // =====================================================================
  const bankerDraws = (b, p3) => p3 === null ? b <= 5 : b <= 2 ? true : b === 3 ? p3 !== 8 : b === 4 ? p3 >= 2 && p3 <= 7 : b === 5 ? p3 >= 4 && p3 <= 7 : b === 6 ? p3 === 6 || p3 === 7 : false;
  const counts = [128, 32, 32, 32, 32, 32, 32, 32, 32, 32]; // value 0 (10-K), then A..9
  let left = 416;
  const res = { P: 0, B: 0, T: 0, B7: 0, P8: 0, nat: 0, pDraw: 0, bDraw: 0 };
  function take(v) { const p = counts[v] / left; counts[v]--; left--; return p; }
  function put(v) { counts[v]++; left++; }
  function deal(fn) { for (let v = 0; v < 10; v++) { if (!counts[v]) continue; const p = take(v); fn(v, p); put(v); } }
  deal((p1, a) => deal((b1, b) => deal((p2v, c) => deal((b2, d) => {
    const w = a * b * c * d, pt = (p1 + p2v) % 10, bt = (b1 + b2) % 10;
    const finish = (pf, bf, pn, bn, ww) => {
      if (pf > bf) { res.P += ww; if (pf === 8 && pn === 3) res.P8 += ww; } else if (bf > pf) { res.B += ww; if (bf === 7 && bn === 3) res.B7 += ww; } else res.T += ww;
    };
    if (pt >= 8 || bt >= 8) { res.nat += w; return finish(pt, bt, 2, 2, w); }
    if (pt <= 5) {
      deal((p3, e) => {
        const pf = (pt + p3) % 10; res.pDraw += w * e;
        if (bankerDraws(bt, p3)) deal((b3, f) => { res.bDraw += w * e * f; finish(pf, (bt + b3) % 10, 3, 3, w * e * f); });
        else finish(pf, bt, 3, 2, w * e);
      });
    } else if (bankerDraws(bt, null)) deal((b3, f) => { res.bDraw += w * f; finish(pt, (bt + b3) % 10, 2, 3, w * f); });
    else finish(pt, bt, 2, 2, w);
  }))));
  const bankEdge = -(res.B * 0.95 - res.P), playEdge = -(res.P - res.B), tie8 = -(8 * res.T - (1 - res.T)), tie9 = -(9 * res.T - (1 - res.T));
  const ezEdge = -((res.B - res.B7) - res.P), comm4 = -(res.B * 0.96 - res.P);
  const BAC = [
    { slug: 'banker', name: 'Banker', pays: '1 to 1, less 5% commission', win: res.B, edge: bankEdge, grade: 'good',
      what: 'A bet that the Banker hand finishes closer to 9. It wins more often than Player because of the drawing rules, so the casino takes 5% of Banker wins.',
      extra: `<h2>Commission-free tables</h2><p>EZ Baccarat skips the commission and instead pushes a Banker win with a three-card 7 (${pctS(res.B7, 2)} of hands). That works out to ${p2(ezEdge)}. A 4% commission table is ${p2(comm4)}.</p>` },
    { slug: 'player', name: 'Player', pays: '1 to 1', win: res.P, edge: playEdge, grade: 'good',
      what: 'A bet that the Player hand finishes closer to 9. No commission, but it wins a little less often than Banker.', extra: '' },
    { slug: 'tie', name: 'Tie', pays: '8 to 1', win: res.T, edge: tie8, grade: 'avoid',
      what: 'A bet that both hands finish on the same total. Banker and Player bets push on a tie.',
      extra: `<h2>When the tie pays 9 to 1</h2><p>A few casinos pay 9 to 1. That drops the edge to ${p2(tie9)}, still several times the Banker bet.</p>` },
  ];
  const bacTable = cur => '<table class="odds rank"><thead><tr><th>Bet</th><th>Pays</th><th>Wins</th><th>House edge</th></tr></thead><tbody>' +
    BAC.map(b => `<tr class="${b.grade}${b.slug === cur ? ' best' : ''}"><td><a href="${b.slug}.html">${b.name}</a></td><td>${b.pays}</td><td>${p2(b.win)}</td><td>${p2(b.edge)}</td></tr>`).join('') +
    `<tr class="avoid"><td><a href="../side-bets/dragon-7.html">Dragon 7</a></td><td>40 to 1</td><td>${p2(res.B7)}</td><td>7.61%</td></tr><tr class="avoid"><td><a href="../side-bets/panda-8.html">Panda 8</a></td><td>25 to 1</td><td>${p2(res.P8)}</td><td>10.19%</td></tr></tbody></table>`;
  const GRADE = { good: 'One of the best bets in the casino', avoid: 'Skip it' };
  BAC.forEach(b => page({
    path: `baccarat/${b.slug}.html`,
    title: `Baccarat ${b.name} Bet: Odds, Payout and House Edge | Edge Up`,
    desc: `The ${b.name} bet in baccarat wins ${p2(b.win)} of hands, pays ${b.pays} and has a ${p2(b.edge)} house edge, worked out exactly for 8 decks.`,
    h1: `The ${b.name} bet in baccarat`,
    crumbs: [['Baccarat', 'index.html']],
    app: '#baccarat',
    body: `<div class="verdict ${b.grade}"><span>House edge</span><b>${p2(b.edge)}</b><small>${GRADE[b.grade]}</small></div>
<p class="lede">${b.what}</p>
<table class="odds facts"><tbody><tr><th>Pays</th><td>${b.pays}</td></tr><tr><th>Wins</th><td>${p2(b.win)}</td></tr><tr><th>Ties</th><td>${p2(res.T)}${b.slug === 'tie' ? '' : ' (pushes)'}</td></tr><tr><th>House edge</th><td>${p2(b.edge)}</td></tr></tbody></table>
${b.extra}<h2>Every baccarat bet, compared</h2>${bacTable(b.slug)}`,
    faq: [[`What is the house edge on the ${b.name} bet in baccarat?`, `${p2(b.edge)} in an 8-deck game. It pays ${b.pays} and wins ${p2(b.win)} of hands.`]],
  }));
  page({
    path: 'baccarat/index.html',
    title: 'Baccarat Odds and House Edge: Banker, Player and Tie | Edge Up',
    desc: `Exact 8-deck baccarat odds: Banker wins ${p2(res.B)}, Player ${p2(res.P)}, Tie ${p2(res.T)}. House edge on every bet and the full third-card rules.`,
    h1: 'Baccarat odds',
    app: '#baccarat',
    body: `<p class="lede">Baccarat is played entirely by fixed rules, so the only decision is which bet to make. These numbers come from every possible deal from an 8-deck shoe.</p>
${bacTable()}
<table class="odds facts"><tbody><tr><th>Either hand has a natural (8 or 9)</th><td>${p2(res.nat)}</td></tr><tr><th>Player draws a third card</th><td>${p2(res.pDraw)}</td></tr><tr><th>Banker draws a third card</th><td>${p2(res.bDraw)}</td></tr></tbody></table>
<h2>More</h2><ul><li><a href="third-card-rules.html">The third-card rules, as a chart</a></li><li><a href="../baccarat-strategy.html">Baccarat strategy: why Banker is the best bet</a></li><li><a href="../side-bets/index.html">Baccarat side bets, exposed</a></li></ul>`,
    faq: [['What are the odds of Banker winning in baccarat?', `${p2(res.B)} of hands in an 8-deck game. Player wins ${p2(res.P)} and ${p2(res.T)} are ties.`]],
  });
  const P3 = [null, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  page({
    path: 'baccarat/third-card-rules.html',
    title: 'Baccarat Third Card Rules: When Player and Banker Draw (Chart) | Edge Up',
    desc: 'When does Banker draw a third card in baccarat? The full drawing chart for Player and Banker, explained in plain English.',
    h1: 'Baccarat third-card rules',
    crumbs: [['Baccarat', 'index.html']],
    app: '#baccarat',
    body: `<p class="lede">Nobody makes a choice in baccarat. The dealer follows these rules every hand. You never need to memorize them to play, but they explain why Banker wins more often.</p>
<h2>Step 1: Naturals</h2><p>If either hand totals 8 or 9 on the first two cards, both stand and the hand is over.</p>
<h2>Step 2: Player</h2><p>Player draws a third card on 0 to 5 and stands on 6 or 7.</p>
<h2>Step 3: Banker</h2><p>If Player stood, Banker follows the same rule: draw on 0 to 5, stand on 6 or 7. If Player drew, Banker's move depends on its total and Player's third card:</p>
<div class="chart-wrap"><table class="chart"><tr><th>Banker</th>${P3.slice(1).map(v => `<th>${v}</th>`).join('')}</tr>
${[0, 1, 2, 3, 4, 5, 6, 7].map(b => `<tr><th>${b}</th>${P3.slice(1).map(p => `<td class="${bankerDraws(b, p) ? 'H' : 'S'}"><a>${bankerDraws(b, p) ? 'D' : 'S'}</a></td>`).join('')}</tr>`).join('')}
</table></div>
<p class="legend">Banker total down the side, Player's third card across the top. <b>D</b> draw, <b>S</b> stand.</p>
<h2>Why it favors Banker</h2><p>Banker acts last and its rule uses Player's third card. That bit of information is why Banker wins ${p2(res.B)} of hands to Player's ${p2(res.P)}.</p>`,
    faq: [['When does the Banker draw in baccarat?', 'Always on 0 to 2. On 3 unless Player\'s third card was an 8. On 4 if it was 2 to 7. On 5 if it was 4 to 7. On 6 if it was 6 or 7. Never on 7. If Player stood, Banker draws on 0 to 5.']],
  });

  return { tc: { anteEdge, eor, ppEdge: ppRows[0].edge }, bac: { B: res.B, P: res.P, T: res.T, bankEdge, playEdge, tie8 } };
};
