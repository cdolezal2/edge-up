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
const L = require('./lesson.js');
const LASTMOD_FILE = path.join(__dirname, 'lastmod.json');
const LASTMOD = fs.existsSync(LASTMOD_FILE) ? JSON.parse(fs.readFileSync(LASTMOD_FILE, 'utf8')) : {};
const NEXT_LASTMOD = {};
const TODAY = process.env.BUILD_DATE || new Date().toISOString().slice(0, 10);

// ---------- page template ----------
function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
function textOnly(s) { return String(s).replace(/<[^>]+>/g, ''); }
const OG_BY_DIR = { blackjack: 'blackjack', craps: 'craps', roulette: 'roulette', holdem: 'holdem', 'side-bets': 'sidebets', threecard: 'threecard', baccarat: 'baccarat', videopoker: 'videopoker' };
const OG_BY_KICKER = { "Texas Hold'em": 'holdem', 'Video poker': 'videopoker', 'Start here': 'site', 'Card counting': 'counting', 'Best bets': 'playbook', Blackjack: 'blackjack', 'Side bets': 'sidebets', Craps: 'craps', Baccarat: 'baccarat', 'Three Card Poker': 'threecard', Roulette: 'roulette' };
function ogKey(o) { const dir = o.path.split('/')[0]; return OG_BY_DIR[dir] || OG_BY_KICKER[o.kicker] || 'playbook'; }
const SEARCH = [];
function page(o) {
  const url = (SITE + '/playbook/' + o.path).replace(/index\.html$/, '');
  urls.push(url);
  if (o.path !== 'index.html') {
    const ans = (o.body.match(/<div class="answer"><b>Short answer<\/b>([\s\S]*?)<\/div>/) || [])[1];
    const qs = (o.body.match(/<summary>[^<]*<\/summary>/g) || []).map(x => textOnly(x)).join(' ');
    const hs = (o.body.match(/<h2>[^<]*<\/h2>/g) || []).map(x => textOnly(x)).filter(x => !/^(Questions|Keep reading)$/.test(x)).join(' ');
    SEARCH.push(Object.assign({ u: o.path.replace(/index\.html$/, ''), t: textOnly(o.h1), k: o.kicker || (o.crumbs && o.crumbs.length ? o.crumbs[o.crumbs.length - 1][0] : ''), d: o.desc },
      ans ? { a: textOnly(ans) } : {}, qs ? { q: qs } : {}, hs ? { h: hs } : {}));
  }
  const depth = o.path.split('/').length - 1;
  const up = '../'.repeat(depth);
  const crumbs = [['Playbook', up + 'index.html']].concat(o.crumbs || []);
  // Breadcrumbs for search results. FAQ markup is gone: Google stopped showing FAQ results in 2026.
  const trail = crumbs.map(c => [c[0], new URL(c[1], url.endsWith('/') ? url : url.replace(/[^/]*$/, '')).href.replace(/index\.html$/, '')]);
  const ld = [{ '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: trail.concat(o.noCrumbs ? [] : [[textOnly(o.crumbName || o.h1), url]]).map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c[0], item: c[1] })) }];
  if (o.article) ld.push({ '@context': 'https://schema.org', '@type': 'Article', headline: textOnly(o.h1), description: o.desc, image: `${SITE}/img/og/${ogKey(o)}.jpg`, author: { '@type': 'Organization', name: 'Edge Up', url: SITE + '/' }, publisher: { '@type': 'Organization', name: 'Edge Up', logo: { '@type': 'ImageObject', url: SITE + '/img/icons/icon-512.png' } }, datePublished: o.date, dateModified: '__MODIFIED__', mainEntityOfPage: url });
  const faq = ld.map(x => '<script type="application/ld+json">' + JSON.stringify(x) + '</script>').join('\n') + '\n';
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
${faq}
</head>
<body>
<header class="site"><a class="brand" href="${up}../index.html#lobby"><img class="brand-mark" src="${up}../icon.svg" alt="" width="26" height="26">Edge Up</a><nav class="site-nav"><a href="${up}index.html">Playbook</a><a href="${up}index.html#reference">Odds tables</a><a href="${up}../index.html#feedback">Feedback</a><a class="play" href="${up}../index.html${o.app || '#lobby'}">Play free</a></nav></header>
<main${o.article ? ' class="prose"' : ''}>
${o.noCrumbs ? '' : `<nav class="crumbs">${crumbs.map(c => `<a href="${c[1]}">${esc(c[0])}</a>`).join(' <span>/</span> ')}</nav>`}
${o.kicker ? `<p class="post-kicker">${esc(o.kicker)}</p>` : ''}${o.hideH1 ? '' : `<h1>${o.h1}</h1>`}${o.article ? `<p class="updated">Updated __MONTH__${o.minutes ? ` · ${o.minutes} minute read` : ''}</p>` : ''}
${o.body}
<aside class="cta"><div><b>${o.ctaTitle || 'Practice it with live odds'}</b><p>${o.ctaText || 'Play with free play money. Turn the coach on to see the odds and the best move as you play.'}</p></div><a class="play big" href="${o.ctaHref || up + '../index.html' + (o.app || '#lobby')}">${o.ctaButton || 'Open the table'}</a></aside>
</main>
<footer class="site"><p><a href="${up}index.html">The Playbook</a> · <a href="${up}../index.html#lobby">Play free</a> · <a href="${up}../index.html#feedback">Send feedback</a> · <a href="${up}privacy.html">Privacy</a></p><p>Questions, ideas or something wrong? Email <a href="mailto:feedback@edge-up.com">feedback@edge-up.com</a>.</p><p>Edge Up is for learning and entertainment. No real money is used or won. If gambling stops being fun, call 1-800-GAMBLER.</p><p>© ${new Date().getFullYear()} Edge Up. All rights reserved.</p></footer>
<!-- Cloudflare Web Analytics --><script type='module' src='https://static.cloudflareinsights.com/beacon.min.js' data-cf-beacon='{"token": "bebd609c9a054d3ebefaa47c9a593c19"}'></script><!-- End Cloudflare Web Analytics -->
</body>
</html>
`;
  // One URL form everywhere: links to a folder's index.html become the folder itself, matching the canonical and sitemap.
  let out = html.replace(/href="((?:\.\.\/)*(?:[\w-]+\/)*)index\.html(#[^"]*)?"/g, (m, dir, h) => `href="${dir || './'}${h || ''}"`);
  if (/class="quiz"/.test(out)) out = out.replace('</main>', '</main>\n' + L.QUIZ_JS);
  // The modified date only moves when the page's content changes.
  const hash = require('crypto').createHash('sha1').update(out.replace(/© \d{4}/, '')).digest('hex').slice(0, 16);
  const prev = LASTMOD[url], date = prev && prev[0] === hash ? prev[1] : TODAY;
  NEXT_LASTMOD[url] = [hash, date];
  const month = new Date(date + 'T12:00:00Z').toLocaleString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  out = out.replace(/__MODIFIED__/g, date).replace(/__MONTH__/g, month);
  const file = path.join(OUT, o.path);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, out);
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
<div class="vcard">${L.wplRows(ctx.analysis.moves.filter(m => m.id !== 'surrender').map(m => ({ name: m.label + (m.id === 'split' ? ' <small>each</small>' : m.id === 'double' ? ' <small>2× bet</small>' : ''), best: m.id === best.id, w: m.win, p: m.push, l: m.lose })))}${ctx.analysis.moves.some(m => m.id === 'surrender') ? `<p class="small">Surrender${best.id === 'surrender' ? ' (best)' : ''}: give up and get half your bet back.</p>` : ''}</div>
${L.wplKey(`With ${upWord(up)} showing, the dealer busts ${pctS(dealerBust)} of the time`)}
${L.rule(Explain.rule(ctx))}
${hand.kind === 'pair' && Explain.splitMath(ctx) ? `<h2>Two bets or one</h2><p>${Explain.splitMath(ctx)}</p>\n` : ''}${extras(ctx)}${ruleNote}
<h2>${hand.name} against other upcards</h2><div class="ups">${others}</div>
<p><a href="index.html">See the full basic strategy chart</a></p>`,
    ctaTitle: 'Practice this hand',
    ctaText: `The table deals you ${handText} against ${upWord(up)} again and again, with the live odds on every button.`,
    ctaButton: 'Practice this hand',
    ctaHref: `${'../../index.html'}?spot=${hand.kind === 'pair' ? 'pair-' + (hand.p === 1 ? 'a' : hand.p) : hand.slug}-vs-${upSlug(up)}#blackjack`,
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
    title: 'Blackjack Strategy Chart: Printable Basic Strategy for 6 Decks | Edge Up',
    desc: `The complete blackjack basic strategy chart for 6 decks, dealer hits soft 17. Printable, and every cell links to the exact odds behind the move. House edge ${(edge * 100).toFixed(2)}%.`,
    h1: 'Blackjack strategy chart',
    crumbName: 'Blackjack',
    app: '#blackjack',
    body: `${L.answer(`Find your hand on the left and the dealer's up card across the top. Follow the letter. Played perfectly, this chart cuts the house edge to ${(edge * 100).toFixed(2)}%.`)}
<p class="small">Rules: ${RULES_TEXT}. Tap any cell for the exact odds of every move. <button class="print-btn" type="button" onclick="window.print()">Print this chart</button></p>
<p class="legend chart-key"><span class="key-c H">H</span> Hit <span class="key-c S">S</span> Stand <span class="key-c D">D</span> Double, or hit if you can't <span class="key-c Ds">Ds</span> Double, or stand if you can't <span class="key-c P">P</span> Split</p>
${table('Hard totals', 'hard')}${table('Soft totals', 'soft')}${table('Pairs', 'pair')}
${L.rule('Stand on 12 to 16 against 2 to 6 (hit 12 against 2 and 3), hit them against 7 to Ace. Always split Aces and 8s.')}
<div class="no-print"><h2>Learn it one piece at a time</h2>
<ul><li><a href="../should-you-hit-or-stand-on-16.html">Should you hit or stand on 16?</a></li><li><a href="../blackjack-basic-strategy.html">Blackjack basic strategy, explained</a></li><li><a href="../blackjack-insurance.html">Should you take insurance?</a></li></ul></div>`,
    ctaTitle: 'Practice the chart', ctaText: 'Play with the coach on: every button shows its chance to win and the chart\'s move is marked Best.',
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
// A fixed random stream per hand, so simulated odds are the same on every build.
function seeded(key) { let a = 0; for (const ch of key) a = (a * 31 + ch.charCodeAt(0)) >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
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
    const rnd = seeded(code), e1 = Poker.equity([c1, c2], [], 1, 20000, rnd).equity, e5 = Poker.equity([c1, c2], [], 5, 8000, rnd).equity;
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
// One page with the house edge of every bet in the casino, for people (and other sites) to look up and link to.
function houseEdgePage(EXTRA) {
  const VD = require('./vp-data.json'), bj = -new BJ.Engine(US).gameEV();
  const g = (game, href, rows) => ({ game, href, rows });
  const groups = [
    g('Blackjack', 'blackjack/', [['Main bet, basic strategy', bj, 'blackjack/'], ['Insurance', SB.BETS.find(b => b.name === 'Insurance').edge, 'blackjack-insurance.html']]),
    g('Craps', 'craps/', CRAPS.map(c => [c.name, c.edge, 'craps/' + c.slug + '.html'])),
    g('Baccarat', 'baccarat/', [['Banker', EXTRA.bac.bankEdge, 'baccarat/banker.html'], ['Player', EXTRA.bac.playEdge, 'baccarat/player.html'], ['Tie (8 to 1)', EXTRA.bac.tie8, 'baccarat/tie.html']]),
    g('Roulette', 'roulette/', [['Any bet, single zero', 1 / 37, 'american-vs-european-roulette.html'], ['Any bet, double zero', 2 / 38, 'american-vs-european-roulette.html'], ['Five-number bet (0, 00, 1, 2, 3)', 0.0789, 'roulette/'], ['Any bet, triple zero', 3 / 39, 'american-vs-european-roulette.html']]),
    g('Three Card Poker', 'threecard/', [['Ante, queen-6-4 strategy', EXTRA.tc.anteEdge, 'three-card-poker-strategy.html'], ['Pair Plus, full pay (40-30-6-4-1)', EXTRA.tc.ppEdge, 'is-pair-plus-a-good-bet.html'], ['Pair Plus, flush pays 3 to 1', 0.0728, 'is-pair-plus-a-good-bet.html']]),
    g('Video poker (Jacks or Better, perfect play, 5 coins)', 'videopoker/', ['9/6', '8/5', '7/5', '6/5'].map(t => [t + ' machine', 1 - VD.ret[t + '|5'], 'videopoker/pay-tables.html'])),
    g('Side bets', 'side-bets/', SB.BETS.filter(b => b.name !== 'Insurance' && !(b.game === 'baccarat' && b.name === 'Tie')).map(b => [b.name + ' (' + SB_GAME[b.game][0] + ')', b.edge, 'side-bets/' + sbSlug(b) + '.html'])),
  ];
  const all = [].concat(...groups.map(x => x.rows.map(r => r.concat([x.game])))).sort((a, b) => a[1] - b[1]);
  const pcE = e => e === 0 ? '0%' : (e * 100).toFixed(2) + '%';
  const tone = e => e <= 0.0125 ? 'good' : e >= 0.05 ? 'bad' : '';
  const row = r => `<tr><td><a href="${r[2]}">${esc(r[0])}</a></td><td class="${tone(r[1])}">${pcE(r[1])}</td><td>$${(r[1] * 100).toFixed(2)}</td></tr>`;
  const worst = all[all.length - 1];
  page({
    path: 'house-edge-of-every-casino-bet.html',
    title: 'House Edge of Every Casino Bet: The Complete Table | Edge Up',
    desc: `The house edge of ${all.length} casino bets in one table: blackjack, craps, baccarat, roulette, Three Card Poker, video poker and every common side bet. Calculated exactly, not copied.`,
    h1: 'The house edge of every casino bet',
    kicker: 'Best bets', crumbs: [], article: true, date: '2026-12-10', app: '#lobby',
    body: L.answer(`The house edge is the share of each bet the casino keeps over time. It runs from 0% (the craps odds bet) to ${(worst[1] * 100).toFixed(0)}% for ${esc(worst[0])}. Here are ${all.length} bets, each worked out exactly from the game's rules.`) +
      '<h2>The 10 cheapest bets</h2>' + L.bars(all.slice(0, 10).map(r => ({ name: `<a href="${r[2]}">${esc(r[0])}</a>`, sub: r[3], value: r[1], text: pcE(r[1]), cls: 'g' })), 'House edge', 0.05) +
      '<h2>The 10 most expensive</h2>' + L.bars(all.slice(-10).reverse().map(r => ({ name: `<a href="${r[2]}">${esc(r[0])}</a>`, sub: r[3], value: r[1], text: pcE(r[1]), cls: 'r' })), 'House edge') +
      groups.map(x => `<h2><a href="${x.href}">${esc(x.game)}</a></h2><table class="odds"><thead><tr><th>Bet</th><th>House edge</th><th>Lost per $100 bet</th></tr></thead><tbody>${x.rows.slice().sort((a, b) => a[1] - b[1]).map(row).join('')}</tbody></table>`).join('') +
      require('./crosslinks.js').LINKS['house-edge-of-every-casino-bet'].reduce((h, [sl, q]) => h + `<li><a href="${sl}.html">${q}</a></li>`, '<h2>Next questions</h2><ul class="nextq">') + '</ul>' +
      `<h2>How these are calculated</h2><p>Blackjack is exact for ${RULES_TEXT}. Craps, roulette, Three Card Poker and the side bets are exact from the payouts and the number of ways each result can happen. Baccarat is exact over every possible 8-deck deal. Video poker is exact over all 2,598,960 deals with perfect strategy. Texas Hold'em isn't listed: you play other players, and the casino takes a rake from each pot instead.</p>` +
      L.rule('Pick the bet before the game. The same table can have a 1% bet and a 25% bet.') +
      L.faqs([['What is the lowest house edge in a casino?', 'The craps odds bet, at 0%. You can only make it behind a pass, don\'t pass, come or don\'t come bet.'], ['What is the house edge in blackjack?', `About ${(bj * 100).toFixed(2)}% with perfect basic strategy, 6 decks, 3:2 blackjack and the dealer hitting soft 17. Guessing instead of following the chart costs 2% or more.`]]) +
      '<p class="small">Free to link to or cite. Please link back to this page.</p>',
    ctaTitle: 'Play the cheap bets', ctaText: 'Every table in Edge Up shows its house edge, and the coach tells you when a bet costs more than it should.', ctaButton: 'Open the casino',
  });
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
let ARTICLES = [];
// Everything the guides need, computed from the engines and simulations.
function makeArticles(EXTRA) {
  const comb = (n, k) => { let r = 1; for (let i = 0; i < k; i++) r = r * (n - i) / (i + 1); return r; };
  // Hold'em: the same seeded simulation as the starting-hand pages, so the numbers match.
  const RC = '23456789TJQKA';
  const cardsOf = code => { const hi = RC.indexOf(code[0]), lo = RC.indexOf(code[1]); return [hi * 4, lo * 4 + (code[2] === 's' ? 0 : 1)]; };
  const eq = {};
  ['AA', 'KK', 'QQ', 'AKs', 'AQo', 'JTs', '77', 'A5s', 'K9o', '72o'].forEach(code => {
    const c = cardsOf(code), rnd = seeded(code);
    eq[code] = { e1: Poker.equity(c, [], 1, 20000, rnd).equity, e5: Poker.equity(c, [], 5, 8000, rnd).equity, tier: Poker.startingTier(c) };
  });
  const share = { early: 0, middle: 0, late: 0 };
  let grid = '<table class="chart he"><thead><tr><th></th>' + RC.split('').reverse().map(r => `<th>${r}</th>`).join('') + '</tr></thead><tbody>';
  for (let i = 12; i >= 0; i--) {
    grid += `<tr><th>${RC[i]}</th>`;
    for (let j = 12; j >= 0; j--) {
      const pair = i === j, suited = j < i, hi = Math.max(i, j), lo = Math.min(i, j);
      const code = RC[hi] + RC[lo] + (pair ? '' : suited ? 's' : 'o'), c = cardsOf(code), t = Poker.startingTier(c), w = pair ? 6 : suited ? 4 : 12;
      if (t <= 2) share.early += w; if (t <= 3) share.middle += w; if (t <= 4) share.late += w;
      grid += `<td class="t${t}"><a href="holdem/${code.toLowerCase()}.html">${code}</a></td>`;
    }
    grid += '</tr>';
  }
  grid += '</tbody></table>';
  Object.keys(share).forEach(k => { share[k] /= 1326; });
  // Video poker: exact holds from the engine.
  const VPE = require('../js/vp-engine.js'), VD = require('./vp-data.json');
  const c = (r, su) => (RC.indexOf(r)) * 4 + su;
  const an = h => VPE.analyze(h, '9/6', 5);
  const kk = an([c('K', 0), c('K', 1), c('Q', 0), c('J', 0), c('T', 0)]);
  const vp = {
    tables: [['9/6', '9/6 Jacks or Better', 'Full pay'], ['8/5', '8/5 Jacks or Better', 'Common on the Strip'], ['7/5', '7/5 Jacks or Better', 'Short pay'], ['6/5', '6/5 Jacks or Better', 'Bars and airports']].map(t => ({ name: t[1], note: t[2], ret: VD.ret[t[0] + '|5'] })),
    ret96: VD.ret['9/6|5'], ret96short: VD.ret['9/6|1'],
    kkRoyal: kk[0].ev, kkPair: kk.find(x => /^Pair of Kings$/.test(x.label)).ev,
    lowPair: (a => [a[0], a.find(x => / with K$/.test(x.label)), a.find(x => /K-Q/.test(x.label)), a.find(x => /\(King\)/.test(x.label)), a.find(x => /^Nothing|Draw five|draw five/i.test(x.label) || x.mask === 0)].filter(Boolean))(an([c('7', 0), c('7', 1), c('K', 2), c('Q', 3), c('2', 1)])),
    lowStraight: an([c('4', 0), c('4', 1), c('5', 2), c('6', 3), c('7', 0)]),
    lowFlush: an([c('7', 0), c('7', 2), c('T', 2), c('5', 2), c('3', 2)]),
    lowRoyal: an([c('7', 0), c('7', 1), c('K', 3), c('Q', 3), c('J', 3)]),
    akq: an([c('A', 0), c('K', 1), c('Q', 2), c('5', 3), c('2', 0)]),
  };
  // Three Card Poker: exact hand counts out of 22,100 deals.
  const TC = { sf: 48, trips: 52, st: 720, fl: 1096, pr: 3744, total: 22100 };
  const ppEdge = p => -((p[0] * TC.sf + p[1] * TC.trips + p[2] * TC.st + p[3] * TC.fl + p[4] * TC.pr) - (TC.total - TC.sf - TC.trips - TC.st - TC.fl - TC.pr)) / TC.total;
  const tc = {
    anteEdge: EXTRA.tc.anteEdge, eor: EXTRA.tc.eor,
    hands: [['Straight flush', TC.sf], ['Three of a kind', TC.trips], ['Straight', TC.st], ['Flush', TC.fl], ['Pair', TC.pr], ['High card', TC.total - TC.sf - TC.trips - TC.st - TC.fl - TC.pr]].map(h => [h[0], h[1] / TC.total]),
    pp: [['40-30-6-4-1', 'Full pay', [40, 30, 6, 4, 1]], ['35-33-6-4-1', 'Bigger trips, smaller straight flush', [35, 33, 6, 4, 1]], ['40-25-6-4-1', 'Trips pay only 25 to 1', [40, 25, 6, 4, 1]], ['40-30-5-4-1', 'Straight pays only 5 to 1', [40, 30, 5, 4, 1]], ['40-30-6-3-1', 'Flush pays only 3 to 1', [40, 30, 6, 3, 1]]].map(x => [x[0], ppEdge(x[2]), x[1]]),
  };
  const sims = require('./sims.js');
  const base = { bjEdge: -new BJ.Engine(US).gameEV(), SB, SB_GAME, sbSlug, IDX: COUNT_IDX, L };
  const fresh = require('./articles-new.js')(Object.assign({}, base, {
    bjMoves: (cards, up, rules) => bjAnalyze({ cards }, up, rules || US).analysis.moves,
    SUR: Object.assign({}, US, { surrender: true }),
    bust: up => new BJ.Engine(US).dealerOutcomes(up)[5],
    holdem: { eq, share, grid }, comb, vp, tc,
    roulette: sims.roulette(), bacSim: sims.baccarat(),
    bac: { B: EXTRA.bac.B, P: EXTRA.bac.P, tie8: EXTRA.bac.tie8 },
  }));
  const batch2 = require('./articles-batch2.js')(Object.assign({}, base, { S: require('./sims2.js').all(), bj65: -new BJ.Engine(Object.assign({}, US, { bjPays: 1.2 })).gameEV() }));
  const batch3 = require('./articles-batch3.js')(Object.assign({}, base, { T: require('./sims3.js').all() }));
  const batch4 = require('./articles-batch4.js')(Object.assign({}, base, { F: require('./sims4.js').all() }));
  const batch5 = require('./articles-batch5.js')(Object.assign({}, base, { V: require('./sims5.js').all(), tc }));
  const batch6 = require('./articles-batch6.js')(base);
  const batch7 = require('./articles-batch7.js')(Object.assign({}, base, { X: require('./sims6.js').all(base.bjEdge, -new BJ.Engine(Object.assign({}, US, { bjPays: 1.2 })).gameEV()) }));
  const parts = require('./articles-lesson.js')(base);
  const old = require('./articles.js')(base).map(a => {
    const x = parts[a.slug]; if (!x) return a;
    let body = a.body;
    if (x.answer) body = body.replace(/^<p class="lede">[\s\S]*?<\/p>\n?/, '');
    (x.drop || []).forEach(re => { body = body.replace(re, x.dropTo || ''); });
    return Object.assign({}, a, x, { body });
  });
  return require('./crosslinks.js').apply(old.concat(fresh, batch2, batch3, batch4, batch5, batch6, batch7));
}
const HUB_BY_KICKER = { Blackjack: ['Blackjack', 'blackjack/index.html'], Craps: ['Craps', 'craps/index.html'], Roulette: ['Roulette', 'roulette/index.html'], Baccarat: ['Baccarat', 'baccarat/index.html'], 'Three Card Poker': ['Three Card Poker', 'threecard/index.html'], 'Video poker': ['Video poker', 'videopoker/index.html'], "Texas Hold'em": ["Texas Hold'em", 'holdem/index.html'], 'Side bets': ['Side bets', 'side-bets/index.html'] };
function articlePages() {
  ARTICLES.forEach(a => {
    // Lesson layout: short answer, a picture, numbered steps, the details, the rule, a quick check, questions.
    const body = (a.answer ? L.answer(a.answer) : '') + (a.top || '') + (a.steps ? L.steps(a.steps) : '') + a.body +
      (a.rule ? L.rule(a.rule) : '') + (a.quiz ? L.quiz(a.quiz[0], a.quiz[1], a.quiz[2]) : '') + (a.faq ? L.faqs(a.faq) : '') + (a.after || '');
    const words = textOnly(body).split(/\s+/).length;
    const rel = (a.related || []).map(sl => ARTICLES.find(x => x.slug === sl)).filter(Boolean)
      .concat(ARTICLES.filter(x => x !== a && x.kicker === a.kicker), ARTICLES.filter(x => x !== a && x.kicker !== a.kicker))
      .filter((x, i, arr) => x !== a && arr.indexOf(x) === i).slice(0, 4);
    page({
      path: a.slug + '.html', title: a.title + ' | Edge Up', desc: a.desc, h1: a.h1, kicker: a.kicker, minutes: Math.max(2, Math.round(words / 220)),
      article: true, date: a.date, app: a.app, crumbs: a.crumbs || (HUB_BY_KICKER[a.kicker] ? [HUB_BY_KICKER[a.kicker]] : []), crumbName: a.crumbName,
      ctaTitle: a.cta[0], ctaText: a.cta[1], ctaButton: a.cta[2], ctaHref: a.ctaHref ? '../index.html' + a.ctaHref : undefined,
      body: body + '<nav class="related"><h2>Keep reading</h2><ul>' + rel.map(x => `<li><a href="${x.slug}.html">${esc(x.h1)}</a></li>`).join('') + '</ul></nav>',
    });
  });
}
function hub() {
  page({
    path: 'index.html',
    title: 'The Playbook: Casino Strategy, Card Counting and the Real Odds | Edge Up',
    desc: 'How to get an edge at the casino: card counting, blackjack basic strategy, the best and worst bets, side bets exposed, and the exact odds for every hand and bet.',
    h1: 'The Playbook', hideH1: true,
    noCrumbs: true,
    body: require('./hub.js').body(ARTICLES, esc, textOnly),
  });
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
fs.copyFileSync(path.join(__dirname, 'learn.css'), path.join(OUT, 'learn.css'));
const EXTRA = require('./tables-extra.js')({ page, esc, pctS });
require('./vp-pages.js')({ page, esc, pctS });
ARTICLES = makeArticles(EXTRA);
houseEdgePage(EXTRA);
hub();
articlePages();
console.log('Three Card:', JSON.stringify(EXTRA.tc), 'Baccarat:', JSON.stringify(EXTRA.bac));
HANDS.forEach(h => UPS.forEach(u => bjPage(h, u)));
bjIndex();
crapsPages();
rlPages();
holdemPages();
sideBetPages();
page(require('./privacy.js')());
const sm = '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n' +
  [SITE + '/'].concat(urls).map(u => `  <url><loc>${u}</loc>${NEXT_LASTMOD[u] ? `<lastmod>${NEXT_LASTMOD[u][1]}</lastmod>` : ''}</url>`).join('\n') + '\n</urlset>\n';
fs.writeFileSync(LASTMOD_FILE, JSON.stringify(NEXT_LASTMOD, null, 0).replace(/\],"/g, '],\n"') + '\n');
fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sm);
fs.writeFileSync(path.join(OUT, 'search.json'), JSON.stringify(SEARCH));
// llms.txt: a plain-text map of the site for AI assistants (llmstxt.org), rebuilt with the Playbook.
{
  const T = require('./hub.js').TOPICS, line = (u, t, d) => `- [${t}](${u})${d ? ': ' + d : ''}`;
  const desc = a => textOnly(a.answer || a.desc).replace(/\s+/g, ' ').trim();
  const known = new Set(T.map(t => t[0]));
  const parts = [
    '# Edge Up',
    '',
    '> Free casino strategy trainer with play money only. Blackjack, card counting, Texas Hold\'em, video poker, craps, roulette, baccarat and Three Card Poker, with a coach that shows the odds of every move. The Playbook explains the right play for every situation. Every number is calculated (exact odds, or simulation for poker and betting systems), not copied.',
    '',
    `Blackjack numbers assume ${RULES_TEXT}. No real money is used or won.`,
    '',
    '## Play',
    line(SITE + '/', 'Edge Up casino (free, play money)', 'all seven games with the coach, the card counting trainer and practice for your mistakes'),
  ];
  T.concat([['', '', 'More', null]]).forEach(t => {
    const list = ARTICLES.filter(a => t[0] ? a.kicker === t[0] : !known.has(a.kicker));
    if (!list.length && !t[3]) return;
    parts.push('', '## ' + (t[0] || 'More'));
    list.forEach(a => parts.push(line(`${SITE}/playbook/${a.slug}.html`, textOnly(a.h1), desc(a))));
    if (t[3]) parts.push(line(`${SITE}/playbook/${t[3][0].replace(/index\.html$/, '')}`, t[3][1], t[3][2]));
  });
  parts.push('', '## Optional', line(`${SITE}/playbook/`, 'The Playbook', 'every guide and odds table, with search'), line(`${SITE}/sitemap.xml`, 'Sitemap', 'all ' + (urls.length + 1) + ' pages, including a page for every blackjack hand against every dealer card'));
  fs.writeFileSync(path.join(ROOT, 'llms.txt'), parts.join('\n') + '\n');
}
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n`);
console.log(`Wrote ${urls.length} pages to playbook/ and sitemap.xml (${SITE}).`);
