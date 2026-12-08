#!/usr/bin/env node
/*
 * Builds static strategy pages from the game engines: one page per blackjack hand vs. upcard,
 * per craps bet, per roulette bet and per Hold'em starting hand. Every number on every page is
 * computed here, the same way the app computes it.
 *
 *   node tools/build-pages.js                     (writes ./learn and ./sitemap.xml)
 *   SITE_URL=https://yourdomain.com node tools/build-pages.js
 *
 * Set SITE_URL to the real domain before publishing so canonical links and the sitemap are right.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const BJ = require('../js/engine.js');
const Explain = require('../js/explain.js').Explain;
const Poker = require('../js/poker-eval.js');

const SITE = (process.env.SITE_URL || 'https://edge-up.com').replace(/\/$/, '');
const ROOT = path.join(__dirname, '..');
const OUT = path.join(ROOT, 'playbook');
const urls = [];

// ---------- page template ----------
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function textOnly(s) { return String(s).replace(/<[^>]+>/g, ''); }
const OG_BY_DIR = { blackjack: 'blackjack', craps: 'craps', roulette: 'roulette', holdem: 'holdem', 'side-bets': 'sidebets', threecard: 'threecard', baccarat: 'baccarat', videopoker: 'videopoker' };
const OG_BY_KICKER = { 'Start here': 'site', 'Card counting': 'counting', 'Best bets': 'playbook', Blackjack: 'blackjack', 'Side bets': 'sidebets', Craps: 'craps', Baccarat: 'baccarat', 'Three Card Poker': 'threecard', Roulette: 'roulette' };
function ogKey(o) { const dir = o.path.split('/')[0]; return OG_BY_DIR[dir] || OG_BY_KICKER[o.kicker] || 'playbook'; }
function page(o) {
  const url = (SITE + '/playbook/' + o.path).replace(/index\.html$/, '');
  urls.push(url);
  const depth = o.path.split('/').length - 1;
  const up = '../'.repeat(depth);
  const crumbs = [['Playbook', up + 'index.html']].concat(o.crumbs || []);
  const faq = o.faq && o.faq.length ? '<script type="application/ld+json">' + JSON.stringify({
    '@context': 'https://schema.org', '@type': 'FAQPage',
    mainEntity: o.faq.map(q => ({ '@type': 'Question', name: q[0], acceptedAnswer: { '@type': 'Answer', text: textOnly(q[1]) } })),
  }) + '</script>' : '';
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(o.title)}</title>
<meta name="description" content="${esc(o.desc)}">
<link rel="canonical" href="${url}">
<meta property="og:title" content="${esc(o.title)}">
<meta property="og:description" content="${esc(o.desc)}">
<meta property="og:type" content="article">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE}/img/og/${ogKey(o)}.jpg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="Edge Up: ${esc(textOnly(o.h1))}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(o.title)}">
<meta name="twitter:description" content="${esc(o.desc)}">
<meta name="twitter:image" content="${SITE}/img/og/${ogKey(o)}.jpg">
<link rel="icon" href="${up}../favicon.ico" sizes="48x48">
<link rel="icon" href="${up}../icon.svg" type="image/svg+xml">
<link rel="apple-touch-icon" href="${up}../img/icons/apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Limelight&display=swap">
<link rel="stylesheet" href="${up}learn.css">
<meta property="og:site_name" content="Edge Up">
${faq}${o.article ? '<script type="application/ld+json">' + JSON.stringify({ '@context': 'https://schema.org', '@type': 'Article', headline: textOnly(o.h1), description: o.desc, author: { '@type': 'Organization', name: 'Edge Up' }, publisher: { '@type': 'Organization', name: 'Edge Up' }, datePublished: o.date, dateModified: o.date, mainEntityOfPage: url }) + '</script>' : ''}
</head>
<body>
<header class="site"><a class="brand" href="${up}../index.html#lobby"><img class="brand-mark" src="${up}../icon.svg" alt="" width="26" height="26">Edge Up</a><nav class="site-nav"><a href="${up}index.html">Playbook</a><a href="${up}index.html#reference">Odds tables</a><a href="${up}../index.html#feedback">Feedback</a><a class="play" href="${up}../index.html${o.app || '#lobby'}">Play free</a></nav></header>
<main${o.article ? ' class="prose"' : ''}>
${o.noCrumbs ? '' : `<nav class="crumbs">${crumbs.map(c => `<a href="${c[1]}">${esc(c[0])}</a>`).join(' <span>/</span> ')}</nav>`}
${o.kicker ? `<p class="post-kicker">${esc(o.kicker)}</p>` : ''}<h1>${o.h1}</h1>${o.minutes ? `<p class="post-meta">${o.minutes} minute read</p>` : ''}
${o.body}
<aside class="cta"><div><b>${o.ctaTitle || 'Practice it with live odds'}</b><p>${o.ctaText || 'Play with free play money. Turn the coach on to see the odds and the best move as you play.'}</p></div><a class="play big" href="${o.ctaHref || up + '../index.html' + (o.app || '#lobby')}">${o.ctaButton || 'Open the table'}</a></aside>
</main>
<footer class="site"><p><a href="${up}index.html">The Playbook</a> · <a href="${up}../index.html#lobby">Play free</a> · <a href="${up}../index.html#feedback">Send feedback</a> · <a href="${up}privacy.html">Privacy</a></p><p>Questions, ideas or something wrong? Email <a href="mailto:feedback@edge-up.com">feedback@edge-up.com</a>.</p><p>Edge Up is for learning and entertainment. No real money is used or won. If gambling stops being fun, call 1-800-GAMBLER.</p><p>© ${new Date().getFullYear()} Edge Up. All rights reserved.</p></footer>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "bebd609c9a054d3ebefaa47c9a593c19"}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
`;
  const file = path.join(OUT, o.path);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, html);
}
function pctS(x, d) { if (x > 0 && x < 0.005 && !d) return '&lt;1%'; return (x * 100).toFixed(d || 0) + '%'; }
function cleanReason(s) { return s.replace(/<1%/g, '&lt;1%'); }

// =====================================================================
// Blackjack: every starting hand vs. every upcard
// =====================================================================
const US = { h17: true, das: true, surrender: false, bjPays: 1.5, decks: 6 };
const RULES_TEXT = '6 decks, blackjack pays 3:2, dealer hits soft 17, double after split allowed, no surrender';
const UPS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1];
const upSlug = u => u === 1 ? 'a' : String(u);
const upWord = u => u === 1 ? 'an Ace' : u === 8 ? 'an 8' : 'a ' + u;
const HARD_CARDS = { 5: [2, 3], 6: [2, 4], 7: [2, 5], 8: [3, 5], 9: [4, 5], 10: [4, 6], 11: [5, 6], 12: [10, 2], 13: [10, 3], 14: [10, 4], 15: [10, 5], 16: [10, 6], 17: [10, 7], 18: [10, 8], 19: [10, 9] };
const cardName = v => v === 1 ? 'A' : v === 10 ? '10' : String(v);
const pairWord = p => p === 1 ? 'Aces' : p === 10 ? 'tens' : p + 's';

const HANDS = [];
for (let t = 5; t <= 19; t++) HANDS.push({ kind: 'hard', t, cards: HARD_CARDS[t], slug: 'hard-' + t, name: 'Hard ' + t, row: String(t) });
for (let x = 2; x <= 9; x++) HANDS.push({ kind: 'soft', t: 11 + x, cards: [1, x], slug: 'soft-' + (11 + x), name: 'Soft ' + (11 + x), row: 'A,' + x });
[2, 3, 4, 5, 6, 7, 8, 9, 10, 1].forEach(p => HANDS.push({ kind: 'pair', p, cards: [p, p], slug: 'pair-' + (p === 1 ? 'aces' : p === 10 ? 'tens' : p + 's'), name: 'Pair of ' + pairWord(p), row: p === 1 ? 'A,A' : p + ',' + p }));

function bjAnalyze(hand, up, rules) {
  const [a, b] = hand.cards;
  const hard = a + b, ace = a === 1 || b === 1;
  const st = { hard, ace, total: BJ.eff(hard, ace), soft: BJ.isSoft(hard, ace), pairRank: a === b ? a : null, twoCards: true, afterSplit: false };
  const engine = new BJ.Engine(rules, [a, b, up]);
  const analysis = engine.analyze(st, up);
  return { st, up, analysis, engine, cards: [a, b], counting: COUNTING };
}
function chartCode(hand, up, rules) {
  const ctx = bjAnalyze(hand, up, rules);
  const m = {}; ctx.analysis.moves.forEach(x => { m[x.id] = x; });
  const fb = m.hit && m.hit.ev > m.stand.ev ? 'h' : 's';
  return { stand: 'S', hit: 'H', split: 'P', double: fb === 'h' ? 'D' : 'Ds', surrender: fb === 'h' ? 'Rh' : 'Rs' }[ctx.analysis.best.id];
}
// Common myth behind the tempting wrong move, multi-card note, and the count play.
function extras(ctx) {
  const best = ctx.analysis.best;
  let myth = '';
  ctx.analysis.moves.forEach(m => { if (!myth && m.id !== best.id && !Explain.isClose(ctx, m)) myth = Explain.myth(ctx, m); });
  const cd = Explain.composition(ctx), cp = Explain.countPlay(ctx);
  return (myth ? `<h2>The common myth</h2><p>${myth}</p>\n` : '') + (cd ? `<h2>When your cards matter</h2><p>${cd}</p>\n` : '') + (cp ? `<h2>For card counters</h2><p>${cp}</p>\n` : '');
}
function bjPage(hand, up) {
  const ctx = bjAnalyze(hand, up, US), best = ctx.analysis.best;
  const handText = hand.kind === 'pair' ? 'a pair of ' + pairWord(hand.p) : hand.name.toLowerCase();
  const example = hand.kind === 'hard' ? ` (for example ${cardName(hand.cards[0])} and ${cardName(hand.cards[1])})` : '';
  const rows = ctx.analysis.moves.map(m => {
    const cells = m.id === 'surrender' ? '<td colspan="3">Get half your bet back</td>' : `<td>${pctS(m.win)}</td><td>${pctS(m.push)}</td><td>${pctS(m.lose)}</td>`;
    return `<tr${m.id === best.id ? ' class="best"' : ''}><td>${m.label}${m.id === best.id ? ' <span class="tag">Best</span>' : ''}${m.id === 'split' ? ' <small>each hand</small>' : m.id === 'double' ? ' <small>2× bet</small>' : ''}</td>${cells}</tr>`;
  }).join('');
  // How the answer changes with other common rules.
  const variants = [
    ['If the dealer stands on soft 17', Object.assign({}, US, { h17: false })],
    ['If late surrender is offered', Object.assign({}, US, { surrender: true })],
    ['If you can\'t double after splitting', Object.assign({}, US, { das: false })],
  ].map(([label, r]) => {
    const b = bjAnalyze(hand, up, r).analysis.best;
    return b.id === best.id ? null : `<li>${label}: <b>${b.label.toLowerCase()}</b> instead.</li>`;
  }).filter(Boolean);
  const ruleNote = variants.length ? `<h2>When the answer changes</h2><ul>${variants.join('')}</ul>` : `<h2>Does it depend on the rules?</h2><p>No. ${best.label} is right whether the dealer hits or stands on soft 17, with or without surrender.</p>`;
  const dealerBust = ctx.engine.dealerOutcomes(up)[5];
  const others = UPS.map(u => u === up ? `<span class="cur">${u === 1 ? 'A' : u}</span>` : `<a href="${hand.slug}-vs-${upSlug(u)}.html">${u === 1 ? 'A' : u}</a>`).join('');
  const q = `Should you ${ctx.analysis.moves.slice(0, 2).map(m => m.label.toLowerCase()).join(' or ')} with ${handText} against a dealer ${up === 1 ? 'Ace' : up}?`;
  const ans = `${best.label}. ${textOnly(cleanReason(Explain.reason(ctx))).replace(/&lt;/g, '<')}`;
  page({
    path: `blackjack/${hand.slug}-vs-${upSlug(up)}.html`,
    title: `${hand.name} vs. Dealer ${up === 1 ? 'Ace' : up}: ${best.label} | Blackjack Strategy`,
    desc: `${hand.name} against a dealer ${up === 1 ? 'Ace' : up}: the best play is to ${best.label.toLowerCase()}. Win, push and lose odds for every move, worked out exactly for a 6-deck shoe.`,
    h1: `${hand.name} against a dealer ${up === 1 ? 'Ace' : up}`,
    crumbs: [['Blackjack', 'index.html']],
    app: '#blackjack',
    body: `<div class="verdict"><span>Best play</span><b>${best.label}</b></div>
<p class="lede">${cleanReason(Explain.reason(ctx))}</p>
<h2>Every option, by the odds</h2>
<p class="small">You hold ${handText}${example}, and the dealer shows ${upWord(up)}. The dealer has already checked for blackjack. Odds are exact for ${RULES_TEXT}.</p>
<table class="odds"><thead><tr><th>Move</th><th>Win</th><th>Push</th><th>Lose</th></tr></thead><tbody>${rows}</tbody></table>
<p class="small">With ${upWord(up)} showing, the dealer busts ${pctS(dealerBust)} of the time.</p>
${hand.kind === 'pair' && Explain.splitMath(ctx) ? `<h2>Two bets or one</h2><p>${Explain.splitMath(ctx)}</p>\n` : ''}${extras(ctx)}${ruleNote}
<h2>${hand.name} against other upcards</h2><div class="ups">${others}</div>
<p><a href="index.html">See the full basic strategy chart</a></p>`,
    faq: [[q, ans]],
    ctaTitle: 'Practice this hand with live odds',
  });
}
function bjIndex() {
  function table(title, kind) {
    const hs = HANDS.filter(h => h.kind === kind);
    return `<h2>${title}</h2><div class="chart-wrap"><table class="chart"><tr><th></th>${UPS.map(u => `<th>${u === 1 ? 'A' : u}</th>`).join('')}</tr>` +
      hs.map(h => `<tr><th>${h.row}</th>${UPS.map(u => { const c = chartCode(h, u, US); return `<td class="${c}"><a href="${h.slug}-vs-${upSlug(u)}.html" title="${h.name} vs. ${u === 1 ? 'Ace' : u}">${c}</a></td>`; }).join('')}</tr>`).join('') + '</table></div>';
  }
  const edge = -new BJ.Engine(US).gameEV();
  page({
    path: 'blackjack/index.html',
    title: 'Blackjack Basic Strategy Chart (6 Decks, Dealer Hits Soft 17) | Edge Up',
    desc: 'The complete blackjack basic strategy chart for standard US rules, with a page for every hand that explains the odds behind the move.',
    h1: 'Blackjack basic strategy chart',
    app: '#blackjack',
    body: `<p class="lede">Find your hand on the left and the dealer's upcard across the top. Tap any cell to see the exact odds for every move and why the best one wins. Played perfectly, these rules give the house an edge of just ${(edge * 100).toFixed(2)}%.</p>
<p class="small">Rules: ${RULES_TEXT}.</p>
${table('Hard totals', 'hard')}${table('Soft totals', 'soft')}${table('Pairs', 'pair')}
<p class="legend"><b>H</b> hit, <b>S</b> stand, <b>D</b> double (hit if you can't), <b>Ds</b> double (stand if you can't), <b>P</b> split.</p>`,
    faq: [['What is the house edge in blackjack with basic strategy?', `About ${(edge * 100).toFixed(2)}% with 6 decks, 3:2 blackjack, dealer hitting soft 17 and double after split allowed.`]],
  });
}

// =====================================================================
// Craps: every bet on the layout
// =====================================================================
const CRAPS = [
  { slug: 'pass-line', name: 'Pass line', edge: 0.0141, pays: '1 to 1', win: 244 / 495, grade: 'good',
    what: 'The main bet in craps. On the come-out roll it wins on 7 or 11 and loses on 2, 3 or 12. Any other number becomes the point, and the bet wins if the point repeats before a 7.',
    tip: 'Once the point is set, back it with odds. The odds bet has no house edge at all, so it lowers the edge on your total action.' },
  { slug: 'dont-pass', name: 'Don\'t pass', edge: 0.0136, pays: '1 to 1', win: 949 / 1980, grade: 'good',
    what: 'The mirror of the pass line. It wins on 2 or 3 on the come-out, loses on 7 or 11, and pushes on 12. After a point is set, it wins if a 7 comes before the point.',
    tip: 'It\'s the best line bet by a hair. Some players avoid it because they\'re betting against the table, but the math doesn\'t care.' },
  { slug: 'odds', name: 'Odds (behind the line)', edge: 0, pays: '2 to 1 on 4/10, 3 to 2 on 5/9, 6 to 5 on 6/8', win: null, grade: 'good',
    what: 'An extra bet behind your pass or come bet after the point is set. It pays true odds, so the casino has no edge on it.',
    tip: 'Take as much odds as you\'re comfortable with, up to the table limit (often 3-4-5×). On 6 and 8, bet in multiples of $5 so the 6 to 5 payout comes out even.' },
  { slug: 'come', name: 'Come', edge: 0.0141, pays: '1 to 1', win: 244 / 495, grade: 'good',
    what: 'Works exactly like the pass line, but you make it after the point is set. The next roll is its own come-out.',
    tip: 'Come bets let you have more numbers working at the same low edge as the pass line.' },
  { slug: 'dont-come', name: 'Don\'t come', edge: 0.0136, pays: '1 to 1', win: null, grade: 'good',
    what: 'The don\'t pass bet, made after the point is set.', tip: 'Same low edge as don\'t pass.' },
  { slug: 'place-6-and-8', name: 'Place 6 or 8', edge: 1 / 66, pays: '7 to 6', win: 5 / 11, grade: 'good',
    what: 'A bet that the 6 (or 8) rolls before a 7. You can make or remove it any time.',
    tip: 'Bet in multiples of $6. At $5 the 7 to 6 payout rounds down to $5, and the edge jumps to 9.09%.' },
  { slug: 'place-5-and-9', name: 'Place 5 or 9', edge: 0.04, pays: '7 to 5', win: 4 / 10, grade: 'ok',
    what: 'A bet that the 5 (or 9) rolls before a 7.', tip: 'Bet in multiples of $5 so the payout comes out even.' },
  { slug: 'place-4-and-10', name: 'Place 4 or 10', edge: 1 / 15, pays: '9 to 5', win: 3 / 9, grade: 'avoid',
    what: 'A bet that the 4 (or 10) rolls before a 7.', tip: 'Expensive at 6.67%. A come bet with odds covers the same numbers far more cheaply.' },
  { slug: 'field', name: 'Field', edge: 1 / 36, pays: '1 to 1, 2 to 1 on 2, 3 to 1 on 12', win: 16 / 36, grade: 'ok',
    what: 'A one-roll bet on 2, 3, 4, 9, 10, 11 or 12. It loses on 5, 6, 7 or 8.',
    tip: 'Only bet it where 12 pays 3 to 1 (2.78% edge). Where 12 pays 2 to 1, the edge is 5.56%.' },
  { slug: 'any-seven', name: 'Any 7', edge: 1 / 6, pays: '4 to 1', win: 6 / 36, grade: 'avoid',
    what: 'A one-roll bet that the next roll is a 7.', tip: 'The worst bet on the table. A 7 comes 1 roll in 6, but true odds would pay 5 to 1, not 4 to 1.' },
  { slug: 'any-craps', name: 'Any craps', edge: 1 / 9, pays: '7 to 1', win: 4 / 36, grade: 'avoid',
    what: 'A one-roll bet on 2, 3 or 12.', tip: 'Some players use it to hedge a pass line bet on the come-out. The hedge costs more than it protects.' },
  { slug: 'yo-eleven', name: 'Yo (11)', edge: 1 / 9, pays: '15 to 1', win: 2 / 36, grade: 'avoid', what: 'A one-roll bet on 11.', tip: 'True odds are 17 to 1, so every win is short.' },
  { slug: 'ace-deuce', name: 'Ace-deuce (3)', edge: 1 / 9, pays: '15 to 1', win: 2 / 36, grade: 'avoid', what: 'A one-roll bet on 3.', tip: 'Same 11.11% edge as the yo.' },
  { slug: 'aces-and-twelve', name: 'Aces (2) or twelve', edge: 5 / 36, pays: '30 to 1', win: 1 / 36, grade: 'avoid', what: 'A one-roll bet on 2 (snake eyes) or on 12 (boxcars).', tip: 'True odds are 35 to 1. The 13.89% edge is among the worst in the casino.' },
  { slug: 'hard-6-and-8', name: 'Hard 6 or hard 8', edge: 1 / 11, pays: '9 to 1', win: 1 / 11, grade: 'avoid', what: 'A bet that 6 (or 8) rolls as a pair (3-3 or 4-4) before a 7 or an easy 6.', tip: 'Fun to root for, but 9.09% is expensive.' },
  { slug: 'hard-4-and-10', name: 'Hard 4 or hard 10', edge: 1 / 9, pays: '7 to 1', win: 1 / 9, grade: 'avoid', what: 'A bet that 4 (or 10) rolls as a pair (2-2 or 5-5) before a 7 or an easy 4.', tip: 'Edge of 11.11%.' },
];
const GRADE = { good: 'One of the best bets in the casino', ok: 'Playable, but there are better bets', avoid: 'Skip it' };
function crapsPages() {
  const list = CRAPS.slice().sort((a, b) => a.edge - b.edge);
  CRAPS.forEach(b => {
    const rank = list.indexOf(b) + 1;
    page({
      path: `craps/${b.slug}.html`,
      title: `Craps ${b.name} Bet: Odds, Payout and House Edge | Edge Up`,
      desc: `The ${b.name.toLowerCase()} bet in craps pays ${b.pays} and has a ${(b.edge * 100).toFixed(2)}% house edge. How it works, the exact odds, and whether to make it.`,
      h1: `The ${b.name.toLowerCase()} bet in craps`,
      crumbs: [['Craps', 'index.html']],
      app: '#craps',
      body: `<div class="verdict ${b.grade}"><span>House edge</span><b>${(b.edge * 100).toFixed(2)}%</b><small>${GRADE[b.grade]}</small></div>
<p class="lede">${b.what}</p>
<table class="odds facts"><tbody><tr><th>Pays</th><td>${b.pays}</td></tr>${b.win ? `<tr><th>Chance to win</th><td>${pctS(b.win, 1)}${b.slug.indexOf('place') === 0 || b.slug.indexOf('hard') === 0 ? ' each time it\'s decided' : ''}</td></tr>` : ''}<tr><th>House edge</th><td>${(b.edge * 100).toFixed(2)}%</td></tr><tr><th>Rank</th><td>${rank} of ${CRAPS.length} craps bets, best first</td></tr></tbody></table>
<h2>Tip</h2><p>${b.tip}</p>
<h2>Every craps bet, compared</h2>${crapsTable(b.slug)}`,
      faq: [[`What is the house edge on the ${b.name.toLowerCase()} bet in craps?`, `${(b.edge * 100).toFixed(2)}%. It pays ${b.pays}. ${b.tip}`]],
      ctaTitle: 'Try it on a practice table',
      ctaText: 'Place this bet with play money. With the coach on, you see the odds of every bet on the table, live.',
    });
  });
  page({
    path: 'craps/index.html',
    title: 'Craps Bets Ranked by House Edge: Best and Worst Bets | Edge Up',
    desc: 'Every craps bet ranked from best to worst by house edge, with plain-English explanations of how each one works.',
    h1: 'Craps bets, ranked',
    app: '#craps',
    body: `<p class="lede">The difference between the best and worst bets in craps is bigger than in any other casino game. Stick to the top of this list.</p>${crapsTable()}`,
    faq: [['What is the best bet in craps?', 'The odds bet behind the pass or come line has no house edge. Of the bets you can make on their own, don\'t pass (1.36%) and pass line (1.41%) are best.']],
  });
}
function crapsTable(cur) {
  return '<table class="odds rank"><thead><tr><th>Bet</th><th>Pays</th><th>House edge</th></tr></thead><tbody>' +
    CRAPS.slice().sort((a, b) => a.edge - b.edge).map(b => `<tr class="${b.grade}${b.slug === cur ? ' best' : ''}"><td><a href="${b.slug}.html">${b.name}</a></td><td>${b.pays}</td><td>${(b.edge * 100).toFixed(2)}%</td></tr>`).join('') + '</tbody></table>';
}

// =====================================================================
// Roulette: every bet on every wheel
// =====================================================================
const RL = [
  { slug: 'straight-up', name: 'Straight up', n: 1, where: 'one number' },
  { slug: 'split', name: 'Split', n: 2, where: 'two numbers next to each other' },
  { slug: 'street', name: 'Street', n: 3, where: 'a row of three numbers' },
  { slug: 'corner', name: 'Corner', n: 4, where: 'four numbers that meet at a corner' },
  { slug: 'six-line', name: 'Six line', n: 6, where: 'two rows, six numbers' },
  { slug: 'dozen', name: 'Dozen', n: 12, where: '1–12, 13–24 or 25–36' },
  { slug: 'column', name: 'Column', n: 12, where: 'one of the three long columns' },
  { slug: 'red-or-black', name: 'Red or black', n: 18, where: 'all 18 red or all 18 black numbers' },
  { slug: 'odd-or-even', name: 'Odd or even', n: 18, where: 'all odd or all even numbers' },
  { slug: 'high-or-low', name: '1–18 or 19–36', n: 18, where: 'the low half or the high half' },
];
const WHEELS = [['Single zero (European)', 37], ['Double zero (American)', 38], ['Triple zero', 39]];
function payFor(n) { return 36 / n - 1; }
function rlPages() {
  RL.forEach(b => {
    const pay = payFor(b.n);
    const rows = WHEELS.map(([w, N]) => `<tr><td>${w}</td><td>${pctS(b.n / N, 2)}</td><td>${((1 - 36 / N) * 100).toFixed(2)}%</td></tr>`).join('');
    page({
      path: `roulette/${b.slug}.html`,
      title: `Roulette ${b.name} Bet: Payout, Odds and House Edge | Edge Up`,
      desc: `A ${b.name.toLowerCase()} bet in roulette covers ${b.where} and pays ${pay} to 1. Exact odds on single, double and triple zero wheels.`,
      h1: `The ${b.name.toLowerCase()} bet in roulette`,
      crumbs: [['Roulette', 'index.html']],
      app: '#roulette',
      body: `<div class="verdict"><span>Pays</span><b>${pay} to 1</b><small>covers ${b.n} number${b.n > 1 ? 's' : ''}</small></div>
<p class="lede">A ${b.name.toLowerCase()} bet covers ${b.where}. If the ball lands on one of them, you win ${pay} times your bet and keep the bet.</p>
<table class="odds"><thead><tr><th>Wheel</th><th>Chance to win</th><th>House edge</th></tr></thead><tbody>${rows}</tbody></table>
<h2>Does the bet matter?</h2><p>Hardly. On a given wheel, every standard bet has the same house edge, because every payout is set the same way: as if the zeros weren't there. What matters is the wheel. A single-zero wheel takes half as much as a double-zero wheel, so look for it.</p>
<h2>The exception</h2><p>On a double-zero wheel, the five-number bet (0, 00, 1, 2, 3) pays 6 to 1 and carries a 7.89% edge, the worst bet on the table.</p>
<h2>Other roulette bets</h2><ul class="cols">${RL.map(x => `<li>${x.slug === b.slug ? x.name : `<a href="${x.slug}.html">${x.name}</a>`} <small>${payFor(x.n)} to 1</small></li>`).join('')}</ul>`,
      faq: [[`What does a ${b.name.toLowerCase()} bet pay in roulette?`, `${pay} to 1. On a double-zero wheel it wins ${pctS(b.n / 38, 2).replace('&lt;', '<')} of the time; on a single-zero wheel ${pctS(b.n / 37, 2).replace('&lt;', '<')}.`]],
    });
  });
  page({
    path: 'roulette/index.html',
    title: 'Roulette Bets, Payouts and Odds: Every Bet Explained | Edge Up',
    desc: 'Every roulette bet with its payout and exact odds on single, double and triple zero wheels, and why the wheel matters more than the bet.',
    h1: 'Roulette bets and payouts',
    app: '#roulette',
    body: `<p class="lede">Every standard roulette bet has the same house edge on a given wheel: 2.70% with one zero, 5.26% with two, 7.69% with three. Pick the wheel first.</p>
<table class="odds"><thead><tr><th>Bet</th><th>Covers</th><th>Pays</th><th>Win (00 wheel)</th></tr></thead><tbody>${RL.map(b => `<tr><td><a href="${b.slug}.html">${b.name}</a></td><td>${b.n}</td><td>${payFor(b.n)} to 1</td><td>${pctS(b.n / 38, 1)}</td></tr>`).join('')}</tbody></table>`,
    faq: [['Which roulette wheel has the best odds?', 'The single-zero (European) wheel, with a 2.70% house edge. Double zero is 5.26% and triple zero is 7.69%.']],
  });
}

// =====================================================================
// Texas Hold'em: all 169 starting hands
// =====================================================================
const RK = ['2', '3', '4', '5', '6', '7', '8', '9', 'T', 'J', 'Q', 'K', 'A'];
const RNAME = ['Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Jack', 'Queen', 'King', 'Ace'];
const RPLUR = ['Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Sevens', 'Eights', 'Nines', 'Tens', 'Jacks', 'Queens', 'Kings', 'Aces'];
const TIER = {
  1: ['Premium', 'Raise from any seat, and re-raise if someone raised before you.'],
  2: ['Strong', 'Raise from any seat. Call a single raise.'],
  3: ['Playable', 'Raise when nobody has entered the pot, especially from late position. Call a raise only when the price is small.'],
  4: ['Speculative', 'Play it from late position or when it\'s cheap to see a flop. Fold it to a raise.'],
  5: ['Weak', 'Fold it most of the time. At most, complete the small blind when nobody has raised.'],
};
function holdemPages() {
  const hands = [];
  for (let hi = 12; hi >= 0; hi--) for (let lo = hi; lo >= 0; lo--) {
    if (hi === lo) hands.push({ hi, lo, type: 'pair' });
    else { hands.push({ hi, lo, type: 's' }); hands.push({ hi, lo, type: 'o' }); }
  }
  const results = {};
  hands.forEach(h => {
    const c1 = h.hi * 4, c2 = h.lo * 4 + (h.type === 's' ? 0 : 1);
    const code = Poker.handCode([c1, c2]);
    const e1 = Poker.equity([c1, c2], [], 1, 20000).equity, e5 = Poker.equity([c1, c2], [], 5, 8000).equity;
    results[code] = { h, code, cards: [c1, c2], e1, e5, tier: Poker.startingTier([c1, c2]) };
  });
  const sorted = Object.values(results).sort((a, b) => b.e1 - a.e1);
  sorted.forEach((r, i) => { r.rank = i + 1; });
  const slug = r => r.code.toLowerCase();
  const nameOf = r => r.h.type === 'pair' ? 'Pocket ' + RPLUR[r.h.hi].toLowerCase() : `${RNAME[r.h.hi]}-${RNAME[r.h.lo].toLowerCase()} ${r.h.type === 's' ? 'suited' : 'offsuit'}`;
  const comboCount = r => r.h.type === 'pair' ? 6 : r.h.type === 's' ? 4 : 12;
  sorted.forEach(r => {
    const [tierName, advice] = TIER[r.tier];
    const name = nameOf(r);
    const near = sorted.slice(Math.max(0, r.rank - 4), r.rank + 3).filter(x => x !== r);
    page({
      path: `holdem/${slug(r)}.html`,
      title: `${name} (${r.code}) in Texas Hold'em: Odds and How to Play It | Edge Up`,
      desc: `${name} wins ${pctS(r.e1)} of the time against one random hand and ranks ${r.rank} of 169 starting hands. When to raise, call or fold it.`,
      h1: `${name} (${r.code})`,
      crumbs: [['Texas Hold\'em', 'index.html']],
      app: '#holdem',
      body: `<div class="verdict"><span>Starting hand</span><b>${tierName}</b><small>ranks ${r.rank} of 169</small></div>
<p class="lede">${advice}</p>
<table class="odds facts"><tbody>
<tr><th>Wins against 1 random hand</th><td>${pctS(r.e1, 1)}</td></tr>
<tr><th>Wins against 5 random hands</th><td>${pctS(r.e5, 1)}</td></tr>
<tr><th>Ways to be dealt it</th><td>${comboCount(r)} of 1,326 (${pctS(comboCount(r) / 1326, 2)})</td></tr></tbody></table>
<p class="small">Win rates include a share of ties, from ${(20000).toLocaleString()} and ${(8000).toLocaleString()} simulated deals to the river. Real opponents don't play random hands, so treat them as a ceiling, not a promise.</p>
<h2>Why position matters</h2><p>Acting last lets you see what everyone else does before you decide. That's why marginal hands become playable on the button and should be folded from early seats.</p>
<h2>Hands ranked near ${r.code}</h2><ul class="cols">${near.map(x => `<li><a href="${slug(x)}.html">${x.code}</a> <small>${pctS(x.e1)}</small></li>`).join('')}</ul>
<p><a href="index.html">All 169 starting hands</a></p>`,
      faq: [[`How often does ${r.code} win in Texas Hold'em?`, `About ${pctS(r.e1).replace('&lt;', '<')} against one random hand and ${pctS(r.e5).replace('&lt;', '<')} against five. It ranks ${r.rank} of 169 starting hands. ${advice}`]],
      ctaTitle: 'Play it against the computer',
      ctaText: 'Sit at a free Hold\'em table. With the coach on, you see your chance to win and the pot odds on every decision.',
    });
  });
  // 13x13 grid: suited above the diagonal, offsuit below.
  let grid = '<div class="chart-wrap"><table class="chart he"><tr><th></th>' + RK.slice().reverse().map(r => `<th>${r}</th>`).join('') + '</tr>';
  for (let i = 12; i >= 0; i--) {
    grid += `<tr><th>${RK[i]}</th>`;
    for (let j = 12; j >= 0; j--) {
      const hi = Math.max(i, j), lo = Math.min(i, j), type = i === j ? '' : (i > j ? 's' : 'o');
      const code = (RK[hi] + RK[lo] + type);
      const r = results[code];
      grid += `<td class="t${r.tier}"><a href="${slug(r)}.html" title="${nameOf(r)}: ${pctS(r.e1)}">${code}</a></td>`;
    }
    grid += '</tr>';
  }
  grid += '</table></div>';
  page({
    path: 'holdem/index.html',
    title: 'Texas Hold\'em Starting Hands Chart: All 169 Hands Ranked | Edge Up',
    desc: 'All 169 Texas Hold\'em starting hands with win rates against one and five opponents, grouped from premium to weak.',
    h1: 'Texas Hold\'em starting hands',
    app: '#holdem',
    body: `<p class="lede">Suited hands sit above the diagonal, offsuit hands below, pairs on it. Darker cells are stronger. Tap a hand for its odds and how to play it.</p>${grid}
<p class="legend">${Object.keys(TIER).map(t => `<span class="key t${t}"></span>${TIER[t][0]}`).join(' ')}</p>`,
    faq: [['What is the best starting hand in Texas Hold\'em?', `Pocket aces. They win about ${pctS(results.AA.e1).replace('&lt;', '<')} of the time against one random hand.`]],
  });
}

// =====================================================================
// Side bets (data shared with the app's exposés in js/sidebets.js)
// =====================================================================
const SB = (function () {
  const vm = require('vm'), ctx = { Core: { $: () => null }, document: { addEventListener() {} } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/sidebets.js'), 'utf8'), ctx);
  try { ctx.SideBets.MAIN.blackjack[0] = -new BJ.Engine(US).gameEV(); } catch (e) { /* keep default */ }
  return ctx.SideBets;
})();
const SB_GAME = { blackjack: ['Blackjack', '#blackjack'], craps: ['Craps', '#craps'], baccarat: ['Baccarat', '#baccarat'], threecard: ['Three Card Poker', '#threecard'] };
const sbSlug = b => b.name.toLowerCase().replace(/\+/g, ' plus ').replace(/[()]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const sbPct = x => (x * 100).toFixed(2) + '%';
function sbGrade(b) { const m = SB.MAIN[b.game][0]; return b.edge <= m ? ['good', 'Cheaper than the main bet'] : b.edge < 0.05 ? ['ok', (b.edge / m).toFixed(1) + ' times the main bet'] : ['avoid', Math.round(b.edge / m) + ' times the main bet']; }
function sbTable(cur) {
  return '<table class="odds rank"><thead><tr><th>Side bet</th><th>Game</th><th>Pays off</th><th>House edge</th></tr></thead><tbody>' +
    SB.BETS.slice().sort((a, b) => b.edge - a.edge).map(b => `<tr${sbSlug(b) === cur ? ' class="cur"' : ''}><td><a href="${sbSlug(b)}.html">${esc(b.name)}</a></td><td>${SB_GAME[b.game][0]}</td><td>${pctS(b.hit, 1)}</td><td>${sbPct(b.edge)}</td></tr>`).join('') + '</tbody></table>';
}
function sideBetPages() {
  SB.BETS.forEach(b => {
    const g = sbGrade(b), main = SB.MAIN[b.game], game = SB_GAME[b.game][0];
    page({
      path: `side-bets/${sbSlug(b)}.html`,
      title: `${b.name} Side Bet: Odds, Payouts and House Edge | Edge Up`,
      desc: `The ${b.name} side bet in ${game.toLowerCase()} has a ${sbPct(b.edge)} house edge and pays off ${pctS(b.hit, 1)} of the time. Here's how it compares with the main bet.`,
      h1: `The ${esc(b.name)} side bet in ${game.toLowerCase()}`,
      crumbs: [['Side bets', 'index.html']],
      app: SB_GAME[b.game][1],
      body: `<div class="verdict ${g[0]}"><span>House edge</span><b>${sbPct(b.edge)}</b><small>${g[1]}</small></div>
<table class="odds facts"><tbody><tr><th>Pays off</th><td>${pctS(b.hit, 1)} of the time</td></tr><tr><th>House edge</th><td>${sbPct(b.edge)}</td></tr><tr><th>${esc(main[1])}</th><td>${sbPct(main[0])}${b.game === 'blackjack' ? ' (typical rules)' : ''}</td></tr></tbody></table>
<h2>Why it's tempting</h2><p>${esc(b.lure)}</p>
<h2>The math</h2><p>${esc(b.truth)}</p>
<h2>Pay table</h2><table class="odds"><tbody>${b.pays.map(p => `<tr><td>${esc(p[0])}</td><td>${esc(p[1])}</td></tr>`).join('')}</tbody></table>
${b.alt ? `<p>${esc(b.alt[0])}: ${sbPct(b.alt[1])} house edge.</p>` : ''}
<p class="legend">Calculated exactly for this pay table: blackjack from a 6-deck shoe, baccarat from 8 decks, craps from exact dice odds. Pay tables vary by casino.</p>
<h2>Every side bet, compared</h2>${sbTable(sbSlug(b))}`,
      faq: [[`What is the house edge on the ${b.name} side bet?`, `${sbPct(b.edge)} with the pay table shown. It pays off ${pctS(b.hit, 1)} of the time. ${b.truth}`]],
      ctaTitle: 'Know the odds before you sit down',
      ctaText: `Play ${game.toLowerCase()} with free play money. Open the Side bets panel at the table to compare every side bet with the main game.`,
    });
  });
  page({
    path: 'side-bets/index.html',
    title: 'Casino Side Bets Ranked by House Edge: Lucky Ladies, 21+3, Fire Bet, Dragon Bonus | Edge Up',
    desc: 'Every popular casino side bet ranked by house edge, from Lucky Ladies and the Fire Bet to 21+3, Perfect Pairs and baccarat\'s Dragon Bonus.',
    h1: 'Casino side bets, ranked',
    crumbs: [],
    body: `<p class="lede">Side bets put the biggest payouts on the felt and some of the worst odds in the building. Here's every popular one, worst first, with the exact house edge.</p>${sbTable()}`,
    faq: [['Which casino side bet has the worst odds?', `Of these, Lucky Ladies at ${sbPct(SB.BETS.filter(b => b.name === 'Lucky Ladies')[0].edge)}, followed by the craps Fire Bet.`], ['Are any side bets worth making?', 'Pair Plus in Three Card Poker at the 40-30-6-4-1 pay table costs less than the ante. Almost every other side bet costs several times the main bet.']],
  });
}

// =====================================================================
// Hub, sitemap
// =====================================================================
let COUNTING = null;
const COUNT_IDX = (function () {
  const vm = require('vm'), noop = () => {};
  const ctx = { Core: { $: () => null, load: (k, d) => d, save: noop, register: noop, money: String, prefs: {} }, document: { addEventListener: noop, querySelectorAll: () => [] } };
  vm.createContext(ctx); vm.runInContext(fs.readFileSync(path.join(ROOT, 'js/counting.js'), 'utf8'), ctx);
  COUNTING = ctx.Counting;
  return ctx.Counting.IDX;
})();
const ARTICLES = require('./articles.js')({ bjEdge: -new BJ.Engine(US).gameEV(), SB, SB_GAME, sbSlug, IDX: COUNT_IDX });
function articlePages() {
  ARTICLES.forEach(a => {
    const words = textOnly(a.body).split(/\s+/).length;
    const rel = ARTICLES.filter(x => x !== a && x.kicker === a.kicker).concat(ARTICLES.filter(x => x !== a && x.kicker !== a.kicker)).slice(0, 4);
    page({
      path: a.slug + '.html', title: a.title + ' | Edge Up', desc: a.desc, h1: a.h1, kicker: a.kicker, minutes: Math.max(2, Math.round(words / 220)),
      article: true, date: a.date, app: a.app, faq: a.faq, crumbs: [],
      ctaTitle: a.cta[0], ctaText: a.cta[1], ctaButton: a.cta[2],
      body: a.body + (a.faq ? '<h2>Questions</h2>' + a.faq.map(q => `<h3>${esc(q[0])}</h3><p>${q[1]}</p>`).join('') : '') +
        '<nav class="related"><h2>Keep reading</h2><ul>' + rel.map(x => `<li><a href="${x.slug}.html">${esc(x.h1)}</a></li>`).join('') + '</ul></nav>',
    });
  });
}
function hub() {
  const groups = [];
  ARTICLES.forEach(a => { let g = groups.find(x => x[0] === a.kicker); if (!g) groups.push(g = [a.kicker, []]); g[1].push(a); });
  page({
    path: 'index.html',
    title: 'The Playbook: Casino Strategy, Card Counting and the Real Odds | Edge Up',
    desc: 'How to get an edge at the casino: card counting, blackjack basic strategy, the best and worst bets, side bets exposed, and the exact odds for every hand and bet.',
    h1: 'The Playbook',
    noCrumbs: true,
    body: `<p class="lede">Plain-English strategy for the casino, with real percentages. Learn the right play here, then practice it at the tables with free play money.</p>
${groups.map(g => `<h2>${esc(g[0])}</h2><div class="posts">${g[1].map(a => `<a href="${a.slug}.html"><b>${esc(a.h1)}</b><span>${esc(a.desc)}</span></a>`).join('')}</div>`).join('\n')}
<h2 id="reference">Odds tables</h2>
<p class="small">Every number is calculated, not copied: exact odds for blackjack and the table games, and simulation for poker.</p>
<div class="hub">
<a href="side-bets/index.html"><b>Side bets, exposed</b><span>Lucky Ladies, 21+3, the Fire Bet, Dragon Bonus and more, ranked by what they really cost.</span></a>
<a href="blackjack/index.html"><b>Blackjack, every hand</b><span>Basic strategy chart with a page for all 330 hand and upcard combinations.</span></a>
<a href="craps/index.html"><b>Craps bets</b><span>All ${CRAPS.length} bets ranked from best to worst.</span></a>
<a href="roulette/index.html"><b>Roulette bets</b><span>Every bet, its payout, and why the wheel matters more.</span></a>
<a href="threecard/index.html"><b>Three Card Poker</b><span>Hand odds, the Q-6-4 play-or-fold line, and every Pair Plus pay table.</span></a>
<a href="videopoker/index.html"><b>Video poker</b><span>Jacks or Better pay tables, the strategy list, and every hold worked out exactly.</span></a>
<a href="baccarat/index.html"><b>Baccarat</b><span>Exact 8-deck odds for Banker, Player and Tie, plus the third-card rules chart.</span></a>
<a href="holdem/index.html"><b>Hold'em starting hands</b><span>All 169 starting hands with their odds.</span></a>
</div>`,
  });
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'learn.css'), path.join(OUT, 'learn.css'));
hub();
articlePages();
const EXTRA = require('./tables-extra.js')({ page, esc, pctS });
require('./vp-pages.js')({ page, esc, pctS });
console.log('Three Card:', JSON.stringify(EXTRA.tc), 'Baccarat:', JSON.stringify(EXTRA.bac));
HANDS.forEach(h => UPS.forEach(u => bjPage(h, u)));
bjIndex();
crapsPages();
rlPages();
holdemPages();
sideBetPages();
page(require('./privacy.js')());
const sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [SITE + '/'].concat(urls).map(u => `  <url><loc>${u}</loc></url>`).join('\n') + '\n</urlset>\n';
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sm);
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Wrote ${urls.length} pages to playbook/ and sitemap.xml (${SITE}).`);
