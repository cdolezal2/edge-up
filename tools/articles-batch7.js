/*
 * Seventh batch: loss per hour (and what tips add), how comps are worked out, poker rake, burn cards and
 * shuffle machines, and baccarat's third-card odds and the squeeze. Numbers from tools/sims6.js (ctx.X).
 */
'use strict';
module.exports = function (ctx) {
  const L = ctx.L, X = ctx.X, D = '2026-12-10', out = [];
  const p1 = x => (x * 100).toFixed(1) + '%', p2 = x => (x * 100).toFixed(2) + '%';
  const usd = x => '$' + (x >= 100 ? Math.round(x).toLocaleString('en-US') : x.toFixed(2));
  const G = id => X.loss.find(g => g.id === id);
  const perHour = (g, bet) => g.edge * g.pace * bet;

  // =====================================================================
  // Loss per hour
  // =====================================================================
  {
    const rows = X.loss, bj = G('bj');
    out.push({
      slug: 'how-much-will-you-lose-per-hour-gambling', kicker: 'Money and time', app: '#blackjack',
      title: 'How Much Will You Lose Per Hour at the Casino? Every Game, Every Bet Size',
      desc: `Average loss per hour = bet x decisions per hour x house edge. $10 blackjack costs about ${usd(perHour(bj, 10))} an hour with basic strategy; $10 double-zero roulette about ${usd(perHour(G('rou2'), 10))}. Tables for $5, $10 and $25, plus what tips add.`,
      h1: 'How much will I lose per hour gambling?',
      cta: ['Play blackjack', 'Play basic strategy with the coach and watch what the house edge does over hundreds of hands.', 'Play blackjack'],
      related: ['how-long-will-your-money-last-at-the-casino', 'how-much-money-to-bring-to-a-casino', 'house-edge-of-every-casino-bet'],
      answer: `Multiply three numbers: <strong>your bet x decisions per hour x the house edge</strong>. At $10 a hand, basic-strategy blackjack averages about <strong>${usd(perHour(bj, 10))} an hour</strong>, the Banker bet in baccarat about <strong>${usd(perHour(G('bank'), 10))}</strong>, and double-zero roulette about <strong>${usd(perHour(G('rou2'), 10))}</strong>. That's the average; any one hour swings far more than this, up or down.`,
      top: L.bars(rows.map(g => ({ name: g.name, sub: p2(g.edge) + ' edge, ' + g.pace + ' an hour', value: perHour(g, 10), text: usd(perHour(g, 10)), cls: perHour(g, 10) < 6 ? 'g' : perHour(g, 10) < 12 ? 'y' : 'r' })), 'Average loss per hour at $10 a bet'),
      steps: [
        ['Find the house edge', 'It\'s the share of each bet the casino keeps on average. Basic-strategy blackjack is about ' + p2(bj.edge) + '; double-zero roulette ' + p2(G('rou2').edge) + '.'],
        ['Count decisions per hour', 'Not hours at the table, bets settled. A blackjack table with 5 players deals about 70 hands an hour; a pass-line bet settles about 30 times an hour.'],
        ['Multiply by your bet', 'Average loss = bet x decisions x edge. Doubling your bet or your speed doubles the cost.'],
      ],
      body: `<h2>Every game at $5, $10 and $25</h2>
<div class="tablewrap"><table class="odds"><thead><tr><th>Game</th><th>$5</th><th>$10</th><th>$25</th></tr></thead><tbody>
${rows.map(g => `<tr><td>${g.name}${g.sub ? '<br><small>' + g.sub + '</small>' : ''}</td><td>${usd(perHour(g, 5))}</td><td>${usd(perHour(g, 10))}</td><td>${usd(perHour(g, 25))}</td></tr>`).join('')}
</tbody></table></div>
<p class="small">Average loss per hour. Blackjack and baccarat at 70 hands an hour, craps 30 pass-line decisions, roulette 40 spins. Baccarat edges exact for 8 decks; blackjack exact for 6 decks, dealer hits soft 17.</p>
<h2>Video poker</h2>
<p>Video poker is fast, about 600 hands an hour. On a quarter machine at 5 coins ($1.25 a hand), 9/6 Jacks or Better played perfectly costs about ${usd(0.00456 * 600 * 1.25)} an hour: $750 goes through the machine each hour. See <a href="best-video-poker-games.html">the best video poker games</a> for every pay table.</p>
<h2>Fewer players, faster losses</h2>
<p>At blackjack the number of players sets the pace. Alone with the dealer you might play 200 hands an hour, so $25 a hand averages about ${usd(bj.edge * 209 * 25)} an hour, against ${usd(bj.edge * 70 * 25)} at a table of five. See <a href="does-the-number-of-players-matter-in-blackjack.html">does the number of players matter</a>.</p>
<h2>What tips add</h2>
<p>Tips are a cost too, and at small bets they can be bigger than the house edge. Tipping $1 every 10 hands at 70 hands an hour is $7 an hour. A $10 basic-strategy blackjack player loses about ${usd(perHour(bj, 10))} an hour to the edge, so those tips double the cost of the evening. Nothing wrong with tipping; just count it.</p>`,
      rule: 'Average loss per hour = bet x decisions per hour x house edge. Slow down or pick a lower edge to pay less.',
      quiz: ['You bet $25 a hand at blackjack with basic strategy, 70 hands an hour. About how much do you lose on average per hour?', [[`About ${usd(perHour(bj, 25))}`, 'Right: $25 x 70 x ' + p2(bj.edge) + '.'], ['About $25', 'That\'s one bet. The edge only takes a small share of each one.'], ['About $175', 'That\'s 10% of the money you bet. The edge is well under 1%.']], 0],
      faq: [
        ['How much do you lose per hour at blackjack?', `About ${usd(perHour(bj, 10))} at $10 a hand and ${usd(perHour(bj, 25))} at $25, with basic strategy at 70 hands an hour.`],
        ['How much do you lose per hour at roulette?', `About ${usd(perHour(G('rou2'), 10))} at $10 a spin on a double-zero wheel, ${usd(perHour(G('rou1'), 10))} on a single-zero wheel, at 40 spins an hour.`],
        ['Does the craps odds bet change the loss per hour?', 'No. The odds bet has no house edge, so the loss comes from the pass-line bet alone. It raises your swings, not your average cost.'],
      ],
    });
  }

  // =====================================================================
  // Comps
  // =====================================================================
  {
    const bj = G('bj'), sess = 4;
    const theo = (g, bet) => g.edge * g.pace * bet * sess;
    const list = ['bj', 'bank', 'pass', 'rou2'].map(G);
    out.push({
      slug: 'how-casino-comps-are-calculated', kicker: 'Money and time', app: '#blackjack',
      title: 'How Casino Comps Are Calculated: Your Theoretical Loss, Worked Out',
      desc: 'Comps are based on what the casino expects you to lose, not what you actually lose: average bet x hours x decisions per hour x house edge. Worked examples for blackjack, baccarat, craps and roulette, and why chasing comps costs more than it pays.',
      h1: 'How do casinos decide your comps?',
      cta: ['Play blackjack', 'See how small the house edge gets with basic strategy, and what that means for your theoretical loss.', 'Play blackjack'],
      related: ['how-much-will-you-lose-per-hour-gambling', 'house-edge-of-every-casino-bet', 'how-much-money-to-bring-to-a-casino'],
      answer: `Casinos work out your <strong>theoretical loss</strong>: <strong>average bet x hours played x decisions per hour x house edge</strong>. They then give back a share of that as comps. Whether you actually won or lost doesn't enter into it. Four hours of $25 blackjack with basic strategy works out to about <strong>${usd(theo(bj, 25))}</strong> of theoretical loss; the same four hours at double-zero roulette, about <strong>${usd(theo(G('rou2'), 25))}</strong>.`,
      top: L.bars(list.map(g => ({ name: g.name, sub: p2(g.edge) + ' x ' + g.pace + ' an hour', value: theo(g, 25), text: usd(theo(g, 25)), cls: 'y' })), 'Theoretical loss for 4 hours at $25 a bet'),
      steps: [
        ['The pit rates you', 'A floor supervisor or your players card logs your average bet and how long you play.'],
        ['The system computes theo', 'Average bet x hours x decisions per hour x the house edge the casino assigns to the game.'],
        ['You get back a share', 'Comps, free play and room offers come out of that theoretical loss. Each casino sets its own share and doesn\'t publish it, but it is less than all of it.'],
      ],
      body: `<h2>Theoretical loss for a 4-hour session</h2>
<div class="tablewrap"><table class="odds"><thead><tr><th>Game</th><th>$10 a bet</th><th>$25 a bet</th><th>$100 a bet</th></tr></thead><tbody>
${X.loss.filter(g => g.id !== 'tie').map(g => `<tr><td>${g.name}</td><td>${usd(theo(g, 10))}</td><td>${usd(theo(g, 25))}</td><td>${usd(theo(g, 100))}</td></tr>`).join('')}
</tbody></table></div>
<p class="small">Bet x 4 hours x decisions per hour x house edge, with the same paces as <a href="how-much-will-you-lose-per-hour-gambling.html">loss per hour</a>. A casino's own figures may use different edges or paces.</p>
<h2>Why chasing comps doesn't pay</h2>
<p>Every extra dollar of comps comes from an extra dollar of theoretical loss, and the casino gives back only part of it. Playing longer or betting more to reach a reward always costs more, on average, than the reward is worth. Play the way you'd play anyway and take what comes.</p>
<h2>Where comps help most</h2>
<p>When the game's edge is small, the same rated play costs you little. A basic-strategy blackjack player gives up about ${p2(bj.edge)} of each bet; if the casino rates the table with a bigger edge than that, the comps can be a larger share of what you really lose. In video poker, cash back paid on every dollar played is added straight to the machine's payback: on 9/6 Jacks or Better (99.54%), cash back above 0.46% of coin-in puts you ahead on average.</p>`,
      rule: 'Comps come from what you\'re expected to lose, and you only get part of it back. Never play extra to earn them.',
      quiz: ['You win $500 in a 4-hour blackjack session. How does that change your comps?', [['It doesn\'t', 'Right. Comps follow your average bet and time, not your result.'], ['You get fewer comps', 'Results don\'t enter the formula. Your theoretical loss is the same.'], ['You get more comps', 'Winning doesn\'t earn comps. Bets and hours do.']], 0],
      faq: [
        ['What is theoretical loss?', 'Average bet x hours x decisions per hour x house edge: what the casino expects to win from your play on average.'],
        ['Do casinos comp you based on wins or losses?', 'On theoretical loss, which depends on bet size, time and the game, not on whether you won.'],
        ['How much of your theoretical loss do you get back in comps?', 'Each casino sets its own share and doesn\'t publish it. It is always less than the full theoretical loss.'],
      ],
    });
  }

  // =====================================================================
  // Poker rake
  // =====================================================================
  {
    const R = X.rake, r60 = R.find(r => r.pot === 60), r20 = R.find(r => r.pot === 20);
    out.push({
      slug: 'how-much-does-poker-rake-cost', kicker: 'Texas Hold\'em', app: '#holdem',
      title: 'How Much Does Poker Rake Cost You Per Hour?',
      desc: `With 10% up to $5 plus a $1 jackpot drop, every pot over $50 pays $6. At 30 hands an hour that's $180 an hour from the table, about $${r60.perPlayer.toFixed(0)} per player, or ${r60.bb100.toFixed(0)} big blinds per 100 hands at $1/$2. Tables for every pot size.`,
      h1: 'How much does the rake cost you?',
      cta: ['Play Texas Hold\'em', 'Practice your decisions against the computer, with no rake at all.', 'Play Hold\'em'],
      related: ['poker-pot-odds-and-outs', 'texas-holdem-strategy-for-beginners', 'holdem-starting-hands-by-position'],
      answer: `In a typical live cash game taking <strong>10% of the pot up to $5, plus $1 for a jackpot</strong>, any pot of $50 or more pays <strong>$6</strong>. If 30 pots an hour see a flop, that's <strong>$180 an hour</strong> leaving the table: about <strong>$${r60.perPlayer.toFixed(0)} per player per hour</strong> at a 9-handed table. At $1/$2, that's about <strong>${r60.bb100.toFixed(0)} big blinds per 100 hands</strong>, which you have to win just to break even.`,
      top: L.bars(R.filter(r => r.pot <= 100).map(r => ({ name: '$' + r.pot + ' pot', sub: 'rake + jackpot $' + r.take, value: r.perPlayer, text: '$' + r.perPlayer.toFixed(0) + '/h each', cls: r.perPlayer >= 15 ? 'r' : 'y' })), 'Rake per player per hour, by average raked pot (9 players, 30 raked pots an hour)'),
      steps: [
        ['Find the structure', 'It\'s on a sign or the dealer will tell you: a percentage, a cap, and often a jackpot drop.'],
        ['Work out the take per pot', 'The percentage of the pot up to the cap, plus the drop. Small pots pay a bigger share.'],
        ['Divide by the players', 'The table pays it together. Your share is the hourly rake divided by the number of players, more if you win more pots.'],
      ],
      body: `<h2>Every pot size</h2>
<div class="tablewrap"><table class="odds"><thead><tr><th>Average pot</th><th>Taken</th><th>Share of pot</th><th>Per player / hour</th><th>bb/100 at $1/$2</th></tr></thead><tbody>
${R.map(r => `<tr><td>$${r.pot}</td><td>$${r.take}</td><td>${p1(r.share)}</td><td>$${r.perPlayer.toFixed(2)}</td><td>${r.bb100.toFixed(1)}</td></tr>`).join('')}
</tbody></table></div>
<p class="small">10% of the pot up to $5, plus $1 jackpot drop, on 30 raked pots an hour, split across 9 players. Pots that don't see a flop usually aren't raked; with fewer raked pots, scale these down in proportion.</p>
<h2>Why small pots cost the most</h2>
<p>The cap only helps in big pots. A $20 pot gives up $${r20.take}, ${p1(r20.share)} of it. A $200 pot gives up $6, 3%. Games where many small pots go to the flop pay the most rake for the money in play.</p>
<h2>What it means for your results</h2>
<p>A player who would break even with no rake loses the full rake share: about $${r60.perPlayer.toFixed(0)} an hour here. To come out ahead you have to beat the other players by more than that. That's why tight, aggressive play that wins bigger pots, and folds small ones, matters more in a raked game.</p>`,
      rule: 'Rake is a share of every pot. Count it per hour, and win it back by winning bigger pots, not more small ones.',
      quiz: ['A room takes 10% up to $5 plus $1 for the jackpot. What comes out of a $30 pot?', [['$4', 'Right: $3 rake plus the $1 drop.'], ['$3', 'Don\'t forget the $1 jackpot drop.'], ['$6', 'That\'s for pots of $50 or more, when the $5 cap applies.']], 0],
      faq: [
        ['How much rake do you pay per hour in live poker?', `With 10% up to $5 plus a $1 jackpot and 30 raked pots an hour, about $${r60.perPlayer.toFixed(0)} per player at a full table when most pots reach the cap.`],
        ['What is no flop, no drop?', 'If the hand ends before the flop, no rake is taken. Most live rooms work this way.'],
        ['Is rake the same as the jackpot drop?', 'No. The drop is set aside for a bad-beat or high-hand jackpot paid back to players; the rake is the house\'s fee.'],
      ],
    });
  }

  // =====================================================================
  // Burn cards and shuffle machines
  // =====================================================================
  {
    const pA = (4 / 52) * (3 / 51) + (48 / 52) * (4 / 51);
    out.push({
      slug: 'do-burn-cards-change-the-odds', kicker: 'Blackjack', app: '#blackjack',
      title: 'Do Burn Cards Change the Odds? (And Shuffle Machines, Joining Mid-Shoe)',
      desc: 'No. A card nobody sees can\'t change your chances: the next card is an Ace 4 times in 52 whether a card was burned or not. The math, worked out, plus what shuffle machines and joining mid-shoe really change.',
      h1: 'Does burning a card change the odds?',
      cta: ['Play blackjack', 'Play from a real shoe and see what the count does as cards come out.', 'Play blackjack'],
      related: ['bad-third-base-player-blackjack', 'how-to-count-cards-in-blackjack', 'running-count-vs-true-count'],
      answer: `<strong>No.</strong> A card that nobody sees is just as likely to be any card as the one after it. With one deck, the chance the next card is an Ace is <strong>4 in 52</strong>. Burn one card unseen first and it is still <strong>4 in 52</strong>: (4/52 x 3/51) + (48/52 x 4/51) = ${(pA * 52).toFixed(0)}/52. The same goes for a player joining mid-shoe, a new dealer burning a card, or a cut card placed deeper or shallower.`,
      top: `<div class="tablewrap"><table class="odds"><thead><tr><th>Burn card was...</th><th>Chance</th><th>Then next card is an Ace</th><th>Together</th></tr></thead><tbody>
<tr><td>An Ace</td><td>4/52</td><td>3/51</td><td>12/2,652</td></tr>
<tr><td>Not an Ace</td><td>48/52</td><td>4/51</td><td>192/2,652</td></tr>
<tr><td><b>Overall</b></td><td></td><td></td><td><b>204/2,652 = 4/52</b></td></tr>
</tbody></table></div><p class="small">One deck, one unseen burn card. Exact.</p>`,
      steps: [
        ['Unseen cards change nothing', 'Before you see a card, every card is equally likely to be in every position. Burning one just moves which position you get.'],
        ['Seen cards change things', 'Once a card is shown, the rest of the deck is different. That\'s what card counters use, and why some casinos show the burn card.'],
        ['On average, no one gains', 'Any one burn can help or hurt the next hand, but the good and bad cases balance exactly.'],
      ],
      body: `<h2>Joining mid-shoe or a new dealer</h2>
<p>Same answer. The cards already dealt were unknown to you before you sat down, so the cards left are just as likely to be good or bad. The only person who gains from joining mid-shoe is a card counter who has been watching, which is why some casinos stop new players from joining until the shuffle.</p>
<h2>Continuous shuffling machines</h2>
<p>A continuous shuffler puts cards back after every round, so there is no count to keep and no deep shoe to wait for. For a basic-strategy player, the house edge is close to the same as a shoe. What changes is pace: no break to shuffle means more hands an hour, and more hands means a bigger average loss per hour at the same edge. See <a href="how-much-will-you-lose-per-hour-gambling.html">loss per hour</a>.</p>
<h2>Bad players taking "your" card</h2>
<p>Another player hitting when they shouldn't takes a card you'd have gotten, but they're just as likely to take a bad card as a good one. We checked this over 10 million hands: <a href="bad-third-base-player-blackjack.html">the bad third-base player</a> doesn't change your results.</p>`,
      rule: 'A card nobody sees can\'t change your odds. Only cards you see can.',
      quiz: ['One card is burned face down from a full deck. What\'s the chance the next card is an Ace?', [['4 in 52', 'Right: exactly the same as with no burn.'], ['4 in 51', 'Only if you knew the burn card wasn\'t an Ace.'], ['3 in 51', 'Only if you knew the burn card was an Ace.']], 0],
      faq: [
        ['Why do dealers burn cards?', 'To make it harder to see or know the top card. It doesn\'t change the odds of the game.'],
        ['Does the cut card change the odds?', 'Where the cut card goes changes basic strategy\'s average result very little. It matters to card counters, because a deeper cut means more hands with a high count.'],
        ['Do shuffle machines make blackjack harder to win?', 'Not for basic strategy, apart from the faster pace. They stop card counting.'],
      ],
    });
  }

  // =====================================================================
  // Baccarat third card and the squeeze
  // =====================================================================
  {
    const B = X.bac, byP = B.byP;
    out.push({
      slug: 'baccarat-third-card-odds-and-the-squeeze', kicker: 'Baccarat', app: '#baccarat',
      title: 'Baccarat Third Card Rules, Natural Odds, and Does the Squeeze Matter?',
      desc: `A natural (8 or 9) comes ${p1(B.natAny)} of the time; Player draws a third card ${p1(B.pDraws)} of the time, Banker ${p1(B.bDraws)}. Your chance of winning from every two-card total, exact over 8 decks, and why squeezing the cards changes nothing.`,
      h1: 'How often do naturals and third cards happen in baccarat?',
      cta: ['Play baccarat', 'The dealer applies every third-card rule for you; watch how often each one comes up.', 'Play baccarat'],
      related: ['baccarat-strategy', 'baccarat-odds-of-winning', 'baccarat-commission-explained'],
      answer: `Over 8 decks: either hand has a <strong>natural</strong> ${p1(B.natAny)} of the time, ending the round on two cards. The <strong>Player draws</strong> a third card ${p1(B.pDraws)} of the time and the <strong>Banker</strong> ${p1(B.bDraws)}. Both stand on two cards ${p1(B.bothStand)} of the time. <strong>Squeezing</strong> (slowly peeling a card) is a ritual: the card is already set when it's dealt, so it changes nothing.`,
      top: L.bars(byP.map((r, t) => ({ name: 'Player has ' + t, sub: p1(r.p) + ' of rounds', value: r.win / r.p, text: p1(r.win / r.p) + ' win', cls: r.win > r.lose ? 'g' : 'r' })), 'Chance the Player hand wins, by its first two cards (8 decks, exact)', 1),
      steps: [
        ['Naturals first', 'If either hand has 8 or 9 on two cards, both stand and the round is over.'],
        ['Player draws on 0 to 5', 'The Player hand stands on 6 or 7, draws on 0 to 5.'],
        ['Banker depends on the Player\'s third card', 'If the Player stood, the Banker draws on 0 to 5. If the Player drew, the Banker\'s move depends on its total and the Player\'s third card. The dealer handles it; you never decide.'],
      ],
      body: `<h2>Every Player two-card total</h2>
<div class="tablewrap"><table class="odds"><thead><tr><th>Player's first two</th><th>How often</th><th>Player wins</th><th>Banker wins</th><th>Tie</th></tr></thead><tbody>
${byP.map((r, t) => `<tr><td>${t}${t >= 8 ? ' (natural)' : t >= 6 ? ' (stands)' : ' (draws)'}</td><td>${p1(r.p)}</td><td>${p1(r.win / r.p)}</td><td>${p1(r.lose / r.p)}</td><td>${p1(r.tie / r.p)}</td></tr>`).join('')}
</tbody></table></div>
<p class="small">Exact over every card in order from 8 decks, cards removed as dealt. A two-card 0 is the most common total because 10s and face cards count 0.</p>
<p>A Player 6 is nearly a coin flip (${p1(byP[6].win / byP[6].p)} win, ${p1(byP[6].lose / byP[6].p)} lose). A 9 never loses. Even a two-card 0 wins ${p1(byP[0].win / byP[0].p)} of the time.</p>
<h2>Overall</h2>
<table class="odds"><thead><tr><th>Bet</th><th>Wins</th><th>House edge</th></tr></thead><tbody>
<tr><td>Banker (5% commission)</td><td>${p2(B.bank)}</td><td>${p2(-B.evBank)}</td></tr>
<tr><td>Player</td><td>${p2(B.player)}</td><td>${p2(-B.evPlayer)}</td></tr>
<tr><td>Tie (8 to 1)</td><td>${p2(B.tie)}</td><td>${p2(-B.evTie)}</td></tr>
</tbody></table>
<h2>Does the squeeze matter?</h2>
<p>No. The order of the cards is fixed when the shoe is shuffled. Peeling a card slowly, bending it, or having the high bettor turn it can't change what it is, so it can't change anyone's odds. It's part of the fun of the game, and it slows the pace down, which lowers your average loss per hour.</p>`,
      rule: 'Third cards follow fixed rules, and the cards are set before anyone squeezes them. Bet Banker.',
      quiz: ['The Player hand has 6 on two cards. What happens?', [['It stands, and wins about 43% of the time', 'Right. A 6 stands; the Banker then draws depending on its total.'], ['It draws a third card', 'The Player draws only on 0 to 5.'], ['It automatically wins', 'Only a natural 8 or 9 ends the round at once, and even then the other side can match it.']], 0],
      faq: [
        ['How often does a natural happen in baccarat?', `${p1(B.natAny)} of rounds have a natural in either hand. Each hand alone has one ${p1(B.natP)} of the time.`],
        ['How often does the Banker draw a third card?', `${p1(B.bDraws)} of rounds; the Player draws ${p1(B.pDraws)} of the time.`],
        ['Does squeezing the cards change the odds?', 'No. The cards are already in order in the shoe.'],
      ],
    });
  }

  return out.map(a => Object.assign({ date: D, body: '' }, a));
};
