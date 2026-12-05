/*
 * Side bet exposés. Every edge here was computed exactly for the stated pay table and deck count
 * (blackjack: 6 decks; baccarat: 8 decks; craps: exact dice math), not copied from a chart.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$;

  var MAIN = {
    blackjack: [0.005, 'Main bet, basic strategy'],
    craps: [0.0141, 'Pass line'],
    baccarat: [0.0106, 'Banker'],
    threecard: [0.0337, 'Ante, best play'],
  };
  var GAME_NAME = { blackjack: 'Blackjack', craps: 'Craps', baccarat: 'Baccarat', threecard: 'Three Card Poker' };

  var BETS = [
    { game: 'blackjack', name: 'Insurance', edge: 0.0740, hit: 0.3087,
      pays: [['Dealer has blackjack', '2 to 1']],
      lure: 'The dealer offers it when they show an Ace, and the name makes it sound like protection for your hand.',
      truth: 'It\'s a separate bet that the dealer has a ten underneath. That happens about 30.9% of the time, and at 2 to 1 you need 33.3% just to break even.' },
    { game: 'blackjack', name: '21+3', edge: 0.0324, hit: 0.0968,
      pays: [['Flush, straight, three of a kind, straight flush or suited trips', '9 to 1']],
      alt: ['Bigger pay table: suited trips 100, straight flush 40, trips 30, straight 10, flush 5', 0.0462],
      lure: 'Your two cards plus the dealer\'s up card make a three-card poker hand, and it pays about 1 hand in 10.',
      truth: 'The flat 9 to 1 version costs 3.24%, several times the main bet. The version with the big 100 to 1 headline looks better but costs more: 4.62%.' },
    { game: 'blackjack', name: 'Perfect Pairs', edge: 0.0611, hit: 0.0740,
      pays: [['Perfect pair (same suit)', '25 to 1'], ['Colored pair (same color)', '12 to 1'], ['Mixed pair', '6 to 1']],
      lure: 'Pairs feel common, and 25 to 1 is a big number.',
      truth: 'Your first two cards pair only 7.4% of the time. A perfect pair from a 6-deck shoe is 1 in 62.' },
    { game: 'blackjack', name: 'Lucky Ladies', edge: 0.2471, hit: 0.1059,
      pays: [['Queen of hearts pair, dealer has blackjack', '1000 to 1'], ['Queen of hearts pair', '125 to 1'], ['Matched 20 (same rank and suit)', '19 to 1'], ['Suited 20', '9 to 1'], ['Any 20', '4 to 1']],
      lure: 'A 1000 to 1 jackpot, and it pays on any 20, which you see all the time.',
      truth: 'The jackpot hits about once every 68,700 hands. Most wins are the 4 to 1 "any 20", which pays far less than it should. The casino keeps nearly a quarter of every bet.' },
    { game: 'craps', name: 'Fire Bet', edge: 0.2076, hit: 0.0106,
      pays: [['4 different points made', '24 to 1'], ['5 different points made', '249 to 1'], ['All 6 points made', '999 to 1']],
      lure: 'A cheap bet with a 999 to 1 payout that everyone at the table cheers for.',
      truth: 'The shooter has to make 4 different points before rolling a 7, which happens about once every 94 shooters. All six is 1 in 6,156. Over time you lose about $1 of every $5 you put on it.' },
    { game: 'baccarat', name: 'Tie', edge: 0.1436, hit: 0.0952,
      pays: [['Player and Banker tie', '8 to 1']],
      lure: 'It\'s printed right in the middle of the layout and pays 8 to 1.',
      truth: 'A tie happens 9.5% of the time. A fair payout would be about 9.5 to 1, so 8 to 1 gives the casino 14.36%, more than ten times the Banker bet.' },
    { game: 'baccarat', name: 'Dragon Bonus (Player side)', edge: 0.0265, hit: 0.2899,
      pays: [['Natural win', '1 to 1'], ['Win by 9', '30 to 1'], ['Win by 8', '10 to 1'], ['Win by 7', '6 to 1'], ['Win by 6', '4 to 1'], ['Win by 5', '2 to 1'], ['Win by 4', '1 to 1'], ['Natural tie', 'Push']],
      lure: 'Pays up to 30 to 1 when your side wins big.',
      truth: 'On the Player side it\'s one of the more reasonable side bets at 2.65%, though still more than twice the Banker bet.' },
    { game: 'baccarat', name: 'Dragon Bonus (Banker side)', edge: 0.0937, hit: 0.2828,
      pays: [['Same pay table as the Player side', '']],
      lure: 'Banker is the best main bet, so the Banker side of the Dragon Bonus must be too.',
      truth: 'The opposite. Banker\'s edge comes from the drawing rules, which make Banker win more often but by smaller margins. This bet pays on big margins, so the Banker side costs 9.37%.' },
    { game: 'baccarat', name: 'Dragon 7', edge: 0.0761, hit: 0.0225,
      pays: [['Banker wins with a three-card 7', '40 to 1']],
      lure: 'Found at EZ Baccarat tables, which skip the commission and seem friendlier.',
      truth: 'It hits 2.25% of the time and costs 7.61%. The no-commission Banker bet itself is fine at 1.02%.' },
    { game: 'baccarat', name: 'Panda 8', edge: 0.1019, hit: 0.0345,
      pays: [['Player wins with a three-card 8', '25 to 1']],
      lure: 'The Dragon 7\'s partner on EZ Baccarat tables.',
      truth: 'It hits 3.45% of the time and costs 10.19%, about ten times the main bets.' },
    { game: 'threecard', name: 'Pair Plus', edge: 0.0232, hit: 0.2561,
      pays: [['Straight flush', '40 to 1'], ['Three of a kind', '30 to 1'], ['Straight', '6 to 1'], ['Flush', '4 to 1'], ['Pair', '1 to 1']],
      alt: ['Same table but flush pays 3 to 1', 0.0728],
      lure: 'It pays on your own hand, no matter what the dealer has.',
      truth: 'The exception that proves the rule: with this pay table it costs less than the ante. But many casinos quietly pay 3 to 1 on a flush, which more than triples the edge to 7.28%. Read the felt.' },
  ];

  // Blackjack's main-bet edge follows the table rules you've chosen.
  function refreshMain() { try { MAIN.blackjack[0] = -new BJ.Engine(Object.assign({ h17: true, das: true, surrender: false, decks: 6 }, C.load('bjrules', {}))).gameEV(); } catch (e) { /* keep default */ } }
  function pct(x) { return (x * 100).toFixed(2) + '%'; }
  function verdict(b) {
    var m = MAIN[b.game][0];
    if (b.edge <= m) return ['ok', 'Cheaper than the main bet'];
    if (b.edge < 0.05) return ['warn', (b.edge / m).toFixed(1) + '× the main bet'];
    return ['bad', Math.round(b.edge / m) + '× the main bet'];
  }
  function card(b) {
    var m = MAIN[b.game], v = verdict(b), max = Math.max(b.edge, m[0], b.alt ? b.alt[1] : 0);
    var bar = function (label, e, cls) { return '<div class="sb-row"><span class="sb-lab">' + label + '</span><span class="sb-track"><span class="sb-fill ' + cls + '" style="width:' + Math.max(1.5, e / max * 100) + '%"></span></span><span class="sb-val">' + pct(e) + '</span></div>'; };
    return '<article class="sb-card">' +
      '<header><h3>' + b.name + '</h3><span class="sb-tag ' + v[0] + '">' + v[1] + '</span></header>' +
      '<div class="sb-big"><b>' + pct(b.edge) + '</b><span>house edge<br>pays ' + C.pct(b.hit, 1) + ' of the time</span></div>' +
      bar(m[1], m[0], 'main') + bar('This bet', b.edge, v[0]) + (b.alt ? bar('Other pay table', b.alt[1], 'bad') : '') +
      '<p><b>Why it\'s tempting.</b> ' + b.lure + '</p><p><b>The math.</b> ' + b.truth + '</p>' +
      '<details><summary>Pay table</summary><table class="stat-table">' + b.pays.map(function (p) { return '<tr><td>' + p[0] + '</td><td>' + p[1] + '</td></tr>'; }).join('') + '</table>' +
      (b.alt ? '<p class="legend">' + b.alt[0] + ': ' + pct(b.alt[1]) + '.</p>' : '') + '</details></article>';
  }
  function html(only) {
    var games = only ? [only] : ['blackjack', 'craps', 'baccarat', 'threecard'];
    var h = '<h2>' + (only ? GAME_NAME[only] + ' side bets' : 'Side bets: the real odds') + '</h2>' +
      '<p>Side bets are where casinos make their easiest money: big payouts printed on the felt, small chances of hitting them. Here\'s each one next to the main bet at the same table. The house edge is the share of every bet the casino keeps over time.</p>';
    games.forEach(function (g) {
      if (!only) h += '<h3 class="sb-game">' + GAME_NAME[g] + '</h3>';
      h += '<div class="sb-list">' + BETS.filter(function (b) { return b.game === g; }).map(card).join('') + '</div>';
    });
    h += '<p class="legend">Edges computed exactly for the pay tables shown: blackjack from a 6-deck shoe, baccarat from 8 decks, craps from exact dice odds. Pay tables vary by casino, so check the felt before you bet.</p>' +
      (only ? '<p><button class="link" id="sbAll">See every side bet</button></p>' : '');
    return h;
  }
  function open(only) {
    refreshMain();
    C.openModal(html(only));
    var a = $('sbAll'); if (a) a.onclick = function () { open(); };
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-sidebets]');
    if (b) open(b.dataset.sidebets || null);
  });
  root.SideBets = { open: open, BETS: BETS, MAIN: MAIN };
})(this);
