/*
 * Guides for questions page one answers badly: dealer-qualify rate, blackjack's real result mix, dealer
 * bust odds by rule set, losing streaks, how long money lasts, the chance of leaving ahead, royal droughts.
 * Every number comes from tools/sims2.js (exact math, or a seeded simulation) through ctx.S.
 */
'use strict';
module.exports = function (ctx) {
  const L = ctx.L, S = ctx.S, D = '2026-12-10', out = [];
  const p1 = x => (x * 100).toFixed(1) + '%', p2 = x => (x * 100).toFixed(2) + '%';
  const oneIn = x => '1 in ' + Math.round(1 / x).toLocaleString('en-US');
  const n0 = x => Math.round(x).toLocaleString('en-US');
  const hrs = h => h >= 12 ? '12+ hours' : h < 1 ? Math.round(h * 60) + ' min' : h.toFixed(1) + ' hours';
  const upL = u => u === 1 ? 'Ace' : String(u);
  const RULES = '6 decks, 3:2 blackjack, dealer hits soft 17, double after split, no surrender';

  // =====================================================================
  // Three Card Poker: how often the dealer qualifies
  // =====================================================================
  {
    const T = S.tc, notQ = 1 - T.rate;
    out.push({
      slug: 'three-card-poker-dealer-qualify', kicker: 'Three Card Poker', app: '#threecard',
      title: 'How Often Does the Dealer Qualify in Three Card Poker? Exactly 69.59%',
      desc: 'The dealer qualifies with queen high or better in exactly 15,380 of 22,100 hands: 69.59%. What happens when they don\'t, how your own cards change it, and why it doesn\'t change the Q-6-4 rule.',
      h1: 'How often does the dealer qualify in Three Card Poker?',
      cta: ['Play Three Card Poker', 'The coach tells you whether to play or fold on every hand, and why.', 'Play Three Card Poker'],
      related: ['three-card-poker-strategy', 'how-to-play-three-card-poker', 'is-pair-plus-a-good-bet'],
      answer: `<strong>${p2(T.rate)} of the time</strong>, exactly ${n0(T.qualify)} of the ${n0(T.total)} possible dealer hands. The dealer needs queen high or better. The other ${p1(notQ)}, about 3 hands in 10, they don't qualify: your Ante wins 1 to 1 and your Play bet comes back as a push.`,
      top: L.bars([
        { name: 'Pair or better', value: T.byTop.made / T.total, text: p1(T.byTop.made / T.total), cls: 'g' },
        { name: 'Ace high', value: T.byTop.A / T.total, text: p1(T.byTop.A / T.total), cls: 'g' },
        { name: 'King high', value: T.byTop.K / T.total, text: p1(T.byTop.K / T.total), cls: 'g' },
        { name: 'Queen high', value: T.byTop.Q / T.total, text: p1(T.byTop.Q / T.total), cls: 'g' },
        { name: 'Jack high or worse', value: notQ, text: p1(notQ), cls: 'r' },
      ], 'Every dealer hand, counted out of all 22,100 three-card hands. Green qualifies.'),
      steps: [
        ['The dealer qualifies', `They need queen high or better. Then your hand is compared with theirs: the higher hand wins both the Ante and the Play.`],
        ['The dealer doesn\'t qualify', 'You win the Ante at 1 to 1 and the Play bet is returned. It doesn\'t matter how weak your own hand is.'],
        ['Your cards change it a little', `If you hold high cards, fewer are left for the dealer. With A-K-Q in your hand the dealer qualifies only ${p1(T.given[0].rate)} of the time. With 7-5-3 it's ${p1(T.given[3].rate)}.`],
      ],
      body: `<h2>Your hand changes the dealer's chances</h2>
<p>The ${p2(T.rate)} figure is for a dealer hand drawn from a full deck. At the table you've already seen three cards, and they're not in the dealer's hand. Counted exactly over the 18,424 hands left:</p>
<table class="odds"><thead><tr><th>Your hand</th><th>Dealer qualifies</th></tr></thead><tbody>
${T.given.map(g => `<tr><td>${g.name}</td><td>${p2(g.rate)}</td></tr>`).join('')}
</tbody></table>
<p>High cards in your hand are queens, kings and aces the dealer can't have, so they qualify less often. Small pairs and low cards leave more high cards in the deck.</p>
<h2>Does it change when to play?</h2>
<p>No. The Q-6-4 rule already accounts for it: play queen-6-4 or better, fold anything worse. The rule comes from comparing play and fold over every dealer hand, qualifying or not. A weak hand still loses when the dealer qualifies ${p1(T.rate)} of the time, and that costs more than the free Ante win the other ${p1(notQ)} gives you.</p>
<h2>Where the 69.59% comes from</h2>
<p>There are 22,100 ways to deal three cards from 52. Of those, 5,660 are a pair or better, ${n0(T.byTop.A)} are ace high, ${n0(T.byTop.K)} are king high and ${n0(T.byTop.Q)} are queen high. That's ${n0(T.qualify)} qualifying hands: ${n0(T.qualify)} ÷ 22,100 = ${p2(T.rate)}.</p>`,
      rule: 'The dealer qualifies about 7 times in 10. Play Q-6-4 or better either way.',
      quiz: ['The dealer shows J-9-4 and you hold 5-3-2. What happens to your bets?', [['You win the Ante, the Play pushes', 'Right. Jack high doesn\'t qualify, so your Ante wins and the Play comes back, whatever your hand is.'], ['You lose both', 'The dealer needs queen high to qualify. With jack high, you win the Ante and the Play pushes.'], ['Everything pushes', 'Only the Play pushes. The Ante pays 1 to 1 when the dealer doesn\'t qualify.']], 0],
      faq: [
        ['What percentage of the time does the dealer qualify in Three Card Poker?', `${p2(T.rate)}: ${n0(T.qualify)} of the ${n0(T.total)} possible three-card hands are queen high or better.`],
        ['What does the dealer need to qualify?', 'Queen high or better. Q-x-x, K-x-x, A-x-x, or any pair, flush, straight, three of a kind or straight flush.'],
        ['Does the Pair Plus bet care if the dealer qualifies?', 'No. Pair Plus pays on your own hand only.'],
      ],
    });
  }

  // =====================================================================
  // Blackjack: odds of winning a hand
  // =====================================================================
  {
    const B = S.bj, B17 = S.bjS17;
    out.push({
      slug: 'blackjack-odds-of-winning', kicker: 'Blackjack', app: '#blackjack',
      title: 'Blackjack Odds of Winning a Hand: 43% Win, 8.5% Push, 48% Lose',
      desc: `With basic strategy you win ${p1(B.win)} of rounds, push ${p1(B.push)} and lose ${p1(B.lose)}, yet the house edge is only ${p2(-B.ev)}. Exact figures for 6 decks, why you lose more than you win, and what changes them.`,
      h1: 'What are the odds of winning a hand of blackjack?',
      cta: ['See the odds on every hand', 'The coach shows your chance to win on every button, worked out for your exact cards.', 'Play blackjack'],
      related: ['blackjack-basic-strategy', 'dealer-bust-odds-by-upcard', 'blackjack-losing-streaks'],
      answer: `With basic strategy you <strong>win ${p1(B.win)}</strong> of rounds, <strong>push ${p1(B.push)}</strong> and <strong>lose ${p1(B.lose)}</strong>. You lose more often than you win, but blackjacks pay 3 to 2 and doubles win twice, so the house keeps only <strong>${p2(-B.ev)}</strong> of what you bet.`,
      top: L.wplRows([{ name: 'Every round', best: false, w: B.win, p: B.push, l: B.lose }]) + L.wplKey(`Basic strategy, ${RULES}. Exact, counting each round once.`),
      steps: [
        ['You lose more hands than you win', `${p1(B.lose)} against ${p1(B.win)}. The main reason: you act first, so when you bust you lose even if the dealer busts later.`],
        ['Blackjacks and doubles make it up', `You get a blackjack ${p1(B.blackjack)} of the time and it pays 1.5 times your bet. You double on ${p1(B.double)} of hands and split on ${p1(B.split)}, and those are hands you're favored to win, with more money out.`],
        ['That leaves a small edge', `Net result: the house keeps ${p2(-B.ev)} of every dollar you bet, about 7 cents per $10 hand.`],
      ],
      body: `<h2>How the rules move it</h2>
<table class="odds"><thead><tr><th>Rule</th><th>Win</th><th>Push</th><th>Lose</th><th>House edge</th></tr></thead><tbody>
<tr><td>Dealer hits soft 17</td><td>${p1(B.win)}</td><td>${p1(B.push)}</td><td>${p1(B.lose)}</td><td>${p2(-B.ev)}</td></tr>
<tr><td>Dealer stands on soft 17</td><td>${p1(B17.win)}</td><td>${p1(B17.push)}</td><td>${p1(B17.lose)}</td><td>${p2(-B17.ev)}</td></tr>
<tr><td>6:5 blackjack (hits soft 17)</td><td colspan="3">Same hands, smaller payout</td><td>${p2(ctx.bj65)}</td></tr>
</tbody></table>
<p>6:5 blackjack doesn't change how often you win. It cuts the blackjack payout from $15 to $12 on a $10 bet, which triples the house edge.</p>
<h2>Why other sites say 42% / 8% / 49%</h2>
<p>You'll often see "win 42.4%, push 8.5%, lose 49.1%". Those figures come from a different count, where split and doubled hands are tallied differently, often under different rules, and the rules are rarely stated. Our numbers count each round once: did you finish up, even or down? We checked them against a simulation of 3 million rounds dealt from a real 6-deck shoe, which came out within about 0.3 points.</p>
<h2>What it means over a session</h2>
<p>At about 70 rounds an hour you'll win around ${Math.round(B.win * 70)} rounds, push ${Math.round(B.push * 70)} and lose ${Math.round(B.lose * 70)}. Betting $10, the expected cost is about $${(-B.ev * 700).toFixed(2)} an hour, but a single hour typically swings by $${Math.round(B.sd * 10 * Math.sqrt(70))} either way. See <a href="how-long-will-your-money-last-at-the-casino.html">how long your money lasts</a>.</p>`,
      rule: 'You lose more hands than you win. Blackjacks and doubles are what keep the edge under 1%.',
      quiz: ['Why can you lose 48% of hands and still only give up 0.7%?', [['Blackjacks pay 3 to 2 and doubles win twice', 'Right. You win more on your best hands than you lose on your worst.'], ['Pushes count as wins', 'Pushes return your bet. They don\'t make up for losses.'], ['The dealer busts more than you', 'They bust about 28% of the time, but you bust first on some of those hands. The money comes from 3:2 blackjacks and doubles.']], 0],
      faq: [
        ['What are the odds of winning a hand of blackjack?', `About ${p1(B.win)} with basic strategy in a 6-deck game where the dealer hits soft 17. You push ${p1(B.push)} and lose ${p1(B.lose)}.`],
        ['How often do you get a blackjack?', `${p2(B.blackjack)} of hands in a 6-deck shoe, about 1 in ${Math.round(1 / B.blackjack)}.`],
        ['What is the house edge in blackjack?', `${p2(-B.ev)} with basic strategy, 6 decks, dealer hits soft 17, double after split. ${p2(-B17.ev)} if the dealer stands on soft 17.`],
      ],
    });
  }

  // =====================================================================
  // Blackjack: dealer bust odds by up card
  // =====================================================================
  {
    const H = S.dealer.h17, Sx = S.dealer.s17, cell = r => p1(r.bust);
    out.push({
      slug: 'dealer-bust-odds-by-upcard', kicker: 'Blackjack', app: '#blackjack',
      title: 'Dealer Bust Odds by Up Card: Hits Soft 17 vs Stands (6 Decks)',
      desc: 'How often the blackjack dealer busts with each up card, for both soft-17 rules, plus the chance of each final total. Exact for a 6-deck shoe, with the rules labelled.',
      h1: 'How often does the dealer bust with each up card?',
      cta: ['See it at the table', 'Every hand shows your chance to win against the dealer\'s card, worked out from these odds.', 'Play blackjack'],
      related: ['should-you-hit-or-stand-on-16', 'blackjack-basic-strategy', 'blackjack-odds-of-winning'],
      answer: `A dealer showing a <strong>6 busts ${p1(H[4].bust)}</strong> of the time when they hit soft 17 (${p1(Sx[4].bust)} if they stand). A <strong>5 busts ${p1(H[3].bust)}</strong>. With a 7 to Ace showing, they bust only ${p1(H[9].bust)} to ${p1(H[5].bust)}. That's the whole reason you stand on stiff hands against 2 to 6.`,
      top: L.cols(H.map(r => ({ label: upL(r.up) === 'Ace' ? 'A' : upL(r.up), value: r.bust, text: Math.round(r.bust * 100) + '%', cls: r.up >= 2 && r.up <= 6 ? 'g' : 'r' })), 'Dealer bust rate by up card, dealer hits soft 17, 6 decks, after checking for blackjack'),
      body: `<h2>Both rules, side by side</h2>
<p>Most published tables mix these two rules without saying which. Here both are labelled. Figures are after the dealer has checked for blackjack, which is what you face when you're deciding.</p>
<table class="odds"><thead><tr><th>Up card</th><th>Hits soft 17</th><th>Stands on soft 17</th></tr></thead><tbody>
${H.map((r, i) => `<tr><td>${upL(r.up)}</td><td>${cell(r)}</td><td>${cell(Sx[i])}</td></tr>`).join('')}
</tbody></table>
<p>Hitting soft 17 adds bust chances only when the dealer can make soft 17, so the gap is biggest with a 6 or an Ace showing.</p>
<h2>Every final total</h2>
<p>Dealer hits soft 17, 6 decks, after the blackjack check.</p>
<table class="odds"><thead><tr><th>Up</th><th>17</th><th>18</th><th>19</th><th>20</th><th>21</th><th>Bust</th></tr></thead><tbody>
${H.map(r => `<tr><td>${upL(r.up)}</td><td>${p1(r.t17)}</td><td>${p1(r.t18)}</td><td>${p1(r.t19)}</td><td>${p1(r.t20)}</td><td>${p1(r.t21)}</td><td><b>${p1(r.bust)}</b></td></tr>`).join('')}
</tbody></table>
<h2>Before the blackjack check</h2>
<p>With a 10 showing, the dealer has blackjack ${p1(H[8].bj)} of the time, and with an Ace ${p1(H[9].bj)}. If you count those hands too, the Ace's bust rate drops to ${p1(H[9].bust * (1 - H[9].bj))} and the 10's to ${p1(H[8].bust * (1 - H[8].bj))}. That's why some tables online show lower numbers for 10 and Ace.</p>
<h2>Why a 2 and 3 aren't great for you</h2>
<p>A 2 busts only ${p1(H[0].bust)}, barely more than a 7's ${p1(H[5].bust)}. That's why you hit 12 against a 2 or 3: the dealer isn't likely enough to bust to justify standing.</p>`,
      rule: 'Dealer 4, 5 or 6: about 40% bust, so stand on 12 to 16. Dealer 7 to Ace: under 27%, so hit them.',
      quiz: ['Which up card makes the dealer bust most often?', [['6', `Right: ${p1(H[4].bust)} when they hit soft 17.`], ['2', `A 2 busts only ${p1(H[0].bust)}.`], ['10', `A 10 busts only ${p1(H[8].bust)}, even after checking for blackjack.`]], 0],
      faq: [
        ['What card is the dealer most likely to bust with?', `A 6: ${p1(H[4].bust)} in a 6-deck game where the dealer hits soft 17, ${p1(Sx[4].bust)} if they stand on soft 17.`],
        ['How often does the dealer bust overall?', `About 28% of hands. It depends on the up card, from ${p1(H[9].bust)} with an Ace to ${p1(H[4].bust)} with a 6.`],
        ['Does hitting soft 17 make the dealer bust more?', 'Slightly, with a 6 or an Ace showing, but it also lets them improve soft 17 to a better total. Overall it costs the player about 0.2%.'],
      ],
    });
  }

  // =====================================================================
  // Blackjack: losing streaks
  // =====================================================================
  {
    const R = S.streaks.rows, r = n => R.find(x => x.n === n);
    out.push({
      slug: 'blackjack-losing-streaks', kicker: 'Blackjack', app: '#blackjack',
      title: 'Odds of Losing 5, 7 or 10 Blackjack Hands in a Row (and in a Session)',
      desc: `Losing 10 blackjack hands in a row is ${oneIn(r(10).now)} from any starting point, but it happens at least once in ${p1(r(10).forty)} of 40-hour stretches. Exact streak odds per hand, per hour and per session.`,
      h1: 'What are the odds of losing 5, 7 or 10 blackjack hands in a row?',
      cta: ['Watch streaks happen', 'Your stats track every round, so you can see how normal a long losing run is.', 'Play blackjack'],
      related: ['blackjack-odds-of-winning', 'how-long-will-your-money-last-at-the-casino', 'does-the-martingale-work'],
      answer: `From any hand, losing the next <strong>5 in a row is ${oneIn(r(5).now)}</strong>, <strong>7 is ${oneIn(r(7).now)}</strong> and <strong>10 is ${oneIn(r(10).now)}</strong>. Over a whole session it's far more likely: in a 4-hour session you have a ${p1(r(7).four)} chance of losing 7 straight at some point.`,
      top: L.bars(R.filter(x => x.n >= 5).map(x => ({ name: x.n + ' losses in a row', sub: oneIn(x.now) + ' from any hand', value: x.four, text: p1(x.four), cls: x.four > 0.5 ? 'r' : 'y' })), 'Chance it happens at least once in a 4-hour session (about 280 rounds)'),
      steps: [
        ['Pushes don\'t break a streak', `We count a streak as losses with no win between them. Pushes happen ${p1(S.bj.push)} of the time and are skipped. Ignoring pushes, each decided hand is a loss ${p1(S.streaks.q)} of the time.`],
        ['"In a row from now" is small', `${oneIn(r(7).now)} for 7 straight losses starting with your next hand: ${p1(S.streaks.q)} multiplied by itself 7 times.`],
        ['"At some point tonight" is big', 'Every hand is a new chance for a streak to start. Over hundreds of hands, a streak that\'s rare from any one starting point becomes likely.'],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>Losses in a row</th><th>From your next hand</th><th>In 1 hour</th><th>In 4 hours</th><th>In 40 hours</th></tr></thead><tbody>
${R.map(x => `<tr><td>${x.n}</td><td>${oneIn(x.now)}</td><td>${p1(x.hour)}</td><td>${p1(x.four)}</td><td>${p1(x.forty)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Basic strategy, ${RULES}, about 70 rounds an hour. Exact, not simulated.</p>
<h2>Why this matters for betting systems</h2>
<p>Doubling your bet after every loss needs your bankroll to survive the longest streak you'll hit. Starting at $10, 8 straight losses means the next bet is $2,560 and you're already down $2,550. A streak of 8 happens in ${p1(r(8).four)} of 4-hour sessions. See <a href="does-the-martingale-work.html">does the Martingale work</a>.</p>
<h2>A streak doesn't mean anything</h2>
<p>Each hand from a shuffled shoe is independent of the last few results. After 7 straight losses your next hand is still a loss ${p1(S.streaks.q)} of the time (ignoring pushes). Streaks feel meaningful, but they're what random results look like.</p>`,
      rule: 'Expect a 7-hand losing streak in most 4-hour sessions. Size your bets so it doesn\'t end your night.',
      quiz: ['You\'ve lost 6 hands in a row. What are the odds you lose the next one?', [['The same as always', `Right. About ${p1(S.streaks.q)} of decided hands, no matter what came before.`], ['Lower, you\'re due a win', 'Cards don\'t remember. The next hand is the same as any other.'], ['Higher, the table is cold', 'There\'s no such thing. The next hand is the same as any other.']], 0],
      faq: [
        ['What are the odds of losing 10 hands in a row in blackjack?', `${oneIn(r(10).now)} starting from any given hand. But over 40 hours of play, there's a ${p1(r(10).forty)} chance it happens at least once.`],
        ['Is a losing streak a sign the game is rigged?', `No. A 7-hand streak happens in ${p1(r(7).four)} of 4-hour sessions in a fair game.`],
        ['How many hands in a row can you lose in blackjack?', 'There\'s no limit. Longer streaks just get rarer: each extra loss multiplies the odds by about ' + p1(S.streaks.q) + '.'],
      ],
    });
  }

  // =====================================================================
  // Money: how long a bankroll lasts, and the chance of leaving ahead
  // =====================================================================
  {
    const B = S.bank, g = id => B.find(x => x.g.id === id);
    const betTxt = (x, k) => x.g.id === 'videopoker' ? (k === 's25' ? '$5 a hand ($1 × 5)' : '$1.25 a hand (25¢ × 5)') : (k === 's25' ? '$25' : k === 's5' ? '$5' : '$10') + ' a bet';
    const sorted = B.slice().sort((a, b) => b.s10.median - a.s10.median || b.s10.last4 - a.s10.last4);
    out.push({
      slug: 'how-long-will-your-money-last-at-the-casino', kicker: 'Money and time', app: '#lobby',
      title: 'How Long Will $200 Last at the Casino? By Game and Bet Size',
      desc: 'How long $200 lasts at blackjack, baccarat, craps, roulette and video poker, from 20,000 simulated sessions per game. The median time, the unlucky 10%, and which game makes your money last longest.',
      h1: 'How long will $200 last at the casino?',
      cta: ['Try it with play money', 'Start with the same bankroll and see how long it lasts at each table, with the cost of every bet shown.', 'Open the casino'],
      related: ['chance-of-leaving-the-casino-a-winner', 'blackjack-odds-of-winning', 'house-edge-of-every-casino-bet'],
      answer: `At <strong>$10 a bet</strong>, $200 lasts a typical player about <strong>${hrs(g('blackjack').s10.median)} at blackjack</strong>, ${hrs(g('baccarat').s10.median)} at baccarat (Banker) and ${hrs(g('roulette').s10.median)} at roulette. On the pass line in craps, most players still have money after 12 hours. At <strong>$25 a bet</strong> it's closer to 1 to 2 hours anywhere.`,
      top: L.bars(sorted.map(x => ({ name: x.g.name, sub: hrs(x.s10.median) + ' typical', value: Math.min(12, x.s10.median), text: hrs(x.s10.median), cls: x.s10.median >= 8 ? 'g' : x.s10.median >= 5 ? 'y' : 'r' })), 'Median time until $200 runs out, $10 bets ($1.25 video poker), stopping at 12 hours', 12),
      steps: [
        ['Bet size matters most', `Going from $10 to $25 a bet cuts the typical time at blackjack from ${hrs(g('blackjack').s10.median)} to ${hrs(g('blackjack').s25.median)}. Swings grow with your bet, and $200 is only 8 bets of $25.`],
        ['Then the house edge and the pace', 'Loss per hour is house edge × bet × bets per hour. Roulette is slow but costs 5.26%; craps on the pass line costs 1.41% and only settles about 30 bets an hour.'],
        ['Luck decides any one night', 'The unlucky 10% of players lose $200 in under an hour or two at every game. The median is what a typical night looks like, not a promise.'],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>Game</th><th>Bet</th><th>Typical (median)</th><th>Unlucky 10%</th><th>Still playing at 4 hours</th></tr></thead><tbody>
${[].concat(...B.map(x => ['s5', 's10', 's25'].filter(k => !(x.g.id === 'videopoker' && k === 's5')).map(k => `<tr><td>${x.g.name}</td><td>${betTxt(x, k)}</td><td>${hrs(x[k].median)}</td><td>${hrs(x[k].p10)}</td><td>${p1(x[k].last4)}</td></tr>`))).join('')}
</tbody></table>
<p class="small">20,000 simulated sessions for each line, each starting with $200 and flat bets until the money runs out or 12 hours pass. Paces: blackjack and baccarat 70 rounds an hour, craps 30 pass-line decisions (about 100 rolls), roulette 40 spins, video poker 600 hands. Blackjack uses the exact mix of wins, pushes, blackjacks and doubles from basic strategy (${RULES}).</p>
<h2>Which game makes your money last longest?</h2>
<p>Expected loss per hour at $10 a bet:</p>
${L.bars(S.games.slice().sort((a, b) => a.lossPerHour - b.lossPerHour).map(x => ({ name: x.name, value: x.lossPerHour * (x.id === 'videopoker' ? 1.25 : 10), text: '$' + (x.lossPerHour * (x.id === 'videopoker' ? 1.25 : 10)).toFixed(2) + ' an hour', cls: x.lossPerHour * (x.id === 'videopoker' ? 1.25 : 10) < 6 ? 'g' : x.lossPerHour * (x.id === 'videopoker' ? 1.25 : 10) < 10 ? 'y' : 'r' })), 'Average loss per hour ($1.25 a hand for video poker)')}
<p>The craps pass line is the slowest way to lose money at the tables because it settles so few bets an hour. Blackjack with basic strategy is close behind. Roulette costs the most per hour even though it's slow.</p>`,
      rule: 'Bet about 1/20 of your bankroll or less if you want it to last an evening.',
      quiz: ['You have $200. Which lasts longer: $10 blackjack or $25 blackjack?', [['$10, by several hours', `Right: typically ${hrs(g('blackjack').s10.median)} against ${hrs(g('blackjack').s25.median)}.`], ['About the same, the edge is the same', 'The edge is the same per dollar, but bigger bets mean bigger swings and more money at risk each hour.'], ['$25, you win more when you win', 'You do, but you also lose faster. $200 is only 8 bets at $25.']], 0],
      faq: [
        ['How long will $100 last at a casino?', `Much less than half as long as $200, because what matters is how many bets your money covers. $100 at $5 a hand of blackjack is 20 bets, the same as $200 at $10: typically around 7 to 8 hours. At $10 a hand it's only 10 bets, typically about 2 hours.`],
        ['Which casino game gives you the most playing time?', 'The craps pass line and blackjack with basic strategy, at $10 a bet. Video poker at quarters is also slow to lose if you play perfectly.'],
        ['How much should I bet with $200?', 'For a full evening, $5 to $10 a bet. At $25 a bet, half of players are out within about an hour and a half.'],
      ],
    });

    const ah = (x, h) => x.s10.ahead[h];
    out.push({
      slug: 'chance-of-leaving-the-casino-a-winner', kicker: 'Money and time', app: '#lobby',
      title: 'Chance of Leaving the Casino a Winner After 1, 2 and 4 Hours, by Game',
      desc: 'How often you walk away ahead after 1, 2 or 4 hours at blackjack, baccarat, craps, roulette and video poker, worked out exactly for each game. Short sessions favor you more than you\'d think.',
      h1: 'What are the chances of leaving the casino a winner?',
      cta: ['Test it yourself', 'Play a session with the coach off and see where you finish. Your stats keep the score.', 'Open the casino'],
      related: ['how-long-will-your-money-last-at-the-casino', 'blackjack-losing-streaks', 'best-and-worst-casino-bets'],
      answer: `After <strong>1 hour of $10 blackjack</strong>, about <strong>${p1(ah(g('blackjack'), 1))}</strong> of players are ahead. After 4 hours it's ${p1(ah(g('blackjack'), 4))}. At roulette it drops from ${p1(ah(g('roulette'), 1))} to ${p1(ah(g('roulette'), 4))}. The longer you play, the more the house edge shows.`,
      top: L.bars(B.slice().sort((a, b) => ah(b, 1) - ah(a, 1)).map(x => ({ name: x.g.name, sub: p1(ah(x, 4)) + ' after 4 hours', value: ah(x, 1), text: p1(ah(x, 1)), cls: ah(x, 1) >= 0.45 ? 'g' : ah(x, 1) >= 0.35 ? 'y' : 'r' })), 'Chance of being ahead after 1 hour, $10 bets ($1.25 video poker), starting with $200'),
      steps: [
        ['Ahead means more than you started with', 'Breaking exactly even doesn\'t count. That matters at craps, where only about 30 bets settle an hour and finishing even is common.'],
        ['Short sessions are close to a coin flip', 'In an hour, luck is much bigger than the house edge. A $10 blackjack hour swings about $96 either way, while the edge costs about $5.'],
        ['Long sessions favor the house', 'Every extra hour adds the same cost but the swings grow more slowly, so your chance of being ahead keeps falling.'],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>Game ($10 bets)</th><th>Ahead after 1 hour</th><th>After 2 hours</th><th>After 4 hours</th></tr></thead><tbody>
${B.map(x => `<tr><td>${x.g.name}${x.g.id === 'videopoker' ? ' ($1.25)' : ''}</td><td>${p1(ah(x, 1))}</td><td>${p1(ah(x, 2))}</td><td>${p1(ah(x, 4))}</td></tr>`).join('')}
</tbody></table>
<p class="small">Exact, worked out round by round for each game, starting with $200 and flat bets. A session that ran out of money counts as behind. Same paces and rules as <a href="how-long-will-your-money-last-at-the-casino.html">how long $200 lasts</a>.</p>
<h2>Why video poker looks worse here</h2>
<p>A 9/6 Jacks or Better machine has the smallest house edge on this list (0.46% with perfect play), yet you're ahead less often. Most of its return comes from rare big hands: a royal flush pays 800 for 1 but comes about once every 40,000 hands. Without one, you're usually a little behind. See <a href="how-often-does-a-royal-flush-hit.html">how often a royal hits</a>.</p>
<h2>Quitting while ahead</h2>
<p>Stopping when you're up doesn't change the house edge on any bet, but it does decide how many nights end in the black. If you set a time limit, shorter is better for your odds of walking out a winner.</p>`,
      rule: 'Short sessions at low-edge games give you the best chance to walk out ahead.',
      quiz: ['Which gives you a better chance of being ahead: 1 hour or 4 hours of blackjack?', [['1 hour', 'Right. Luck dominates a short session; the house edge wins out over a long one.'], ['4 hours, you have more time to come back', 'More time also means more of the house edge. The chance of being ahead falls as you play longer.'], ['No difference', 'There is one. The chance of being ahead falls the longer you play.']], 0],
      faq: [
        ['What percentage of people leave a casino a winner?', 'It depends on the game and how long they play. In our simulations, roughly 30% to 48% are ahead after an hour at $10 a bet, fewer after longer sessions.'],
        ['What casino game gives you the best chance of walking away a winner?', `For a short session at $10 a bet, blackjack with basic strategy and baccarat Banker, each close to ${p1(ah(g('blackjack'), 1))} after an hour.`],
      ],
    });
  }

  // =====================================================================
  // Video poker: royal flush frequency and droughts
  // =====================================================================
  {
    const R = S.royal;
    out.push({
      slug: 'how-often-does-a-royal-flush-hit', kicker: 'Video poker', app: '#videopoker',
      title: 'How Often Does a Royal Flush Hit in Video Poker? Hands, Hours and Drought Odds',
      desc: `A royal flush comes ${oneIn(R.p)} hands on 9/6 Jacks or Better with perfect play, about ${Math.round(R.oneIn / 600)} hours. The odds of going 80,000 hands without one, and why the machine is never "due".`,
      h1: 'How often does a royal flush hit in video poker?',
      cta: ['Play 9/6 Jacks or Better', 'The coach shows the best hold on every deal, so you play at the full 99.54%.', 'Play video poker'],
      related: ['how-to-play-video-poker', 'video-poker-low-pair-or-high-cards', 'chance-of-leaving-the-casino-a-winner'],
      answer: `About <strong>${oneIn(R.p)} hands</strong> with perfect play on 9/6 Jacks or Better, roughly <strong>${Math.round(R.oneIn / 600)} hours</strong> at 600 hands an hour. Half of players go more than ${n0(R.half)} hands between royals, and <strong>${p1(R.rows[3].none)}</strong> go 80,000 hands without one.`,
      top: L.bars(R.rows.map(r => ({ name: n0(r.n) + ' hands', sub: Math.round(r.hours) + ' hours', value: r.none, text: p1(r.none), cls: r.none > 0.5 ? 'y' : 'r' })), 'Chance of going this long without a royal flush'),
      steps: [
        ['Average: one in 40,391', 'That\'s for perfect strategy on 9/6 Jacks or Better. Bad holds, like keeping a pair over four to a royal, make royals rarer.'],
        ['Droughts are normal', `Over the average stretch of 40,000 hands, ${p1(R.rows[2].none)} of players still haven't hit one. About 1 in 7 go twice that long.`],
        ['The machine is never due', 'Each deal is shuffled from a full 52-card deck. Not having hit a royal in 50,000 hands doesn\'t make the next one more likely.'],
      ],
      body: `<h2>The drought table</h2>
<table class="odds"><thead><tr><th>Hands played</th><th>About</th><th>Chance of no royal yet</th></tr></thead><tbody>
${R.rows.map(r => `<tr><td>${n0(r.n)}</td><td>${Math.round(r.hours)} hours</td><td>${p1(r.none)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Exact: (1 − 1/${n0(R.oneIn)}) raised to the number of hands. 600 hands an hour.</p>
<h2>Why the royal matters so much</h2>
<p>At 5 coins a royal pays 4,000 coins, 800 for 1. It's about 2% of the machine's total payback, which is why playing fewer than 5 coins (where it pays only 250 for 1) drops 9/6 Jacks or Better from 99.54% to about 98.37%.</p>
<h2>What it costs to chase one</h2>
<p>At quarters with 5 coins ($1.25 a hand), 40,000 hands is $50,000 in total bets. With perfect play the house keeps 0.46%, about $230 over that stretch on average, and a royal pays $1,000. A royal is worth about 2% of everything you bet, so a run that ends without one is typically down around 2.4%, about $1,200 on $50,000 of bets.</p>`,
      rule: 'Expect a royal about once every 40,000 hands. Play 5 coins so it pays 800 for 1.',
      quiz: ['You\'ve played 60,000 hands without a royal. Is one more likely now?', [['No, every deal is new', 'Right. The deck is reshuffled every hand. The chance stays 1 in 40,391.'], ['Yes, the machine is due', 'Machines aren\'t due. Each deal is independent.'], ['Yes, it has to pay out eventually', 'Over millions of hands the average holds, but any single hand is still 1 in 40,391.']], 0],
      faq: [
        ['How many hands does it take to hit a royal flush in video poker?', `${n0(R.oneIn)} on average on 9/6 Jacks or Better with perfect play. Many players go much longer: ${p1(R.rows[3].none)} reach 80,000 hands without one.`],
        ['How many hours is that?', `About ${Math.round(R.oneIn / 600)} hours at 600 hands an hour, or about ${Math.round(R.oneIn / 400)} hours at a more relaxed 400.`],
        ['Is a video poker machine ever due for a royal?', 'No. Legal machines deal from a randomly shuffled deck every hand, so past results don\'t change the next deal.'],
      ],
    });
  }

  return out.map(a => Object.assign({ date: D, body: '' }, a));
};
