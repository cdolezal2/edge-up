/*
 * Playbook pages for video poker (Jacks or Better). Numbers come from tools/vp-math.js (every deal, exact)
 * and js/vp-engine.js (every hold of an example hand, exact).
 */
'use strict';
const V = require('../js/vp-engine.js');
const M = require('./vp-math.js');

module.exports = function ({ page, esc, pctS }) {
  const d = M.data();
  const p2 = x => (x * 100).toFixed(2) + '%';
  const SUIT = ['♠', '♥', '♦', '♣'];
  const cardsHtml = (hand, mask) => '<span class="pcards">' + hand.map((c, i) => `<span class="pc${(c & 3) === 1 || (c & 3) === 2 ? ' r' : ''}${mask & (1 << i) ? ' held' : ''}">${V.RS[c >> 2]}${SUIT[c & 3]}</span>`).join('') + '</span>';
  const ret = d.ret['9/6|5'];

  // Hold kinds in strategy order, each with its page.
  const KINDS = [
    ['royal5', 'dealt-royal-flush', 'A dealt royal flush', 'Keep it. It pays 4,000 coins on a 5-coin bet.'],
    ['sf5', 'dealt-straight-flush', 'A dealt straight flush', 'Keep it. Only a royal flush pays more.'],
    ['quads', 'four-of-a-kind', 'Four of a kind', 'Keep the four. Drawing to the fifth card changes nothing.'],
    ['r4', 'four-to-a-royal', '4 to a royal flush', 'Hold it over everything except a dealt royal, straight flush or four of a kind, even breaking up a flush or straight.'],
    ['fullhouse', 'full-house', 'A dealt full house', 'Keep it. Breaking it for three of a kind never pays.'],
    ['flush5', 'dealt-flush', 'A dealt flush', 'Keep it, unless four of the cards are a royal draw.'],
    ['straight5', 'dealt-straight', 'A dealt straight', 'Keep it, unless four of the cards are a royal draw.'],
    ['trips', 'three-of-a-kind', 'Three of a kind', 'Hold the three and draw two.'],
    ['sf4', 'four-to-a-straight-flush', '4 to a straight flush', 'Hold it over two pair and a high pair.'],
    ['twopair', 'two-pair', 'Two pair', 'Hold both pairs and draw one card.'],
    ['highpair', 'high-pair', 'A high pair (jacks or better)', 'It already pays. Hold the pair alone, never a kicker.'],
    ['r3', 'three-to-a-royal', '3 to a royal flush', 'Beats 4 to a flush, a low pair and anything lower.'],
    ['f4', 'four-to-a-flush', '4 to a flush', 'Beats a low pair and any straight draw.'],
    ['lowpair', 'low-pair', 'A low pair (2s to 10s)', 'Hold it over 4 to a straight and over high cards.'],
    ['os4', 'four-to-an-open-straight', '4 to an open-ended straight', 'Like 5-6-7-8. Beats two high cards.'],
    ['r2', 'two-suited-high-cards', '2 suited high cards', 'Like the queen and jack of hearts. Two shots at a royal.'],
    ['sf3', 'three-to-a-straight-flush', '3 to a straight flush', 'Worth more than two unsuited high cards.'],
    ['is4', 'four-to-an-inside-straight', '4 to an inside straight', 'Only worth holding with enough high cards in it.'],
    ['hh3', 'three-unsuited-high-cards', '3 unsuited high cards', 'Usually hold just two of them.'],
    ['hh2', 'two-unsuited-high-cards', '2 unsuited high cards', 'With more than two, keep the lowest two.'],
    ['rt', 'suited-ten-and-high-card', 'A suited 10 with a J, Q or K', 'Close to holding the high card alone.'],
    ['h1', 'one-high-card', 'One high card', 'Hold a lone jack, queen, king or ace.'],
    ['none', 'draw-five', 'Nothing worth holding', 'Throw all five away and draw new cards.'],
  ];
  const KMAP = {}; KINDS.forEach(k => { KMAP[k[0]] = k; });
  const kname = k => KMAP[k] ? KMAP[k][2] : 'something else';
  const link = (k, up) => KMAP[k] ? `<a href="${up || ''}${KMAP[k][1]}.html">${esc(KMAP[k][2].replace(/^A /, '').replace(/^a /, ''))}</a>` : 'other holds';

  function holdsTable(hand, mark) {
    const seen = {}, list = V.analyze(hand, '9/6', 5).filter(h => !seen[h.label] && (seen[h.label] = 1)).slice(0, 4);
    return `<table class="odds"><thead><tr><th>Hold</th><th>Ends in a win</th><th>Average back per coin</th></tr></thead><tbody>` +
      list.map((h, i) => { let pay = 0; for (let c = 1; c < 10; c++) pay += h.p[c]; return `<tr class="${i === 0 ? 'best' : ''}"><td>${esc(h.label)}${i === 0 ? ' <span class="tag">Best</span>' : ''}</td><td>${pctS(pay)}</td><td>${h.ev.toFixed(3)}</td></tr>`; }).join('') + '</tbody></table>';
  }

  // ---------- overview ----------
  const machines = Object.keys(V.TABLES).map(t => ({ t, T: V.TABLES[t], max: d.ret[t + '|5'], one: d.ret[t + '|1'] }));
  const finalRows = [9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(c => {
    const pay = V.paysFor('9/6', 5)[c];
    return `<tr><td>${V.CATS[c]}</td><td>${c ? pay + ' for 1' : '–'}</td><td>${d.final[c] < 0.001 ? '1 in ' + Math.round(1 / d.final[c]).toLocaleString('en-US') : pctS(d.final[c], 2)}</td><td>${c ? pctS(d.final[c] * pay / ret, 1) : '–'}</td></tr>`;
  }).join('');
  page({
    path: 'videopoker/index.html',
    title: 'Jacks or Better Video Poker: Odds, Pay Tables and Strategy | Edge Up',
    desc: `Exact Jacks or Better odds over all 2,598,960 deals: a 9/6 machine returns ${p2(ret)} with perfect play, an 8/5 machine ${p2(d.ret['8/5|5'])}. Strategy, pay tables and every hold explained.`,
    h1: 'Jacks or Better video poker',
    app: '#videopoker',
    body: `<div class="verdict good"><span>9/6 machine, perfect play</span><b>${p2(ret)}</b><small>House edge ${p2(1 - ret)}</small></div>
<p class="lede">Video poker is the rare casino game where your choices and your choice of machine decide almost everything. Every number on this page was worked out exactly: all ${d.classes.toLocaleString('en-US')} distinct deals, and all 32 ways to hold each one, scored against every possible draw.</p>
<table class="odds facts"><tbody>
<tr><th>Return, 9/6 machine, 5 coins</th><td>${p2(ret)}</td></tr>
<tr><th>Return, 8/5 machine, 5 coins</th><td>${p2(d.ret['8/5|5'])}</td></tr>
<tr><th>Cost of betting fewer than 5 coins (9/6)</th><td>${p2(ret - d.ret['9/6|1'])} of every bet</td></tr>
<tr><th>Simple strategy on a 9/6 machine</th><td>${p2(d.simpleRet)}</td></tr>
<tr><th>Deals that already pay</th><td>${pctS(1 - d.dealt[0], 1)}</td></tr>
</tbody></table>
<h2>Pick the machine first</h2>
<p>Jacks or Better machines look identical. The difference is two numbers on the glass: what a full house and a flush pay for one coin. They name the machine.</p>
<table class="odds rank"><thead><tr><th>Machine</th><th>Full house / flush</th><th>Return, 5 coins</th><th>Return, 1 to 4 coins</th></tr></thead><tbody>
${machines.map(m => `<tr class="${m.t === '9/6' ? 'good' : m.t === '6/5' ? 'avoid' : ''}"><td>${m.T.name}</td><td>${m.T.pays[6]} / ${m.T.pays[5]}</td><td>${p2(m.max)}</td><td>${p2(m.one)}</td></tr>`).join('')}
</tbody></table>
<p>Moving from an 8/5 machine to a 9/6 machine is worth ${p2(ret - d.ret['8/5|5'])} of everything you bet, more than any strategy fix. <a href="pay-tables.html">Pay tables, compared</a>.</p>
<h2>How often each hand comes up</h2>
<p class="small">Final hands with perfect play on a 9/6 machine, 5 coins bet. The last column is how much of the machine's return each hand provides.</p>
<table class="odds"><thead><tr><th>Final hand</th><th>Pays</th><th>How often</th><th>Share of return</th></tr></thead><tbody>${finalRows}</tbody></table>
<p>Most hands lose, and a pair of jacks or better only gets your bet back. The royal flush comes about once every ${Math.round(1 / d.final[9]).toLocaleString('en-US')} hands, but it supplies ${pctS(d.final[9] * 800 / ret, 1)} of the return, which is why betting 5 coins matters.</p>
<h2>Strategy</h2>
<p>Hold the highest hand on the <a href="strategy.html">strategy list</a> that you have. It's 16 lines, and following it returns ${p2(d.simpleRet)}, within ${p2(ret - d.simpleRet)} of perfect.</p>
<h2>Every hold, explained</h2>
<ul class="cols">${KINDS.filter(k => d.kinds[k[0]]).map(k => `<li><a href="${k[1]}.html">${esc(k[2])}</a></li>`).join('')}</ul>`,
    faq: [
      ['What is the best video poker machine to play?', `A full-pay 9/6 Jacks or Better machine, which pays 9 for a full house and 6 for a flush. It returns ${p2(ret)} with perfect play and 5 coins bet.`],
      ['What is the house edge on 8/5 Jacks or Better?', `${p2(1 - d.ret['8/5|5'])} with perfect play and 5 coins bet, against ${p2(1 - ret)} on a 9/6 machine.`],
      ['Should you always bet max coins in video poker?', `Yes. The royal flush pays 800 per coin on a 5-coin bet and 250 per coin otherwise. On a 9/6 machine that difference is worth ${p2(ret - d.ret['9/6|1'])} of every bet.`],
    ],
  });

  page({
    path: 'videopoker/pay-tables.html',
    title: 'Video Poker Pay Tables: 9/6 vs 8/5 vs 7/5 vs 6/5 Jacks or Better | Edge Up',
    desc: `Jacks or Better pay tables compared: 9/6 returns ${p2(ret)}, 8/5 ${p2(d.ret['8/5|5'])}, 7/5 ${p2(d.ret['7/5|5'])} and 6/5 ${p2(d.ret['6/5|5'])} with perfect play.`,
    h1: 'Jacks or Better pay tables, compared',
    crumbs: [['Video poker', 'index.html']],
    app: '#videopoker',
    body: `<p class="lede">The pay table is printed on the machine, and it's the biggest decision you make. Here's what each common Jacks or Better table returns with perfect play.</p>
<table class="odds pt"><thead><tr><th>Hand (per coin)</th>${machines.map(m => `<th>${m.t}</th>`).join('')}</tr></thead><tbody>
${[9, 8, 7, 6, 5, 4, 3, 2, 1].map(c => `<tr><td>${V.CATS[c]}</td>${machines.map(m => `<td>${c === 9 ? '800*' : m.T.pays[c]}</td>`).join('')}</tr>`).join('')}
<tr class="best"><td>Return, 5 coins</td>${machines.map(m => `<td>${p2(m.max)}</td>`).join('')}</tr>
<tr><td>Return, 1 to 4 coins</td>${machines.map(m => `<td>${p2(m.one)}</td>`).join('')}</tr>
</tbody></table>
<p class="small">* 800 per coin on a 5-coin bet, 250 per coin on 1 to 4 coins.</p>
<h2>What a pay table costs you</h2>
<p>At a typical 600 hands an hour with $1.25 bets (5 quarters), an hour costs about $${((1 - ret) * 750).toFixed(2)} on a 9/6 machine and $${((1 - d.ret['8/5|5']) * 750).toFixed(2)} on an 8/5 machine. The 6/5 machines common in bars and airports cost about $${((1 - d.ret['6/5|5']) * 750).toFixed(2)}.</p>
<p>Strategy shifts a little between tables, but the <a href="strategy.html">same strategy list</a> works on all of them.</p>`,
    faq: [['What does 9/6 mean in video poker?', 'It\'s the pay for a full house (9) and a flush (6) on a one-coin bet. It names the machine\'s pay table, and higher is better.']],
  });

  // ---------- strategy ----------
  const SIMPLE_LINES = [
    [['royal5', 'sf5', 'quads'], 'Royal flush, straight flush, four of a kind'], [['r4'], '4 to a royal flush'], [['fullhouse', 'flush5', 'straight5', 'trips'], 'Full house, flush, straight, three of a kind'],
    [['sf4'], '4 to a straight flush'], [['twopair'], 'Two pair'], [['highpair'], 'High pair (jacks or better)'], [['r3'], '3 to a royal flush'], [['f4'], '4 to a flush'],
    [['lowpair'], 'Low pair (2s to 10s)'], [['os4'], '4 to an open-ended straight'], [['r2'], '2 suited high cards'], [['sf3'], '3 to a straight flush'],
    [['hh2', 'hh3'], '2 unsuited high cards (with 3, keep the lowest 2)'], [['rt'], 'Suited 10 with a J, Q or K'], [['h1'], 'One high card'], [['none'], 'Nothing: draw five'],
  ];
  page({
    path: 'videopoker/strategy.html',
    title: 'Jacks or Better Strategy Chart (9/6 Video Poker) | Edge Up',
    desc: `A 16-line Jacks or Better strategy that returns ${p2(d.simpleRet)} on a 9/6 machine, within ${p2(ret - d.simpleRet)} of perfect play. Every line explained with exact odds.`,
    h1: 'Jacks or Better strategy',
    crumbs: [['Video poker', 'index.html']],
    app: '#videopoker',
    body: `<div class="verdict"><span>This list returns</span><b>${p2(d.simpleRet)}</b><small>Perfect play: ${p2(ret)}</small></div>
<p class="lede">Look at your five cards, find the highest line you have, and hold those cards. That's the whole strategy. It was checked against perfect play on every one of the 2,598,960 possible deals.</p>
<table class="odds vp-list"><thead><tr><th></th><th>Hold</th><th>How often it's the play</th></tr></thead><tbody>
${SIMPLE_LINES.map((l, i) => { const w = l[0].reduce((a, k) => a + (d.kinds[k] ? d.kinds[k].p : 0), 0); return `<tr><td>${i + 1}</td><td>${l[0].map(k => KMAP[k] && d.kinds[k] ? `<a href="${KMAP[k][1]}.html">${esc(l[0].length > 1 ? KMAP[k][2].replace(/^A /, '').replace(/^dealt /, 'Dealt ') : l[1])}</a>` : '').filter(Boolean).join(', ') || esc(l[1])}</td><td>${w < 0.001 ? '&lt;0.1%' : pctS(w, 1)}</td></tr>`; }).join('')}
</tbody></table>
<p class="small">"How often" is the share of deals where that is the best hold with perfect play on a 9/6 machine.</p>
<h2>The rules people break most</h2>
<ul>
<li><b>Holding a kicker.</b> With a pair, hold the pair alone. An extra ace "kicker" lowers what the hand is worth.</li>
<li><b>Keeping a flush over 4 to a royal.</b> Break it. Four to a royal is worth about ${d.kinds.r4.ev.toFixed(1)} coins per coin bet; a made flush is worth 6.</li>
<li><b>Chasing inside straights.</b> 4 to an inside straight is rarely the play. A single high card or two high cards usually beat it.</li>
<li><b>Holding a lone 10 or lower.</b> If nothing on the list fits, draw five new cards.</li>
</ul>
<p>See <a href="${KMAP.is4[1]}.html">when an inside straight is worth holding</a> and <a href="${KMAP.hh2[1]}.html">which high cards to keep</a>.</p>`,
    faq: [['What is the best strategy for Jacks or Better?', `Hold the best line you have from a ranked list: dealt royal, straight flush or quads; 4 to a royal; any made full house, flush, straight or trips; 4 to a straight flush; two pair; a high pair; 3 to a royal; 4 to a flush; a low pair; and so on. It returns ${p2(d.simpleRet)} on a 9/6 machine.`]],
  });

  // ---------- one page per kind of hold ----------
  const conf = Object.entries(d.conflicts).map(([k, v]) => ({ best: k.split('>')[0], other: k.split('>')[1], w: v.w / d.total, gap: v.gap, ex: v.ex }));
  KINDS.forEach(([k, slug, name, rule]) => {
    const st = d.kinds[k]; if (!st) return;
    const ex = d.examples[k];
    const beats = conf.filter(c => c.best === k && KMAP[c.other]).sort((a, b) => b.w - a.w).slice(0, 5);
    const loses = conf.filter(c => c.other === k && KMAP[c.best]).sort((a, b) => b.w - a.w).slice(0, 5);
    const exBlock = c => {
      const list = V.analyze(c.ex, '9/6', 5), b = list[0], o = list.find(h => V.kind(h.held) === (c.best === k ? c.other : k));
      return `<li>${cardsHtml(c.ex, b.mask)} hold <b>${esc(b.label)}</b> (${b.ev.toFixed(3)}), not ${esc(o ? o.label : kname(c.other))} (${o ? o.ev.toFixed(3) : '–'})</li>`;
    };
    page({
      path: `videopoker/${slug}.html`,
      title: `Video Poker: ${name} in Jacks or Better | Edge Up`,
      desc: `${name} in Jacks or Better: ${rule} It's the best hold on ${pctS(st.p, 1)} of deals and averages ${st.ev.toFixed(3)} coins back per coin bet.`,
      h1: `${esc(name)}`,
      crumbs: [['Video poker', 'index.html'], ['Strategy', 'strategy.html']],
      app: '#videopoker',
      body: `<div class="verdict"><span>Best hold on</span><b>${st.p < 0.001 ? '1 in ' + Math.round(1 / st.p).toLocaleString('en-US') : pctS(st.p, 1)}</b><small>of all deals, 9/6 machine</small></div>
<p class="lede">${esc(rule)}</p>
<table class="odds facts"><tbody>
<tr><th>Average back per coin bet, when it's the right hold</th><td>${st.ev.toFixed(3)}</td></tr>
<tr><th>Compared with the machine's average</th><td>${st.ev >= ret ? 'Better' : 'Worse'} than the ${ret.toFixed(3)} average</td></tr>
</tbody></table>
${ex ? `<h2>Example</h2><p>${cardsHtml(ex, V.analyze(ex, '9/6', 5)[0].mask)}</p>${holdsTable(ex)}<p class="small">Highlighted cards are the best hold. "Average back" counts every possible draw from the 47 cards left; 1.000 means you get your bet back.</p>` : ''}
${beats.length ? `<h2>What it beats</h2><p>When this is the best hold, these were the closest alternatives, with how often each spot comes up:</p><table class="odds"><thead><tr><th>It beats</th><th>Spots like this</th><th>Average margin</th></tr></thead><tbody>${beats.map(c => `<tr><td>${link(c.other)}</td><td>${pctS(c.w, 2)} of deals</td><td>${c.gap.toFixed(3)} per coin</td></tr>`).join('')}</tbody></table><p>Closest call:</p><ul class="pex">${exBlock(beats[0])}</ul>` : ''}
${loses.length ? `<h2>What beats it</h2><p>Spots where holding this is the runner-up:</p><table class="odds"><thead><tr><th>Hold instead</th><th>Spots like this</th><th>Average margin</th></tr></thead><tbody>${loses.map(c => `<tr><td>${link(c.best)}</td><td>${pctS(c.w, 2)} of deals</td><td>${c.gap.toFixed(3)} per coin</td></tr>`).join('')}</tbody></table><p>Closest call:</p><ul class="pex">${exBlock(loses[0])}</ul>` : ''}
<p><a href="strategy.html">Back to the full strategy list</a></p>`,
      faq: [[`Should you hold ${name.toLowerCase().replace(/^a /, 'a ')} in Jacks or Better?`, `${rule} On a 9/6 machine it's the best hold on ${pctS(st.p, 1)} of deals.`]],
    });
  });
  return { kinds: KINDS.length };
};
