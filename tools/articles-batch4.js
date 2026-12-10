/*
 * Fourth batch: 6 Card Bonus, pocket aces against a crowd, aces vs kings, flopping a set, flush draws,
 * baccarat odds per session, max coins in video poker, what 6:5 costs per hour, players per table, and the
 * bad third-base player. Every number comes from tools/sims4.js through ctx.F.
 */
'use strict';
module.exports = function (ctx) {
  const L = ctx.L, F = ctx.F, D = '2026-12-10', out = [];
  const p1 = x => (x * 100).toFixed(1) + '%', p2 = x => (x * 100).toFixed(2) + '%', p3 = x => (x * 100).toFixed(3) + '%';
  const oneIn = x => '1 in ' + Math.round(1 / x).toLocaleString('en-US');
  const n0 = x => Math.round(x).toLocaleString('en-US');
  const money = x => '$' + x.toFixed(2);

  // =====================================================================
  // Three Card Poker: 6 Card Bonus
  // =====================================================================
  {
    const S = F.six, t1 = S.tables[0], t2 = S.tables[1], order = [9, 8, 7, 6, 5, 4, 3];
    out.push({
      slug: 'six-card-bonus-odds', kicker: 'Three Card Poker', app: '#threecard',
      title: '6 Card Bonus Odds in Three Card Poker: Every Hand and the Real House Edge',
      desc: `The 6 Card Bonus pays on three of a kind or better in your 3 cards plus the dealer's 3, which happens ${p1(t1.hit)} of the time. With the common 1000-200-100-20-15-10-7 table the house edge is ${p2(t1.edge)}. Exact odds for every hand.`,
      h1: 'What are the odds on the 6 Card Bonus?',
      cta: ['Play Three Card Poker', 'Practice the main game and see what each side bet really costs before you make it.', 'Play Three Card Poker'],
      related: ['is-pair-plus-a-good-bet', 'three-card-poker-strategy', 'three-card-poker-dealer-qualify'],
      answer: `The 6 Card Bonus makes the best 5-card hand from your 3 cards and the dealer's 3. It pays on <strong>three of a kind or better</strong>, which happens only <strong>${p1(t1.hit)}</strong> of the time, about 1 hand in ${Math.round(1 / t1.hit)}. On the common <strong>1000-200-100-20-15-10-7</strong> pay table the house edge is <strong>${p2(t1.edge)}</strong>. If three of a kind pays 5 instead of 7, it's <strong>${p2(t2.edge)}</strong>.`,
      top: L.bars(order.map(i => ({ name: S.names[i], sub: 'pays ' + t1.pay[i] + ' to 1', value: S.p[i], text: oneIn(S.p[i]), cls: 'g' })), 'Chance of each winning hand, best five of six cards. Everything else loses.', S.p[3]),
      steps: [
        ['It uses six cards', 'Your three and the dealer\'s three. The dealer\'s cards count even if they don\'t qualify.'],
        ['It pays on three of a kind or better', `Pairs and two pair lose, and they make up most hands. You win ${p1(t1.hit)} of the time.`],
        ['Check the trips payout', 'The big payouts barely matter: a royal comes 1 in 108,000. The 7 to 1 or 5 to 1 on three of a kind decides most of the edge.'],
      ],
      body: `<h2>Every hand, exactly</h2>
<table class="odds"><thead><tr><th>Best 5 of 6 cards</th><th>Ways</th><th>Chance</th><th>Pays</th></tr></thead><tbody>
${[9, 8, 7, 6, 5, 4, 3, 2, 1, 0].map(i => `<tr><td>${S.names[i]}</td><td>${n0(S.cnt[i])}</td><td>${S.p[i] < 0.001 ? oneIn(S.p[i]) : p2(S.p[i])}</td><td>${t1.pay[i] ? t1.pay[i] + ' to 1' : 'Loses'}</td></tr>`).join('')}
</tbody></table>
<p class="small">Every one of the ${n0(S.total)} ways to deal six cards from one deck, counted. Pays shown for the 1000-200-100-20-15-10-7 table.</p>
<h2>House edge by pay table</h2>
<table class="odds"><thead><tr><th>Royal-SF-quads-FH-flush-straight-trips</th><th>House edge</th></tr></thead><tbody>
<tr><td>${t1.name}</td><td>${p2(t1.edge)}</td></tr>
<tr><td>${t2.name}</td><td>${p2(t2.edge)}</td></tr>
</tbody></table>
<p>Either way it's one of the most expensive bets at the table. The Ante and Play cost about 3.4% of your Ante, and Pair Plus usually 2.3% to 7%.</p>
<h2>Why the big payouts don't help</h2>
<p>A royal flush pays 1000 to 1, but it comes ${oneIn(S.p[9])}. Its share of the bet's return is under 1 cent per dollar. Most of what you get back comes from three of a kind, straights and flushes.</p>`,
      rule: 'Skip the 6 Card Bonus. At 8.6% or more, it costs more than twice the main game.',
      quiz: ['What decides most of the 6 Card Bonus edge?', [['The three-of-a-kind payout', 'Right. Trips come about 1 time in 28, so 7 to 1 vs 5 to 1 swings the edge by about 7 points.'], ['The royal flush payout', 'A royal comes about 1 in 108,000, so its payout barely moves the edge.'], ['Whether the dealer qualifies', 'The 6 Card Bonus pays on the cards alone. The dealer doesn\'t need to qualify.']], 0],
      faq: [
        ['What is the house edge on the 6 Card Bonus?', `${p2(t1.edge)} on the 1000-200-100-20-15-10-7 pay table, ${p2(t2.edge)} if three of a kind pays 5 to 1.`],
        ['How often does the 6 Card Bonus win?', `${p1(t1.hit)} of the time: three of a kind or better in the best 5 of 6 cards.`],
        ['Does the dealer need to qualify for the 6 Card Bonus?', 'No. It pays on the six cards whatever happens in the main game.'],
      ],
    });
  }

  // =====================================================================
  // Hold'em: pocket aces against 1 to 8 players
  // =====================================================================
  {
    const M = F.mw, aa = M[0], at = n => aa.by.find(x => x.n === n);
    out.push({
      slug: 'pocket-aces-odds-against-multiple-players', kicker: "Texas Hold'em", app: '#holdem',
      title: 'How Often Do Pocket Aces Win Against 1 to 8 Players?',
      desc: `Pocket aces win ${p1(at(1).win)} of the time against one random hand, but only ${p1(at(4).win)} against four and ${p1(at(8).win)} against eight. The same table for kings, queens, ace-king, 7s and 7-2.`,
      h1: 'How often do pocket aces win against several players?',
      cta: ['Play Hold\'em', 'The coach shows your chance to win against the number of players still in the hand.', 'Play Hold\'em'],
      related: ['holdem-starting-hands-by-position', 'aces-vs-kings-odds', 'texas-holdem-strategy-for-beginners'],
      answer: `Against <strong>one</strong> random hand, pocket aces win <strong>${p1(at(1).win)}</strong>. Against <strong>three</strong> it's ${p1(at(3).win)}, and against <strong>eight</strong> (a full table, everyone to the river) only <strong>${p1(at(8).win)}</strong>. Aces are still the favorite against any number of players, just not against all of them together.`,
      top: L.cols(aa.by.map(x => ({ label: x.n + (x.n === 1 ? ' opp' : ''), value: x.win, text: Math.round(x.win * 100) + '%', cls: x.win >= 0.5 ? 'g' : 'y' })), 'Pocket aces: chance to win outright, by number of opponents who see all five cards'),
      steps: [
        ['Each opponent is a separate chance to beat you', 'Any one random hand beats aces about 15% of the time. With more players, one of them often gets there.'],
        ['But each one is a bigger underdog', `Against 8 players, each opponent wins only about ${p1((1 - at(8).win) / 8)} on average. Aces still win more than any other hand.`],
        ['That\'s why you raise', 'Raising before the flop cuts the field down. Aces win far more often against one or two players than against seven.'],
      ],
      body: `<h2>Every number of players</h2>
<div class="tablewrap"><table class="odds gain"><thead><tr><th>Hand</th>${[1, 2, 3, 4, 5, 6, 7, 8].map(n => `<th>${n}</th>`).join('')}</tr></thead><tbody>
${M.map(h => `<tr><td title="${h.name}">${{ 'Pocket Aces': 'AA', 'Pocket Kings': 'KK', 'Pocket Queens': 'QQ', 'Ace-King suited': 'AKs', 'Ace-King offsuit': 'AKo', 'Pocket 7s': '77', 'Seven-deuce offsuit': '72o' }[h.name]}</td>${h.by.map(x => `<td>${Math.round(x.win * 100)}%</td>`).join('')}</tr>`).join('\n')}
</tbody></table></div>
<p class="small">AA = pocket aces, AKs = ace-king suited, AKo = offsuit, 72o = seven-deuce offsuit. Columns are the number of opponents. Chance to win outright (ties not counted) against that many random hands, all going to the river. Simulated with a fixed seed: 60,000 deals for 1 and 2 opponents, 30,000 for more, accurate to about half a percent.</p>
<h2>Equity, counting split pots</h2>
<p>Ties matter more for hands like ace-king, which often split with another ace. Counting a tie as part of a win, aces have ${p1(at(1).eq)} of the pot heads-up and ${p1(at(8).eq)} against eight.</p>
<h2>Aces vs a "good" hand</h2>
<p>These figures are against random cards. Against a strong hand like kings, aces win about 81%; see <a href="aces-vs-kings-odds.html">aces vs kings</a>. In real games, players who stay in tend to have better than random cards, so expect a bit less.</p>`,
      rule: 'Raise with aces to keep the field small. They win 85% heads-up but about 1 in 3 against eight players.',
      quiz: ['Against how many random opponents do pocket aces stop being more likely to win than not?', [['About 5', `Right. Against 4 they win ${p1(at(4).win)}; against 5, ${p1(at(5).win)}.`], ['About 2', `Against 2 opponents aces still win ${p1(at(2).win)}.`], ['They\'re always over 50%', `Against 8 opponents they win only ${p1(at(8).win)}.`]], 0],
      faq: [
        ['What percentage of the time do pocket aces win?', `${p1(at(1).win)} against one random hand, ${p1(at(2).win)} against two, ${p1(at(8).win)} against eight, all the way to the river.`],
        ['How often do pocket aces lose?', `Against one random hand, about ${p1(1 - at(1).win - at(1).tie)} of the time.`],
        ['How often are you dealt pocket aces?', '1 in 221 hands.'],
      ],
    });
  }

  // =====================================================================
  // Hold'em: aces vs kings
  // =====================================================================
  {
    const A = F.akk, A2 = F.akk2, cats = [['Three of a kind (a king on the board)', 3], ['Full house', 6], ['Flush', 5], ['Four of a kind', 7], ['Straight', 4], ['Straight flush', 8]];
    out.push({
      slug: 'aces-vs-kings-odds', kicker: "Texas Hold'em", app: '#holdem',
      title: 'Aces vs Kings: How Often Kings Win (and How)',
      desc: `Pocket aces beat pocket kings ${p1(A.a)} of the time all-in before the flop; kings win ${p1(A.b)}. Exact over all 1,712,304 boards, with how kings get there: mostly a king on the board.`,
      h1: 'How often do kings beat aces?',
      cta: ['Play Hold\'em', 'See your chance to win at every street, worked out for the cards on the board.', 'Play Hold\'em'],
      related: ['pocket-aces-odds-against-multiple-players', 'odds-of-flopping-a-set', 'poker-pot-odds-and-outs'],
      answer: `All-in before the flop, <strong>aces win ${p1(A.a)}</strong>, <strong>kings win ${p1(A.b)}</strong>, and they tie ${p1(A.tie)}. That's with no suits shared. If the kings share both suits with the aces, kings win slightly less, ${p1(A2.b)}. Most of the time kings win, it's because a <strong>king hits the board</strong>.`,
      top: L.wplRows([{ name: 'Aces (A♠A♥) vs Kings (K♦K♣)', best: false, w: A.a, p: A.tie, l: A.b }]) + `<p class="small"><span class="key w"></span>Aces win <span class="key p"></span>Tie <span class="key l"></span>Kings win. Exact, every one of the 1,712,304 possible boards.</p>`,
      steps: [
        ['Kings need help', 'Aces are ahead before the flop. Kings must improve: a king on the board, a straight, or a flush the aces don\'t share.'],
        ['A king on the board does most of the work', `Kings win with three of a kind (or a full house, quads) about ${p1(A.how[3] + A.how[6] + A.how[7])} of the time.`],
        ['Flushes and straights do the rest', `Flushes add ${p1(A.how[5])} and straights ${p1(A.how[4])}. The aces can block some of these with their own suits.`],
      ],
      body: `<h2>How kings win</h2>
<table class="odds"><thead><tr><th>Kings' final hand</th><th>Share of all boards</th></tr></thead><tbody>
${cats.map(([n, i]) => `<tr><td>${n}</td><td>${p2(A.how[i])}</td></tr>`).join('')}
<tr><td><b>Total</b></td><td><b>${p2(A.b)}</b></td></tr>
</tbody></table>
<p class="small">A♠A♥ against K♦K♣, exact over every board.</p>
<h2>Suits matter a little</h2>
<table class="odds"><thead><tr><th>Matchup</th><th>Aces win</th><th>Kings win</th><th>Tie</th></tr></thead><tbody>
<tr><td>No suits shared (A♠A♥ v K♦K♣)</td><td>${p2(A.a)}</td><td>${p2(A.b)}</td><td>${p2(A.tie)}</td></tr>
<tr><td>Both suits shared (A♠A♥ v K♠K♥)</td><td>${p2(A2.a)}</td><td>${p2(A2.b)}</td><td>${p2(A2.tie)}</td></tr>
</tbody></table>
<p>When the suits are shared, any flush the kings make, the aces make bigger, so kings lose their flush chances.</p>
<h2>How often it happens</h2>
<p>At a full table with kings, the chance someone else has aces is about 1 in 26. If you have kings and an opponent goes all-in, it's often right to call anyway: most of the time they have something worse.</p>`,
      rule: 'Aces beat kings about 4 times in 5. Kings mostly win by catching a king.',
      quiz: ['Kings vs aces all-in before the flop. About how often do kings win?', [['About 1 in 5', `Right: ${p1(A.b)} with no suits shared.`], ['About 1 in 3', 'That\'s closer to a pair against two overcards. Kings are a bigger underdog to aces.'], ['About 1 in 10', `It's better than that for kings: ${p1(A.b)}.`]], 0],
      faq: [
        ['What are the odds of kings beating aces?', `${p1(A.b)} all-in before the flop with no suits shared, ${p1(A2.b)} if they share both suits.`],
        ['How often do aces beat kings?', `${p1(A.a)} of the time, with ${p1(A.tie)} ties.`],
      ],
    });
  }

  // =====================================================================
  // Hold'em: flopping a set
  // =====================================================================
  {
    const S = F.sets;
    out.push({
      slug: 'odds-of-flopping-a-set', kicker: "Texas Hold'em", app: '#holdem',
      title: 'Odds of Flopping a Set: 11.8%, Set Over Set, and How Often It Holds Up',
      desc: `A pocket pair flops a set or better ${p1(S.flop)} of the time, about 1 in ${S.oneIn.toFixed(1)}. Set over set happens ${oneIn(S.bothExact)} when two pairs see a flop, and a flopped set wins ${p1(S.vsRandom.win)} against one random hand.`,
      h1: 'What are the odds of flopping a set?',
      cta: ['Play Hold\'em', 'Play pocket pairs and see how often the set comes and how often it holds.', 'Play Hold\'em'],
      related: ['poker-pot-odds-and-outs', 'aces-vs-kings-odds', 'holdem-starting-hands-by-position'],
      answer: `With a pocket pair you <strong>flop a set (or quads) ${p1(S.flop)}</strong> of the time, about <strong>1 in ${S.oneIn.toFixed(1)}</strong>. By the river it's ${p1(S.byRiver)}. Once you flop it, a set wins <strong>${p1(S.vsRandom.win)}</strong> against one random hand.`,
      top: L.bars([{ name: 'Set or better on the flop', value: S.flop, text: p1(S.flop), cls: 'g' }, { name: 'Set or better by the river', value: S.byRiver, text: p1(S.byRiver), cls: 'g' }, { name: 'Set over set, two pairs both flop one', value: S.bothExact, text: p2(S.bothExact), cls: 'y' }], 'With a pocket pair, exact', 0.25),
      steps: [
        ['Two cards left of your rank', 'You hold two of the four. The flop needs one of the other two among its three cards: 1 − (48/50 × 47/49 × 46/48) = 11.8%.'],
        ['Set mining', `To call a raise just to hit a set, you need to win enough when you hit to pay for the ${Math.round(S.oneIn - 1)} times you miss. A common rule: the money you can win should be at least 15 to 20 times the call.`],
        ['A set is nearly always ahead', `Against one random hand, a flopped set wins ${p1(S.vsRandom.win)}; against two, ${p1(S.vsTwo.win)}. It loses mainly to a higher set, a straight or a flush.`],
      ],
      body: `<h2>Set over set</h2>
<p>If you and an opponent both hold different pocket pairs and see the flop, you both flop a set ${p2(S.bothExact)} of the time, ${oneIn(S.bothExact)}. It's rare, but it's the costliest spot in Hold'em: the lower set almost always loses a big pot.</p>
<h2>How often you have a pocket pair</h2>
<p>You're dealt a pocket pair 1 time in 17 (5.9%). So you flop a set about once every ${Math.round(17 * S.oneIn)} hands, which is once every few hours at a live table.</p>
<h2>Holding up</h2>
<p class="small">Set figures are for 7♠7♥ on a 7-K-2 rainbow flop against random hands, simulated with a fixed seed (200,000 deals heads-up, 100,000 three-way). Wet boards with flush or straight draws are less safe.</p>`,
      rule: 'You flop a set about 1 time in 8.5. Call to set-mine only when you can win 15 to 20 times your call.',
      quiz: ['You call with 5-5. How often will you flop a set or better?', [['About 1 in 8.5', `Right: ${p1(S.flop)}.`], ['About 1 in 4', 'Too high. Even by the river it\'s only 19%. On the flop it\'s 11.8%.'], ['About 1 in 20', 'Better than that: 11.8%.']], 0],
      faq: [
        ['What are the odds of flopping a set?', `${p1(S.flop)} with any pocket pair, about 1 in ${S.oneIn.toFixed(1)}.`],
        ['What are the odds of set over set?', `${p2(S.bothExact)} when two players with different pocket pairs see a flop, ${oneIn(S.bothExact)}.`],
        ['How often does a set win?', `A flopped set wins ${p1(S.vsRandom.win)} against one random hand to the river.`],
      ],
    });
  }

  // =====================================================================
  // Hold'em: flush draw odds
  // =====================================================================
  {
    const Fd = F.flush;
    out.push({
      slug: 'flush-draw-odds', kicker: "Texas Hold'em", app: '#holdem',
      title: 'Flush Draw Odds: Turn, River, and How Often Suited Cards Make a Flush',
      desc: `A flush draw on the flop hits by the river ${p1(Fd.either)} of the time, ${p1(Fd.turn)} on the turn alone. Suited cards make a flush by the river only ${p1(Fd.suitedFlush)} of the time. Plus straight draws and combo draws.`,
      h1: 'What are the odds of hitting a flush draw?',
      cta: ['Play Hold\'em', 'The coach counts your outs on every draw and tells you whether the pot pays for a call.', 'Play Hold\'em'],
      related: ['poker-pot-odds-and-outs', 'odds-of-flopping-a-set', 'texas-holdem-strategy-for-beginners'],
      answer: `With a flush draw after the flop (9 outs), you hit <strong>${p1(Fd.turn)} on the turn</strong> and <strong>${p1(Fd.either)} by the river</strong> if you see both cards. With one card to come, it's ${p1(Fd.river)}. Suited hole cards end up as a flush only <strong>${p1(Fd.suitedFlush)}</strong> of the time.`,
      top: L.bars([
        { name: 'Flush draw, turn and river', sub: '9 outs', value: Fd.either, text: p1(Fd.either), cls: 'g' },
        { name: 'Flush draw, one card', sub: '9 outs', value: Fd.turn, text: p1(Fd.turn), cls: 'y' },
        { name: 'Open-ended straight draw, turn and river', sub: '8 outs', value: Fd.oesd, text: p1(Fd.oesd), cls: 'g' },
        { name: 'Gutshot straight draw, turn and river', sub: '4 outs', value: Fd.gut, text: p1(Fd.gut), cls: 'y' },
        { name: 'Flush and straight draw, turn and river', sub: '15 outs', value: Fd.combo, text: p1(Fd.combo), cls: 'g' },
      ], 'Chance of making your hand, exact'),
      steps: [
        ['Count the outs', '13 cards of a suit, you can see 4 of them (2 in your hand, 2 on the board). That leaves 9.'],
        ['One card at a time', `On the turn, 9 of the 47 unseen cards hit: ${p1(Fd.turn)}. If you miss, 9 of 46 on the river.`],
        ['Compare to the pot', 'With one card to come, you need the pot to pay about 4 to 1 to call. Only count "by the river" odds if you\'re all-in or sure to see both cards.'],
      ],
      body: `<h2>How often suited cards get there</h2>
<table class="odds"><thead><tr><th>With two suited hole cards</th><th>Chance</th></tr></thead><tbody>
<tr><td>Flop a flush draw (two of your suit)</td><td>${p1(Fd.drawFlop)}</td></tr>
<tr><td>Flop a made flush</td><td>${p2(Fd.flushFlop)}</td></tr>
<tr><td>Make a flush by the river</td><td>${p1(Fd.suitedFlush)}</td></tr>
</tbody></table>
<p>Being suited adds only a few percent to a hand's chance of winning. Suited cards are good, but don't play a weak hand just because it's suited.</p>
<h2>The rule of 4 and 2</h2>
<p>A quick way to estimate: outs × 4 for two cards to come, outs × 2 for one. For 9 outs: about 36% and 18%. The exact figures are ${p1(Fd.either)} and ${p1(Fd.turn)}.</p>
<h2>When a flush isn't enough</h2>
<p>If the board pairs, your flush can lose to a full house. If you hold a low flush draw, a higher flush can beat you. Discount a few outs in those spots.</p>`,
      rule: 'A flush draw hits about 1 time in 5 per card, 35% with two cards to come.',
      quiz: ['You have a flush draw on the turn. What\'s the chance the river completes it?', [['About 20%', `Right: 9 of 46 cards, ${p1(Fd.river)}.`], ['About 35%', 'That\'s the chance with two cards to come. With one card, it\'s about 20%.'], ['About 50%', 'Much lower: 9 out of 46.']], 0],
      faq: [
        ['What are the odds of hitting a flush draw?', `${p1(Fd.turn)} on the next card, ${p1(Fd.either)} with both the turn and river to come.`],
        ['How often do suited cards make a flush?', `${p1(Fd.suitedFlush)} of the time by the river.`],
        ['What are the odds of hitting an open-ended straight draw?', `${p1(Fd.oesd)} with two cards to come, ${p1(8 / 47)} on the next card.`],
      ],
    });
  }

  // =====================================================================
  // Baccarat: odds per hand and per session
  // =====================================================================
  {
    const B = F.bac, r = id => B.res.find(x => x.id === id);
    out.push({
      slug: 'baccarat-odds-of-winning', kicker: 'Baccarat', app: '#baccarat',
      title: 'Baccarat Odds of Winning: Per Hand, Per Session, and Your Chance to Walk Away Ahead',
      desc: `Banker wins ${p2(B.B)} of hands, Player ${p2(B.P)}, Tie ${p2(B.T)}. After an hour of $10 Banker bets, you're ahead ${p1(r('banker').ahead[1])} of the time. Exact odds per hand and per session.`,
      h1: 'What are the odds of winning at baccarat?',
      cta: ['Play baccarat', 'Deal a full shoe and see the commission and your result after every hand.', 'Play baccarat'],
      related: ['baccarat-strategy', 'baccarat-commission-explained', 'baccarat-patterns-and-streaks'],
      answer: `Each hand: <strong>Banker wins ${p2(B.B)}</strong>, <strong>Player ${p2(B.P)}</strong>, <strong>Tie ${p2(B.T)}</strong>. Banker is the best bet even after the 5% commission (1.06% house edge). Over an hour of $10 Banker bets, you're ahead <strong>${p1(r('banker').ahead[1])}</strong> of the time; after 4 hours, ${p1(r('banker').ahead[4])}.`,
      top: L.bars(B.res.map(x => ({ name: x.name, sub: p2(-x.ev) + ' house edge', value: x.ahead[1], text: p1(x.ahead[1]), cls: x.id === 'tie' ? 'r' : 'g' })), 'Chance of being ahead after 1 hour (70 hands, $10 bets, $200 to start). Exact.'),
      steps: [
        ['Banker wins slightly more', 'The drawing rules favor the Banker hand. Ignoring ties, Banker wins ' + p1(B.bankerNoTie) + ' of decided hands.'],
        ['The commission evens it out, almost', 'Banker wins pay 0.95 to 1. That leaves a 1.06% house edge, still lower than Player\'s 1.24%.'],
        ['Ties push your Banker and Player bets', 'When the hand ties, Banker and Player bets come back. Only a Tie bet wins.'],
      ],
      body: `<h2>Per session</h2>
<table class="odds"><thead><tr><th>Bet</th><th>Ahead after 1 hour</th><th>After 2 hours</th><th>After 4 hours</th><th>Average cost per hour at $25</th></tr></thead><tbody>
${B.res.map(x => `<tr><td>${x.name}</td><td>${p1(x.ahead[1])}</td><td>${p1(x.ahead[2])}</td><td>${p1(x.ahead[4])}</td><td>${money(x.perHour25)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Exact, round by round, starting with $200 and betting $10 a hand; a session that runs out of money counts as behind. 70 hands an hour.</p>
<h2>Streaks</h2>
<table class="odds"><thead><tr><th>In a row (ties skipped)</th><th>Banker</th><th>Player</th></tr></thead><tbody>
${B.streak.map(x => `<tr><td>${x.n}</td><td>${oneIn(x.banker)}</td><td>${oneIn(x.player)}</td></tr>`).join('')}
</tbody></table>
<p>Streaks come and go, but no pattern changes the next hand. See <a href="baccarat-patterns-and-streaks.html">baccarat patterns</a>.</p>
<h2>The Tie bet</h2>
<p>Tie pays 8 to 1 but wins only ${p2(B.T)} of the time, a ${p2(-r('tie').ev)} house edge. It's ahead after an hour more often than you'd guess, because one win covers eight losses, but it costs more than ten times as much as Banker over time.</p>`,
      rule: 'Bet Banker. It wins 45.9% of hands and costs 1.06%, the lowest edge on the baccarat table.',
      quiz: ['Why is Banker better than Player even after the 5% commission?', [['Banker wins enough more hands to cover it', 'Right. 45.86% vs 44.62% outweighs the 5% cut, leaving 1.06% vs 1.24%.'], ['The casino pays Banker more', 'Banker actually pays less: 0.95 to 1.'], ['Banker wins ties', 'Ties push both Banker and Player bets.']], 0],
      faq: [
        ['What are the odds of winning baccarat?', `Banker wins ${p2(B.B)} of hands, Player ${p2(B.P)}, and ${p2(B.T)} are ties (8 decks).`],
        ['What is the best bet in baccarat?', 'Banker: a 1.06% house edge after commission. Player is 1.24%; Tie is 14.36% at 8 to 1.'],
        ['What are the odds of Banker winning 5 times in a row?', `${oneIn(B.streak[1].banker)}, ignoring ties.`],
      ],
    });
  }

  // =====================================================================
  // Video poker: max coins
  // =====================================================================
  {
    const C = F.coin, nine = C[0];
    out.push({
      slug: 'video-poker-max-coins', kicker: 'Video poker', app: '#videopoker',
      title: 'Should You Always Play Max Coins in Video Poker? The Exact Cost of Short-Coining',
      desc: `Playing 1 coin instead of 5 drops 9/6 Jacks or Better from ${p2(nine.five)} to ${p2(nine.one)}, because the royal pays 250 instead of 800 per coin. Five nickels beat one quarter. The cost on every Jacks or Better pay table.`,
      h1: 'Should you always bet max coins in video poker?',
      cta: ['Play 9/6 Jacks or Better', 'Play 5 coins with the coach showing the best hold on every deal.', 'Play video poker'],
      related: ['how-often-does-a-royal-flush-hit', 'how-to-play-video-poker', 'video-poker-low-pair-or-high-cards'],
      answer: `<strong>Yes.</strong> On most machines a royal flush pays <strong>800 per coin with 5 coins</strong> but only 250 per coin with fewer. That drops 9/6 Jacks or Better from <strong>${p2(nine.five)}</strong> to <strong>${p2(nine.one)}</strong>. If 5 coins is too much, play a smaller denomination: <strong>5 nickels beat 1 quarter</strong>.`,
      top: L.bars(C.map(x => ({ name: x.t + ' Jacks or Better', sub: 'max coins ' + p2(x.five), value: x.five - x.one, text: '−' + (100 * (x.five - x.one)).toFixed(2) + ' pts', cls: 'r' })), 'What playing 1 coin costs you, in payback points'),
      steps: [
        ['The royal is the only payout that jumps', 'Every other hand pays the same per coin whether you bet 1 or 5. The royal pays 250 for 1 coin but 4,000 for 5.'],
        ['Royals are rare but big', 'A royal comes about once in 40,000 hands, but at 800 per coin it\'s about 2% of the machine\'s payback. At 250 it\'s under 1%.'],
        ['Same money, smaller coin', 'Instead of 1 quarter (25¢), play 5 nickels (25¢). Same bet, full royal payout.'],
      ],
      body: `<h2>Every Jacks or Better pay table</h2>
<table class="odds"><thead><tr><th>Pay table</th><th>Max coins</th><th>1 coin</th><th>Cost of short-coining</th></tr></thead><tbody>
${C.map(x => `<tr><td>${x.t}</td><td>${p2(x.five)}</td><td>${p2(x.one)}</td><td>${(100 * (x.five - x.one)).toFixed(2)} points</td></tr>`).join('')}
</tbody></table>
<p class="small">Exact, perfect strategy, payback as a share of money bet.</p>
<h2>What it costs per hour</h2>
<p>At 600 hands an hour and 25¢ a hand: 1 quarter at ${p2(nine.one)} loses about ${money(600 * 0.25 * (1 - nine.one))} an hour; 5 nickels at ${p2(nine.five)} lose about ${money(600 * 0.25 * (1 - nine.five))}. Same money in, less than a third of the cost.</p>
<h2>When it doesn't matter</h2>
<p>Some newer machines pay the royal bonus at any bet level, or pay a progressive jackpot. Check the pay table on the screen: if the royal column for 5 coins is exactly 5 times the 1-coin column, short-coining costs nothing.</p>`,
      rule: 'Always play max coins. If that\'s too much, drop to a smaller coin.',
      quiz: ['Which costs less: 1 quarter or 5 nickels, on 9/6 Jacks or Better?', [['5 nickels', 'Right. Same 25¢ a hand, but the full royal payout: 99.54% vs 98.37%.'], ['1 quarter', 'One coin misses the royal bonus, which costs over a point of payback.'], ['They\'re the same', 'Not quite: only max coins get 800 per coin for a royal.']], 0],
      faq: [
        ['Do you have to play max coins in video poker?', `No, but it costs you. 9/6 Jacks or Better pays back ${p2(nine.five)} at max coins and ${p2(nine.one)} at 1 coin.`],
        ['Why does max coins matter?', 'The royal flush pays 4,000 coins for 5 coins but only 250 for 1. Every other hand pays proportionally.'],
      ],
    });
  }

  // =====================================================================
  // Blackjack: 6:5 vs 3:2 per hour
  // =====================================================================
  {
    const X = F.sixFive, add = X.e65 - X.e32, bets = [10, 15, 25, 50, 100];
    out.push({
      slug: '6-to-5-vs-3-to-2-blackjack', kicker: 'Blackjack', app: '#blackjack',
      title: '6:5 vs 3:2 Blackjack: What 6:5 Costs Per Hour at Your Bet',
      desc: `6:5 blackjack raises the house edge from ${p2(X.e32)} to ${p2(X.e65)} in a 6-deck game. At $25 a hand that's about ${money(add * 25 * 70)} more an hour. The cost at every bet size, and why single-deck 6:5 is still worse than 6-deck 3:2.`,
      h1: 'How much does 6:5 blackjack cost you?',
      cta: ['Play 3:2 blackjack', 'Every table here pays 3:2, with the house edge for your rules shown in the lobby.', 'Play blackjack'],
      related: ['blackjack-odds-of-winning', 'hit-soft-17-vs-stand-on-soft-17', 'blackjack-basic-strategy'],
      answer: `A blackjack pays <strong>$15 on a $10 bet at 3:2</strong> but only <strong>$12 at 6:5</strong>. That raises the house edge from <strong>${p2(X.e32)}</strong> to <strong>${p2(X.e65)}</strong>, three times as much. At $25 a hand and 70 hands an hour, 6:5 costs you about <strong>${money(add * 25 * 70)} more every hour</strong>.`,
      top: L.bars(bets.map(b => ({ name: '$' + b + ' a hand', sub: money(X.e32 * b * 70) + ' at 3:2', value: X.e65 * b * 70, text: money(X.e65 * b * 70) + ' at 6:5', cls: 'r' })), 'Average loss per hour at 6:5, 70 hands an hour (6 decks, dealer hits soft 17)'),
      steps: [
        ['You get a blackjack about once every 21 hands', 'Each one pays $3 less per $10 bet at 6:5. That\'s about 14 cents a hand on average at $10.'],
        ['Nothing else changes', 'Same cards, same strategy, same dealer rules. Only the blackjack payout shrinks.'],
        ['It wipes out the good rules', 'Single deck and stand-on-17 games save you fractions of a percent. 6:5 costs you about 1.4%.'],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>Game</th><th>House edge</th></tr></thead><tbody>
<tr><td>6 decks, 3:2, dealer stands on soft 17</td><td>${p2(X.e32s17)}</td></tr>
<tr><td>6 decks, 3:2, dealer hits soft 17</td><td>${p2(X.e32)}</td></tr>
<tr><td>1 deck, 3:2, dealer hits soft 17</td><td>${p2(X.e32_1d)}</td></tr>
<tr><td>1 deck, 6:5, dealer hits soft 17</td><td>${p2(X.e65_1d)}</td></tr>
<tr><td>6 decks, 6:5, dealer stands on soft 17</td><td>${p2(X.e65s17)}</td></tr>
<tr><td>6 decks, 6:5, dealer hits soft 17</td><td>${p2(X.e65)}</td></tr>
<tr><td>Blackjack pays even money (1:1)</td><td>${p2(X.e11)}</td></tr>
</tbody></table>
<p class="small">Basic strategy, double after split, no surrender, exact.</p>
<p>Single-deck 6:5 is often advertised as a better game because it's single deck. It's still twice as expensive as a 6-deck 3:2 game.</p>
<h2>Per hour at each bet</h2>
<table class="odds"><thead><tr><th>Bet</th><th>3:2</th><th>6:5</th><th>Extra cost of 6:5</th></tr></thead><tbody>
${bets.map(b => `<tr><td>$${b}</td><td>${money(X.e32 * b * 70)}</td><td>${money(X.e65 * b * 70)}</td><td>${money(add * b * 70)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Average loss per hour at 70 hands an hour, 6 decks, dealer hits soft 17.</p>`,
      rule: 'Never play 6:5 blackjack. Walk to the 3:2 table, even at a higher minimum.',
      quiz: ['Which game costs less: single-deck 6:5 or 6-deck 3:2?', [['6-deck 3:2', `Right: ${p2(X.e32)} against ${p2(X.e65_1d)}.`], ['Single-deck 6:5', 'Single deck helps a little, but the 6:5 payout costs far more.'], ['They\'re the same', `Not close: ${p2(X.e32)} vs ${p2(X.e65_1d)}.`]], 0],
      faq: [
        ['How much worse is 6:5 blackjack?', `About ${p2(add)} worse: the house edge goes from ${p2(X.e32)} to ${p2(X.e65)} in a 6-deck game where the dealer hits soft 17.`],
        ['Is it worth playing 6:5 blackjack?', `Not if a 3:2 table is available. At $10 a hand, 6:5 costs about ${money(add * 10 * 70)} more an hour.`],
      ],
    });
  }

  // =====================================================================
  // Blackjack: number of players at the table
  // =====================================================================
  {
    const E = F.sixFive.e32, P = F.PACE;
    out.push({
      slug: 'does-the-number-of-players-matter-in-blackjack', kicker: 'Blackjack', app: '#blackjack',
      title: 'Does the Number of Players at a Blackjack Table Matter? Hands per Hour and Cost',
      desc: `More players don't change your odds on a hand, but they slow the game: about 209 hands an hour heads-up vs 52 at a full table. At $25 a hand that's about $${Math.round(E * 25 * P[0][1])} vs $${Math.round(E * 25 * P[6][1])} an hour in expected losses.`,
      h1: 'Does the number of players at a blackjack table matter?',
      cta: ['Play heads-up', 'Practice alone against the dealer, at your own pace.', 'Play blackjack'],
      related: ['bad-third-base-player-blackjack', 'how-long-will-your-money-last-at-the-casino', 'blackjack-odds-of-winning'],
      answer: `<strong>Not for your odds on each hand</strong>: the house edge is the same ${p2(E)} with 1 player or 7. What changes is <strong>how many hands you play</strong>: about 209 an hour alone with the dealer, about 52 at a full table. A full table costs you a quarter as much per hour.`,
      top: L.bars(P.map(([n, h]) => ({ name: n + (n === 1 ? ' player' : ' players'), sub: h + ' hands an hour', value: E * 25 * h, text: money(E * 25 * h) + '/hour', cls: n >= 5 ? 'g' : n >= 3 ? 'y' : 'r' })), 'Average loss per hour at $25 a hand, 6 decks, dealer hits soft 17'),
      steps: [
        ['Your odds don\'t change', 'Other players take cards you can\'t see, but they\'re just as likely to take good cards as bad ones. Over time it evens out.'],
        ['Your speed does', 'Every player adds decisions to each round. Fewer rounds an hour means less money exposed to the house edge.'],
        ['Pick based on what you want', 'Learning or stretching a bankroll: a busy table. Card counting: a quieter one, so you see more hands per shuffle and per hour.'],
      ],
      body: `<h2>Hands per hour and cost</h2>
<table class="odds"><thead><tr><th>Players</th><th>Hands an hour</th><th>Loss per hour at $10</th><th>At $25</th></tr></thead><tbody>
${P.map(([n, h]) => `<tr><td>${n}</td><td>${h}</td><td>${money(E * 10 * h)}</td><td>${money(E * 25 * h)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Hands per hour are the commonly used estimates for a hand-shuffled shoe game; real tables vary with the dealer and the players. House edge ${p2(E)}: 6 decks, 3:2, dealer hits soft 17, double after split.</p>
<h2>What about card counters?</h2>
<p>For a counter, more players means fewer hands per shoe and per hour, so fewer chances to bet big at a high count. Counters prefer quiet tables.</p>
<h2>Where you sit</h2>
<p>Your seat doesn't change your odds either, and neither does another player's bad play. See <a href="bad-third-base-player-blackjack.html">does a bad third-base player cost you</a>.</p>`,
      rule: 'Other players don\'t change your odds, only your pace. A full table costs you less per hour.',
      quiz: ['Does a full table change your chance of winning a hand?', [['No, only how many hands you play', 'Right. The edge per hand is the same; you just play fewer hands an hour.'], ['Yes, more players take the good cards', 'They\'re as likely to take bad cards as good ones.'], ['Yes, the dealer busts more', 'The dealer\'s hand doesn\'t depend on how many players there are.']], 0],
      faq: [
        ['Is it better to play blackjack alone?', 'Your odds per hand are the same. Alone you play about four times as many hands an hour, so you lose about four times as much per hour on average.'],
        ['How many hands of blackjack are played per hour?', 'About 209 alone with the dealer, 105 with 3 players, 70 with 5 and 52 with 7, as commonly estimated.'],
      ],
    });
  }

  // =====================================================================
  // Blackjack: the bad third-base player
  // =====================================================================
  {
    const T = F.tb, diff = T.bad.ev - T.good.ev, se = Math.sqrt(T.good.se ** 2 + T.bad.se ** 2);
    out.push({
      slug: 'bad-third-base-player-blackjack', kicker: 'Blackjack', app: '#blackjack',
      title: 'Does a Bad Third-Base Player Cost You Money at Blackjack? 10 Million Hands Simulated',
      desc: `No. We dealt ${n0(T.N / 1e6)} million rounds twice from the same shoes, once with a good player at third base and once with one who never hits 12 to 16. Your result changed by ${p3(Math.abs(diff))}, well inside the margin of error.`,
      h1: 'Does a bad third-base player hurt the rest of the table?',
      cta: ['Play blackjack', 'Practice basic strategy and let other people\'s plays be their business.', 'Play blackjack'],
      related: ['does-the-number-of-players-matter-in-blackjack', 'blackjack-basic-strategy', 'blackjack-losing-streaks'],
      answer: `<strong>No.</strong> In ${n0(T.N / 1e6)} million simulated rounds, your house edge was <strong>${p2(-T.good.ev)}</strong> with a perfect third-base player and <strong>${p2(-T.bad.ev)}</strong> with one who never hits a stiff hand, a difference of ${p3(Math.abs(diff))}. That's smaller than the simulation's margin of error (±${p2(2 * se)}). A bad player changes <em>which</em> cards you get, not whether they're good or bad.`,
      top: L.bars([{ name: 'Third base plays perfect basic strategy', value: -T.good.ev, text: p2(-T.good.ev), cls: 'g' }, { name: 'Third base never hits 12 to 16', value: -T.bad.ev, text: p2(-T.bad.ev), cls: 'g' }], `Your house edge at first base, ${n0(T.N / 1e6)} million rounds each, same shoes`),
      steps: [
        ['Sometimes their bad hit "takes the dealer\'s bust card"', 'Those are the hands everyone remembers. The player hits 13, takes a 10, and the dealer makes 20 instead of busting.'],
        ['Just as often it saves you', 'The card they take is as likely to be the one that would have made the dealer\'s hand. Nobody remembers those.'],
        ['The cards are random either way', 'From your seat, the next card is unknown whether third base takes it or not. On average, it comes out the same.'],
      ],
      body: `<h2>How we tested it</h2>
<p>We dealt from a 6-deck shoe, reshuffled at 75%, with two players: you at first base, playing basic strategy, and a third-base player. The dealer hits soft 17; blackjack pays 3:2; double after split is allowed.</p>
<table class="odds"><thead><tr><th>Third-base player</th><th>Your result per $1 bet</th><th>Margin (2 standard errors)</th></tr></thead><tbody>
<tr><td>Perfect basic strategy</td><td>${p3(T.good.ev)}</td><td>±${p3(2 * T.good.se)}</td></tr>
<tr><td>Never hits 12 to 16, never doubles or splits</td><td>${p3(T.bad.ev)}</td><td>±${p3(2 * T.bad.se)}</td></tr>
</tbody></table>
<p class="small">${n0(T.N)} rounds each, fixed seed, the same shuffles in both runs. Our exact figure for one player is ${p2(ctx.bjEdge)}, inside both margins.</p>
<h2>What a bad player does cost</h2>
<p>Themselves. Never hitting a stiff hand is one of the costliest habits at the table. The rest of the table loses nothing.</p>
<h2>Why it feels real</h2>
<p>A dealer who should have busted and didn't is memorable. A dealer who busts because someone took a "wrong" card is not. Memory keeps score unevenly.</p>`,
      rule: 'Other players\' choices don\'t change your odds. Play your own hand.',
      quiz: ['Third base hits 14 against a 6, takes a 5, and the dealer makes 21. Did that cost you?', [['Not on average', 'Right. That 5 was as likely to help the dealer as hurt them. Over many hands it evens out.'], ['Yes, the dealer would have busted', 'You can\'t know that: the next card was unknown either way.'], ['Yes, it always does', 'A 10-million-round test shows no difference.']], 0],
      faq: [
        ['Does a bad player at third base affect your odds?', `No. In ${n0(T.N / 1e6)} million simulated rounds, the difference was ${p3(Math.abs(diff))}, inside the margin of error.`],
        ['Why do people blame the third-base player?', 'Because the hands where their play hurt the table stand out, and the hands where it helped go unnoticed.'],
      ],
    });
  }

  return out.map(a => Object.assign({ date: D, body: '' }, a));
};
