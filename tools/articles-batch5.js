/*
 * Fifth batch: doubling for less, blackjack in the long run, dice control, biased wheels and dealer
 * signatures, la partage and en prison, and Three Card Poker at home. Numbers from tools/sims5.js (ctx.V)
 * and the Three Card Poker figures the other guides use (ctx.tc).
 */
'use strict';
module.exports = function (ctx) {
  const L = ctx.L, V = ctx.V, D = '2026-12-10', out = [];
  const p1 = x => (x * 100).toFixed(1) + '%', p2 = x => (x * 100).toFixed(2) + '%';
  const n0 = x => Math.round(x).toLocaleString('en-US');
  const usd = x => (x < 0 ? '−$' : '$') + n0(Math.abs(x));
  const upL = u => u === 1 ? 'an Ace' : 'a ' + u;

  // =====================================================================
  // Doubling for less
  // =====================================================================
  {
    const R = V.dl;
    out.push({
      slug: 'double-for-less-blackjack', kicker: 'Blackjack', app: '#blackjack',
      title: 'Should You Double for Less in Blackjack? The Math Says Never',
      desc: 'Doubling for less always earns less than doubling in full, and when it beats hitting, a full double beats it by more. Worked examples: 11 against a 6, 10 against a 9, A,7 against a 3, and 11 against an Ace.',
      h1: 'Should you ever double for less?',
      cta: ['Practice your doubles', 'The coach shows what doubling earns over hitting on every hand where it\'s allowed.', 'Play blackjack'],
      related: ['when-to-double-down-in-blackjack', 'blackjack-basic-strategy', 'when-to-split-pairs-in-blackjack'],
      answer: `<strong>No.</strong> If a hand is worth doubling, it's worth doubling in full. You get one card either way, so every extra dollar you add earns the same amount: half a double earns three-quarters of what a full double does. It's <strong>always worse than a full double</strong>, and on closer hands worse than just hitting. If you don't have the money for a full double, hit.`,
      top: `<div class="tablewrap"><table class="odds"><thead><tr><th>Your hand</th><th>Full double</th><th>Double for half</th><th>Best other play</th></tr></thead><tbody>
${R.map(r => `<tr><td>${r.name} vs ${upL(r.up).replace(/^an? /, '')}</td><td><b>+${Math.round(r.full * 100)}¢</b></td><td>+${Math.round(r.half * 100)}¢</td><td>+${Math.round(r.other * 100)}¢ (${r.otherId})</td></tr>`).join('')}
</tbody></table></div><p class="small">Average result per $1 of your original bet. Basic strategy, 6 decks, dealer hits soft 17. Exact.</p>`,
      steps: [
        ['A double gets exactly one card', 'Whether you add a full bet or half, you get one card and stop. So each extra dollar earns the same amount.'],
        ['So it\'s all or nothing', 'If that one card is good for you, every extra dollar earns money, so add the full amount. If it isn\'t, don\'t add any.'],
        ['Half a double can lose to hitting', `With 10 against a 9, a full double earns +${Math.round(R[1].full * 100)}¢ per dollar, but half a double earns only +${Math.round(R[1].half * 100)}¢, less than hitting's +${Math.round(R[1].other * 100)}¢.`],
      ],
      body: `<h2>Why dealers offer it</h2>
<p>Most casinos let you double for any amount up to your original bet. Players do it when a full double feels too risky. The casino is happy either way: you give up some of the value of the double.</p>
<h2>What about card counters?</h2>
<p>For a counter, a hand that's only barely worth doubling at a given count is still all-or-nothing. The math doesn't change: the value of the double is a straight line in how much you add. There's no sweet spot in the middle.</p>
<h2>If you can't afford a full double</h2>
<p>Hit instead (or stand on soft 18 and soft 19, where the chart says double-or-stand). A full double on every hand the chart says to double is worth about 1.4% of all your bets, so keep enough chips in front of you to double. A good habit: never bet so much that you can't double it.</p>`,
      rule: 'Double the full amount or don\'t double at all.',
      quiz: ['You have 11 against a 6 but only enough chips to double for half. What\'s best?', [['Double for half', `Right here: +${Math.round(R[0].half * 100)}¢ beats hitting's +${Math.round(R[0].other * 100)}¢. A full double would be better still.`], ['Hit', `Hitting earns only +${Math.round(R[0].other * 100)}¢. With 11 against a 6, even half a double does better.`], ['Stand', 'Never stand on 11.']], 0],
      faq: [
        ['Is doubling for less a good idea?', 'No. It always earns less than a full double, and on closer hands it earns less than just hitting.'],
        ['Can you double for less in blackjack?', 'Most casinos allow it: you can add any amount up to your original bet and get one card.'],
      ],
    });
  }

  // =====================================================================
  // Blackjack in the long run
  // =====================================================================
  {
    const LR = V.lr, at = h => LR.rows.find(r => r.h === h);
    out.push({
      slug: 'can-you-win-at-blackjack-long-term', kicker: 'Blackjack', app: '#blackjack',
      title: 'Can You Win at Blackjack in the Long Run? Your Chance of Being Ahead After 1 to 1,000 Hours',
      desc: `With basic strategy you're ahead after 1 hour ${p1(at(1).ahead)} of the time, after 100 hours ${p1(at(100).ahead)}, and after 1,000 hours only ${p1(at(1000).ahead)}. What changes it, and what a card counter's long run looks like.`,
      h1: 'Can you win at blackjack in the long run?',
      cta: ['Track your own long run', 'Your stats keep every round you play, with your real result against the expected one.', 'Play blackjack'],
      related: ['chance-of-leaving-the-casino-a-winner', 'how-to-count-cards-in-blackjack', 'blackjack-odds-of-winning'],
      answer: `<strong>Not with basic strategy alone.</strong> You're ahead after an hour ${p1(at(1).ahead)} of the time, but the edge adds up: after <strong>100 hours</strong> only <strong>${p1(at(100).ahead)}</strong> of players are ahead, and after <strong>1,000 hours</strong>, <strong>${p1(at(1000).ahead)}</strong>. Card counting is the only legal way to flip it.`,
      top: L.bars(LR.rows.map(r => ({ name: n0(r.h) + (r.h === 1 ? ' hour' : ' hours'), sub: 'average ' + usd(r.expected) + ', typical swing ±' + usd(r.spread).replace('$', '$'), value: r.ahead, text: p1(r.ahead), cls: r.ahead > 0.4 ? 'g' : r.ahead > 0.2 ? 'y' : 'r' })), 'Chance of being ahead, $10 a hand, 70 hands an hour, basic strategy', 0.5),
      steps: [
        ['Short run: luck wins', `In an hour of $10 hands your results swing about ±$${Math.round(at(1).spread)}, while the house edge costs about $${Math.abs(at(1).expected).toFixed(0)}. Almost a coin flip.`],
        ['Long run: the edge wins', 'The average loss grows in a straight line with time. The swings grow only with its square root. Eventually the loss is bigger than any normal swing.'],
        ['Where it tips', `After about ${n0(LR.tenK)} hours of play, a basic strategy player is behind 95% of the time.`],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>Hours played</th><th>Ahead (basic strategy)</th><th>Average result</th><th>Typical swing</th><th>Ahead (counter, 1% edge)</th></tr></thead><tbody>
${LR.rows.map(r => `<tr><td>${n0(r.h)}</td><td>${p1(r.ahead)}</td><td>${usd(r.expected)}</td><td>±$${n0(r.spread)}</td><td>${p1(r.counter)}</td></tr>`).join('')}
</tbody></table>
<p class="small">$10 a hand, 70 hands an hour, ${p2(-LR.mu)} house edge (6 decks, 3:2, dealer hits soft 17). 1 to 4 hours are exact; longer stretches use the normal approximation, which is very accurate at that length. "Typical swing" is one standard deviation. The counter column assumes a 1% edge on average with about twice the swings, a rough picture of a 1-to-8 bet spread.</p>
<h2>What a counter's long run looks like</h2>
<p>A counter with a 1% edge is only a little more likely than not to be ahead after a weekend. It takes hundreds of hours before being ahead is close to certain. That's why counters need a big bankroll (see <a href="how-to-count-cards-at-a-real-table.html">counting at a real table</a>).</p>
<h2>What lowers your long-run cost</h2>
<p>Better rules (3:2, stand on soft 17, surrender) cut the edge to as low as about 0.4%. Fewer hands an hour (a busy table) lower the cost per hour but not per hand. Nothing short of counting makes it positive.</p>`,
      rule: 'Over enough hours, basic strategy loses. Counting is the only legal way to win in the long run.',
      quiz: ['Why does your chance of being ahead keep falling the longer you play?', [['The loss grows faster than the swings', 'Right. The average loss grows with hours played; the swings grow only with the square root.'], ['The casino tightens the rules', 'The rules stay the same. It\'s the math of averages.'], ['You get tired and play worse', 'Even perfect play falls behind, because of the house edge.']], 0],
      faq: [
        ['Can you make a living playing blackjack?', 'Not with basic strategy: the house always has a small edge. A few skilled card counters do, with large bankrolls and a lot of time.'],
        ['What are the chances of winning at blackjack over time?', `With basic strategy at $10 a hand: ${p1(at(10).ahead)} after 10 hours, ${p1(at(100).ahead)} after 100, ${p1(at(1000).ahead)} after 1,000.`],
      ],
    });
  }

  // =====================================================================
  // Dice control
  // =====================================================================
  {
    const Dc = V.dice;
    out.push({
      slug: 'does-dice-control-work', kicker: 'Craps', app: '#craps',
      title: 'Does Dice Control Work? What It Would Take, and How Many Rolls to Prove It',
      desc: `To beat the pass line, a shooter would have to roll a 7 only once every ${Dc.breakEven.toFixed(2)} rolls instead of once every 6. Proving that takes about ${n0(Dc.rollsBreakEven)} rolls. What the math says about dice setting.`,
      h1: 'Does dice control work in craps?',
      cta: ['Roll the dice', 'Play craps and watch how often the 7 really comes.', 'Play craps'],
      related: ['how-long-does-a-craps-shooter-last', 'craps-odds-bet', 'craps-strategy-best-bets'],
      answer: `On random dice a 7 comes once every 6 rolls. To turn the pass line into a winning bet, a shooter would need to make it come <strong>once every ${Dc.breakEven.toFixed(2)} rolls</strong>, about 7% fewer sevens. To show that difference is skill rather than luck takes about <strong>${n0(Dc.rollsBreakEven)} recorded rolls</strong> of your own. No dice controller has published results that pass that test.`,
      top: L.bars(Dc.rows.map(r => ({ name: 'A 7 every ' + r.srr + ' rolls', sub: r.rolls ? n0(r.rolls) + ' rolls to prove' : 'random dice', value: Math.abs(r.ev), text: (r.ev >= 0 ? '+' : '−') + p2(Math.abs(r.ev)), cls: r.ev >= 0 ? 'g' : 'r' })), 'What the pass line would be worth to you (player edge)'),
      steps: [
        ['The claim', 'Dice setters arrange the dice and throw them softly so they tumble less, hoping to make 7s rarer.'],
        ['The bar is low but real', `Only about one 7 in 14 needs to disappear: a 7 every ${Dc.breakEven.toFixed(2)} rolls instead of every 6. Craps tables are built to stop it: the dice must hit the back wall, which has rubber pyramids to randomize them.`],
        ['Proving it is hard', `With ${n0(Dc.rollsBreakEven)} rolls, a real ${Dc.breakEven.toFixed(2)} would show up 80% of the time, and luck would fake it only 5% of the time. That's about ${Math.round(Dc.rollsBreakEven / Dc.perHour)} hours of nothing but your own rolls.`],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>Rolls per 7</th><th>Pass line, player edge</th><th>Rolls to prove it</th></tr></thead><tbody>
${Dc.rows.map(r => `<tr><td>${r.srr}</td><td>${r.ev >= 0 ? '+' : '−'}${p2(Math.abs(r.ev))}</td><td>${r.rolls ? n0(r.rolls) : '–'}</td></tr>`).join('')}
</tbody></table>
<p class="small">Exact pass-line value if 7s come at that rate and every other total keeps its usual share. "Rolls to prove" is how many rolls you'd need for a one-sided test at 95% confidence with an 80% chance of catching a real effect.</p>
<h2>Why short records mislead</h2>
<p>A shooter who rolls 300 times and sees a 7 every 7 rolls feels like proof. But a fair shooter does that by luck fairly often. Long rolls are memorable; the sevens are not. If you're testing yourself, write down every roll, not just good sessions.</p>
<h2>If you try it anyway</h2>
<p>Bet the pass line with odds. Those have the lowest edge on the table, so if it doesn't work, it costs you the least.</p>`,
      rule: 'Without thousands of recorded rolls, treat dice control as luck. Bet the pass line with odds either way.',
      quiz: ['A friend rolled a 7 once every 7 rolls over 200 rolls. Does dice control work for them?', [['Not proven, that can easily be luck', 'Right. It takes about 1,500 rolls to show a 7-every-7 rate is real.'], ['Yes, that\'s far from 6', 'Over 200 rolls, random dice land that far from 6 fairly often.'], ['Yes, any streak is proof', 'Streaks are what random dice look like.']], 0],
      faq: [
        ['Is dice control real?', 'The math says it would need only a small change in the number of 7s, but no one has published controlled records showing it. Casino tables are designed to randomize the dice.'],
        ['Is dice setting legal?', 'Setting the dice is usually allowed as long as you\'re quick and the dice hit the back wall. Dealers can ask you to stop slowing the game.'],
      ],
    });
  }

  // =====================================================================
  // Roulette: biased wheels and dealer signature
  // =====================================================================
  {
    const W = V.wheel;
    out.push({
      slug: 'biased-roulette-wheels-and-dealer-signature', kicker: 'Roulette', app: '#roulette',
      title: 'Biased Roulette Wheels and Dealer Signature: How Many Spins It Takes to Prove One',
      desc: `A number has to land ${p1(W.beM - 1)} more often than normal before betting on it pays. Spotting that takes about ${n0(W.spinsBE)} spins, roughly ${n0(W.spinsBE / W.pace)} hours of watching one wheel.`,
      h1: 'Can you beat roulette with a biased wheel or a dealer signature?',
      cta: ['Spin the wheel', 'Play roulette with a history board and see how uneven a fair wheel looks.', 'Play roulette'],
      related: ['how-often-does-a-roulette-number-repeat', 'roulette-red-streaks', 'roulette-odds-and-strategy'],
      answer: `In theory, yes: a straight-up bet pays 35 to 1, so a number that comes up <strong>more than 1 time in 36</strong> (instead of 1 in 38) beats the house. That's only ${p1(W.beM - 1)} more often than normal. In practice, telling that apart from luck takes about <strong>${n0(W.spinsBE)} spins</strong> on one wheel, and casinos check and rotate wheels long before that.`,
      top: L.bars(W.rows.map(r => ({ name: 'A number hits ' + Math.round((r.m - 1) * 100) + '% more often', sub: (r.edge >= 0 ? 'you\'d win ' : 'you\'d still lose ') + p1(Math.abs(r.edge)), value: r.spins, text: n0(r.spins) + ' spins', cls: r.edge > 0 ? 'y' : 'r' })), 'Spins needed to tell the bias from luck'),
      steps: [
        ['A biased wheel', 'Worn frets, a tilted wheel or a loose pocket can make some numbers come up more. Before modern maintenance, a few players found and beat such wheels.'],
        ['Dealer signature', 'The idea that a dealer spins at the same speed every time, so the ball lands in the same part of the wheel. A section of 8 neighbouring numbers would need to hit noticeably more often.'],
        ['The test is the same', 'Either way, you need many spins: the bias has to stand out from the normal ups and downs of 1 in 38.'],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>A single number comes up</th><th>Straight-up bet</th><th>Spins to prove it</th><th>Hours at 40 spins an hour</th></tr></thead><tbody>
${W.rows.map(r => `<tr><td>${Math.round((r.m - 1) * 100)}% more often</td><td>${r.edge >= 0 ? '+' : '−'}${p1(Math.abs(r.edge))}</td><td>${n0(r.spins)}</td><td>${n0(r.spins / W.pace)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Double-zero wheel. One-sided test at 95% confidence with an 80% chance of catching a real bias.</p>
<h2>A section of the wheel</h2>
<p>Dealer signature claims are usually about a section, not one number. For 8 neighbouring pockets: a 10% boost takes about ${n0(W.sec[1].spins)} spins to show, and a 20% boost about ${n0(W.sec[2].spins)}. But betting 8 numbers needs them to hit more than 8 in 36 to profit, and a dealer who varies their spin even slightly erases it.</p>
<h2>What the history board can't tell you</h2>
<p>A number that came up 5 times in the last 50 spins looks hot, but that happens to some number on most nights. See <a href="how-often-does-a-roulette-number-repeat.html">how often numbers repeat</a>.</p>`,
      rule: 'Ignore hot numbers unless you\'ve tracked tens of thousands of spins on one wheel.',
      quiz: ['How much more often must a number hit before betting it straight-up pays?', [['About 5.6% more', 'Right: 1 in 36 instead of 1 in 38.'], ['Twice as often', 'Much less is enough: 1 in 36 breaks even.'], ['50% more', 'That would be a huge edge. Break-even is only 5.6% more.']], 0],
      faq: [
        ['Do biased roulette wheels still exist?', 'Rarely. Casinos level, inspect and rotate wheels, and track results by number to catch bias.'],
        ['Is dealer signature real?', 'There\'s no published evidence it can be measured well enough to beat the house edge, and dealers change speed and starting points.'],
      ],
    });
  }

  // =====================================================================
  // Roulette: la partage and en prison
  // =====================================================================
  {
    const P = V.part;
    out.push({
      slug: 'la-partage-and-en-prison', kicker: 'Roulette', app: '#roulette',
      title: 'La Partage and En Prison: What They\'re Worth and How They Work',
      desc: `La partage halves the house edge on even-money roulette bets, from ${p2(P.eu)} to ${p2(P.euPartage)}. En prison does almost the same (${p2(P.enPrison)}). How each rule works and where to find them.`,
      h1: 'What are la partage and en prison in roulette?',
      cta: ['Play European roulette', 'Pick the single-zero wheel and see the house edge on every bet.', 'Play roulette'],
      related: ['american-vs-european-roulette', 'roulette-odds-and-strategy', 'roulette-red-streaks'],
      answer: `Both rules protect <strong>even-money bets</strong> (red/black, odd/even, high/low) when the ball lands on zero. <strong>La partage</strong>: you get half your bet back. <strong>En prison</strong>: your bet is held for the next spin and returned if it wins. Either one cuts the house edge on those bets from <strong>${p2(P.eu)}</strong> to about <strong>${p2(P.euPartage)}</strong>, the lowest in roulette.`,
      top: L.bars([
        { name: 'European, la partage', sub: 'even-money bets', value: P.euPartage, text: p2(P.euPartage), cls: 'g' },
        { name: 'European, en prison', sub: 'even-money bets', value: P.enPrison, text: p2(P.enPrison), cls: 'g' },
        { name: 'American, surrender on 0 and 00', sub: 'even-money bets', value: P.usSurrender, text: p2(P.usSurrender), cls: 'y' },
        { name: 'European, no special rule', value: P.eu, text: p2(P.eu), cls: 'y' },
        { name: 'American (0 and 00)', value: P.us, text: p2(P.us), cls: 'r' },
        { name: 'Triple zero', value: P.triple, text: p2(P.triple), cls: 'r' },
      ], 'House edge on an even-money bet'),
      steps: [
        ['La partage', 'On a zero, the dealer takes half of each even-money bet and returns the other half. Common in France.'],
        ['En prison', 'On a zero, your bet stays on the table, "in prison", for the next spin. If it wins, you get it back (no profit). If it loses, or another zero comes, you lose it.'],
        ['Surrender (Atlantic City)', 'On a double-zero wheel, some Atlantic City casinos return half of even-money bets on 0 or 00. That halves the edge to 2.63%.'],
      ],
      body: `<h2>The math</h2>
<p>On a single-zero wheel, zero comes up 1 time in 37 and normally costs you your whole bet. La partage gives back half, so it saves half a bet 1 time in 37: the edge drops from 1/37 = ${p2(P.eu)} to 1/74 = ${p2(P.euPartage)}.</p>
<p>En prison gives back the whole bet, but only if the next spin wins (18 in 37). With the common rule that a second zero loses the bet, the edge is 19/1,369 = ${p2(P.enPrison)}. Where a second zero keeps the bet in prison again, it's slightly lower.</p>
<h2>Only even-money bets</h2>
<p>Straight-up numbers, splits, dozens and columns don't get the rule. On those, a single-zero wheel is still ${p2(P.eu)}.</p>
<h2>Where to find it</h2>
<p>La partage and en prison are standard in many European casinos, and a few high-limit rooms in Las Vegas offer single-zero wheels with one of them. Online European roulette often includes la partage under the name "French roulette". Check the table placard.</p>`,
      rule: 'Play even-money bets on a single-zero wheel with la partage or en prison: about 1.35%.',
      quiz: ['You bet $20 on red with la partage, and zero comes up. What happens?', [['You get $10 back', 'Right. La partage returns half of an even-money bet on zero.'], ['You lose $20', 'Without la partage, yes. With it, you get half back.'], ['The bet stays for the next spin', 'That\'s en prison. La partage returns half right away.']], 0],
      faq: [
        ['What is the house edge with la partage?', `${p2(P.euPartage)} on even-money bets, half the usual ${p2(P.eu)}.`],
        ['Is en prison better than la partage?', `Almost the same. En prison is ${p2(P.enPrison)} with the usual rule, la partage ${p2(P.euPartage)}.`],
      ],
    });
  }

  // =====================================================================
  // Three Card Poker at home
  // =====================================================================
  {
    const ante = ctx.tc.anteEdge, pp = ctx.tc.pp[0][1]; // Pair Plus edge on the full-pay 40-30-6-4-1 table
    out.push({
      slug: 'three-card-poker-at-home', kicker: 'Three Card Poker', app: '#threecard',
      title: 'How to Play Three Card Poker at Home: Rules, Payouts and Rotating the Bank Fairly',
      desc: `Everything you need to deal Three Card Poker at home: the rules, the standard payouts, and how to rotate the dealer so nobody gets the ${p2(ante)} house edge for free.`,
      h1: 'How do you play Three Card Poker at home?',
      cta: ['Practice first', 'Play the real casino version and let the coach check your play-or-fold calls.', 'Play Three Card Poker'],
      related: ['how-to-play-three-card-poker', 'three-card-poker-strategy', 'is-pair-plus-a-good-bet'],
      answer: `Use one 52-card deck. Each player bets an <strong>Ante</strong> (and optionally <strong>Pair Plus</strong>), gets three cards, then folds or bets a <strong>Play</strong> equal to the Ante. The dealer needs <strong>queen high</strong> to qualify. Whoever deals is the bank and wins the house edge, ${p2(ante)} of each Ante, so <strong>pass the deal to the left every hand</strong> (or every shoe) so everyone banks equally.`,
      top: L.steps([
        ['Bets', 'Each player puts out an Ante, plus a Pair Plus bet if they like. Agree on limits first.'],
        ['Deal', 'Three cards to each player and three to the dealer, all face down.'],
        ['Play or fold', 'Each player looks and either folds (losing the Ante; a Pair Plus bet still pays on their cards) or bets a Play equal to the Ante. Play Q-6-4 or better.'],
        ['Showdown', 'The dealer flips. No queen high: Ante pays 1 to 1, Play pushes. Otherwise the higher hand wins Ante and Play at 1 to 1.'],
      ]),
      body: `<h2>Payouts to use</h2>
<table class="odds"><thead><tr><th>Hand</th><th>Ante bonus</th><th>Pair Plus</th></tr></thead><tbody>
<tr><td>Straight flush</td><td>5 to 1</td><td>40 to 1</td></tr>
<tr><td>Three of a kind</td><td>4 to 1</td><td>30 to 1</td></tr>
<tr><td>Straight</td><td>1 to 1</td><td>6 to 1</td></tr>
<tr><td>Flush</td><td>–</td><td>4 to 1</td></tr>
<tr><td>Pair</td><td>–</td><td>1 to 1</td></tr>
</tbody></table>
<p class="small">The ante bonus pays even if the dealer wins or doesn't qualify. With these payouts the house edge is ${p2(ante)} of the Ante and ${p2(pp)} of Pair Plus.</p>
<h2>Hand ranks are different</h2>
<p>With three cards, a <b>straight beats a flush</b>, because straights are rarer. Order: straight flush, three of a kind, straight, flush, pair, high card. A-2-3 is a straight.</p>
<h2>Rotating the bank fairly</h2>
<p>The dealer is the house, so they win ${p2(ante)} of every Ante on average (and ${p2(pp)} of Pair Plus). At a table of 5 with $5 Antes, that's about ${'$' + (4 * 5 * ante).toFixed(2)} a hand to the dealer from the other four players. Pass the deal one seat to the left after every hand so each player banks as often as the others. Over an evening it evens out.</p>
<h2>Small house rules that help</h2>
<p>Set a maximum bet so the bank can cover everyone. Shuffle every hand. If one player wants to bank all night, they should pay the others for the privilege, or skip Pair Plus so the edge is smaller.</p>`,
      rule: 'Pass the deal every hand. The bank wins the house edge, so share it.',
      quiz: ['In Three Card Poker, which hand is higher: a flush or a straight?', [['A straight', 'Right. With three cards, straights are rarer than flushes, so they rank higher.'], ['A flush', 'In five-card poker, yes. In Three Card Poker, a straight beats a flush.'], ['They tie', 'They don\'t: a straight ranks higher.']], 0],
      faq: [
        ['What do you need to play Three Card Poker at home?', 'One standard deck, chips, and the payout table. Any number of players up to about 6.'],
        ['Who has the advantage in home Three Card Poker?', `Whoever deals. They play the house and win ${p2(ante)} of each Ante on average, so rotate the deal.`],
      ],
    });
  }

  return out.map(a => Object.assign({ date: D, body: '' }, a));
};
