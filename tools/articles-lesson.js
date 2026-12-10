/*
 * Lesson-layout parts for the original guides in articles.js: the short answer, a picture,
 * numbered steps, the rule and a quick check. drop lists bits of the old body the new parts replace.
 */
'use strict';
module.exports = function (ctx) {
  const L = ctx.L, bj = ctx.bjEdge, bjP = (bj * 100).toFixed(2) + '%';
  const sp = x => (x * 100).toFixed(2) + '%';
  const sb = name => ctx.SB.BETS.filter(b => b.name === name)[0];
  const cls = e => e <= 0.0125 ? 'g' : e < 0.05 ? 'y' : 'r';
  const edgeBars = (rows, caption, max) => L.bars(rows.map(r => ({ name: r[0], value: r[1], text: r[1] === 0 ? '0%' : sp(r[1]), cls: r[2] || cls(r[1]) })), caption, max);
  const HOUR = 25 * 60;
  return {
    'how-to-get-an-edge-at-the-casino': {
      answer: 'Three things work: pick bets with a small house edge, make the right decision every hand, and in blackjack, count cards. Betting systems, streaks and "due" numbers don\'t.',
      top: '<h2>1. Play the games with the smallest edge</h2><p>Average loss per hour for a $25 bettor playing 60 rounds an hour:</p>' + L.bars([
        ['Blackjack, basic strategy', bj], ['Craps pass line with full odds', 0.005], ['Baccarat, Banker', 0.0106], ['Three Card Poker, ante', 0.0337], ['American roulette', 0.0526], ['Lucky Ladies side bet', sb('Lucky Ladies').edge],
      ].map(r => ({ name: r[0], sub: sp(r[1]) + ' house edge', value: r[1] * HOUR, text: '$' + (r[1] * HOUR).toFixed(0) + ' an hour', cls: cls(r[1]) })), 'Craps with full odds is "under 0.5%", so this is an upper bound.'),
      drop: [/<h2>1\. Play the games[\s\S]*?<\/tbody><\/table>\n/],
      rule: 'Pick the bet first. The game you sit down at matters more than anything you do there.',
      quiz: ['Which costs a $25 bettor the least per hour?', [['Blackjack with basic strategy', `It costs about ${bjP}, about $${(bj * HOUR).toFixed(0)} an hour.`], ['American roulette', 'Every roulette bet on a double-zero wheel costs 5.26%, about $79 an hour.'], ['The Lucky Ladies side bet', `Lucky Ladies costs ${sp(sb('Lucky Ladies').edge)}, around $${(sb('Lucky Ladies').edge * HOUR).toFixed(0)} an hour.`]], 0],
    },
    'how-to-count-cards-in-blackjack': {
      answer: 'Give every card a value: 2 to 6 count +1, 7 to 9 count 0, tens and Aces count −1. Keep a running total, divide it by the decks left to get the true count, and bet more when the true count is +2 or higher.',
      top: '<h2>Step 1: Learn the card values</h2>' + L.strip([{ label: '+1', cls: 'g', items: ['2', '3', '4', '5', '6'] }, { label: '0', cls: 'y', items: ['7', '8', '9'] }, { label: '−1', cls: 'r', items: ['10', 'J', 'Q', 'K', 'A'] }], 'Hi-Lo card values: 2 to 6 are +1, 7 to 9 are 0, tens and Aces are −1') + '<p class="small center">Hi-Lo values. A full deck adds up to exactly 0.</p>',
      related: ['how-to-count-cards-at-a-real-table', 'running-count-vs-true-count', 'card-counting-index-plays'],
      drop: [/<h2>Step 1: Learn the card values<\/h2>[\s\S]*?<p>There are as many[^<]*<\/p>\n/],
      rule: 'Bet more only when the true count is +2 or higher. Otherwise bet the minimum.',
      quiz: ['The first hand shows 5, 9, K, 3, 2 and an Ace. What\'s the running count?', [['+1', '5, 3 and 2 are +1 each, K and A are −1 each, and 9 is 0: +3 − 2 = +1.'], ['0', 'Count again: three small cards (+3) and two big ones (−2) make +1.'], ['+2', 'The 9 counts 0 and the K and A count −1 each, so it\'s +1.']], 0],
    },
    'running-count-vs-true-count': {
      answer: 'The running count is the total of the card values you\'ve seen. The true count is that total divided by the decks still to be dealt. Bet with the true count.',
      top: L.bars([0, 1, 2, 3, 4, 5].map(t => { const e = -bj + 0.005 * t; return { name: 'True count ' + (t > 0 ? '+' : '') + t, value: Math.abs(e), text: (e >= 0 ? 'You +' : 'House +') + Math.abs(e * 100).toFixed(2) + '%', cls: e >= 0 ? 'g' : 'r' }; }), 'Who has the edge at each true count, roughly 0.5% per point'),
      steps: [['Keep the running count', 'Add +1, 0 or −1 for every card you see.'], ['Estimate the decks left', 'Look at the discard tray and judge it to the nearest half deck. Subtract from the decks in the shoe.'], ['Divide and drop the fraction', 'True count = running count ÷ decks left. +9 with 4 decks left is +2.25, so +2.']],
      rule: 'True count = running count ÷ decks left. Drop the fraction.',
      quiz: ['The running count is +8 and 2 decks are left. What\'s the true count?', [['+2', '8 ÷ 2 is 4.'], ['+4', '8 ÷ 2 = 4.'], ['+8', 'That\'s the running count. Divide by the 2 decks left.']], 1],
    },
    'card-counting-index-plays': {
      answer: 'A few plays flip when the count moves. The most valuable: take insurance at a true count of +3 or higher, and stand on 16 against a 10 at 0 or higher. Learn those first.',
      steps: [['Insurance at +3', 'The single most valuable count play.'], ['16 and 15 against a 10', 'Stand on 16 at 0 or higher, on 15 at +4 or higher.'], ['The 12s against small cards', 'Then work down the table below.']],
      rule: 'At or above the index, make the count play. Below it, play basic strategy.',
      quiz: ['The true count is +3 and the dealer shows an Ace. Take insurance?', [['Take it', 'At +3 more than a third of the unseen cards are tens, so insurance wins.'], ['Skip it', 'At +3 or higher, insurance becomes a winning bet. Take it.']], 0],
    },
    'is-card-counting-illegal': {
      answer: 'No. Counting cards in your head is legal everywhere in the US. Using a device to count is a crime, and casinos can ask a counter to stop playing blackjack.',
      top: L.strip([{ label: 'Legal', cls: 'g', text: true, items: ['Counting in your head', 'Changing your bets', 'Leaving a bad shoe'] }, { label: 'Illegal', cls: 'r', text: true, items: ['A phone or app at the table', 'Hidden devices', 'Working with the dealer'] }], 'Legal: counting in your head. Illegal: devices and cheating', true),
      rule: 'Count in your head, never with a device.',
      quiz: ['Can a Las Vegas casino ask a card counter to stop playing blackjack?', [['Yes', 'In Nevada a casino can refuse your blackjack action or ask you to leave.'], ['No', 'Counting is legal, but Nevada casinos can still refuse your action. New Jersey is the exception.']], 0],
    },
    'best-and-worst-casino-bets': {
      answer: 'Best: the craps odds bet (0%), blackjack with basic strategy, baccarat Banker and the craps pass line. Worst: big-payout side bets, the baccarat Tie and the center of the craps table.',
      top: edgeBars([
        ['<a href="craps/odds.html">Craps odds bet</a>', 0], ['Blackjack, basic strategy', bj], ['Baccarat Banker', 0.0106], ['Baccarat Player', 0.0124], ['<a href="craps/dont-pass.html">Craps don\'t pass</a>', 0.0136], ['<a href="craps/pass-line.html">Craps pass line</a>', 0.0141], ['Craps place 6 or 8', 0.0152],
        ['Pair Plus, full pay table', 0.0232], ['European roulette', 0.027], ['Three Card Poker ante', 0.0337], ['Craps place 5 or 9', 0.04], ['American roulette', 0.0526],
        ['Blackjack insurance', sb('Insurance').edge], ['Roulette five-number bet', 0.0789], ['Craps hard 6 or 8', 0.0909], ['Baccarat Tie', 0.1436], ['Craps any 7', 0.1667], ['Craps Fire Bet', sb('Fire Bet').edge], ['Lucky Ladies', sb('Lucky Ladies').edge],
      ], 'House edge: what each bet costs per $100, over time'),
      drop: [/<h2>The best bets<\/h2>[\s\S]*?<h2>The pattern<\/h2>/],
      dropTo: '<h2>The pattern</h2>',
      rule: 'If a bet pays 30 to 1 or more, check its house edge before you make it.',
      quiz: ['Which costs less: baccarat Banker or the Tie?', [['Banker', 'Banker costs 1.06%. The Tie costs 14.36%.'], ['Tie', 'The Tie costs 14.36%, more than ten times Banker.']], 0],
    },
    'blackjack-basic-strategy': {
      answer: `Basic strategy is the best play for every hand, worked out by computer. It cuts the house edge to about ${bjP}. The core: stand on 12 to 16 against a dealer 2 to 6, hit them against 7 to Ace, double 10 and 11 when you're ahead, and always split Aces and 8s.`,
      top: L.strip([{ label: 'Dealer 2 to 6: stand on 12 to 16', cls: 'g', items: ['2', '3', '4', '5', '6'] }, { label: 'Dealer 7 to A: hit to 17', cls: 'r', items: ['7', '8', '9', '10', 'A'] }], 'Stiff hands: stand against 2 to 6, hit against 7 to Ace') + '<p class="small center">Exceptions: hit 12 against a 2 or 3. See <a href="should-you-hit-or-stand-on-16.html">hit or stand on 16</a>.</p>',
      steps: [['Stand on stiff hands against a weak dealer', 'A dealer 2 to 6 busts often. Let them.'], ['Hit to 17 against a strong dealer', 'Against 7 to Ace, assume a 10 underneath.'], ['Double when you\'re ahead', '11 against anything but an Ace, 10 against 9 or less, and soft hands against 4 to 6.'], ['Split Aces and 8s, never 10s or 5s', 'Two hands starting with an Ace or 8 beat one bad hand.']],
      drop: [/<h2>The ideas behind it<\/h2>[\s\S]*?<\/ul>\n/],
      rule: 'Stand on 12 to 16 against 2 to 6 (hit 12 against 2 and 3). Hit them against 7 to Ace.',
      quiz: ['You have 12 and the dealer shows a 2. What do you do?', [['Stand', 'Against a 2 the dealer busts only about 35% of the time, so 12 should hit.'], ['Hit', 'Against a 2 or 3, hit 12. Only 4 to 6 are weak enough to stand.']], 1],
    },
    'are-side-bets-worth-it': {
      answer: 'Almost never. Side bets cost 3% to 25% of every bet, several times the main game. The cheapest still cost more than the best main bets at the same table.',
      top: L.bars(ctx.SB.BETS.slice().sort((a, b) => b.edge - a.edge).map(b => ({ name: `<a href="side-bets/${ctx.sbSlug(b)}.html">${b.name}</a>`, sub: ctx.SB_GAME[b.game][0], value: b.edge, text: sp(b.edge), cls: cls(b.edge) })), 'House edge of each side bet'),
      drop: [/<table class="odds rank">[\s\S]*?<\/table>\n/],
      rule: 'A $5 side bet that costs 5% every hand costs about as much as $25 more on a 1% main bet.',
      quiz: ['Which costs more?', [['Pair Plus, full pay table', 'Full-pay Pair Plus costs 2.32%.'], ['Lucky Ladies', `Lucky Ladies costs ${sp(sb('Lucky Ladies').edge)}, about ten times Pair Plus.`]], 1],
    },
    'craps-strategy-best-bets': {
      answer: 'Bet the pass line, take the odds once a point is set, and skip the center of the table. Pass line plus full odds costs about 0.37% of what you bet.',
      top: L.strip([{ label: 'Bet these', cls: 'g', text: true, items: ['Pass line 1.41%', 'Odds 0%', 'Come 1.41%', 'Place 6 and 8 1.52%'] }, { label: 'Skip these', cls: 'r', text: true, items: ['Field 5.56%', 'Hardways 9–11%', 'Any craps 11.1%', 'Any 7 16.7%'] }], 'Good craps bets and bad ones', true),
      steps: [['Bet the pass line', 'Costs <span class="pct">1.41%</span>. You win on a 7 or 11 on the first roll, then you\'re rooting for the point.'], ['Take the odds', 'Costs <span class="pct">0%</span>. Once a point is set, add an odds bet behind your pass line. It\'s the only bet in the casino with no house edge.'], ['Want more action? Come bets or place the 6 and 8', 'Come bets work like a new pass line (1.41%). Placing the 6 or 8 costs <span class="pct">1.52%</span>.']],
      drop: [/<h2>The simple strategy that works<\/h2>[\s\S]*?<\/ol>\n/],
      rule: 'The more of your money sits on the odds bet, the less craps costs you.',
      quiz: ['The point is 6. Which bet should you add?', [['Odds behind the pass line', 'The odds bet has no house edge, so it lowers what the whole bet costs.'], ['Hard 6', 'Hard 6 costs 9.09%. The odds bet costs nothing.'], ['Any 7', 'Any 7 costs 16.67%. The odds bet costs nothing.']], 0],
    },
    'craps-bet-sizes': {
      answer: 'Place the 6 and 8 in multiples of $6. Place the 5, 9, 4 and 10 in $5s. Take odds in $5s on 6 and 8, even amounts on 5 and 9, and any amount on 4 and 10. Then every payout comes out to whole dollars.',
      top: L.bars([['Place 6 for $6', 0.0152, 'g'], ['Place 6 for $5', 0.0909, 'r']].map(r => ({ name: r[0], value: r[1], text: sp(r[1]), cls: r[2] })), 'One dollar less, six times the cost: a $5 bet on the 6 is paid $5 instead of $5.83'),
      rule: 'Place the 6 and 8 in multiples of $6.',
      quiz: ['You want to place the 8. Which bet is better?', [['$5', 'A $5 place bet on the 8 is paid $5 instead of $5.83, which raises the edge to 9.09%.'], ['$6', '$6 wins exactly $7, and the bet costs 1.52%.']], 1],
    },
    'baccarat-strategy': {
      answer: 'Bet Banker. Skip the Tie and the side bets. That\'s the whole strategy: the cards play themselves.',
      top: edgeBars([['Banker', 0.0106], ['Player', 0.0124], ['Dragon 7', sb('Dragon 7').edge], ['Panda 8', sb('Panda 8').edge], ['Tie, 8 to 1', 0.1436]], 'House edge of each bet'),
      drop: [/<table class="odds rank">[\s\S]*?<\/table>\n/],
      rule: 'Bet Banker every hand. Past results don\'t predict the next one.',
      quiz: ['Player has won five hands in a row. What\'s the best bet now?', [['Player', 'Streaks don\'t carry over. Banker is still the cheaper bet.'], ['Banker', 'Banker is the best bet on every hand, streak or not.'], ['Tie', 'The Tie costs 14.36% on every hand.']], 1],
      related: ['baccarat-commission-explained', 'baccarat-patterns-and-streaks'],
    },
    'three-card-poker-strategy': {
      answer: 'Play queen-6-4 or better. Fold anything lower. Always play a pair or better, and any king-high or ace-high hand.',
      top: L.strip([{ label: 'Play', cls: 'g', text: true, items: ['Any pair or better', 'Ace-high', 'King-high', 'Q-6-4 or better'] }, { label: 'Fold', cls: 'r', text: true, items: ['Q-6-3 and lower', 'Jack-high or lower'] }], 'Play queen-6-4 or better, fold anything lower', true),
      drop: [/<div class="box"><h3>Play queen-six-four or better[\s\S]*?<\/div>\n/],
      rule: 'Play queen-6-4 or better. Fold anything lower.',
      quiz: ['You have Q-5-3. Play or fold?', [['Play', 'Q-5-3 is below queen-6-4, so folding loses less.'], ['Fold', 'Q-5-3 is below Q-6-4.']], 1],
      related: ['how-to-play-three-card-poker', 'is-pair-plus-a-good-bet'],
    },
    'roulette-odds-and-strategy': {
      answer: 'Pick the wheel, not the bet. Every bet on a single-zero wheel costs 2.70%, on a double-zero wheel 5.26%, and on a triple-zero wheel 7.69%. No betting system changes that.',
      top: edgeBars([['Single zero (European)', 1 / 37, 'g'], ['Double zero (American)', 2 / 38, 'y'], ['Triple zero', 3 / 39, 'r']], 'House edge of every bet, by wheel'),
      drop: [/<table class="odds rank">[\s\S]*?<\/table>\n/],
      rule: 'Play a single-zero wheel when you can, and skip the five-number bet.',
      quiz: ['On a double-zero wheel, which costs less: red or a single number?', [['Red', 'Both cost 5.26%.'], ['A single number', 'Both cost 5.26%.'], ['They cost the same', 'Every bet on that wheel costs 5.26%, except the five-number bet.']], 2],
      related: ['american-vs-european-roulette', 'does-the-martingale-work', 'roulette-betting-systems'],
    },
    'blackjack-insurance': {
      answer: `No, unless you count cards and the true count is +3 or higher. Insurance pays 2 to 1 on a bet that wins about 31% of the time, so it costs about ${sp(sb('Insurance').edge)}. Even money is the same bet.`,
      top: L.bars([{ name: 'Insurance needs', sub: 'to break even at 2 to 1', value: 1 / 3, text: '33.3% tens', cls: 'y' }, { name: 'A 6-deck shoe has', sub: 'chance of a ten underneath', value: 0.3087, text: '30.9% tens', cls: 'r' }], null, 0.5),
      rule: 'Never take insurance or even money, unless the true count is +3 or more.',
      quiz: ['You have blackjack and the dealer shows an Ace. Take even money?', [['Take it', 'Even money is insurance on your blackjack. Declining pays more on average.'], ['Decline', 'Playing it out averages more than the 1-to-1 even money locks in.']], 1],
    },
  };
};
