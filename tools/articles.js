/*
 * Long-form articles for the blog (learn/blog/). Each one targets something people actually search
 * for and sends readers to the matching table or trainer in the app. Numbers that the engines can
 * compute are passed in (ctx); the rest are standard published values, stated with their rules.
 */
'use strict';
module.exports = function (ctx) {
  const bj = ctx.bjEdge, bjP = (bj * 100).toFixed(2) + '%';
  const sb = name => ctx.SB.BETS.filter(b => b.name === name)[0];
  const sp = x => (x * 100).toFixed(2) + '%';
  const sideRows = ctx.SB.BETS.slice().sort((a, b) => b.edge - a.edge).map(b => `<tr><td><a href="side-bets/${ctx.sbSlug(b)}.html">${b.name}</a></td><td>${ctx.SB_GAME[b.game][0]}</td><td>${sp(b.edge)}</td></tr>`).join('');
  const D = '2026-12-05';
  const app = h => '../index.html' + h;

  return [
    {
      slug: 'how-to-get-an-edge-at-the-casino',
      title: 'How to Get an Edge on the House at the Casino (An Honest Guide)',
      desc: 'Which casino games can actually be beaten, which bets lose the least, and how card counting turns the edge in your favor. Real percentages, no systems.',
      h1: 'How to get an edge on the house at the casino',
      kicker: 'Start here',
      app: '#count',
      cta: ['Practice before you play', 'Play every table with free play money. The coach shows the odds and the best move, then turn it off and see how you really do.', 'Open the casino'],
      body: `<p class="lede">Almost every bet in a casino is built to lose a small, fixed share of your money over time. That share is the <b>house edge</b>. You can't make it disappear by picking lucky numbers or following a betting system, but you can do three things that actually work.</p>
<h2>1. Play the games with the smallest edge</h2>
<p>The difference between games is enormous. A $25 bettor playing 60 rounds an hour loses, on average:</p>
<table class="odds"><thead><tr><th>Bet</th><th>House edge</th><th>Average loss per hour</th></tr></thead><tbody>
<tr><td>Blackjack, perfect basic strategy</td><td>${bjP}</td><td>$${(25 * 60 * bj).toFixed(0)}</td></tr>
<tr><td>Craps pass line with full odds</td><td>under 0.5%</td><td>under $8</td></tr>
<tr><td>Baccarat, Banker</td><td>1.06%</td><td>$16</td></tr>
<tr><td>Three Card Poker, ante and play</td><td>3.37%</td><td>$51</td></tr>
<tr><td>American roulette (double zero)</td><td>5.26%</td><td>$79</td></tr>
<tr><td>Blackjack Lucky Ladies side bet</td><td>${sp(sb('Lucky Ladies').edge)}</td><td>$${(25 * 60 * sb('Lucky Ladies').edge).toFixed(0)}</td></tr>
</tbody></table>
<p>Same table, same dealer, and the side bet costs about thirty times the main game. Picking the right bet is the single biggest decision most players make. See <a href="best-and-worst-casino-bets.html">the best and worst bets in the casino</a>.</p>
<h2>2. Make the right decision every time</h2>
<p>In blackjack, Three Card Poker and poker, your choices change the odds. A player who guesses at blackjack gives the house 2% or more. A player who follows <a href="blackjack-basic-strategy.html">basic strategy</a> cuts that to ${bjP}. Most players think they know basic strategy and still make a few costly mistakes an hour: standing on 12 against a 2, not splitting 8s against a 10, taking insurance.</p>
<h2>3. Count cards, the one legal way to flip the edge</h2>
<p>Blackjack is the only common table game where the odds change as the cards come out. When the cards left in the shoe are rich in tens and Aces, the player has the edge. <a href="how-to-count-cards-in-blackjack.html">Counting cards</a> tracks that, and a counter bets more when the count is high and the minimum when it isn't. A skilled counter playing a 6-deck shoe with a sensible bet spread earns roughly 0.5% to 1% of the money they bet. It's real, small, and takes practice to do without mistakes.</p>
<h2>What doesn't work</h2>
<ul><li><b>Betting systems</b> such as the Martingale (doubling after a loss) don't change the edge. They trade many small wins for a rare, very large loss.</li>
<li><b>Hot and cold streaks.</b> Dice, wheels and freshly shuffled cards have no memory.</li>
<li><b>"Due" numbers.</b> A number that hasn't hit in 100 spins is exactly as likely as any other on the next spin.</li></ul>
<h2>Where to start</h2>
<p>Learn basic strategy first, because counting is worthless without it. Then learn the running count, the true count and the bet ramp. The <a href="${app('#count')}">card counting trainer</a> walks through each step and tracks whether you're getting better.</p>`,
      faq: [
        ['Can you beat the casino?', 'In most games, no: the house edge is built into the payouts. Blackjack is the exception. A card counter who also plays perfect basic strategy can get a small edge of about 0.5% to 1%.'],
        ['What casino game has the best odds?', `Blackjack with basic strategy (about ${bjP} with common US rules), the craps pass line with odds, and the Banker bet in baccarat (1.06%) are the best common bets.`],
        ['Do betting systems work?', 'No. Every bet has the same edge no matter how much you bet or in what order, so a system only changes the pattern of wins and losses, not the average.'],
      ],
    },
    {
      slug: 'how-to-count-cards-in-blackjack',
      title: 'How to Count Cards in Blackjack: The Hi-Lo System for Beginners',
      desc: 'Learn the Hi-Lo card counting system step by step: card values, the running count, the true count, how much to bet and how much of an edge it gives you.',
      h1: 'How to count cards in blackjack: Hi-Lo for beginners',
      kicker: 'Card counting',
      app: '#count',
      cta: ['Practice the count', 'Flash cards at your own speed, convert to a true count, and learn the bet ramp. Your progress is tracked so you know when you\'re ready.', 'Open the counting trainer'],
      body: `<p class="lede">Card counting isn't memorizing every card. It's keeping one number in your head that tells you whether the cards left in the shoe favor you or the dealer. The most popular system, Hi-Lo, uses three values.</p>
<h2>Step 1: Learn the card values</h2>
<table class="odds"><thead><tr><th>Cards</th><th>Count value</th><th>Why</th></tr></thead><tbody>
<tr><td>2, 3, 4, 5, 6</td><td>+1</td><td>Small cards help the dealer. When they leave, the shoe gets better for you.</td></tr>
<tr><td>7, 8, 9</td><td>0</td><td>Roughly neutral.</td></tr>
<tr><td>10, J, Q, K, A</td><td>−1</td><td>Big cards make blackjacks and dealer busts. When they leave, the shoe gets worse for you.</td></tr>
</tbody></table>
<p>There are as many +1 cards as −1 cards, so a full deck counts to exactly zero.</p>
<h2>Step 2: Keep the running count</h2>
<p>Start at 0 after the shuffle. Add the value of every card you see: yours, the other players' and the dealer's. If the first hand shows 5, 9, K, 3, 2 and an Ace, the running count is +1 + 0 − 1 + 1 + 1 − 1 = <b>+1</b>.</p>
<p>The trick pros use is cancelling: a small card and a big card together are 0, so you can skip the pair. Aim to count a full deck in under 25 seconds without a mistake before you think about a real table.</p>
<h2>Step 3: Convert to the true count</h2>
<p>A running count of +6 means a lot more with one deck left than with five. So divide by the decks remaining: <b>true count = running count ÷ decks left</b>. Estimate the decks left by looking at the discard tray. See <a href="running-count-vs-true-count.html">running count vs. true count</a> for worked examples.</p>
<h2>Step 4: Bet with the count</h2>
<p>Each point of true count is worth about 0.5% to the player. Off the top of a 6-deck shoe you start around ${bjP} behind, so the edge swings your way at about +2. A simple bet ramp:</p>
<table class="odds"><thead><tr><th>True count</th><th>+1 or less</th><th>+2</th><th>+3</th><th>+4</th><th>+5 or more</th></tr></thead><tbody><tr><td>Bet (units)</td><td>1</td><td>2</td><td>4</td><td>6</td><td>8</td></tr></tbody></table>
<h2>Step 5: Learn the count plays</h2>
<p>A handful of decisions change with the count. The biggest is insurance: take it at a true count of +3 or higher. Next is standing on 16 against a 10 at any positive count. See <a href="card-counting-index-plays.html">the count plays that matter most</a>.</p>
<h2>How much does it make?</h2>
<p>With good rules and a 1-to-8 spread, a skilled counter earns roughly 0.5% to 1% of everything they bet. At $25 a unit that's around $10 to $25 an hour on average, with large swings. Counting is a long game, and it only works if you never lose the count and play basic strategy perfectly.</p>
<div class="box"><h3>Is it legal?</h3><p>Yes, counting in your head is legal in the US. Using any device to count is a crime in Nevada and elsewhere. Casinos can ask a counter to stop playing blackjack. <a href="is-card-counting-illegal.html">More on the law</a>.</p></div>`,
      faq: [
        ['Is card counting hard?', 'The math is simple: add +1, 0 or −1 per card. The hard part is doing it quickly and perfectly while playing, talking and betting. Most people need a few weeks of regular practice.'],
        ['What is the best card counting system for beginners?', 'Hi-Lo. It uses only three values, it\'s the most widely taught system, and the published strategy changes (index plays) are built for it.'],
        ['How much of an edge does card counting give?', 'About 0.5% to 1% of the total amount bet for a skilled counter using a 1-to-8 bet spread in a 6-deck game. It depends on the rules and how deep the dealer deals.'],
      ],
    },
    {
      slug: 'running-count-vs-true-count',
      title: 'Running Count vs. True Count: How to Convert and Size Your Bets',
      desc: 'Why card counters divide the running count by the decks left, how to estimate decks from the discard tray, and how the true count sets your bet and your edge.',
      h1: 'Running count vs. true count',
      kicker: 'Card counting',
      app: '#count',
      cta: ['Drill the conversion', 'The trainer shows a running count and a discard tray. You give the true count and the bet, and it grades you.', 'Practice true count'],
      body: `<p class="lede">The running count tells you which direction the shoe is leaning. The true count tells you how hard. You need the true count to know how much to bet.</p>
<h2>Why divide?</h2>
<p>A running count of +6 means six more big cards than small cards are left. If there are six decks left, those six extra big cards are spread thin: one per deck. If there's one deck left, all six are packed into 52 cards. Same running count, very different shoe.</p>
<h2>Worked examples</h2>
<table class="odds"><thead><tr><th>Running count</th><th>Decks left</th><th>True count</th></tr></thead><tbody>
<tr><td>+6</td><td>3</td><td>+2</td></tr><tr><td>+6</td><td>1.5</td><td>+4</td></tr><tr><td>+9</td><td>4</td><td>+2 (2.25, drop the fraction)</td></tr><tr><td>−4</td><td>2</td><td>−2</td></tr></tbody></table>
<p>Most counters drop the fraction (round toward zero). It's simple and keeps you on the conservative side.</p>
<h2>Estimating decks left</h2>
<p>Don't count cards remaining. Look at the discard tray, which sits next to the dealer, and estimate how many decks are in it to the nearest half deck. In a 6-deck shoe, a tray holding 2½ decks means about 3½ are left. Practicing with a real discard tray, or the one in the trainer, makes this quick.</p>
<h2>What the true count means for your edge</h2>
<p>Each +1 of true count moves the edge about 0.5% toward you. Starting from about ${bjP} for the house:</p>
<table class="odds"><thead><tr><th>True count</th><th>Your approximate edge</th><th>Bet</th></tr></thead><tbody>
${[0, 1, 2, 3, 4, 5].map(t => { const e = -bj + 0.005 * t; return `<tr><td>${t > 0 ? '+' : ''}${t}</td><td>${e >= 0 ? '+' : '−'}${Math.abs(e * 100).toFixed(2)}%</td><td>${[1, 1, 2, 4, 6, 8][t]} unit${t >= 2 ? 's' : ''}</td></tr>`; }).join('')}
</tbody></table>
<p>The count is negative more often than it's high, so most hands are played at the minimum. The money is made on the few hands where the shoe is rich.</p>`,
      faq: [
        ['How do you calculate the true count?', 'Divide the running count by the number of decks left to be dealt, then drop the fraction. A running count of +8 with 2 decks left is a true count of +4.'],
        ['Do you need a true count in single deck?', 'In single and double deck games many counters skip the division or use half-decks, but the idea is the same: the fewer cards left, the more each point of count matters.'],
      ],
    },
    {
      slug: 'card-counting-index-plays',
      title: 'Card Counting Index Plays: The Illustrious 18 Plays That Matter Most',
      desc: 'The blackjack strategy changes card counters make at certain true counts: insurance at +3, 16 vs 10, 12 vs 3 and more. Which ones matter and how to learn them.',
      h1: 'The count plays that matter most',
      kicker: 'Card counting',
      app: '#count',
      cta: ['Learn the plays', 'The trainer deals each count play at different true counts until you know where it flips. Turn on count practice and the blackjack table grades them too.', 'Practice count plays'],
      body: `<p class="lede">Basic strategy is built for a neutral shoe. When the count moves, a few decisions flip. These changes are called <b>index plays</b>, and the most valuable ones are known as the Illustrious 18.</p>
<p>Each play has an index, a true count. At or above it you make one play, below it you make the other.</p>
<table class="odds"><thead><tr><th>Hand</th><th>Index</th><th>At or above</th><th>Below</th></tr></thead><tbody>
${ctx.IDX.map(x => `<tr><td>${x.name}</td><td>${x.idx > 0 ? '+' : x.idx < 0 ? '−' : ''}${Math.abs(x.idx)}</td><td>${x.hi}</td><td>${x.lo}</td></tr>`).join('')}
</tbody></table>
<p class="small">Commonly published Hi-Lo indexes for 6-deck games, dealer hits soft 17. They shift slightly with the rules.</p>
<h2>Insurance is the big one</h2>
<p>Insurance pays 2 to 1, so it breaks even when a third of the unseen cards are tens. In a neutral shoe it costs about ${sp(sb('Insurance').edge)}. At a true count of +3, enough tens are left that it turns profitable. This single play is worth more than any other count play.</p>
<h2>16 against a 10</h2>
<p>Basic strategy says hit. But it's close, and any positive count makes standing better, because more of the cards that would bust you are left. This comes up often, which is why it ranks second.</p>
<h2>Learn them in order</h2>
<p>Don't try to memorize all of them at once. Learn insurance, 16 vs 10 and 15 vs 10 first. Then the 12s against small cards. A counter who knows just the top six captures most of the value.</p>`,
      faq: [
        ['What are the Illustrious 18?', 'A list of the 18 strategy changes worth the most to a Hi-Lo card counter, published by Don Schlesinger. Insurance at +3 and standing on 16 vs 10 at 0 or higher are the most valuable.'],
        ['When should you take insurance when counting cards?', 'At a true count of +3 or higher in Hi-Lo. Below that, insurance loses money.'],
      ],
    },
    {
      slug: 'is-card-counting-illegal',
      title: 'Is Card Counting Illegal? What Casinos Can and Can\'t Do',
      desc: 'Card counting in your head is legal in the US. Here\'s what is illegal, when casinos can ask you to leave, and how they spot counters.',
      h1: 'Is card counting illegal?',
      kicker: 'Card counting',
      app: '#count',
      cta: ['Practice at home', 'The trainer is for practice at home. Learn the count here, then do it in your head at the table.', 'Open the trainer'],
      body: `<p class="lede">No. Keeping track of the cards in your head is legal everywhere in the US. Using your brain to play well isn't cheating. A few things around it are illegal, though, and casinos have wide freedom to respond.</p>
<h2>What's illegal</h2>
<ul><li><b>Devices.</b> Using a phone, app, computer or any device to count or calculate at the table is a crime in Nevada and in most gaming states. That includes apps like this one: practice at home, never at the table.</li>
<li><b>Working with the dealer</b> or marking cards is cheating.</li></ul>
<h2>What casinos can do</h2>
<p>A casino is private property. In Nevada and most states it can refuse your blackjack action, limit your bets or ask you to leave. New Jersey is different: a 1982 court ruling means Atlantic City casinos can't bar counters, but they can shuffle more often and limit bets.</p>
<h2>How casinos spot counters</h2>
<ul><li>A big jump in bet size right after a high count.</li><li>Playing only part of the shoe, then leaving when the count drops.</li><li>Unusual plays like standing on 16 against a 10 or taking insurance on a weak hand, which match index plays.</li></ul>
<h2>The honest bottom line</h2>
<p>Counting is legal, and it's one of the few ways to beat a casino game. It's also slow money with big swings, and casinos don't like it. Even if you never count for real, learning it teaches you more about blackjack odds than anything else.</p>`,
      faq: [
        ['Is card counting illegal in Las Vegas?', 'No. Counting in your head is legal in Nevada. Using a device to count is a crime. Casinos can ask a counter to stop playing blackjack or leave.'],
        ['Can you go to jail for card counting?', 'Not for counting in your head. People have been prosecuted for using hidden devices to count.'],
      ],
    },
    {
      slug: 'best-and-worst-casino-bets',
      title: 'The Best and Worst Bets in the Casino, Ranked by House Edge',
      desc: 'Every common casino bet ranked by house edge, from the craps odds bet at 0% to keno and side bets over 20%. Know which bets to make and which to skip.',
      h1: 'The best and worst bets in the casino',
      kicker: 'Best bets',
      app: '#lobby',
      cta: ['Play the good bets', 'Every table shows its house edge, and the coach explains why each bet costs what it does.', 'Open the casino'],
      body: `<p class="lede">The house edge is the share of each bet the casino keeps over time. It ranges from zero to more than a quarter of your money, often on the same table.</p>
<h2>The best bets</h2>
<table class="odds rank"><thead><tr><th>Bet</th><th>House edge</th></tr></thead><tbody>
<tr class="good"><td><a href="craps/odds.html">Craps odds bet</a> (behind the pass line)</td><td>0%</td></tr>
<tr class="good"><td>Blackjack with perfect basic strategy</td><td>${bjP}</td></tr>
<tr class="good"><td><a href="craps/dont-pass.html">Craps don't pass</a></td><td>1.36%</td></tr>
<tr class="good"><td>Baccarat Banker</td><td>1.06%</td></tr>
<tr class="good"><td>Baccarat Player</td><td>1.24%</td></tr>
<tr class="good"><td><a href="craps/pass-line.html">Craps pass line</a></td><td>1.41%</td></tr>
<tr class="good"><td>Craps place 6 or 8</td><td>1.52%</td></tr>
</tbody></table>
<h2>The middle</h2>
<table class="odds rank"><thead><tr><th>Bet</th><th>House edge</th></tr></thead><tbody>
<tr><td>Three Card Poker Pair Plus (good pay table)</td><td>2.32%</td></tr>
<tr><td>European roulette (single zero)</td><td>2.70%</td></tr>
<tr><td>Three Card Poker ante and play</td><td>3.37%</td></tr>
<tr><td>Craps place 5 or 9</td><td>4.00%</td></tr>
<tr><td>American roulette (double zero)</td><td>5.26%</td></tr>
</tbody></table>
<h2>The worst bets</h2>
<table class="odds rank"><thead><tr><th>Bet</th><th>House edge</th></tr></thead><tbody>
<tr class="avoid"><td>Blackjack insurance</td><td>${sp(sb('Insurance').edge)}</td></tr>
<tr class="avoid"><td>Roulette five-number bet (0, 00, 1, 2, 3)</td><td>7.89%</td></tr>
<tr class="avoid"><td>Craps hard 6 or 8</td><td>9.09%</td></tr>
<tr class="avoid"><td>Baccarat Tie (8 to 1)</td><td>14.36%</td></tr>
<tr class="avoid"><td>Craps any 7</td><td>16.67%</td></tr>
<tr class="avoid"><td>Craps Fire Bet</td><td>${sp(sb('Fire Bet').edge)}</td></tr>
<tr class="avoid"><td>Blackjack Lucky Ladies</td><td>${sp(sb('Lucky Ladies').edge)}</td></tr>
</tbody></table>
<h2>The pattern</h2>
<p>The best bets are the plain ones in the middle of the table. The worst ones have the biggest payouts printed on the felt: they're designed to look exciting. If a bet pays 30 to 1 or more, check the odds before you make it. See <a href="are-side-bets-worth-it.html">are side bets worth it?</a></p>`,
      faq: [
        ['What is the best bet in a casino?', 'The craps odds bet, which has no house edge at all. You can only make it behind a pass or don\'t pass bet. Blackjack with basic strategy and baccarat Banker are next.'],
        ['What is the worst bet in a casino?', 'Among table bets, big-payout side bets like Lucky Ladies and the Fire Bet are the worst, costing 20% or more. Keno and most slot machines are also very expensive.'],
      ],
    },
    {
      slug: 'blackjack-basic-strategy',
      title: 'Blackjack Basic Strategy: Cut the House Edge Under 1%',
      desc: `How blackjack basic strategy works, the plays most people get wrong, and why it brings the house edge down to about ${bjP}. With a full chart.`,
      h1: 'Blackjack basic strategy',
      kicker: 'Blackjack',
      app: '#blackjack',
      cta: ['Play with a coach', 'The coach shows the best move and the exact odds of every option on every hand. Turn it off to test yourself.', 'Play blackjack'],
      body: `<p class="lede">Basic strategy is the mathematically best way to play every blackjack hand. It was worked out by computer decades ago, and it brings the house edge down to about <b>${bjP}</b> with common US rules (6 decks, blackjack pays 3 to 2, dealer hits soft 17, double after split).</p>
<h2>The ideas behind it</h2>
<ul><li><b>The dealer has no choices.</b> They must hit until 17. When they show a 4, 5 or 6, they bust often, so you stand on weak totals and let them.</li>
<li><b>Against a 7 or higher, assume a 10 underneath.</b> The dealer will usually make a strong hand, so you hit until 17.</li>
<li><b>Double when you're ahead.</b> 11 against anything but an Ace, 10 against 9 or less, and soft hands against a weak dealer card.</li>
<li><b>Always split Aces and 8s. Never split 10s or 5s.</b></li></ul>
<h2>The plays most people get wrong</h2>
<table class="odds"><thead><tr><th>Hand</th><th>Right play</th><th>Common mistake</th></tr></thead><tbody>
<tr><td><a href="blackjack/hard-12-vs-2.html">12 vs. 2</a></td><td>Hit</td><td>Stand</td></tr>
<tr><td><a href="blackjack/pair-8s-vs-10.html">8, 8 vs. 10</a></td><td>Split</td><td>Hit or stand</td></tr>
<tr><td><a href="blackjack/soft-18-vs-9.html">Soft 18 vs. 9</a></td><td>Hit</td><td>Stand</td></tr>
<tr><td><a href="blackjack/hard-11-vs-10.html">11 vs. 10</a></td><td>Double</td><td>Hit</td></tr>
<tr><td>Insurance</td><td>Never</td><td>"Protect" a good hand</td></tr>
</tbody></table>
<h2>Learning it</h2>
<p>Start with the hard totals, then soft hands, then pairs. Look up any hand in the <a href="blackjack/index.html">full chart</a>, where every cell links to the exact odds. Then play with the coach on until you stop seeing corrections, and switch it off to see if it stuck.</p>
<p>Once basic strategy is automatic, you're ready to <a href="how-to-count-cards-in-blackjack.html">learn to count cards</a>.</p>`,
      faq: [
        ['What is the house edge with basic strategy?', `About ${bjP} for 6 decks, 3 to 2 blackjack, dealer hits soft 17 and double after split. Better rules, like the dealer standing on soft 17, lower it further.`],
        ['Should you always split 8s?', 'Yes. 16 is the worst hand in blackjack. Two hands starting with 8 lose less on average, even against a 10 or an Ace.'],
      ],
    },
    {
      slug: 'are-side-bets-worth-it',
      title: 'Are Blackjack Side Bets Worth It? 21+3, Perfect Pairs and Lucky Ladies',
      desc: 'Side bets pay big but cost 3% to 25% of every bet. Every common blackjack, craps, baccarat and Three Card Poker side bet ranked by house edge.',
      h1: 'Are side bets worth it?',
      kicker: 'Side bets',
      app: '#blackjack',
      cta: ['See them side by side', 'Every table in the app has a Side bets button that puts each one next to the main bet.', 'Open the casino'],
      body: `<p class="lede">Almost never. Side bets are where casinos make their easiest money. They pay off big and rarely, and they cost several times what the main bet does.</p>
<table class="odds rank"><thead><tr><th>Side bet</th><th>Game</th><th>House edge</th></tr></thead><tbody>${sideRows}</tbody></table>
<h2>Why they look tempting</h2>
<p>A 25 to 1 or 1000 to 1 payout printed on the felt is designed to catch your eye. The catch is how rarely it hits. Lucky Ladies pays 1000 to 1 for the queen of hearts pair with a dealer blackjack, which happens about once in 68,700 hands. Most of its wins are the small "any 20" payout, which pays far less than it should.</p>
<h2>The exceptions</h2>
<p>Pair Plus in Three Card Poker, with the full pay table, costs 2.32%: less than the ante. The Player side of the baccarat Dragon Bonus is 2.65%. Both still cost more than the best main bets at the same table.</p>
<h2>A quick rule</h2>
<p>If the main bet costs about 1% and the side bet costs 5%, a $5 side bet on every hand costs about as much as raising your main bet by $25. Read the pay table on the felt: the same side bet can have a much higher edge at one casino than another.</p>`,
      faq: [
        ['Is 21+3 a good bet?', `No. The flat 9 to 1 version costs ${sp(sb('21+3').edge)}, several times the main blackjack bet. The version with a 100 to 1 top prize costs more.`],
        ['Is Perfect Pairs worth it?', `No. It costs ${sp(sb('Perfect Pairs').edge)} with the common 25/12/6 pay table. A perfect pair from a 6-deck shoe is about 1 in 62.`],
      ],
    },
    {
      slug: 'craps-strategy-best-bets',
      title: 'Craps Strategy: The Best Bets and the Ones to Avoid',
      desc: 'The best craps strategy is simple: pass line, take the odds, and skip the center of the table. House edge for every common craps bet.',
      h1: 'Craps strategy: the best bets',
      kicker: 'Craps',
      app: '#craps',
      cta: ['Roll for free', 'Practice the pass line and odds with play money. The coach shows the edge of every bet before you make it.', 'Play craps'],
      body: `<p class="lede">Craps has some of the best bets in the casino and some of the worst, sometimes inches apart on the same layout. The strategy is mostly about knowing which is which.</p>
<h2>The simple strategy that works</h2>
<ol><li>Bet the <a href="craps/pass-line.html">pass line</a> (1.41%) or don't pass (1.36%).</li>
<li>When a point is set, <b>take the odds</b> behind it. The odds bet pays true odds and has no house edge, so the more of your money is on odds, the lower your overall edge.</li>
<li>If you want more action, use come bets with odds, or place the 6 and 8 (1.52%).</li></ol>
<p>With 3-4-5x odds, pass line plus full odds costs about 0.37% of the total bet.</p>
<h2>Bets to skip</h2>
<table class="odds rank"><thead><tr><th>Bet</th><th>House edge</th></tr></thead><tbody>
<tr class="avoid"><td>Field (2 and 12 pay double)</td><td>5.56%</td></tr><tr class="avoid"><td>Big 6 or Big 8</td><td>9.09%</td></tr>
<tr class="avoid"><td>Hard 6 or 8</td><td>9.09%</td></tr><tr class="avoid"><td>Hard 4 or 10</td><td>11.11%</td></tr>
<tr class="avoid"><td>Any craps</td><td>11.11%</td></tr><tr class="avoid"><td>Any 7</td><td>16.67%</td></tr>
<tr class="avoid"><td>Fire Bet</td><td>${sp(sb('Fire Bet').edge)}</td></tr></tbody></table>
<p>See <a href="craps/index.html">every craps bet ranked</a>, and the <a href="craps-bet-sizes.html">right bet sizes for place and odds bets</a>.</p>`,
      faq: [
        ['What is the best bet in craps?', 'The odds bet behind the pass line. It has no house edge. You must make a pass or come bet first.'],
        ['Is the field bet good?', 'No. It wins on seven numbers but loses on the four most common ones (5, 6, 7, 8). It costs 2.78% at best and 5.56% if 12 pays only double.'],
      ],
    },
    {
      slug: 'craps-bet-sizes',
      title: 'Craps Bet Sizes: The Right Amounts for Place and Odds Bets',
      desc: 'Place the 6 and 8 in multiples of $6, the 5, 9, 4 and 10 in $5s, and take odds in amounts that pay in full. A chart of every bet and what the wrong amount costs.',
      h1: 'Craps bet sizes: the amounts that pay in full',
      kicker: 'Craps',
      app: '#craps',
      cta: ['Practice the amounts', 'The craps table has a Bet sizes chart, and the coach flags any bet that will be shorted.', 'Play craps'],
      body: (() => {
        const W = { 4: 3, 5: 4, 6: 5, 8: 5, 9: 4, 10: 3 }, f = (a, r) => Math.floor(a * r + 1e-9);
        const e = (n, r, a, lay) => { const w = lay ? 6 / (W[n] + 6) : W[n] / (W[n] + 6); const x = -(w * f(a, r) - (1 - w) * a) / a; return x < 1e-9 ? '0%' : (x * 100).toFixed(2) + '%'; };
        const R = [
          ['Place 6 or 8', 6, 7 / 6, '7 to 6', '$6', 6, 5], ['Place 5 or 9', 5, 7 / 5, '7 to 5', '$5', 5, 6], ['Place 4 or 10', 4, 9 / 5, '9 to 5', '$5', 5, 6],
          ['Odds on 6 or 8', 6, 6 / 5, '6 to 5', '$5', 5, 6], ['Odds on 5 or 9', 5, 3 / 2, '3 to 2', '$2 (even amounts)', 6, 5], ['Odds on 4 or 10', 4, 2, '2 to 1', 'Any amount', 5, 0],
          ['Lay odds on 6 or 8', 6, 5 / 6, '5 to 6', '$6', 6, 5, 1], ['Lay odds on 5 or 9', 5, 2 / 3, '2 to 3', '$3', 6, 5, 1], ['Lay odds on 4 or 10', 4, 1 / 2, '1 to 2', '$2', 6, 5, 1],
        ];
        return `<p class="lede">Craps tables don't pay cents. When a payout doesn't come out to a whole dollar, it's rounded down, and the house edge on that bet goes up. Betting in the right multiples fixes that.</p>
<table class="odds"><thead><tr><th>Bet</th><th>Pays</th><th>Bet in multiples of</th><th>Right amount</th><th>Wrong amount</th></tr></thead><tbody>
${R.map(r => `<tr><td>${r[0]}</td><td>${r[3]}</td><td><b>${r[4]}</b></td><td>$${r[5]}: ${e(r[1], r[2], r[5], r[7])}</td><td>${r[6] ? `$${r[6]}: ${e(r[1], r[2], r[6], r[7])}` : '–'}</td></tr>`).join('')}
</tbody></table>
<p class="small">House edge for each amount, counting the rounding. Odds bets have no edge when paid in full.</p>
<h2>The 6 and 8: bet $6, not $5</h2>
<p>Place bets on 6 and 8 pay 7 to 6. A $6 bet wins $7 and the edge is 1.52%, one of the better bets on the table. A $5 bet should win $5.83, but the table pays $5, and the edge jumps to ${e(6, 7 / 6, 5)}. That's six times as expensive for one dollar less.</p>
<h2>The 5, 9, 4 and 10: bet in $5s</h2>
<p>These pay 7 to 5 (5 and 9) and 9 to 5 (4 and 10), so $5 units pay in full. Even then, placing the 4 or 10 costs 6.67%. Many casinos let you <b>buy</b> the 4 or 10 instead: it pays true odds (2 to 1) for a 5% commission. If the commission is only taken when you win, buying costs 1.67%.</p>
<h2>Odds: match the payout</h2>
<p>Odds behind the pass line pay true odds and have no house edge, but only if they're paid in full:</p>
<ul><li><b>6 or 8:</b> pays 6 to 5, so bet in $5s. $10 odds pays $12.</li><li><b>5 or 9:</b> pays 3 to 2, so bet even amounts. $10 odds pays $15; $5 odds pays $7 instead of $7.50.</li><li><b>4 or 10:</b> pays 2 to 1, so any amount works.</li></ul>
<p>A common setup at a $5 table is "3-4-5x odds": take $15 odds on 4 or 10, $20 on 5 or 9, and $25 on 6 or 8. Every one of those pays in full.</p>
<h2>Laying odds on don't pass</h2>
<p>Lay odds run the other way: you risk more to win less. Lay in multiples of $6 against 6 or 8, $3 against 5 or 9, and $2 against 4 or 10.</p>
<p>See every bet ranked in <a href="craps-strategy-best-bets.html">craps strategy: the best bets</a>.</p>`;
      })(),
      faq: [
        ['Why do you place the 6 and 8 for $6 in craps?', 'They pay 7 to 6, so $6 wins exactly $7. A $5 bet is rounded down to a $5 win, which raises the house edge from 1.52% to 9.09%.'],
        ['How much should you bet on odds in craps?', 'Multiples of $5 on 6 and 8, even amounts on 5 and 9, and any amount on 4 and 10. Those pay in full, so the odds bet keeps its zero house edge.'],
      ],
    },
    {
      slug: 'baccarat-strategy',
      title: 'Baccarat Strategy: Why Banker Is the Best Bet (and the Tie Isn\'t)',
      desc: 'The only baccarat strategy that matters: bet Banker, skip the Tie and the side bets. Exact odds for Player, Banker, Tie, Dragon 7 and Panda 8.',
      h1: 'Baccarat strategy: bet Banker',
      kicker: 'Baccarat',
      app: '#baccarat',
      cta: ['Play baccarat', 'Watch the drawing rules play out, and see the edge of every bet before you place it.', 'Play baccarat'],
      body: `<p class="lede">In baccarat the cards play themselves. The only decision you make is which bet to place, which makes it the whole strategy.</p>
<table class="odds rank"><thead><tr><th>Bet</th><th>Wins</th><th>House edge</th></tr></thead><tbody>
<tr class="good"><td>Banker (5% commission)</td><td>45.86%</td><td>1.06%</td></tr>
<tr class="good"><td>Player</td><td>44.62%</td><td>1.24%</td></tr>
<tr class="avoid"><td>Tie (8 to 1)</td><td>9.52%</td><td>14.36%</td></tr>
<tr class="avoid"><td>Dragon 7 (EZ Baccarat)</td><td>2.25%</td><td>${sp(sb('Dragon 7').edge)}</td></tr>
<tr class="avoid"><td>Panda 8 (EZ Baccarat)</td><td>3.45%</td><td>${sp(sb('Panda 8').edge)}</td></tr></tbody></table>
<h2>Why Banker wins more</h2>
<p>The Banker hand acts last and draws by rules that use the Player's third card. That small information edge makes Banker win more often, which is why the casino takes a 5% commission on Banker wins. The <a href="baccarat/third-card-rules.html">third-card rules chart</a> shows exactly when each hand draws, and the <a href="baccarat/index.html">full baccarat odds</a> cover every bet.</p>
<h2>Patterns and scorecards</h2>
<p>Baccarat tables hand out scorecards and show "roads" of past results. They're fun, but each hand is dealt from a shuffled shoe, and past results don't predict the next one.</p>`,
      faq: [
        ['What is the best bet in baccarat?', 'Banker, at a 1.06% house edge even after the 5% commission. Player is close behind at 1.24%.'],
        ['Should you bet the Tie in baccarat?', 'No. At 8 to 1 the tie costs 14.36%, more than ten times the Banker bet.'],
      ],
    },
    {
      slug: 'three-card-poker-strategy',
      title: 'Three Card Poker Strategy: Play Q-6-4 or Better',
      desc: 'Three Card Poker strategy in one line: play queen-six-four or better, fold anything worse. Odds for the ante, play and Pair Plus bets.',
      h1: 'Three Card Poker strategy',
      kicker: 'Three Card Poker',
      app: '#threecard',
      cta: ['Practice the line', 'Play hands at the line and see the exact value of playing and folding each one.', 'Play Three Card Poker'],
      body: `<p class="lede">Three Card Poker has one decision: after seeing your three cards, play (match your ante) or fold. The best strategy fits in one line.</p>
<div class="box"><h3>Play queen-six-four or better. Fold anything lower.</h3><p>Any pair or better: always play. Queen-high: play if your second card is a 6 or higher, or it's a 6 and your third card is a 4 or higher. King-high and Ace-high: always play.</p></div>
<p>Following that rule gives a house edge of 3.37% on the ante, which works out to about 2.01% of the total amount you bet, since you often put out a play bet too.</p>
<h2>Why Q-6-4?</h2>
<p>The dealer needs queen-high to qualify. If they don't, your ante pays even money and your play bet pushes. A weak queen still wins often enough against non-qualifying dealer hands that playing loses less than folding.</p>
<p>See <a href="threecard/play-or-fold.html">every queen-high hand, play or fold</a> and the <a href="threecard/index.html">full Three Card Poker odds</a>.</p>
<h2>Pair Plus</h2>
<p>Pair Plus pays on your own hand. With the full pay table (flush pays 4 to 1) it costs 2.32%. Many casinos pay 3 to 1 on a flush, which pushes the edge to 7.28%. Check the felt.</p>`,
      faq: [
        ['What is the best strategy for Three Card Poker?', 'Play any hand of queen-six-four or better and fold anything lower. Never fold a pair.'],
      ],
    },
    {
      slug: 'roulette-odds-and-strategy',
      title: 'Roulette Odds: American vs. European, and Why No System Works',
      desc: 'Every roulette bet has the same house edge on a given wheel, so the only real strategy is picking the wheel. Single zero 2.70%, double zero 5.26%, triple zero 7.69%.',
      h1: 'Roulette odds and strategy',
      kicker: 'Roulette',
      app: '#roulette',
      cta: ['Spin for free', 'Try every bet on single, double and triple zero wheels and watch the edge change.', 'Play roulette'],
      body: `<p class="lede">On any given wheel, almost every roulette bet has the same house edge. Red, a single number or a corner all cost the same. The one choice that matters is the wheel.</p>
<table class="odds rank"><thead><tr><th>Wheel</th><th>Zeros</th><th>House edge</th></tr></thead><tbody>
<tr class="good"><td>European</td><td>0</td><td>2.70%</td></tr><tr><td>American</td><td>0, 00</td><td>5.26%</td></tr><tr class="avoid"><td>Triple zero</td><td>0, 00, 000</td><td>7.69%</td></tr></tbody></table>
<p>The exception is the American five-number bet (0, 00, 1, 2, 3), which costs 7.89%.</p>
<h2>Why systems don't work</h2>
<p>Martingale, D'Alembert, Fibonacci and the rest change how much you bet, not the odds of the spin. Every dollar you put on the table loses 5.26% on average on an American wheel, however the bets are arranged. The Martingale wins a little very often and loses a lot occasionally, and the table maximum guarantees the big loss eventually.</p>
<h2>What to do instead</h2>
<p>Play a single-zero wheel if you can find one. Bet an amount you're comfortable losing per hour: at $10 a spin and 40 spins an hour on an American wheel, that's about $21.</p>`,
      faq: [
        ['What is the best roulette bet?', 'On a single-zero wheel every bet costs 2.70%. On a double-zero wheel every bet costs 5.26%, except the five-number bet at 7.89%. The best choice is the wheel, not the bet.'],
        ['Does the Martingale work in roulette?', 'No. It doesn\'t change the house edge. It trades frequent small wins for rare large losses.'],
      ],
    },
    {
      slug: 'blackjack-insurance',
      title: 'Should You Take Insurance in Blackjack? Only When the Count Says So',
      desc: `Blackjack insurance costs about ${sp(0.074)} in a 6-deck game. Why it loses, why even money is the same bet, and the one time counters take it.`,
      h1: 'Should you take insurance in blackjack?',
      kicker: 'Blackjack',
      app: '#blackjack',
      cta: ['See it in action', 'When the dealer shows an Ace, the coach shows the real chance of a ten underneath, from the cards you can see.', 'Play blackjack'],
      body: `<p class="lede">No, unless you're counting cards and the count is high. Insurance is a side bet that the dealer has a ten in the hole. It pays 2 to 1, so it needs to win a third of the time to break even.</p>
<h2>The math</h2>
<p>In a 6-deck shoe, about 30.9% of the cards the dealer could have underneath are tens. At 2 to 1, that's a loss of about ${sp(sb('Insurance').edge)} of every insurance bet.</p>
<h2>Even money is the same bet</h2>
<p>When you have blackjack and the dealer shows an Ace, they'll offer "even money." Taking it is exactly the same as insuring your blackjack. Declining pays 3 to 2 about 69% of the time and pushes the rest, which averages more than the 1-to-1 you'd lock in.</p>
<h2>When counters take it</h2>
<p>At a Hi-Lo true count of +3 or higher, more than a third of the unseen cards are tens, and insurance becomes a winning bet. It's the most valuable <a href="card-counting-index-plays.html">count play</a> there is.</p>`,
      faq: [
        ['Is insurance ever a good bet in blackjack?', 'Only for card counters when the true count is +3 or higher. Otherwise it loses about 7.4% in a 6-deck game.'],
        ['Should you take even money on blackjack?', 'No. It\'s the same as insurance. Declining is worth more on average.'],
      ],
    },
  ].map(a => Object.assign({ date: D }, a));
};
