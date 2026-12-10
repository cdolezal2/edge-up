/*
 * Third batch: when to double, when to split, soft 17, surrender, splitting 10s, craps shooters, the odds
 * bet, buy vs place, the Iron Cross, roulette streaks and repeats, and how much money to bring.
 * Every number comes from tools/sims3.js through ctx.T.
 */
'use strict';
module.exports = function (ctx) {
  const L = ctx.L, T = ctx.T, D = '2026-12-10', out = [];
  const p1 = x => (x * 100).toFixed(1) + '%', p2 = x => (x * 100).toFixed(2) + '%', p3 = x => (x * 100).toFixed(3) + '%';
  const oneIn = x => '1 in ' + Math.round(1 / x).toLocaleString('en-US');
  const usd = x => '$' + Math.round(x).toLocaleString('en-US');
  const UPS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1], upL = u => u === 1 ? 'A' : String(u);
  const RULES = '6 decks, 3:2 blackjack, dealer hits soft 17, double after split';
  const MOVE = { hit: 'hit', stand: 'stand', double: 'double', split: 'split' };
  // A table of how much a play gains over the next-best play, per up card. Bold = the right play.
  const gainGrid = (rows, note) => `<div class="tablewrap"><table class="odds gain"><thead><tr><th>You</th>${UPS.map(u => `<th>${upL(u)}</th>`).join('')}</tr></thead><tbody>
${rows.map(r => `<tr><td>${r.short}</td>${r.cells.map(c => c.best ? `<td><b>+${c.gain < 0.01 ? (c.gain * 100).toFixed(1) : Math.round(c.gain * 100)}</b></td>` : '<td class="muted">–</td>').join('')}</tr>`).join('\n')}
</tbody></table></div><p class="small">${note}</p>`;
  const cell = (rows, name, up) => rows.find(r => r.name === name).cells.find(c => c.up === up);

  // =====================================================================
  // When to double down
  // =====================================================================
  {
    const Dd = T.doubles, g = (n, u) => cell(Dd, n, u).gain;
    out.push({
      slug: 'when-to-double-down-in-blackjack', kicker: 'Blackjack', app: '#blackjack',
      title: 'When to Double Down in Blackjack: Every Double and What It\'s Worth',
      desc: `Double 11 against everything, 10 against 2 to 9, 9 against 3 to 6, and soft hands against the dealer's weak cards. Exactly how much each double earns you, and why doubling is worth ${p2(T.worth.double)} to your game.`,
      h1: 'When should you double down in blackjack?',
      cta: ['Practice your doubles', 'The coach flags every missed double and shows what it cost, in your chips.', 'Play blackjack'],
      related: ['when-to-split-pairs-in-blackjack', 'blackjack-basic-strategy', 'hit-soft-17-vs-stand-on-soft-17'],
      answer: `Double <strong>hard 11 against any dealer card</strong>, <strong>hard 10 against 2 to 9</strong>, <strong>hard 9 against 3 to 6</strong>, and soft hands (an Ace plus a small card) mostly against <strong>4, 5 and 6</strong>. Together, your doubles are worth <strong>${p2(T.worth.double)}</strong> of every bet, which is more than twice the whole house edge.`,
      top: L.strip([{ label: 'Hard 11', cls: 'g', items: ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'A'] }, { label: 'Hard 10', cls: 'g', items: ['2', '3', '4', '5', '6', '7', '8', '9'] }, { label: 'Hard 9', cls: 'g', items: ['3', '4', '5', '6'] }], 'Double these hands against these dealer cards', true),
      steps: [
        ['Hard 11 and 10: double when you\'re ahead', `One card will often make 20 or 21. With 11 against a 6, doubling earns ${Math.round(g('Hard 11', 6) * 100)}% of your bet more than hitting, about $${(g('Hard 11', 6) * 10).toFixed(2)} on a $10 hand.`],
        ['Hard 9: only against 3 to 6', 'One card rarely makes 9 into a great hand, so you double only when the dealer is likely to bust.'],
        ['Soft hands: against the dealer\'s weakest cards', 'A soft hand can\'t bust on one card, and the dealer busts most with 4, 5 or 6. Double A,2 against 6; A,3 against 5 and 6; A,4 and A,5 against 4 to 6; A,6 against 3 to 6; A,7 against 2 to 6; and A,8 against 6.'],
      ],
      body: `<h2>What every double is worth</h2>
<p>Each number is how much better doubling does than the next-best play, as a percent of your original bet. A blank means don't double.</p>
${gainGrid(Dd, `Basic strategy, ${RULES}. Exact for each hand and dealer card. On a $10 bet, +10 means doubling earns $1.00 more on average than hitting or standing.`)}
<h2>The doubles that matter most</h2>
<p>Most of the value comes from 10 and 11 against the dealer's 2 to 9, because they come up often and gain a lot each time. The soft doubles look marginal one at a time (A,2 against a 6 earns only ${p1(g('Soft 13 (A,2)', 6))}), but they still add up over a night.</p>
<h2>Close calls</h2>
<p><b>11 against an Ace.</b> Double when the dealer hits soft 17 (it gains just ${p1(g('Hard 11', 1))}). Hit if the dealer stands on soft 17.</p>
<p><b>9 against a 2.</b> Hit. Doubling loses ${p1(-g('Hard 9', 2))} compared with hitting in a 6-deck game. In single deck it flips to a double.</p>
<p><b>Soft 18 (A,7).</b> Double against 2 to 6. If you can't double, stand against 2, 7 and 8, and hit against 9, 10 and Ace.</p>
<h2>If doubling isn't allowed</h2>
<p>Some tables let you double only on 10 or 11. You lose the soft doubles and the doubles on 9, which takes a slice of that value away. When the chart says double but you can't, hit, except soft 18 and soft 19 against the dealer's small cards, where you stand.</p>`,
      rule: 'Double 11 always, 10 against 2 to 9, 9 against 3 to 6, and soft hands against 4 to 6.',
      quiz: ['You have 10 and the dealer shows a 10. Double?', [['No, just hit', 'Right. Against a 10 the dealer is too strong; doubling loses about 3% of your bet compared with hitting.'], ['Yes, always double 10', 'Not against a 10 or Ace. Double 10 against 2 to 9 only.'], ['Stand', 'Never stand on 10. You can\'t bust with one card.']], 0],
      faq: [
        ['Should you always double on 11?', 'In a 6-deck game where the dealer hits soft 17, yes, against every card. If the dealer stands on soft 17, hit 11 against an Ace.'],
        ['Should you double on 12?', 'No. A 12 is a stiff hand; one card leaves you on 13 to 22, and a 10 busts you.'],
        ['Should you double on soft 17 (A,6)?', 'Yes, against 3 to 6. Hit it against everything else. Never stand on soft 17.'],
        ['How much is doubling worth?', `About ${p2(T.worth.double)} of every bet you make, more than double the ${p2(T.edge.h17)} house edge. A game without doubling would cost you that much more.`],
      ],
    });
  }

  // =====================================================================
  // When to split
  // =====================================================================
  {
    const Sp = T.splits, g = (n, u) => cell(Sp, n, u).gain;
    out.push({
      slug: 'when-to-split-pairs-in-blackjack', kicker: 'Blackjack', app: '#blackjack',
      title: 'When to Split Pairs in Blackjack: Every Pair and What It\'s Worth',
      desc: `Always split Aces and 8s, never 10s or 5s, and split the rest against the dealer's weak cards. Exactly how much each split earns you, and why 8s against a 10 is still a split.`,
      h1: 'When should you split pairs in blackjack?',
      cta: ['Practice your splits', 'The coach shows the chance to win for split, hit and stand on every pair.', 'Play blackjack'],
      related: ['when-to-double-down-in-blackjack', 'should-you-split-10s', 'blackjack-basic-strategy'],
      answer: `<strong>Always split Aces and 8s.</strong> <strong>Never split 10s or 5s</strong>. Split 2s, 3s and 7s against 2 to 7, 6s against 2 to 6, 9s against 2 to 9 except 7, and 4s only against 5 and 6. Splitting is worth <strong>${p2(T.worth.split)}</strong> of every bet you make.`,
      top: L.strip([{ label: 'Always', cls: 'g', items: ['A,A', '8,8'], text: true }, { label: 'Never', cls: 'r', items: ['10,10', '5,5'], text: true }, { label: 'Depends on the dealer', cls: 'y', items: ['2,2', '3,3', '4,4', '6,6', '7,7', '9,9'], text: true }], 'Which pairs to split'),
      steps: [
        ['Split to get out of a bad hand', `8,8 is 16, the worst total. Against a 10, 16 loses badly whether you hit or stand. Two hands starting with 8 still lose, but less: splitting gains ${p1(g('8,8', 10))} of your bet.`],
        ['Split to make more money from a good spot', 'Against a 5 or 6, the dealer busts about 42% of the time. Splitting 2s, 3s, 6s, 7s or 9s there puts twice the money out when you\'re favored.'],
        ['Don\'t break up a good hand', '10,10 is 20, a hand that rarely loses. 5,5 is 10, a great hand to double. Splitting either one makes two weaker hands.'],
      ],
      body: `<h2>What every split is worth</h2>
<p>How much better splitting does than the next-best play, as a percent of your original bet. Blank means don't split.</p>
${gainGrid(Sp, `Basic strategy, ${RULES}, one split per hand. Exact for each pair and dealer card.`)}
<h2>The splits people get wrong</h2>
<p><b>8s against a 10 or Ace.</b> It feels like throwing more money at a losing hand. It is, but 16 loses even more if you keep it: splitting gains ${p1(g('8,8', 10))} against a 10 and ${p1(g('8,8', 1))} against an Ace.</p>
<p><b>9s against a 7.</b> Stand. Your 18 beats the dealer's most likely 17.</p>
<p><b>Aces.</b> Always split, even though you get only one card on each. Each Ace starts a hand that becomes 21 with any 10.</p>
<p><b>4s.</b> Split only against 5 and 6, and only if you can double after splitting. Otherwise hit.</p>
<h2>If you can't double after splitting</h2>
<p>Split less: 2s and 3s only against 4 to 7, 6s against 3 to 6, and never 4s. Without double after split, small pairs lose much of their value, because many of the new hands would have been doubles.</p>`,
      rule: 'Always split Aces and 8s. Never split 10s or 5s. Split the rest against the dealer\'s small cards.',
      quiz: ['You have 8,8 and the dealer shows a 10. What\'s best?', [['Split', 'Right. Both plays lose money on average, but splitting loses less than playing 16.'], ['Hit', 'Hitting 16 against a 10 loses more than splitting.'], ['Stand', 'Standing on 16 against a 10 loses even more than hitting.']], 0],
      faq: [
        ['Should you split 8s against a 10?', `Yes. It gains ${p1(g('8,8', 10))} of your bet over the next-best play. You're still behind, just less.`],
        ['Should you split 9s against an Ace?', 'No, stand. In a 6-deck game where the dealer hits soft 17, standing on 18 does slightly better.'],
        ['Why never split 5s?', 'Two 5s make 10, one of the best hands to double. Splitting them starts two hands with 5, which are weak.'],
        ['How much is splitting worth?', `About ${p2(T.worth.split)} of every bet you make.`],
      ],
    });
  }

  // =====================================================================
  // Hit soft 17 vs stand
  // =====================================================================
  {
    const E = T.edge, cost = E.h17 - E.s17;
    const label = { H: 'Hit', S: 'Stand', D: 'Double', Ds: 'Double (or stand)', P: 'Split', Rh: 'Surrender (or hit)', Rs: 'Surrender (or stand)' };
    out.push({
      slug: 'hit-soft-17-vs-stand-on-soft-17', kicker: 'Blackjack', app: '#blackjack',
      title: 'Dealer Hits Soft 17 vs Stands: What H17 Costs You and the Plays That Change',
      desc: `When the dealer hits soft 17, the house edge rises from ${p2(E.s17)} to ${p2(E.h17)}, about $${(cost * 1000).toFixed(2)} more per $1,000 you bet. Why it costs you, how to spot it, and the ${T.diffs.length} basic strategy plays that change.`,
      h1: 'Dealer hits soft 17 vs stands on soft 17: what\'s the difference?',
      cta: ['Practice basic strategy', 'The coach tells you the right play for the table\'s rules on every hand.', 'Play blackjack'],
      related: ['blackjack-odds-of-winning', 'dealer-bust-odds-by-upcard', 'blackjack-basic-strategy'],
      answer: `When the dealer <strong>hits soft 17</strong> (H17), the house edge is <strong>${p2(E.h17)}</strong>. When they <strong>stand</strong> (S17), it's <strong>${p2(E.s17)}</strong>. The difference, <strong>${p2(cost)}</strong>, is about $${(cost * 1000).toFixed(2)} for every $1,000 you bet. Look for "Dealer stands on all 17s" printed on the felt.`,
      top: L.bars([{ name: 'Dealer stands on soft 17', value: E.s17, text: p2(E.s17), cls: 'g' }, { name: 'Dealer hits soft 17', value: E.h17, text: p2(E.h17), cls: 'y' }, { name: 'Hits soft 17, with late surrender', value: E.h17ls, text: p2(E.h17ls), cls: 'y' }, { name: 'Stands on soft 17, with late surrender', value: E.s17ls, text: p2(E.s17ls), cls: 'g' }], `House edge with basic strategy, 6 decks, 3:2, double after split`),
      steps: [
        ['What soft 17 is', 'An Ace counted as 11 plus cards totalling 6, such as A,6 or A,2,4. It can\'t bust on the next card.'],
        ['Why hitting it helps the dealer', 'A dealer 17 only wins against your 16 or less. Hitting soft 17 often turns it into 18 to 21, which beats more of your hands, and it rarely ends worse.'],
        ['How to tell at the table', 'The rule is printed on the felt: "Dealer must hit soft 17" or "Dealer stands on all 17s". Ask the dealer if it isn\'t.'],
      ],
      body: `<h2>The plays that change</h2>
<p>Most of basic strategy is the same under both rules. These are the hands where the right play changes, worked out exactly for 6 decks:</p>
<table class="odds"><thead><tr><th>Your hand</th><th>Dealer</th><th>Hits soft 17</th><th>Stands on soft 17</th></tr></thead><tbody>
${T.diffs.map(d => `<tr><td>${d.hand}</td><td>${upL(d.up)}</td><td>${label[d.h17] || d.h17}</td><td>${label[d.s17] || d.s17}</td></tr>`).join('')}
</tbody></table>
<p>With late surrender allowed, the H17 game also adds surrendering 15 and 17 against an Ace, and 8,8 against an Ace in some charts. Soft 15 against a 4 is a near tie: either play costs you almost nothing.</p>
<h2>Which matters more: H17 or 6:5?</h2>
<p>6:5 by far. A 6:5 game costs you about 1.4% more than 3:2, six times what H17 costs. An H17 game paying 3:2 is much better than an S17 game paying 6:5.</p>
<h2>What it costs per hour</h2>
<p>At $25 a hand and 70 hands an hour, H17 costs about $${(cost * 25 * 70).toFixed(2)} more an hour than S17. Over a weekend of 12 hours, about $${Math.round(cost * 25 * 70 * 12)}.</p>`,
      rule: 'Pick the table where the dealer stands on all 17s. And never play 6:5.',
      quiz: ['Which is the better game?', [['3:2, dealer hits soft 17', 'Right. H17 costs about 0.2%; 6:5 costs about 1.4%.'], ['6:5, dealer stands on soft 17', 'The 6:5 payout costs far more than the soft-17 rule saves.'], ['They\'re about the same', 'Not close. 6:5 is six times as costly as H17.']], 0],
      faq: [
        ['How much does hitting soft 17 cost the player?', `About ${p2(cost)} in a 6-deck game: the house edge goes from ${p2(E.s17)} to ${p2(E.h17)} with basic strategy.`],
        ['Should you double 11 against an Ace?', 'Yes if the dealer hits soft 17, hit if they stand on soft 17. That\'s one of the plays that change.'],
        ['Is H17 common?', 'Yes. Most Las Vegas Strip tables with lower minimums hit soft 17. Stand-on-17 games are more common at higher limits.'],
      ],
    });
  }

  // =====================================================================
  // Surrender
  // =====================================================================
  {
    const E = T.edge, hands = Object.entries(T.surrenderHands).sort((a, b) => b[1] - a[1]);
    const name = k => { const [h, u] = k.split('|'); return `${h} against ${upL(+u) === 'A' ? 'an Ace' : 'a ' + upL(+u)}`; };
    out.push({
      slug: 'when-to-surrender-in-blackjack', kicker: 'Blackjack', app: '#blackjack',
      title: 'When to Surrender in Blackjack: The Hands and What Late Surrender Is Worth',
      desc: `Surrender 16 against 9, 10 or Ace, 15 against 10 or Ace, and 17 against an Ace when the dealer hits soft 17. What each one saves, and why late surrender is worth ${p2(T.surrenderWorth)}.`,
      h1: 'When should you surrender in blackjack?',
      cta: ['Practice surrender', 'Turn on late surrender in table settings and the coach will tell you when to take it.', 'Play blackjack'],
      related: ['should-you-hit-or-stand-on-16', 'hit-soft-17-vs-stand-on-soft-17', 'blackjack-basic-strategy'],
      answer: `Surrender (give up half your bet) with <strong>hard 16 against 9, 10 or Ace</strong>, <strong>hard 15 against 10 or Ace</strong>, and <strong>hard 17 against an Ace</strong> when the dealer hits soft 17. Those hands lose more than half your bet on average however you play them. Late surrender is worth <strong>${p2(T.surrenderWorth)}</strong> to you, taking the house edge from ${p2(E.h17)} to ${p2(E.h17ls)}.`,
      top: L.bars(hands.map(([k, v]) => ({ name: name(k), value: v, text: p3(v), cls: 'g' })), 'What each surrender adds to your game, as a share of everything you bet'),
      steps: [
        ['Surrendering costs exactly half', 'You get half your bet back and the hand ends. That only makes sense when keeping the hand would lose you more than half on average.'],
        ['16 against a 10 is the big one', `Hit or stand, 16 against a 10 loses about 54% of your bet on average. Surrendering it is most of what the rule is worth (${p3(hands[0][1])} of the ${p2(T.surrenderWorth)}).`],
        ['Only on your first two cards', 'Late surrender is allowed after the dealer checks for blackjack and before you take any card. You can\'t surrender after hitting or splitting.'],
      ],
      body: `<h2>Late vs early surrender</h2>
<p>Almost every casino that offers surrender offers <b>late</b> surrender: you can surrender only after the dealer has checked for blackjack. <b>Early</b> surrender, before the check, is rare and worth several times more, because it lets you escape dealer blackjacks too.</p>
<h2>Don't surrender 8,8</h2>
<p>With 8,8 against a 10, split. With 8,8 against an Ace when the dealer hits soft 17, some charts surrender, but splitting is within a hair.
Don't surrender soft hands, and don't surrender 16 made of three cards: it's too late by then.</p>
<h2>How to say it</h2>
<p>Say "surrender" out loud; there's no standard hand signal. The dealer takes half your bet and your cards.</p>`,
      rule: 'Surrender 16 against 9, 10, Ace; 15 against 10 and Ace; 17 against an Ace in H17 games.',
      quiz: ['You have 10,6 against a dealer 10, and surrender is allowed. What\'s best?', [['Surrender', 'Right. Hitting or standing both lose more than the half bet you give up.'], ['Hit', 'Hitting loses about 54% of your bet on average. Surrendering loses exactly 50%.'], ['Stand', 'Standing loses a bit more than hitting. Surrender beats both.']], 0],
      faq: [
        ['Is surrender a good idea in blackjack?', `Yes, on the right hands. Used correctly, late surrender lowers the house edge by about ${p2(T.surrenderWorth)}.`],
        ['Should you surrender 16 against a 10?', 'Yes, if it\'s a two-card 16 and surrender is allowed. If not, hit (or stand at a positive count, if you\'re counting).'],
        ['Can you surrender after hitting?', 'No. Surrender is only allowed as your first decision on your first two cards.'],
      ],
    });
  }

  // =====================================================================
  // Splitting 10s
  // =====================================================================
  {
    const t = T.tens, at = u => t.find(x => x.up === u), idx = n => (ctx.IDX.find(e => e.name === n) || {}).idx;
    out.push({
      slug: 'should-you-split-10s', kicker: 'Blackjack', app: '#blackjack',
      title: 'Should You Ever Split 10s in Blackjack? The Math and the Count Where It Flips',
      desc: `Never with basic strategy: standing on 20 beats splitting against every dealer card. Splitting 10s against a 6 costs ${p1(at(6).stand - at(6).split)} of your bet. Card counters split at +${idx('10,10 vs 6')} against a 6 and +${idx('10,10 vs 5')} against a 5.`,
      h1: 'Should you ever split 10s in blackjack?',
      cta: ['Practice count plays', 'The counting trainer drills 10,10 against 5 and 6 at the true counts where the play changes.', 'Open the counting trainer'],
      related: ['when-to-split-pairs-in-blackjack', 'card-counting-index-plays', 'running-count-vs-true-count'],
      answer: `<strong>Not with basic strategy.</strong> Standing on 20 earns more than splitting against every dealer card. Even against a 6, splitting gives up <strong>${p1(at(6).stand - at(6).split)}</strong> of your bet. The only exception is for card counters: split against a 6 at a true count of <strong>+${idx('10,10 vs 6')}</strong> or more, and against a 5 at <strong>+${idx('10,10 vs 5')}</strong>.`,
      top: L.bars(t.map(x => ({ name: 'Dealer ' + upL(x.up), sub: 'Split ' + (x.split >= 0 ? '+' : '') + Math.round(x.split * 100) + '%', value: x.stand, text: 'Stand +' + Math.round(x.stand * 100) + '%', cls: 'g' })), 'What 10,10 earns per $1 bet: standing (bar) vs splitting (below each card). Basic strategy, 6 decks.', 1),
      steps: [
        ['20 already wins most of the time', `Against a 6, standing on 20 earns ${Math.round(at(6).stand * 100)} cents per dollar bet. Two hands that each start with a 10 earn ${Math.round(at(6).split * 50)} cents each.`],
        ['Splitting doubles your money out, but on weaker hands', 'Each new hand averages well below 20. The extra bet doesn\'t make up for breaking up a 20.'],
        ['A high count changes it', 'When the shoe is rich in 10s, each new hand is more likely to become 20, and the dealer\'s 5 or 6 busts more often. At +4 against a 6, splitting finally pulls ahead.'],
      ],
      body: `<h2>Every dealer card</h2>
<table class="odds"><thead><tr><th>Dealer</th><th>Stand on 20</th><th>Split 10s</th><th>Splitting costs</th></tr></thead><tbody>
${t.map(x => `<tr><td>${upL(x.up)}</td><td>+${p1(x.stand)}</td><td>${x.split >= 0 ? '+' : ''}${p1(x.split)}</td><td>${p1(x.stand - x.split)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Per $1 of your original bet, counting both split hands. ${RULES}, one split.</p>
<h2>Why counters often skip it anyway</h2>
<p>Splitting 10s is the most famous "tell" at a blackjack table. Pit bosses notice a player who splits 20 only when the count is high. Many counters pass on it to avoid attention, giving up a small gain to stay at the table.</p>
<h2>What about the other players?</h2>
<p>People get annoyed when someone splits 10s, but it doesn't change their odds. The cards you take are as likely to have helped them as hurt them.</p>`,
      rule: 'Never split 10s with basic strategy. Counters: against a 6 at +4, against a 5 at +5.',
      quiz: ['You have 10,10 against a dealer 6. You\'re not counting. What\'s best?', [['Stand', 'Right. Standing on 20 earns about 11% more of your bet than splitting.'], ['Split', 'Only at a high true count. Off the top of the shoe, standing earns more.'], ['Double', 'You can\'t improve 20 by much, and doubling 20 throws away a winner.']], 0],
      faq: [
        ['Is it ever right to split 10s?', `Only for card counters: against a 6 at a true count of +${idx('10,10 vs 6')} or more, and against a 5 at +${idx('10,10 vs 5')}.`],
        ['Does splitting 10s hurt other players?', 'No. It changes which cards they get, but not their odds.'],
      ],
    });
  }

  // =====================================================================
  // Craps: how long a shooter lasts
  // =====================================================================
  {
    const s = T.shooter, al = n => s.atLeast.find(x => x.n === n).p;
    out.push({
      slug: 'how-long-does-a-craps-shooter-last', kicker: 'Craps', app: '#craps',
      title: 'How Long Does a Craps Shooter Last? Average 8.5 Rolls, Median 6',
      desc: `A craps shooter rolls ${s.mean.toFixed(2)} times on average, but the median is just ${s.median}. How often a shooter makes 20 or 50 rolls, how many points they make, and what a "hot roll" really is.`,
      h1: 'How long does a craps shooter last?',
      cta: ['Shoot the dice', 'Roll at a full craps table and watch how long each turn lasts.', 'Play craps'],
      related: ['craps-odds-bet', 'craps-strategy-best-bets', 'iron-cross-craps-strategy'],
      answer: `A shooter rolls <strong>${s.mean.toFixed(2)} times on average</strong> before sevening out, but the typical (median) turn is only <strong>${s.median} rolls</strong>. About ${p1(al(20))} of shooters reach 20 rolls, and fewer than 1 in ${Math.round(1 / al(50)).toLocaleString('en-US')} reach 50.`,
      top: L.cols(s.pmf.slice(0, 20).map((p, i) => ({ label: String(i + 1), value: p, text: i % 3 === 1 ? p1(p) : '', cls: i + 1 <= s.median ? 'g' : '' })), 'Chance the shooter\'s turn ends on exactly this roll', { h: 120 }),
      steps: [
        ['A turn ends only on a seven-out', 'A 7 on the come-out roll wins and the shooter keeps the dice. Only a 7 after a point is set ends the turn.'],
        ['Most turns are short', `Half of all shooters are done within ${s.median} rolls. The average is higher because a few long rolls pull it up.`],
        ['Points made', `A shooter makes their point ${p1(s.pMake)} of the time once it's set. On average a shooter makes ${s.avgPoints.toFixed(2)} points before sevening out, and ${p1(s.points[0].p)} make none at all.`],
      ],
      body: `<h2>Long rolls</h2>
<table class="odds"><thead><tr><th>Shooter lasts at least</th><th>Chance</th></tr></thead><tbody>
${s.atLeast.map(x => `<tr><td>${x.n} rolls</td><td>${x.p < 0.01 ? oneIn(x.p) : p1(x.p)}</td></tr>`).join('')}
</tbody></table>
<h2>Points made per shooter</h2>
<table class="odds"><thead><tr><th>Points made</th><th>Exactly</th><th>At least</th></tr></thead><tbody>
${s.points.map(x => `<tr><td>${x.n}</td><td>${p1(x.p)}</td><td>${p1(x.atLeast)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Exact, from the dice probabilities. The average turn is 1,671/196 = ${s.mean.toFixed(3)} rolls.</p>
<h2>Is there such a thing as a hot shooter?</h2>
<p>Long rolls happen, about ${p1(al(20))} of turns reach 20 rolls, so at a busy table you'll see one most nights. But every roll is independent. A shooter on roll 15 is no more or less likely to seven-out on the next roll than one on roll 2, once a point is set.</p>
<h2>What it means for your bets</h2>
<p>Bets that need a long roll to pay off, like loading up the place bets and pressing them, win big on the rare long roll and lose a little on most turns. The house edge on each bet doesn't change.</p>`,
      rule: 'Expect most shooters to be done within about 6 rolls. Long rolls are rare and unpredictable.',
      quiz: ['The shooter has made 3 points in a row. Are they likely to make another?', [['Same as always: about 41%', 'Right. Each point is a fresh contest between that number and a 7.'], ['Yes, they\'re hot', 'Dice have no memory. A hot streak doesn\'t change the next roll.'], ['No, they\'re due to seven out', 'A 7 is always 1 roll in 6. Past rolls don\'t change that.']], 0],
      faq: [
        ['What is the average number of rolls for a craps shooter?', `${s.mean.toFixed(2)} rolls (exactly 1,671/196). The median is ${s.median}.`],
        ['What is the longest craps roll?', 'The best-known record is 154 rolls, by Patricia DeMauro in Atlantic City in 2009. The chance of a turn lasting 154 rolls or more is about 1 in 5.6 billion.'],
        ['How often does a shooter make no points?', `${p1(s.points[0].p)} of the time.`],
      ],
    });
  }

  // =====================================================================
  // Craps: the odds bet
  // =====================================================================
  {
    const O = T.odds, o = n => O.find(x => x.name === n);
    out.push({
      slug: 'craps-odds-bet', kicker: 'Craps', app: '#craps',
      title: 'The Craps Odds Bet: How Much to Take and What It Really Saves You',
      desc: `The odds bet has no house edge. It cuts the edge on your total action from 1.41% to ${p2(o('3-4-5x odds').edge)} at 3-4-5x, but it doesn't lower what you lose per hour. What it does do, and how much to take.`,
      h1: 'How does the craps odds bet work, and how much should you take?',
      cta: ['Take odds at the table', 'The craps table shows the odds on every bet you make, including free odds.', 'Play craps'],
      related: ['craps-strategy-best-bets', 'how-long-does-a-craps-shooter-last', 'craps-bet-sizes'],
      answer: `Once a point is set, you can bet <strong>odds</strong> behind your pass line. It pays true odds (2 to 1 on 4 and 10, 3 to 2 on 5 and 9, 6 to 5 on 6 and 8), so it has <strong>no house edge</strong>. Taking 3-4-5x odds cuts the edge on all the money you bet from 1.41% to <strong>${p2(o('3-4-5x odds').edge)}</strong>. Your expected loss in dollars stays the same: it's set by your pass-line bet.`,
      top: L.bars(O.map(x => ({ name: x.name, value: x.edge, text: p2(x.edge), cls: x.edge < 0.005 ? 'g' : x.edge < 0.01 ? 'y' : 'r' })), 'House edge on everything you bet, pass line plus odds'),
      steps: [
        ['Make the pass line bet', 'The odds bet only exists behind a pass (or come) bet, after a point is set.'],
        ['Put odds behind it', 'Place chips just behind your pass line bet. The table limit is printed on the layout, often 3-4-5x: 3 times your bet on 4 and 10, 4 times on 5 and 9, 5 times on 6 and 8. That way each one pays 6 times your flat bet.'],
        ['Size it for your bankroll', 'Taking odds doesn\'t change what you lose on average, but it makes the swings much bigger. Take as much as your bankroll comfortably covers.'],
      ],
      body: `<h2>What odds does and doesn't do</h2>
<table class="odds"><thead><tr><th>Bet</th><th>Average extra bet</th><th>Edge on all money bet</th><th>Swings per decision</th></tr></thead><tbody>
${O.map(x => `<tr><td>${x.name}</td><td>${x.extra.toFixed(2)}× flat bet</td><td>${p3(x.edge)}</td><td>${x.sd.toFixed(1)}× flat bet</td></tr>`).join('')}
</tbody></table>
<p class="small">"Average extra bet" counts the come-out rolls that end before a point is set. "Swings" is the standard deviation of one pass-line decision, in units of your flat bet. Exact.</p>
<p>With a $10 pass line, you lose about $4.24 an hour on average (30 decisions an hour), whether you take no odds or 100x. What odds gets you is <b>more action for the same cost</b>. If you were going to bet $40 a decision anyway, $10 on the pass line with 3-4-5x odds is much cheaper than $40 flat.</p>
<h2>Low pass line, high odds, or the reverse?</h2>
<p>For a fixed amount you're willing to risk, put the minimum on the pass line and the rest in odds. For example, $10 pass + $30 odds on a 6 costs less than $40 on the pass line. The flat bet is where the house makes its money.</p>
<h2>Laying odds on Don't Pass</h2>
<p>Don't Pass players can lay odds too: you bet more to win less (1 to 2 on 4 and 10, 2 to 3 on 5 and 9, 5 to 6 on 6 and 8). It also has no house edge, and Don't Pass plus odds is a hair cheaper than Pass plus odds.</p>`,
      rule: 'Bet the table minimum on the pass line and add as much odds as your bankroll can handle.',
      quiz: ['Does taking odds lower the money you lose per hour?', [['No, it only raises the action and swings', 'Right. Your expected loss comes from the flat bet. The odds bet itself is free.'], ['Yes, the more the better', 'The odds bet has no edge, so it adds nothing to your average loss and saves nothing either.'], ['Yes, by about half', 'The hourly cost is set by the pass line bet alone.']], 0],
      faq: [
        ['Should you always take odds in craps?', 'Yes, if you\'re going to bet more than the minimum. Lower the pass line and add odds rather than raising the pass line.'],
        ['What does 3-4-5x odds mean?', 'You can bet 3 times your pass line on the 4 or 10, 4 times on the 5 or 9, and 5 times on the 6 or 8.'],
        ['What does the odds bet pay?', 'True odds: 2 to 1 on 4 and 10, 3 to 2 on 5 and 9, 6 to 5 on 6 and 8.'],
      ],
    });
  }

  // =====================================================================
  // Craps: buy vs place 4 and 10
  // =====================================================================
  {
    const B = T.buy, row = b => B.find(x => x.b === b);
    out.push({
      slug: 'buy-vs-place-4-and-10', kicker: 'Craps', app: '#craps',
      title: 'Buy vs Place the 4 and 10 in Craps: The Commission Table by Bet Size',
      desc: 'Placing the 4 or 10 costs 6.67%. Buying it costs 1.67% at $20 if the commission is charged only when you win, 5% if it\'s paid up front. The exact cost at every bet size from $5 to $100.',
      h1: 'Should you buy or place the 4 and 10?',
      cta: ['Try both bets', 'Every craps bet on the layout shows its real cost before you place it.', 'Play craps'],
      related: ['craps-strategy-best-bets', 'craps-odds-bet', 'iron-cross-craps-strategy'],
      answer: `<strong>Buy</strong> it if you bet <strong>$10 or more</strong> and the casino charges the 5% commission <strong>only when you win</strong>: at $20 it costs ${p2(-row(20).buyWin)} against ${p2(-row(20).place)} for a place bet. If the commission is paid <strong>up front</strong>, buying still beats placing from <strong>$20</strong> up, but by less: ${p2(-row(20).buyUp)} at $20.`,
      top: L.bars([{ name: 'Place 4 or 10', sub: 'Pays 9 to 5', value: -row(20).place, text: p2(-row(20).place), cls: 'r' }, { name: 'Buy, commission paid up front', sub: '$1 on $20', value: -row(20).buyUp, text: p2(-row(20).buyUp), cls: 'y' }, { name: 'Buy, commission only on wins', sub: '$1 on $20', value: -row(20).buyWin, text: p2(-row(20).buyWin), cls: 'g' }], 'Cost of a $20 bet on the 4 or 10, per bet resolved'),
      steps: [
        ['Placing pays 9 to 5', 'A $5 place bet on the 4 wins $9. The true odds are 2 to 1, so you\'re shorted $1 on every win.'],
        ['Buying pays 2 to 1 minus 5%', 'You get true odds, but the casino takes a 5% commission ("vig"), usually rounded down to whole dollars with a $1 minimum.'],
        ['Ask when the vig is charged', 'Some casinos take it only when you win; others take it when you make the bet. The first is much better. Ask the dealer.'],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>Bet</th><th>Place (9 to 5)</th><th>Commission</th><th>Buy, vig on wins</th><th>Buy, vig up front</th></tr></thead><tbody>
${B.map(x => `<tr><td>$${x.b}</td><td>${p2(-x.place)}</td><td>$${x.vig}</td><td><b>${p2(-x.buyWin)}</b></td><td>${p2(-x.buyUp)}</td></tr>`).join('')}
</tbody></table>
<p class="small">House edge per bet resolved, exact. Commission is 5% rounded down to whole dollars, minimum $1. Some casinos round differently or allow $1 vig up to $39; check your table.</p>
<h2>The sweet spots</h2>
<p><b>$25 or $30, vig on wins:</b> still a $1 commission, so the cost drops to ${p2(-row(25).buyWin)} and ${p2(-row(30).buyWin)}. If your casino charges $1 up to $39, a $35 buy costs less than 1%.</p>
<p><b>$5:</b> buying doesn't help. You pay $1 to win $10, the same $9 net as a place bet, and with vig up front it's far worse.</p>
<h2>Better still: the odds bet</h2>
<p>If you want action on the 4 or 10, a pass or come bet with odds is cheaper again: the odds part has no house edge at all. See <a href="craps-odds-bet.html">the odds bet</a>.</p>`,
      rule: 'Buy the 4 and 10 at $20 or more when the vig is taken only on wins. Never place them.',
      quiz: ['You want $5 on the 10. Buy or place?', [['Place, it\'s the same payout', 'Right. At $5 a buy nets $10 − $1 = $9, the same as a place bet, and paying vig up front makes buying worse.'], ['Buy, it pays true odds', 'At $5, the $1 commission eats the whole difference.'], ['Neither works at $5', 'Both are allowed, but a come bet with odds is cheaper.']], 0],
      faq: [
        ['Is it better to buy or place the 4?', 'Buy it at $20 or more if the commission is charged only when you win. Placing costs 6.67%.'],
        ['How much is the vig on a buy bet?', '5% of the bet, usually rounded down to whole dollars with a $1 minimum. $1 on $20, $2 on $40.'],
        ['Should you buy the 6 or 8?', 'No. Placing the 6 or 8 costs only 1.52%, less than buying them.'],
      ],
    });
  }

  // =====================================================================
  // Craps: the Iron Cross
  // =====================================================================
  {
    const I = T.iron, two = I.rows[0], three = I.rows[1];
    out.push({
      slug: 'iron-cross-craps-strategy', kicker: 'Craps', app: '#craps',
      title: 'The Iron Cross in Craps: Is It 1.14%, 2.49% or 3.87%? All Three, and Why It Doesn\'t Matter',
      desc: `The Iron Cross wins on ${p1(I.winRoll)} of rolls but costs about $${two.perHour.toFixed(0)} an hour at $22 a roll, against $4 for a $10 pass line. Why sites quote three different house edges, and what each one means.`,
      h1: 'Is the Iron Cross a good craps strategy?',
      cta: ['Try the Iron Cross', 'Set it up with play money and watch the cost of every roll.', 'Play craps'],
      related: ['craps-strategy-best-bets', 'buy-vs-place-4-and-10', 'craps-odds-bet'],
      answer: `<strong>No.</strong> The Iron Cross (a field bet plus place bets on 5, 6 and 8) wins on every roll except a 7, ${p1(I.winRoll)} of the time. But the 7 wipes out all $22 at once. You lose about <strong>$${two.perHour.toFixed(2)} an hour</strong> at 100 rolls an hour, nine times what a $10 pass line costs.`,
      top: L.cols(I.by.map(x => ({ label: String(x.s), value: Math.abs(x.net), text: (x.net > 0 ? '+$' : '−$') + Math.abs(x.net), cls: x.net > 0 ? 'g' : 'r' })), 'What you win or lose on each roll: $5 field (2 to 1 on 2 and 12), $5 on the 5, $6 each on 6 and 8', { h: 110 }),
      steps: [
        ['How it works', 'After a point is set, bet the field ($5) and place the 5 ($5), 6 ($6) and 8 ($6). Any roll except a 7 pays something.'],
        ['Most wins are small', 'A 5, 6 or 8 nets only $2: the place bet wins $7 but the field loses $5. A 7 loses all $22.'],
        ['The cost per roll', `On average you lose about ${Math.round(-two.evRoll * 100)} cents every roll. That adds up fast at 100 rolls an hour.`],
      ],
      body: `<h2>Why there are three house edges</h2>
<p>Sites quote anything from 1.14% to 3.87% for the Iron Cross. Mostly they're dividing the same loss by different things:</p>
<table class="odds"><thead><tr><th>Measure</th><th>Field pays 2 to 1 on 12</th><th>Field pays 3 to 1 on 12</th></tr></thead><tbody>
<tr><td>Loss per roll</td><td>$${(-two.evRoll).toFixed(3)}</td><td>$${(-three.evRoll).toFixed(3)}</td></tr>
<tr><td>Per roll, as a share of the $22 on the table</td><td>${p2(two.perRollOnTable)}</td><td>${p2(three.perRollOnTable)}</td></tr>
<tr><td>Per bet that actually wins or loses</td><td>${p2(two.perResolved)}</td><td>${p2(three.perResolved)}</td></tr>
<tr><td>Per hour (100 rolls)</td><td>$${two.perHour.toFixed(2)}</td><td>$${three.perHour.toFixed(2)}</td></tr>
</tbody></table>
<p class="small">Exact. The field resolves every roll; place bets only when their number or a 7 comes up, so the "per bet resolved" measure is the standard house edge.</p>
<p>The number that matters is the last row: dollars per hour. A $10 pass line costs about $${I.passLossHour.toFixed(2)} an hour. Add 3-4-5x odds and it still costs $${I.passLossHour.toFixed(2)}.</p>
<h2>Why it feels like it works</h2>
<p>You win on 5 rolls out of 6, so most of the time you're collecting chips. The losses come in single $22 hits. Over a typical shooter's 8.5 rolls you'll win several small amounts and then lose everything on the seven-out.</p>
<h2>If you want a lot of action cheaply</h2>
<p>Pass line plus odds, and one or two come bets with odds. Place the 6 and 8 (1.52%) if you want numbers working. Skip the field unless it pays 3 to 1 on 12.</p>`,
      rule: 'Skip the Iron Cross. Pass line with odds and place 6 and 8 give you action for a fraction of the cost.',
      quiz: ['The Iron Cross wins on 5 of every 6 rolls. Why does it lose money?', [['A 7 loses all four bets at once', 'Right. Most wins are $2 to $5; a 7 costs $22.'], ['The field bet never pays', 'The field pays on 3, 4, 9, 10, 11, 2 and 12, but it loses on 5, 6, 7 and 8.'], ['It doesn\'t, it\'s a winning system', 'It loses about 39 cents a roll on average.']], 0],
      faq: [
        ['What is the house edge on the Iron Cross?', `${p2(two.perResolved)} per bet resolved if the field pays 2 to 1 on 12, ${p2(three.perResolved)} if it pays 3 to 1. Per roll, against everything on the table, it's ${p2(two.perRollOnTable)} or ${p2(three.perRollOnTable)}.`],
        ['How often does the Iron Cross win?', `On ${p1(I.winRoll)} of rolls, every roll except a 7.`],
      ],
    });
  }

  // =====================================================================
  // Roulette: red streaks
  // =====================================================================
  {
    const R = T.roul, k = n => R.streak.find(x => x.k === n);
    out.push({
      slug: 'roulette-red-streaks', kicker: 'Roulette', app: '#roulette',
      title: 'Odds of Red in a Row in Roulette: Streak Table for One Night',
      desc: `10 reds in a row is ${oneIn(k(10).red)} from the next spin, but some colour runs 10 straight in ${p1(k(10).night)} of 4-hour nights. The longest streak to expect tonight, and why the next spin is still 47.4%.`,
      h1: 'What are the odds of red coming up several times in a row?',
      cta: ['Spin the wheel', 'Play roulette with the history board showing, and watch how often streaks really happen.', 'Play roulette'],
      related: ['roulette-odds-and-strategy', 'does-the-martingale-work', 'how-often-does-a-roulette-number-repeat'],
      answer: `On a double-zero wheel, red comes up ${p1(R.p)} of the time. <strong>5 reds in a row is ${oneIn(k(5).red)}</strong>, <strong>8 is ${oneIn(k(8).red)}</strong> and <strong>10 is ${oneIn(k(10).red)}</strong>, starting from the next spin. Over a 4-hour night (about 160 spins), the longest run of one colour is typically <strong>${R.medianNight} or more</strong>.`,
      top: L.bars(R.streak.map(x => ({ name: x.k + ' in a row', sub: oneIn(x.red) + ' for red from the next spin', value: x.night, text: p1(x.night), cls: x.night > 0.5 ? 'r' : 'y' })), 'Chance that some colour (red or black) runs this long at least once in 160 spins'),
      steps: [
        ['From the next spin, streaks are rare', `Each red is 18/38. Ten in a row is 18/38 multiplied by itself ten times: ${oneIn(k(10).red)}.`],
        ['Over a night, they\'re common', 'Every spin is a chance for a new streak to start, and either colour counts. That\'s why long streaks show up on the history board so often.'],
        ['The next spin doesn\'t care', 'After 8 reds, the next spin is still red 47.4%, black 47.4%, green 5.3%. Black isn\'t due.'],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>Same colour in a row</th><th>Red from the next spin</th><th>Some colour, 1 hour</th><th>Some colour, 4 hours</th><th>Some colour, a week of nights</th></tr></thead><tbody>
${R.streak.map(x => `<tr><td>${x.k}</td><td>${oneIn(x.red)}</td><td>${p1(x.hour)}</td><td>${p1(x.night)}</td><td>${p1(x.week)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Double-zero wheel, 40 spins an hour. A zero breaks a streak. Exact, not simulated.</p>
<h2>Why betting against a streak doesn't work</h2>
<p>Waiting for 5 reds and then betting black feels clever, but the wheel has no memory. The black bet after a streak has the same 5.26% house edge as any other spin. Doubling up after each loss (the Martingale) runs into exactly these streaks: a run of 8 at $10 needs a $2,560 bet. See <a href="does-the-martingale-work.html">does the Martingale work</a>.</p>
<h2>On a single-zero wheel</h2>
<p>Red is 18/37 = 48.6%, so streaks are slightly more likely: 10 reds in a row is about 1 in 1,350 instead of ${oneIn(k(10).red)}.</p>`,
      rule: 'Long streaks are normal over a night. The next spin is always 18 in 38 for red.',
      quiz: ['Red has come up 7 times in a row. What\'s the chance the next spin is black?', [['47.4%, the same as always', 'Right. 18 black pockets out of 38, every spin.'], ['Higher, black is due', 'The wheel doesn\'t remember. Black is never due.'], ['Lower, red is hot', 'There\'s no such thing as hot. Every spin is independent.']], 0],
      faq: [
        ['What are the odds of 10 reds in a row?', `${oneIn(k(10).red)} on a double-zero wheel, starting from the next spin. Over a 4-hour night, some colour runs 10 or more about ${p1(k(10).night)} of the time.`],
        ['What is the longest red streak in roulette history?', 'The most-cited is 32 reds in a row at a Las Vegas casino in 1943, though the record is hard to verify. The chance of that from any spin is about 1 in 24 billion on a double-zero wheel.'],
      ],
    });
  }

  // =====================================================================
  // Roulette: repeats and sleepers
  // =====================================================================
  {
    const R = T.roul, rw = n => R.repeatWithin.find(x => x.n === n).p;
    out.push({
      slug: 'how-often-does-a-roulette-number-repeat', kicker: 'Roulette', app: '#roulette',
      title: 'How Often Does a Roulette Number Repeat? Back-to-Back Hits and "Sleeper" Numbers',
      desc: `The same number hits twice in a row once every 38 spins, about ${R.backToBackNight.toFixed(0)} times a night. Some number repeats within ${R.repeatWithin[1].n} spins ${p1(rw(8))} of the time, and about ${R.missing38.toFixed(0)} numbers miss every 38 spins.`,
      h1: 'How often does a roulette number repeat?',
      cta: ['Watch the history board', 'Play roulette and see repeats and sleepers show up in real time.', 'Play roulette'],
      related: ['roulette-red-streaks', 'roulette-odds-and-strategy', 'roulette-betting-systems'],
      answer: `Any spin matches the one before it <strong>1 time in 38</strong>, so over a 4-hour night (160 spins) you'll see about <strong>${R.backToBackNight.toFixed(0)} back-to-back repeats</strong>. Within just <strong>8 spins</strong>, some number repeats <strong>${p1(rw(8))}</strong> of the time. And in any 38 spins, about <strong>${R.missing38.toFixed(0)} numbers don't show up at all</strong>.`,
      top: L.bars(R.repeatWithin.map(x => ({ name: x.n + ' spins', value: x.p, text: p1(x.p), cls: x.p > 0.5 ? 'g' : 'y' })), 'Chance that at least one number has come up twice', 1),
      steps: [
        ['Repeats are the birthday problem', 'With 38 numbers, it only takes a few spins before two match, the same way 23 people usually include two with the same birthday.'],
        ['Sleepers are normal', `In 38 spins, each number misses (37/38)^38 = 36% of the time, so about ${R.missing38.toFixed(0)} of the 38 are missing. That doesn't mean they're due.`],
        ['No number is hot or cold', 'Each spin is 1 in 38 for every number, whatever the history board shows.'],
      ],
      body: `<h2>How long a number can sleep</h2>
<table class="odds"><thead><tr><th>Spins</th><th>Chance a given number hasn't hit</th></tr></thead><tbody>
${R.drought.map(x => `<tr><td>${x.n}</td><td>${p1(x.p)}</td></tr>`).join('')}
</tbody></table>
<p>Half the time, a number you pick takes ${R.half} spins or more to come up. Over a 160-spin night, there's a ${p1(R.someSleeper)} chance at least one number never shows.</p>
<h2>Betting on repeats or sleepers</h2>
<p>Some players bet the last number again; others bet the number that hasn't come up in 100 spins. Both pay 35 to 1 on a 1-in-38 chance, the same 5.26% house edge as any straight-up bet. The history board is entertainment, not information.</p>
<h2>When the history board does matter</h2>
<p>On a badly balanced wheel, some numbers really can come up more often. Proving it takes thousands of spins: a number has to hit far more than 1 in 38 over a long sample before the difference stands out from chance. Modern casino wheels are checked regularly, so this is very rare.</p>`,
      rule: 'Repeats and sleepers are what random spins look like. Every number is 1 in 38 every spin.',
      quiz: ['17 hasn\'t come up in 100 spins. What\'s the chance it hits next?', [['1 in 38', 'Right. The wheel has no memory.'], ['Better than 1 in 38, it\'s due', 'It\'s never due. Each spin is independent.'], ['Worse, it must be a bad number', 'On a fair wheel there are no bad numbers. A 100-spin drought happens about 7% of the time.']], 0],
      faq: [
        ['How often does the same number come up twice in a row in roulette?', `Once every 38 spins on a double-zero wheel (37 on single zero). That's about ${R.backToBackNight.toFixed(0)} times in a 4-hour session.`],
        ['How many spins until a number repeats?', `Some number repeats within 8 spins ${p1(rw(8))} of the time, and within 15 spins ${p1(rw(15))} of the time.`],
      ],
    });
  }

  // =====================================================================
  // How much money to bring
  // =====================================================================
  {
    const B = T.bank, b = (id, bet) => B.find(x => x.id === id && x.bet === bet);
    const name = x => x.id === 'videopoker' ? 'Video poker, quarters (5 coins)' : x.name.replace(', basic strategy', '') + ' at ' + usd(x.bet);
    const r100 = x => Math.ceil(x / 50) * 50;
    out.push({
      slug: 'how-much-money-to-bring-to-a-casino', kicker: 'Money and time', app: '#lobby',
      title: 'How Much Money to Bring to a Casino: A Bankroll Table by Game, Bet and Trip Length',
      desc: `For 8 hours of $10 blackjack, bring about ${usd(r100(b('blackjack', 10).res[8].p90))} to have a 90% chance of not running out. Bankroll tables for blackjack, craps, baccarat, roulette and video poker, from simulated trips.`,
      h1: 'How much money should you bring to a casino?',
      cta: ['Practice with play money', 'Set a starting bankroll and see how far it goes at each table.', 'Open the casino'],
      related: ['how-long-will-your-money-last-at-the-casino', 'chance-of-leaving-the-casino-a-winner', 'blackjack-losing-streaks'],
      answer: `For a full day (8 hours) of <strong>$10 blackjack</strong>, bring about <strong>${usd(r100(b('blackjack', 10).res[8].p90))}</strong>. That covers the worst dip 9 trips in 10, though the average loss is only about ${usd(b('blackjack', 10).res[8].expLoss)}. For <strong>$25 blackjack</strong>, bring about <strong>${usd(r100(b('blackjack', 25).res[8].p90))}</strong>. A rough rule: about <strong>50 bets</strong> for a day at blackjack, fewer on the craps pass line.`,
      top: L.bars(B.map(x => ({ name: name(x), sub: 'average loss ' + usd(x.res[8].expLoss), value: x.res[8].p90, text: usd(r100(x.res[8].p90)), cls: 'g' })), 'Bankroll for a 90% chance of not running out over 8 hours of play'),
      steps: [
        ['Your bankroll covers the swings, not the average loss', 'The house edge decides your average loss. The swings decide how much you need to bring so a bad stretch doesn\'t end your trip early.'],
        ['Pick a safety level', 'Half of trips never dip more than the "typical" figure below. To be safe 9 times in 10, bring the 90% figure.'],
        ['Then decide what you\'re willing to lose', 'Bring only money you\'re fine losing. If the table says $500 and you\'re comfortable losing $200, play smaller bets.'],
      ],
      body: `<h2>The full table</h2>
<table class="odds"><thead><tr><th>Game and bet</th><th>Hours</th><th>Average loss</th><th>Typical worst dip</th><th>Safe 9 times in 10</th><th>Safe 19 in 20</th></tr></thead><tbody>
${[].concat(...B.map(x => [4, 8, 12].map(h => `<tr><td>${name(x)}</td><td>${h}</td><td>${usd(x.res[h].expLoss)}</td><td>${usd(x.res[h].p50)}</td><td><b>${usd(r100(x.res[h].p90))}</b></td><td>${usd(r100(x.res[h].p95))}</td></tr>`))).join('')}
</tbody></table>
<p class="small">8,000 simulated trips per line, flat bets. "Worst dip" is the lowest point below your starting money at any moment of the trip; the bankroll columns are rounded up to the next $50. Paces: blackjack and baccarat 70 rounds an hour, craps 30 pass-line decisions (no odds), roulette 40 spins, video poker 600 hands. Blackjack uses basic strategy, ${RULES}.</p>
<h2>A weekend in Vegas</h2>
<p>A weekend is often 10 to 12 hours of actual play. For $10 blackjack, that's about ${usd(r100(b('blackjack', 10).res[12].p90))} to be safe 9 times in 10; for $25 blackjack, about ${usd(r100(b('blackjack', 25).res[12].p90))}. Split it into a session budget for each day, and leave what you don't need in the room.</p>
<h2>Why roulette costs more</h2>
<p>Roulette at $10 needs a similar bankroll to blackjack but has a much bigger average loss, because its 5.26% edge works steadily against you. Craps on the pass line needs the least: it settles only about 30 bets an hour.</p>
<h2>Tips and extras</h2>
<p>Add tips to your budget too. A dealer bet of a few dollars now and then adds up over a long session.</p>`,
      rule: 'Bring about 50 bets for a day of blackjack, and only money you\'re fine losing.',
      quiz: ['You plan 8 hours of $10 blackjack. About how much will you lose on average?', [[`About ${usd(b('blackjack', 10).res[8].expLoss)}`, 'Right. The house edge is small. The bankroll is for the swings, which are much bigger.'], [`About ${usd(r100(b('blackjack', 10).res[8].p90))}`, 'That\'s how much to bring to ride out a bad stretch, not the average loss.'], ['About $5', 'That\'s roughly one hour\'s average loss, not eight.']], 0],
      faq: [
        ['How much money should I bring to Vegas for gambling?', `For a weekend of $10 blackjack (10 to 12 hours of play), about ${usd(r100(b('blackjack', 10).res[12].p90))} gives you a 90% chance of not running out. For $25 tables, about ${usd(r100(b('blackjack', 25).res[12].p90))}.`],
        ['How much should I bring for a $10 blackjack table?', `About ${usd(r100(b('blackjack', 10).res[4].p90))} for a 4-hour session, ${usd(r100(b('blackjack', 10).res[8].p90))} for a full day.`],
        ['What is the 50-bet rule?', 'A rough guide: bring about 50 times your bet for a day of blackjack. Fewer for a short session or the craps pass line.'],
      ],
    });
  }

  return out.map(a => Object.assign({ date: D, body: '' }, a));
};
