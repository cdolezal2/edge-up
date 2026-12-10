/*
 * New Lesson-layout guides: the hit-or-stand question for blackjack, and full guides for
 * Hold'em, video poker, roulette, baccarat and Three Card Poker. Every number is computed from
 * the game engines or the simulations in sims.js and passed in through ctx.
 */
'use strict';
module.exports = function (ctx) {
  const L = ctx.L, D = '2026-12-10', pc = L.pc;
  const p1 = x => (x * 100).toFixed(1) + '%', p2 = x => (x * 100).toFixed(2) + '%';
  const money = x => (x < 0 ? '−' : '') + '$' + Math.abs(x).toFixed(0);
  const cents = x => x < 1 ? Math.round(x * 100) + ' cents' : '$' + x.toFixed(x < 10 ? 2 : 0);
  const UPS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1], upL = u => u === 1 ? 'A' : String(u);
  const out = [];

  // =====================================================================
  // Blackjack: hit or stand on 16
  // =====================================================================
  {
    const rows = UPS.map(u => {
      const ms = ctx.bjMoves([10, 6], u), st = ms.find(m => m.id === 'stand'), hit = ms.find(m => m.id === 'hit');
      const sur = ctx.bjMoves([10, 6], u, ctx.SUR).reduce((a, b) => b.ev > a.ev ? b : a);
      return { u, st, hit, best: st.ev >= hit.ev ? 'stand' : 'hit', bust: ctx.bust(u), surrender: sur.id === 'surrender' };
    });
    const standUps = rows.filter(r => r.best === 'stand').map(r => upL(r.u)), hitUps = rows.filter(r => r.best === 'hit').map(r => upL(r.u));
    const surUps = rows.filter(r => r.surrender).map(r => r.u === 1 ? 'Ace' : r.u);
    const r6 = rows.find(r => r.u === 6), r10 = rows.find(r => r.u === 10), r7 = rows.find(r => r.u === 7);
    const wpl = (m, best) => ({ name: m.label, best, w: m.win, p: m.push, l: m.lose });
    const maxStandBust = Math.max(...rows.filter(r => r.best === 'stand').map(r => r.bust));
    out.push({
      slug: 'should-you-hit-or-stand-on-16', kicker: 'Blackjack', app: '#blackjack',
      title: 'Should You Hit or Stand on 16 in Blackjack? The Exact Odds',
      desc: `Stand on 16 against a dealer 2 to 6, hit against 7 to Ace. See how often the dealer busts, the exact hit vs. stand odds, and the exceptions.`,
      h1: 'Should you hit or stand on 16?',
      cta: ['Practice 16s', 'The table deals you nothing but hard 16 against random dealer cards, with the odds on every button.', 'Practice 16s'],
      ctaHref: '?spot=hard-16#blackjack',
      related: ['blackjack-basic-strategy', 'card-counting-index-plays'],
      answer: `Look at the dealer's card. <strong>Stand</strong> against 2 to 6. <strong>Hit</strong> against 7, 8, 9, 10 or Ace. If the table offers surrender, surrender against ${surUps.slice(0, -1).join(', ')} and ${surUps[surUps.length - 1]} instead.`,
      top: L.strip([{ label: 'Stand', cls: 'g', items: standUps }, { label: 'Hit', cls: 'r', items: hitUps }], 'Hard 16: stand against dealer 2 to 6, hit against 7 to Ace') +
        '<p class="small center">The dealer\'s up card decides it.</p>' +
        '<h2>Why it flips at 7</h2><p>Your 16 only wins if the dealer busts. So the real question is how often they bust.</p>' +
        L.cols(rows.map(r => ({ label: upL(r.u), value: r.bust, text: pc(r.bust), cls: r.best === 'stand' ? 'g' : 'r' })), 'How often the dealer busts, by their up card'),
      steps: [
        ['Dealer shows 2 to 6: stand', `The dealer busts up to <span class="pct">${pc(maxStandBust)}</span> of the time. Let them take the risk. If you hit, you bust on any 6 or higher, which is 8 cards in 13.`],
        ['Dealer shows 7 to Ace: hit', `Now the dealer busts only about <span class="pct">1 in 4</span> times and usually finishes on 17 or more, which beats your 16. Hitting is a long shot, but standing is a worse one.`],
        ['Surrender if you can', `Against ${surUps.slice(0, -1).join(', ')} or ${surUps[surUps.length - 1]}, giving up half your bet loses less than playing it out. Many tables don't offer it, so check the rules card.`],
      ],
      body: `<h2>Hit vs. stand, side by side</h2>
${L.vs([
  { title: '16 vs. a dealer 6', body: L.wplRows([wpl(r6.st, true), wpl(r6.hit)]), cost: `Hitting costs about <b>$${((r6.st.ev - r6.hit.ev) * 100).toFixed(0)} more per $100</b>` },
  { title: '16 vs. a dealer 10', body: L.wplRows([wpl(r10.hit, true), wpl(r10.st)]), cost: `Standing costs about <b>${cents((r10.hit.ev - r10.st.ev) * 100)} more per $100</b>. The closest call in blackjack.`, close: true },
])}
${L.wplKey('Exact odds for 6 decks, dealer hits soft 17, after the dealer checks for blackjack')}
<p>Every option with a 16 loses money over time. Against a 7 or higher, hitting loses about $${((-r7.hit.ev) * 100).toFixed(0)} to $${((-r10.hit.ev) * 100).toFixed(0)} per $100 bet. That's still the least bad choice. Basic strategy is about losing less on bad hands as much as winning more on good ones.</p>`,
      rule: 'Hard 16: stand against 2 to 6, otherwise hit.',
      quiz: ['You have 10 and 6. The dealer shows a 7. What do you do?', [
        ['Hit', `Against a 7 the dealer busts only ${pc(r7.bust)} of the time, so standing on 16 loses more.`],
        ['Stand', `Against a 7, standing loses about $${((r7.hit.ev - r7.st.ev) * 100).toFixed(0)} more per $100 than hitting. Hit.`],
        ['Double', 'Doubling a 16 puts twice the money on one card that busts you 8 times in 13. Just hit.'],
      ], 0],
      faq: [
        ['What if my 16 is a pair of 8s?', 'Split them. Two hands that each start with an 8 lose much less than one 16, against every dealer card. See <a href="blackjack/pair-8s-vs-10.html">8s against a 10</a>.'],
        ['What if my 16 has three or more cards?', 'Against a 10, stand on a 16 made of small cards like 10-4-2: you\'re holding the cards that would have saved you. If one of your cards is a 6, hit.'],
        ['What about soft 16 (Ace and 5)?', 'Never stand on it. A soft 16 can\'t bust on the next card. Double against 4 to 6, otherwise hit.'],
        ['Do card counters play 16 differently?', 'Yes. Against a 10, they stand at a true count of 0 or higher. It\'s one of the most valuable <a href="card-counting-index-plays.html">count plays</a>.'],
        ['Is hitting 16 against a 10 really right?', `Yes, by a hair. Per $100, hitting loses $${(-r10.hit.ev * 100).toFixed(2)} and standing loses $${(-r10.st.ev * 100).toFixed(2)}.`],
      ],
      extraBody: '<h2>16 against each dealer card</h2><div class="ups">' + UPS.map(u => `<a href="blackjack/hard-16-vs-${u === 1 ? 'a' : u}.html">${upL(u)}</a>`).join('') + '</div><p><a href="blackjack/">See the full basic strategy chart</a></p>',
    });
  }

  // =====================================================================
  // Texas Hold'em
  // =====================================================================
  const H = ctx.holdem;
  {
    const show = ['AA', 'KK', 'AKs', 'AQo', 'JTs', '77', 'A5s', 'K9o', '72o'];
    const tierCls = t => t <= 2 ? 'g' : t <= 4 ? 'y' : 'r';
    out.push({
      slug: 'texas-holdem-strategy-for-beginners', kicker: "Texas Hold'em", app: '#holdem',
      title: "Texas Hold'em Strategy for Beginners: Starting Hands, Position and Pot Odds",
      desc: "A simple Texas Hold'em strategy for beginners: which hands to play, why your seat matters, when to raise, and the pot odds rule for calling bets.",
      h1: "Texas Hold'em strategy for beginners",
      cta: ["Play Hold'em with a coach", 'Five computer players, free chips, and a coach that shows your chance to win and the price of every call.', "Play Hold'em"],
      related: ['holdem-starting-hands-by-position', 'poker-pot-odds-and-outs'],
      answer: 'Play fewer hands, and play them hard. Start with strong hands, play more of them from the late seats, raise instead of just calling, and only call a bet when your chance to win is bigger than the price.',
      top: L.cols(show.map(c => ({ label: c, value: H.eq[c].e1, text: pc(H.eq[c].e1), cls: tierCls(H.eq[c].tier) })), 'Chance to win against one random hand, from simulated deals. Green: play from any seat. Gold: depends on your seat. Red: fold.', { words: true }),
      steps: [
        ['Fold most hands', `The coach's starting-hand tiers play about <span class="pct">${pc(H.share.late)}</span> of hands from the button and only <span class="pct">${pc(H.share.early)}</span> from the first seats. Pairs, big aces and suited high cards make the cut. Most others lose money.`],
        ['Use your seat', 'The last players to act see what everyone else did first. Play more hands from the cutoff and button, fewer from the seats right after the big blind.'],
        ['Raise, don\'t limp', 'When you come into a pot, raise. Sometimes everyone folds and you win the blinds. When they don\'t, you\'re building a pot with the better hand.'],
        ['Call only at the right price', 'Before calling a bet, compare your chance to win with the price: call ÷ (pot + call). A $10 call into a $30 pot needs 25%.'],
        ['Count your outs on draws', 'Outs are cards that make your hand. Multiply by 4 on the flop (two cards to come) or by 2 on the turn for a rough chance to hit.'],
      ],
      body: `<h2>The mistakes that cost beginners the most</h2>
<ul><li><b>Playing any ace.</b> A-7 offsuit looks strong but usually loses to a better ace. Unsuited aces below A-10 are folds from most seats.</li>
<li><b>Calling too much.</b> Calling without a plan, hoping to hit, is the most expensive habit in poker. If the price is wrong, fold.</li>
<li><b>Chasing draws at any price.</b> A flush draw on the turn hits about ${p1(9 / 46)} of the time. A bet of half the pot needs 25%.</li>
<li><b>Bluffing players who always call.</b> Against them, bet your good hands and give up on the rest.</li></ul>
<h2>Where the money comes from</h2>
<p>Hold'em has no house edge: you play the other players, and the casino takes a small cut of each pot (here, 10% up to $5). You win by making fewer mistakes than the table. Folding weak hands, playing position and getting the price right are most of it.</p>
<p>Look up any starting hand in the <a href="holdem/">169 starting hands</a>.</p>`,
      rule: 'Call when your chance to win is bigger than call ÷ (pot + call).',
      quiz: ['The pot is $20 and it costs $10 to call. You win 30% of the time. Call or fold?', [
        ['Call', 'The price is 10 ÷ (20 + 10) = 33%. Winning 30% is below the price, so calling loses money over time.'],
        ['Fold', 'The price is 10 ÷ (20 + 10) = 33%, and 30% is below it.'],
      ], 1],
      faq: [
        ["What is the best starting hand in Texas Hold'em?", `Pocket aces. They win about ${pc(H.eq.AA.e1)} of the time against one random hand and ${pc(H.eq.AA.e5)} against five.`],
        ['How many hands should a beginner play?', `Around 1 in 5 from the late seats and fewer from early seats. The coach's tiers come to ${pc(H.share.late)} from the button and ${pc(H.share.early)} up front.`],
        ['Is it OK to just call the big blind (limp)?', 'It\'s usually a mistake. Raising wins the pot right away more often and gets more money in when you have the better hand.'],
        ['Does Hold\'em have a house edge?', 'No. You play other players. The casino takes a rake from each pot instead.'],
      ],
    });

    out.push({
      slug: 'holdem-starting-hands-by-position', kicker: "Texas Hold'em", app: '#holdem',
      title: "Hold'em Starting Hands by Position: What to Play From Every Seat",
      desc: "Which Texas Hold'em starting hands to play from early, middle and late position, as a color-coded chart of all 169 hands with win rates.",
      h1: "Hold'em starting hands by position",
      cta: ["Practice it", 'The coach tags every starting hand with its tier and tells you whether to raise, call or fold from your seat.', "Play Hold'em"],
      related: ['texas-holdem-strategy-for-beginners', 'poker-pot-odds-and-outs'],
      answer: 'From the first seats, play only premium and strong hands. Add playable hands like small pairs and suited aces in the middle seats, and speculative hands like suited connectors from the cutoff and button.',
      top: `<div class="chart-wrap">${H.grid}</div>
<p class="small"><span class="key t1"></span>Premium <span class="key t2"></span>Strong: any seat <span class="key t3"></span>Playable: middle and late <span class="key t4"></span>Speculative: late only <span class="key t5"></span>Fold. Suited hands above the diagonal, offsuit below. Tap a hand for its odds.</p>`,
      steps: [
        ['Early seats: premium and strong only', `The first players after the big blind have everyone still to act behind them. Play pairs of 7s and up, A-K, A-Q and A-J suited, and K-Q suited: about <span class="pct">${pc(H.share.early)}</span> of hands.`],
        ['Middle seats: add playable hands', `Add the small pairs, every suited ace, A-10 and up, K-J and the suited high connectors. That's about <span class="pct">${pc(H.share.middle)}</span> of hands.`],
        ['Cutoff and button: add speculative hands', `With only the blinds left to act, add suited connectors like 6-5 suited and suited high cards. About <span class="pct">${pc(H.share.late)}</span> of hands.`],
        ['Facing a raise: tighten up', 'Someone who raised is showing strength. Re-raise with premium hands, call with strong ones, and fold most of the rest.'],
      ],
      body: `<h2>Why position matters so much</h2>
<p>Acting last is an information edge on every betting round. You see whether the others checked or bet before you decide, you can take a free card, and you control the size of the pot. Hands that are losers from the first seat become winners on the button for that reason alone.</p>
<h2>The blinds</h2>
<p>You already have money in, so you can call a small raise with more hands than you'd open with. Don't overdo it: you'll act first on every later street.</p>`,
      rule: 'The later your seat, the more hands you can play. Early, play only premium and strong hands.',
      quiz: ['You\'re first to act after the big blind with K-J offsuit. What do you do?', [
        ['Raise', 'K-J offsuit is a playable hand, not a strong one. From the first seat, too many better hands are still to act.'],
        ['Fold', 'K-J offsuit plays from the middle and late seats, not first to act.'],
        ['Call', 'Just calling is the worst of both: it builds a pot without the better hand or the better seat.'],
      ], 1],
      faq: [
        ['What are the best starting hands in poker?', `Aces, kings, queens, jacks and A-K. Pocket aces win ${pc(H.eq.AA.e1)} of the time against one random hand.`],
        ['Should you play suited connectors?', 'From late position, cheaply. They rarely win a big pot unless they hit a straight or flush, so they need a small price and players left to pay you off.'],
        ['Is A-K better than a pair of queens?', `Against one random hand, queens win more (${pc(H.eq.QQ.e1)} vs ${pc(H.eq.AKs.e1)} for A-K suited). Both are premium hands to raise from any seat.`],
      ],
    });

    const oddsRow = (name, n) => `<tr><td>${name}</td><td>${n}</td><td>${p1(1 - ctx.comb(47 - n, 2) / ctx.comb(47, 2))}</td><td>${p1(n / 46)}</td></tr>`;
    const draws = [['Flush draw + open-ended straight draw', 15], ['Flush draw', 9], ['Open-ended straight draw', 8], ['Two overcards', 6], ['Gutshot straight draw', 4], ['Pocket pair to a set', 2]];
    const sizes = [['A quarter of the pot', 0.25], ['A third of the pot', 1 / 3], ['Half the pot', 0.5], ['Two thirds of the pot', 2 / 3], ['The size of the pot', 1], ['Twice the pot', 2]];
    out.push({
      slug: 'poker-pot-odds-and-outs', kicker: "Texas Hold'em", app: '#holdem',
      title: "Poker Pot Odds and Outs: When to Call, With a Chart",
      desc: 'How to work out pot odds and count outs in Texas Hold\'em, the rule of 2 and 4, and a chart of how often common draws hit on the turn and river.',
      h1: 'Pot odds and outs: when to call',
      cta: ['Practice the call', 'At the Hold\'em table, the Call button shows your chance to win next to the chance you need.', "Play Hold'em"],
      related: ['texas-holdem-strategy-for-beginners', 'holdem-starting-hands-by-position'],
      answer: 'Divide the call by the pot after you call. That\'s the chance you need. If your chance to win is bigger, call. For draws, count your outs and multiply by 4 on the flop or by 2 on the turn.',
      top: L.bars(sizes.map(s => ({ name: s[0], value: s[1] / (1 + 2 * s[1]), text: p1(s[1] / (1 + 2 * s[1])), cls: 'y' })), 'Chance you need to call a bet of each size', 0.5),
      steps: [
        ['Count your outs', 'Outs are the unseen cards that make your hand. A flush draw has 9: thirteen of the suit, minus the four you can see.'],
        ['Turn outs into a chance', 'With two cards to come (on the flop), outs × 4 is close. With one card to come (on the turn), outs × 2.'],
        ['Work out the price', 'Price = call ÷ (pot + call). A $10 bet into a $20 pot means calling $10 to win $30, so you need 25%.'],
        ['Compare', 'Call when your chance beats the price. Fold when it doesn\'t, even with a draw that feels close.'],
      ],
      body: `<h2>How often draws hit</h2>
<table class="odds"><thead><tr><th>Draw</th><th>Outs</th><th>Flop to river</th><th>Turn to river</th></tr></thead><tbody>
${draws.map(d => oddsRow(d[0], d[1])).join('')}</tbody></table>
<p class="small">Exact chances from the 47 unseen cards after the flop (46 after the turn). "Flop to river" assumes you see both cards, which only happens if nobody bets you out on the turn.</p>
<h2>A worked example</h2>
<p>You have a flush draw on the turn. The pot is $40 and your opponent bets $20. Calling $20 to win $80 needs 25%. One card to come gives you ${p1(9 / 46)}. Fold, unless you're sure you'll win a big bet on the river when you hit (that's called implied odds).</p>`,
      rule: 'Call when your chance to win is bigger than call ÷ (pot + call).',
      quiz: ['You have a flush draw on the turn, and your opponent bets half the pot. Call or fold?', [
        ['Call', `Half the pot needs 25%, and a flush draw with one card to come hits only ${p1(9 / 46)}.`],
        ['Fold', `Half the pot needs 25%, and one card to come gives you ${p1(9 / 46)}. Without a big payoff on the river, it's a fold.`],
      ], 1],
      faq: [
        ['What is the rule of 2 and 4?', 'Multiply your outs by 4 on the flop, or by 2 on the turn, to estimate your chance of hitting. It\'s within a few percent for up to about 10 outs.'],
        ['What are implied odds?', 'Money you expect to win on later streets when you hit. They can justify a call that the pot odds alone don\'t, but beginners tend to overestimate them.'],
        ['How many outs does a flush draw have?', `Nine. It hits ${p1(1 - ctx.comb(38, 2) / ctx.comb(47, 2))} of the time by the river if you see both cards, and ${p1(9 / 46)} with one card to come.`],
      ],
    });
  }

  // =====================================================================
  // Video poker
  // =====================================================================
  {
    const V = ctx.vp;
    out.push({
      slug: 'how-to-play-video-poker', kicker: 'Video poker', app: '#videopoker',
      title: 'How to Play Video Poker: Jacks or Better Strategy for Beginners',
      desc: 'How to play Jacks or Better video poker well: pick a 9/6 machine, bet max coins, and hold the right cards. Pay back 99.54% with the right strategy.',
      h1: 'How to play video poker (Jacks or Better)',
      cta: ['Play Jacks or Better', 'The coach scores all 32 ways to hold your hand and shows what your hold pays back on average.', 'Play video poker'],
      related: ['video-poker-low-pair-or-high-cards', 'best-and-worst-casino-bets'],
      answer: 'Find a 9/6 Jacks or Better machine, bet max coins, and hold cards by a strategy list. Keep any paying hand, go for a royal flush when you have four to it, and keep a low pair over high cards.',
      top: L.bars(V.tables.map(t => ({ name: t.name, sub: t.note, value: 1 - t.ret, text: p2(1 - t.ret) + ' per bet', cls: 1 - t.ret < 0.01 ? 'g' : 1 - t.ret < 0.035 ? 'y' : 'r' })), 'What each Jacks or Better machine keeps, with perfect play and 5 coins'),
      steps: [
        ['Read the pay table', 'Look at what a full house and a flush pay for one coin. 9 and 6 is "9/6", the full-pay machine. 8/5 and lower cost several times more.'],
        ['Bet max coins', `A royal flush pays 800 per coin on a 5-coin bet and only 250 per coin otherwise. On a 9/6 machine that's ${p2(V.ret96)} back with 5 coins vs ${p2(V.ret96short)} with fewer. Pick a smaller coin rather than betting fewer coins.`],
        ['Hold by the list', 'Find the highest line on the strategy list that matches your hand and hold those cards. The top lines are below.'],
        ['Never keep a kicker', 'A pair with an extra high card (a kicker) pays back less than the pair alone. Hold the pair and draw three.'],
      ],
      body: `<h2>The top of the strategy list</h2>
<ol><li>Any royal flush, straight flush or four of a kind</li><li>4 to a royal flush</li><li>Any full house, flush, straight or three of a kind</li><li>4 to a straight flush</li><li>Two pair</li><li>A high pair (jacks or better)</li><li>3 to a royal flush</li><li>4 to a flush</li><li>A low pair (2s to 10s)</li><li>4 to an open-ended straight</li></ol>
<p>That's most of the value. The full list, with how often each line comes up, is on the <a href="videopoker/strategy.html">Jacks or Better strategy</a> page, and every pay table is compared on <a href="videopoker/pay-tables.html">the pay tables page</a>.</p>
<h2>An example that surprises people</h2>
<p>You're dealt K♠ K♦ Q♠ J♠ 10♠. Most players keep the kings: they've already won. Holding K-Q-J-10 of spades for a royal flush pays back ${V.kkRoyal.toFixed(2)} coins per coin on average. The pair of kings pays back ${V.kkPair.toFixed(2)}. Break the pair.</p>`,
      rule: 'Hold any pair over high cards, and never hold a kicker.',
      quiz: ['You\'re dealt K♠ K♦ Q♠ J♠ 10♠. What do you hold?', [
        ['The pair of kings', `The kings pay back ${V.kkPair.toFixed(2)} coins per coin on average. Four to the royal pays back ${V.kkRoyal.toFixed(2)}.`],
        ['K-Q-J-10 of spades', `Four to a royal flush pays back ${V.kkRoyal.toFixed(2)} per coin on average, more than ten times the kings.`],
        ['All five cards', 'A king-high hand with a pair of kings is just a pair. Keeping all five gives up the royal draw.'],
      ], 1],
      faq: [
        ['What is the best video poker machine?', `Among Jacks or Better machines, 9/6, which pays back ${p2(V.ret96)} with perfect play. Some casinos have other games with full pay tables; the same idea applies: read the pay table first.`],
        ['Is video poker better than slots?', 'Usually by a lot. A 9/6 Jacks or Better machine keeps under half a percent with good play. Slots typically keep several percent or more, and you can\'t do anything to change that.'],
        ['Should you always bet max coins?', 'Yes. The royal flush bonus for 5 coins is worth more than 1% of your bet. Play a smaller coin size rather than fewer coins.'],
      ],
    });

    out.push({
      slug: 'video-poker-low-pair-or-high-cards', kicker: 'Video poker', app: '#videopoker',
      title: 'Video Poker: Hold a Low Pair or High Cards? The Exact Answer',
      desc: 'In Jacks or Better, hold a low pair over two or three high cards and over a 4-card straight draw. The exact payback of each hold, and the exceptions.',
      h1: 'Low pair or high cards? The exact answer',
      cta: ['Test yourself', 'Play hands with the coach on and see the average payback of every way to hold them.', 'Play video poker'],
      related: ['how-to-play-video-poker', 'best-and-worst-casino-bets'],
      answer: 'Hold the low pair. A pair of 2s to 10s pays back more than two or three high cards and more than four to an open-ended straight. It only loses to 4 to a flush, 3 to a royal flush, and better.',
      top: '<h2>7♠ 7♦ K♥ Q♣ 2♦: what to hold</h2>' + L.bars(V.lowPair.map((x, i) => ({ name: x.label, value: x.ev, text: x.ev.toFixed(3) + ' back', cls: i === 0 ? 'g' : 'y' })), 'Average coins back per coin bet, 9/6 machine, 5 coins. 1.000 means you get your bet back on average.'),
      steps: [
        ['Low pair beats high cards', `Holding 7-7 pays back ${V.lowPair[0].ev.toFixed(3)}. Holding K-Q pays back ${V.lowPair.find(x => /K-Q/.test(x.label)).ev.toFixed(3)}. The pair can become two pair, three of a kind, a full house or four of a kind.`],
        ['Low pair beats 4 to a straight', `With 4♠ 4♦ 5♥ 6♣ 7♠, keep the 4s (${V.lowStraight[0].ev.toFixed(3)}) rather than 4-5-6-7 (${V.lowStraight[1].ev.toFixed(3)}).`],
        ['But 4 to a flush beats it', `With 7♠ 7♥ 10♥ 5♥ 3♥, hold the four hearts: ${V.lowFlush[0].ev.toFixed(3)} against ${V.lowFlush[1].ev.toFixed(3)} for the pair.`],
        ['And 3 to a royal beats it', `With 7♠ 7♦ K♣ Q♣ J♣, hold K-Q-J of clubs: ${V.lowRoyal[0].ev.toFixed(3)} against ${V.lowRoyal[1].ev.toFixed(3)}.`],
      ],
      body: `<h2>Why guides disagree</h2>
<p>Some simple strategies tell you to keep two high cards over a low pair because a high pair pays and a low pair doesn't. That's true for the hand as dealt, but you're drawing three more cards. A low pair already has half of every two pair, trips and full house. Worked out over every possible draw, the pair wins.</p>
<h2>One more surprise: A-K-Q unsuited</h2>
<p>With A-K-Q of different suits and nothing else, hold K-Q and throw the ace. K-Q pays back ${V.akq[0].ev.toFixed(3)}, A-K-Q only ${V.akq.find(x => /A-K-Q/.test(x.label)).ev.toFixed(3)}. Two cards leave more room for a straight, and the ace blocks some of them.</p>
<p>See <a href="videopoker/low-pair.html">every low pair hand</a> and the <a href="videopoker/strategy.html">full strategy list</a>.</p>`,
      rule: 'Low pair beats high cards and 4 to an open straight. It loses to 4 to a flush and 3 to a royal.',
      quiz: ['You\'re dealt 9♣ 9♥ A♠ K♦ 4♣. What do you hold?', [
        ['The pair of 9s', 'A low pair pays back more than two high cards.'],
        ['A-K', 'Two high cards pay back less than the low pair on a 9/6 machine.'],
        ['9-9-A', 'Never keep a kicker with a pair. It lowers the payback.'],
      ], 0],
      faq: [
        ['Should you hold a low pair or high cards in video poker?', 'The low pair, in Jacks or Better. The exceptions are 4 to a flush, 3 to a royal flush and anything stronger.'],
        ['Should you keep a kicker in video poker?', `No. A pair of 7s with a king pays back ${V.lowPair.find(x => / with K/.test(x.label)).ev.toFixed(3)}, less than the pair alone at ${V.lowPair[0].ev.toFixed(3)}.`],
      ],
    });
  }

  // =====================================================================
  // Roulette
  // =====================================================================
  {
    const S = ctx.roulette, sys = S.systems, set = S.setup;
    const p7 = Math.pow(20 / 38, 7);
    const mg = [5, 10, 20, 40, 80, 160, 320, 640];
    out.push({
      slug: 'does-the-martingale-work', kicker: 'Roulette', app: '#roulette',
      title: 'Does the Martingale System Work? We Simulated 40,000 Sessions',
      desc: `The Martingale wins small amounts most sessions and loses big in the rest. In ${set.sessions.toLocaleString()} simulated roulette sessions it lost ${p2(sys.martingale.edge)} of everything bet, the same as flat betting.`,
      h1: 'Does the Martingale work?',
      cta: ['Try it with play money', 'Double after every loss at the roulette table and watch the bets climb. It costs nothing to find out.', 'Play roulette'],
      related: ['roulette-betting-systems', 'american-vs-european-roulette'],
      answer: `No. Doubling after every loss wins $5 most of the time, but a losing streak eventually runs into the table limit or your bankroll. In ${set.sessions.toLocaleString()} simulated sessions it lost ${p2(sys.martingale.edge)} of everything bet: the same as the house edge.`,
      top: L.cols(mg.map((b, i) => ({ label: i === 7 ? 'Max' : 'Loss ' + i, value: b, text: '$' + b, cls: i === 7 ? 'r' : 'y' })).map((x, i) => Object.assign(x, { label: i === 0 ? 'Start' : i === 7 ? '8th' : String(i + 1) + (i === 1 ? 'nd' : i === 2 ? 'rd' : 'th') })), 'Your bet on each try, after losing every one before it. The 8th bet ($640) is over a $500 table maximum.', { words: true }),
      steps: [
        ['It wins small, often', `Bet $5 on red. Lose, bet $10; lose, $20; and so on. The first win gets back every loss plus $5. In our sessions, ${pc(sys.martingale.ahead)} finished ahead.`],
        ['It loses big, sometimes', `Seven losses in a row happen ${p1(p7)} of the time on each new run, and in a ${set.spins}-spin session that's about 50 tries. ${pc(sys.martingale.capped)} of sessions hit the table maximum, and losing that streak costs $635.`],
        ['The math doesn\'t move', `On average a session lost ${money(-sys.martingale.avg)}. Per dollar bet that's ${p2(sys.martingale.edge)}, the same as betting $5 flat (${p2(sys.flat.edge)}). The house edge applies to every bet, however you size them.`],
      ],
      body: `<h2>How we tested it</h2>
<p>${set.sessions.toLocaleString()} sessions of ${set.spins} spins on a double-zero wheel, betting red. Each session started with $${set.bank.toLocaleString()}, a $5 base bet and a $${set.max} table maximum. When the next double would go over the maximum, the player took the loss and started again at $5.</p>
<table class="odds"><thead><tr><th></th><th>Martingale</th><th>Flat $5</th></tr></thead><tbody>
<tr><td>Sessions that finished ahead</td><td>${pc(sys.martingale.ahead)}</td><td>${pc(sys.flat.ahead)}</td></tr>
<tr><td>Sessions that lost the whole $${set.bank.toLocaleString()}</td><td>${p1(sys.martingale.broke)}</td><td>${p1(sys.flat.broke)}</td></tr>
<tr><td>Average result per session</td><td>${money(sys.martingale.avg)}</td><td>${money(sys.flat.avg)}</td></tr>
<tr><td>Total bet per session</td><td>$${sys.martingale.perSpinBet.toFixed(0)}</td><td>$${sys.flat.perSpinBet.toFixed(0)}</td></tr>
<tr><td>Lost per $100 bet</td><td>$${(sys.martingale.edge * 100).toFixed(2)}</td><td>$${(sys.flat.edge * 100).toFixed(2)}</td></tr>
</tbody></table>
<p>The Martingale finishes ahead more often, which is why it feels like it works. But it bets almost four times as much, and the rare bad session wipes out many good ones.</p>`,
      rule: 'No betting system changes the house edge. It only changes how the losses arrive.',
      quiz: ['After 6 reds in a row, is black more likely on the next spin?', [
        ['Yes', 'The wheel has no memory. Black is 18 in 38 on every spin, whatever came before.'],
        ['No', 'Black is 18 in 38 on every spin. Streaks don\'t change the next one.'],
      ], 1],
      faq: [
        ['Why does the Martingale fail?', 'Bets double fast. After seven losses from $5 the next bet is $640, over most table limits, and the loss so far is $635 to win back $5.'],
        ['Does the Martingale work in blackjack or craps?', 'No. It fails the same way in any game where each bet has a house edge.'],
        ['Is there any betting system that works?', 'No betting system beats a game with a fixed house edge. In blackjack, card counting works because it changes when you bet more, not the order of bets.'],
      ],
    });

    const order = ['flat', 'paroli', 'fibonacci', 'martingale', 'dalembert', 'labouchere'];
    out.push({
      slug: 'roulette-betting-systems', kicker: 'Roulette', app: '#roulette',
      title: "Roulette Betting Systems Tested: Martingale, Fibonacci, D'Alembert and More",
      desc: `Six roulette betting systems, ${set.sessions.toLocaleString()} simulated sessions each. Every one lost about 5.3% of what it bet. How often each finishes ahead, and how badly each can lose.`,
      h1: 'Roulette betting systems, tested',
      cta: ['Try a system yourself', 'Free play money and every bet on the layout. The coach shows the house edge of what you\'ve bet.', 'Play roulette'],
      related: ['does-the-martingale-work', 'american-vs-european-roulette'],
      answer: `None of them work. We ran ${set.sessions.toLocaleString()} sessions of each system on a double-zero wheel. Every one lost between ${p2(Math.min(...order.map(k => sys[k].edge)))} and ${p2(Math.max(...order.map(k => sys[k].edge)))} of everything it bet, right at the ${p2(2 / 38)} house edge. Systems change how often you finish ahead, not how much you lose.`,
      top: L.bars(order.map(k => ({ name: sys[k].name, value: sys[k].edge, text: p2(sys[k].edge) + ' of what was bet', cls: 'r' })), 'Lost per dollar bet, by system', 0.06) +
        L.bars(order.map(k => ({ name: sys[k].name, value: sys[k].ahead, text: pc(sys[k].ahead) + ' finished ahead', cls: 'g' })), 'Share of sessions that finished ahead', 1),
      body: `<h2>What each system does, and what happened</h2>
<table class="odds"><thead><tr><th>System</th><th>Finished ahead</th><th>Lost everything</th><th>Average session</th></tr></thead><tbody>
${order.map(k => `<tr><td><b>${sys[k].name}</b><br><small>${sys[k].what}</small></td><td>${pc(sys[k].ahead)}</td><td>${p1(sys[k].broke)}</td><td>${money(sys[k].avg)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Each session: ${set.spins} spins betting red on a double-zero wheel, $${set.bank.toLocaleString()} to start, $5 base bet, $${set.max} table maximum.</p>
<h2>The pattern</h2>
<p>Systems that raise bets after losses (Martingale, Fibonacci, D'Alembert, Labouchere) finish ahead more often but sometimes lose the whole bankroll. Systems that raise after wins (Paroli) rarely lose big but rarely win big either. Every one bets more than flat betting does, so every one loses more in dollars.</p>`,
      rule: 'Every roulette bet loses the house edge, in any order, at any size.',
      quiz: ['Which system lost the least per dollar bet?', [
        ['Martingale', 'All six lost almost exactly the same per dollar bet. The Martingale just bets more dollars.'],
        ['Fibonacci', 'All six lost almost exactly the same per dollar bet, about 5.3%.'],
        ['They were all about the same', 'Every system lost about 5.3% of what it bet, the house edge on a double-zero wheel.'],
      ], 2],
      faq: [
        ['What is the best roulette betting system?', 'None changes the odds. If you want the least loss, bet small and flat on a single-zero wheel, where every bet costs 2.70%.'],
        ['Does the Fibonacci system work?', `No. In our test it finished ahead ${pc(sys.fibonacci.ahead)} of the time but lost ${p2(sys.fibonacci.edge)} of everything bet and lost the whole bankroll in ${p1(sys.fibonacci.broke)} of sessions.`],
        ["Does the D'Alembert system work?", `No. It lost ${p2(sys.dalembert.edge)} of what it bet, and ${p1(sys.dalembert.broke)} of sessions lost the whole bankroll.`],
      ],
    });

    const hour = e => (10 * 40 * e).toFixed(2);
    out.push({
      slug: 'american-vs-european-roulette', kicker: 'Roulette', app: '#roulette',
      title: 'American vs. European Roulette: Which Wheel Has Better Odds?',
      desc: 'European roulette has one zero and a 2.70% house edge. American has two zeros and 5.26%. Triple zero is 7.69%. What that costs per hour, and how to find the better wheel.',
      h1: 'American vs. European roulette',
      cta: ['Compare the wheels', 'Switch between single, double and triple zero at the same table and watch the edge change.', 'Play roulette'],
      related: ['roulette-odds-and-strategy', 'roulette-betting-systems'],
      answer: 'European roulette is the better game. It has one zero, so every bet costs 2.70%. American roulette adds a double zero, which nearly doubles the cost to 5.26%. Triple zero wheels cost 7.69%.',
      top: L.bars([['Single zero (European)', 1 / 37, 'g'], ['Double zero (American)', 2 / 38, 'y'], ['Triple zero', 3 / 39, 'r']].map(w => ({ name: w[0], value: w[1], text: p2(w[1]) + ` · $${hour(w[1])} an hour`, cls: w[2] })), 'House edge, and the average cost of an hour at $10 a spin and 40 spins an hour'),
      steps: [
        ['Count the zeros', 'Look at the wheel or the layout. One green zero is the European wheel; 0 and 00 is American; 0, 00 and 000 is triple zero.'],
        ['Look for la partage', 'Some single-zero tables return half of even-money bets when zero hits ("la partage" or "en prison"). That cuts red, black, odd, even, high and low to 1.35%.'],
        ['Skip the five-number bet', 'On an American wheel, the 0-00-1-2-3 bet costs 7.89%, the worst bet on the layout.'],
      ],
      body: `<h2>Why one extra zero matters so much</h2>
<p>Roulette pays as if the zeros weren't there: a single number pays 35 to 1, which would be fair on a 36-number wheel. Every zero added is another pocket where every outside bet loses. On a single-zero wheel the house wins 1 spin in 37 that it "shouldn't". On a double-zero wheel, 2 in 38.</p>
<p>Single-zero wheels in US casinos often have higher minimums. At $10 a spin it's still about $${(10 * 40 * (2 / 38 - 1 / 37)).toFixed(0)} an hour cheaper than the double-zero table next to it.</p>
<p>See <a href="roulette/">every roulette bet and its payout</a>.</p>`,
      rule: 'Play a single-zero wheel when you can. The bet you pick barely matters; the wheel does.',
      quiz: ['On an American wheel, which costs more: red or a single number?', [
        ['Red', 'Both cost 5.26% on a double-zero wheel.'],
        ['A single number', 'Both cost 5.26%. A single number just wins less often and pays more.'],
        ['They cost the same', 'Every bet on a double-zero wheel costs 5.26%, except the five-number bet at 7.89%.'],
      ], 2],
      faq: [
        ['Is European roulette better than American?', 'Yes. 2.70% against 5.26%, for every bet.'],
        ['Why do casinos have triple zero roulette?', 'It costs players 7.69%, nearly three times a single-zero wheel. It\'s spread on the Las Vegas Strip where players don\'t check.'],
      ],
    });
  }

  // =====================================================================
  // Baccarat
  // =====================================================================
  {
    const B = ctx.bac, sim = ctx.bacSim;
    const edgeAt = c => -(B.B * (1 - c) - B.P);
    out.push({
      slug: 'baccarat-commission-explained', kicker: 'Baccarat', app: '#baccarat',
      title: 'Baccarat Commission Explained: Why Banker Pays 95 Cents',
      desc: `Why baccarat takes a 5% commission on Banker wins, what Banker costs at 5%, 4% and no-commission tables, and why it's still the best bet at ${p2(edgeAt(0.05))}.`,
      h1: 'Baccarat commission, explained',
      cta: ['Play baccarat', 'The table pays the commission automatically and shows the edge of every bet before you place it.', 'Play baccarat'],
      related: ['baccarat-strategy', 'baccarat-patterns-and-streaks'],
      answer: `Banker wins more often than Player (${p2(B.B)} of hands vs ${p2(B.P)}), so the casino takes 5% of Banker wins to even it out. Even after the commission, Banker costs ${p2(edgeAt(0.05))}, less than Player at ${p2(B.B - B.P)}.`,
      top: L.bars([
        ['Banker, 4% commission', edgeAt(0.04), 'g'], ['Banker, no-commission (EZ Baccarat)', 0.0102, 'g'], ['Banker, 5% commission', edgeAt(0.05), 'g'], ['Player', (B.B - B.P), 'y'], ['Tie, 8 to 1', B.tie8, 'r'],
      ].map(x => ({ name: x[0], value: x[1], text: p2(x[1]), cls: x[2] })), 'House edge. EZ Baccarat pays Banker even money but pushes when Banker wins with a three-card 7.', 0.15),
      steps: [
        ['Banker wins more', `The Banker hand draws last, using rules that react to the Player's third card. Over many hands Banker wins ${p2(B.B)} and Player ${p2(B.P)}; the rest are ties.`],
        ['So Banker wins pay 0.95', 'Win $20 on Banker and you get $19. Without the commission, Banker would be a winning bet for players.'],
        ['Banker is still cheaper', `With the 5% taken, Banker costs ${p2(edgeAt(0.05))} and Player ${p2((B.B - B.P))}. A 4% commission drops Banker to ${p2(edgeAt(0.04))}.`],
      ],
      body: `<h2>No-commission tables</h2>
<p>Many casinos now spread "no-commission" or EZ Baccarat. Banker pays even money, but a Banker win with three cards totaling 7 pushes instead. That costs about 1.02%, close to the regular game. Some versions instead pay only half when Banker wins with a 6: check the placard, because that version costs about 1.46%.</p>
<p>See <a href="baccarat/banker.html">Banker</a>, <a href="baccarat/player.html">Player</a> and <a href="baccarat/tie.html">Tie</a> odds, and <a href="baccarat/third-card-rules.html">when each hand draws</a>.</p>`,
      rule: 'Bet Banker, at the lowest commission you can find.',
      quiz: ['You win $100 on Banker at a 5% commission table. What do you get paid?', [
        ['$100', 'The table keeps 5% of Banker wins: $5.'],
        ['$95', 'The casino keeps 5% of the $100 win. You also keep your original $100 bet.'],
        ['$90', 'The commission is 5% of the win, so $5, not $10.'],
      ], 1],
      faq: [
        ['Is the Banker bet better than Player even with the commission?', `Yes: ${p2(edgeAt(0.05))} against ${p2((B.B - B.P))}.`],
        ['Is no-commission baccarat a better deal?', 'About the same. EZ Baccarat Banker costs about 1.02%. Versions that pay half on a Banker 6 cost more, about 1.46%.'],
      ],
    });

    const after = sim.afterPlayer;
    out.push({
      slug: 'baccarat-patterns-and-streaks', kicker: 'Baccarat', app: '#baccarat',
      title: `Do Baccarat Patterns Work? We Dealt ${sim.shoes.toLocaleString()} Shoes to Find Out`,
      desc: `Baccarat scorecards and "roads" don't predict the next hand. In ${sim.shoes.toLocaleString()} simulated 8-deck shoes, Banker won the same share of hands after any streak.`,
      h1: 'Do baccarat patterns work?',
      cta: ['Watch the shoe', 'The table shows the last hands like a scorecard. Bet Banker and see how little the streaks mean.', 'Play baccarat'],
      related: ['baccarat-strategy', 'baccarat-commission-explained'],
      answer: `No. We dealt ${sim.shoes.toLocaleString()} 8-deck shoes, about ${(sim.hands / 1e6).toFixed(1)} million hands. After one Player win or six in a row, Banker won the next hand the same ${p1(after[0])} of the time (ties left out). The cards don't remember.`,
      top: L.cols(after.map((x, k) => ({ label: k === 0 ? 'Any' : k + (k === 6 ? '+' : ''), value: x, text: p1(x), cls: 'g' })), `How often Banker won the next hand after that many Player wins in a row. ${sim.hands.toLocaleString()} simulated hands, ties left out.`, { max: 0.6 }),
      steps: [
        ['Streaks are normal', `A shoe has about 80 hands. The longest run of one side averaged ${sim.longestAvg.toFixed(1)} hands per shoe. Long streaks look meaningful, but they're what random results look like.`],
        ['The next hand doesn\'t care', 'Each hand comes from the cards left in a well-shuffled shoe. Which side won before doesn\'t change which cards are next.'],
        ['So bet Banker every time', `Banker is the cheaper bet before a streak, during it and after it.`],
      ],
      body: `<h2>Scorecards, roads and "following the shoe"</h2>
<p>Baccarat tables hand out scorecards and show big road, bead plate and other "roads" on screens. They're fun to follow, and casinos are happy to provide them, because they keep players betting Player when a streak says so, and sometimes the Tie. Neither changes the odds of the next hand.</p>
<p>The one real effect of the cards already dealt is tiny: it shifts the next hand by fractions of a percent, nowhere near enough to beat the commission. Our simulation shows it: Banker's share stays within a few tenths of a point of ${p1(after[0])} after every streak length.</p>`,
      rule: 'Past hands don\'t predict the next one. Bet Banker.',
      quiz: ['Player has won six hands in a row. Which bet is best on the next hand?', [
        ['Player, to follow the streak', `After six Player wins, Banker still won ${p1(after[6])} of non-tie hands in our test. Banker is still the cheaper bet.`],
        ['Banker', 'Banker is the best bet on every hand, streak or not.'],
        ['Tie, it\'s due', 'Ties are never due. The Tie bet costs 14.36% every hand.'],
      ], 1],
      faq: [
        ['Can you predict baccarat results?', 'No. Results from a well-shuffled shoe don\'t predict the next hand in any way you can bet on.'],
        ['What are baccarat roads?', 'Charts of past results (big road, bead plate, big eye boy and others). They show history, not the future.'],
      ],
    });

    const bacSide = ctx.SB.BETS.filter(b => b.game === 'baccarat').sort((a, b) => a.edge - b.edge);
    out.push({
      slug: 'baccarat-side-bets', kicker: 'Baccarat', app: '#baccarat',
      title: 'Baccarat Side Bets: Dragon Bonus, Dragon 7, Panda 8 and the Tie, Ranked',
      desc: 'Every common baccarat side bet ranked by house edge, from Dragon Bonus on Player to the Tie. What they pay and why they cost more than Banker.',
      h1: 'Baccarat side bets, ranked',
      cta: ['Compare them at the table', 'The baccarat table\'s Side bets button puts every one next to Banker and Player.', 'Play baccarat'],
      related: ['baccarat-strategy', 'are-side-bets-worth-it'],
      answer: `Skip them. The cheapest, ${bacSide[0].name}, costs ${p2(bacSide[0].edge)}, more than double Banker's ${p2(edgeAt(0.05))}. The rest cost far more.`,
      top: L.bars([{ name: 'Banker (main bet)', value: edgeAt(0.05), text: p2(edgeAt(0.05)), cls: 'g' }].concat(bacSide.map(b => ({ name: `<a href="side-bets/${ctx.sbSlug(b)}.html">${b.name}</a>`, value: b.edge, text: p2(b.edge), cls: b.edge < 0.05 ? 'y' : 'r' }))), 'House edge of each bet'),
      body: `<h2>Why they look good</h2>
<p>Side bets pay 25 to 1, 40 to 1 or more, printed big on the felt. They hit rarely, and they pay less than their true odds. The Tie pays 8 to 1 for something that happens about 1 hand in 10.5: fair would be about 9.5 to 1.</p>
<p>All side bets, from every game, are ranked on <a href="are-side-bets-worth-it.html">are side bets worth it?</a></p>`,
      rule: 'If a baccarat bet isn\'t Banker or Player, it costs several times more.',
      quiz: ['Which costs the least?', [['Tie', `The Tie costs ${p2(B.tie8)}.`], ['Banker', `Banker costs ${p2(edgeAt(0.05))}, the cheapest bet on the table.`], ['Dragon 7', 'Dragon 7 costs several times Banker.']], 1],
      faq: [['Is the baccarat Tie bet worth it?', `No. At 8 to 1 it costs ${p2(B.tie8)}, more than ten times Banker.`]],
    });
  }

  // =====================================================================
  // Three Card Poker
  // =====================================================================
  {
    const T = ctx.tc;
    out.push({
      slug: 'how-to-play-three-card-poker', kicker: 'Three Card Poker', app: '#threecard',
      title: 'How to Play Three Card Poker: Rules, Payouts and the One Decision',
      desc: 'How to play Three Card Poker step by step: the ante, play and Pair Plus bets, when the dealer qualifies, what pays, and the queen-6-4 rule.',
      h1: 'How to play Three Card Poker',
      cta: ['Play a few hands', 'Free play money, the ante and Pair Plus, and a coach that shows the value of playing and folding every hand.', 'Play Three Card Poker'],
      related: ['three-card-poker-strategy', 'is-pair-plus-a-good-bet'],
      answer: 'Bet the ante, look at your three cards, then play (put out a second bet equal to the ante) or fold. Play queen-6-4 or better. Pair Plus is a separate bet that pays on your own hand.',
      top: L.bars(T.hands.map(h => ({ name: h[0], value: h[1], text: p2(h[1]), cls: h[0] === 'High card' ? 'r' : 'g' })), 'How often you\'re dealt each hand. In Three Card Poker a straight beats a flush.', 0.8),
      steps: [
        ['Bet the ante', 'Place your ante (and Pair Plus if you want it). Everyone, including the dealer, gets three cards face down.'],
        ['Play or fold', 'Look at your cards. Fold and lose the ante, or play by putting out a play bet the same size as your ante.'],
        ['The dealer qualifies with queen-high', 'If the dealer has less than queen-high, your ante pays 1 to 1 and your play bet pushes.'],
        ['Otherwise, best hand wins', 'If the dealer qualifies, a better hand wins both bets at 1 to 1. A worse hand loses both.'],
      ],
      body: `<h2>Ante bonus</h2>
<p>A straight or better pays a bonus on the ante whether or not the dealer qualifies: 1 to 1 for a straight, 4 to 1 for three of a kind and 5 to 1 for a straight flush at most tables.</p>
<h2>What it costs</h2>
<p>Playing queen-6-4 or better, the ante costs ${p2(T.anteEdge)} of the ante, about ${p2(T.eor)} of everything you put on the table. The full rule and every borderline queen are on <a href="three-card-poker-strategy.html">Three Card Poker strategy</a>.</p>`,
      rule: 'Play queen-6-4 or better. Fold anything lower.',
      quiz: ['In Three Card Poker, which ranks higher?', [['A flush', 'With three cards, a flush (4.96%) is more common than a straight (3.26%), so the straight ranks higher.'], ['A straight', 'Straights are rarer than flushes with three cards, so they rank higher.']], 1],
      faq: [
        ['What happens if the dealer doesn\'t qualify?', 'Your ante pays 1 to 1 and your play bet is returned.'],
        ['Does Pair Plus depend on the dealer?', 'No. It pays on your three cards alone.'],
      ],
    });

    out.push({
      slug: 'is-pair-plus-a-good-bet', kicker: 'Three Card Poker', app: '#threecard',
      title: 'Is Pair Plus a Good Bet? Three Card Poker Pay Tables Compared',
      desc: 'Pair Plus costs 2.32% with the full pay table and 7.28% when a flush pays 3 to 1. Every common Pair Plus pay table and how to spot the good one.',
      h1: 'Is Pair Plus a good bet?',
      cta: ['Try Pair Plus', 'The table uses the full 40-30-6-4-1 pay table. The coach shows its edge next to the ante.', 'Play Three Card Poker'],
      related: ['how-to-play-three-card-poker', 'are-side-bets-worth-it'],
      answer: `Only where a flush pays 4 to 1. With that full pay table Pair Plus costs ${p2(T.pp[0][1])}, a bit less than the ante. Where a flush pays 3 to 1, it costs ${p2(T.pp[T.pp.length - 1][1])}.`,
      top: L.bars(T.pp.map(x => ({ name: x[0], sub: x[2], value: x[1], text: p2(x[1]), cls: x[1] < 0.03 ? 'g' : x[1] < 0.05 ? 'y' : 'r' })), 'House edge by pay table (straight flush, three of a kind, straight, flush, pair)'),
      steps: [
        ['Find the flush payout', 'It\'s printed on the felt or the placard next to Pair Plus. 4 to 1 is the good table.'],
        ['Check the straight and trips', 'A straight should pay 6 to 1 and three of a kind 30 to 1. Each cut adds to the cost.'],
        ['Size it like a side bet', 'Pair Plus pays something about 1 hand in 4, mostly 1 to 1 for a pair. Keep it small next to your ante.'],
      ],
      body: '<p>See <a href="threecard/pair-plus.html">every Pair Plus pay table and how often each hand pays</a>.</p>',
      rule: 'Play Pair Plus only where a flush pays 4 to 1.',
      quiz: ['The felt says a flush pays 3 to 1. Pair Plus or not?', [['Bet it', `At 3 to 1 on a flush, Pair Plus costs ${p2(T.pp[T.pp.length - 1][1])}, more than double the ante.`], ['Skip it', `That table costs ${p2(T.pp[T.pp.length - 1][1])}. Stick to the ante.`]], 1],
      faq: [['What is the house edge on Pair Plus?', `${p2(T.pp[0][1])} with the full 40-30-6-4-1 pay table, and up to ${p2(T.pp[T.pp.length - 1][1])} with a 3 to 1 flush.`]],
    });
  }

  // =====================================================================
  // Card counting: what to do at a real table, from sitting down to the shuffle
  // =====================================================================
  {
    const bj = ctx.bjEdge, bjP = p2(bj);
    out.push({
      slug: 'how-to-count-cards-at-a-real-table', kicker: 'Card counting', app: '#count',
      title: 'How to Count Cards at a Real Blackjack Table: Step by Step',
      desc: 'When to start counting (at the shuffle, mid-shoe or mid-hand), what to count, how to get the true count before each bet, and how to size your bets. A step-by-step lesson for your first real shoe.',
      h1: 'How to count cards at a real table',
      cta: ['Practice a full shoe', 'The trainer deals a real shoe, asks for the running count, true count and your bet, and grades you. Get it right at home before you try it at a table.', 'Open the counting trainer'],
      related: ['how-to-count-cards-in-blackjack', 'running-count-vs-true-count', 'card-counting-index-plays'],
      answer: `You can start counting any time, even in the middle of a hand: start your running count at 0 and count every card you see from then on. Starting right after a shuffle is best, because you see the whole shoe. Before every bet, turn the running count into a true count and bet the ramp: the minimum until the true count reaches +2, then more as it climbs.`,
      top: L.vs([
        { title: 'Right after a shuffle', body: '<p>Best. Start at 0 and you count every card in the shoe.</p>', cost: 'Ideal' },
        { title: 'In the middle of a shoe', body: '<p>Fine. Start at 0. The cards you missed act like the cards behind the cut card: unknown, so they don\'t change the math.</p>', cost: 'Works', close: true },
        { title: 'In the middle of a hand', body: '<p>Fine. Start at 0 with the cards on the table now. Count the rest as they come.</p>', cost: 'Works', close: true },
      ]) + '<p class="small center">You never need to know the cards you missed. You only lose the information they would have given you.</p>',
      steps: [
        ['Pick the table before you sit', 'Look for 3:2 blackjack (never 6:5), a minimum bet of 1% or less of your bankroll, and a cut card placed about a deck or less from the end of a 6-deck shoe. The deeper the dealer deals, the more often the count gets high.'],
        ['Start at 0 and bet the minimum', 'Sit down, buy in, and set your running count to 0. Bet one unit until the count tells you otherwise. If you start mid-shoe, the same rule applies.'],
        ['Count every card you see', 'Your cards, the dealer\'s up card, every other player\'s cards, and the dealer\'s hole card when it\'s turned over. Ignore the burn card: you never see it. Cancel pairs to go faster: a 5 and a K together are 0.'],
        ['Before each bet, get the true count', 'Glance at the discard tray and estimate how many decks have been played. Subtract from the decks in the shoe to get decks left. True count = running count ÷ decks left. Round down.'],
        ['Bet the ramp', 'True count +1 or less: 1 unit. +2: 2 units. +3: 4 units. +4: 6 units. +5 or more: 8 units. Raise your bet between hands, never in the middle of one.'],
        ['Play basic strategy, plus a few count plays', 'Take insurance only at a true count of +3 or higher. Stand on 16 against a 10 when the true count is 0 or higher. Everything else, play the chart.'],
        ['Reset at the shuffle', 'When the dealer shuffles, go back to 0 and the minimum bet. A count never carries over to a new shoe.'],
      ],
      body: `<h2>A shoe, start to finish</h2>
<p>Here's what it looks like in your head on a 6-deck shoe with a $10 unit.</p>
<table class="odds"><thead><tr><th>Moment</th><th>Running count</th><th>Decks left</th><th>True count</th><th>Your bet</th></tr></thead><tbody>
<tr><td>You sit down mid-shoe</td><td>0</td><td>4</td><td>0</td><td>$10</td></tr>
<tr><td>Two rounds: lots of small cards</td><td>+7</td><td>3.5</td><td>+2</td><td>$20</td></tr>
<tr><td>Another round: more small cards</td><td>+11</td><td>3</td><td>+3</td><td>$40</td></tr>
<tr><td>A round full of tens and Aces</td><td>+5</td><td>2.5</td><td>+2</td><td>$20</td></tr>
<tr><td>Small cards again</td><td>+12</td><td>2</td><td>+6</td><td>$80</td></tr>
<tr><td>Dealer shuffles</td><td>0</td><td>6</td><td>0</td><td>$10</td></tr>
</tbody></table>
<p>Notice the running count of +5 at 2.5 decks left is a smaller edge than +12 at 2 decks left. That's why you always divide before you bet.</p>
<h2>How big a bankroll you need</h2>
<p>Off the top of the shoe you're about ${bjP} behind. Each point of true count moves about 0.5% your way, so you're ahead from about +2. With a 1-to-8 ramp, a good counter wins roughly 0.5% to 1% of everything they bet, with big swings along the way. Plan on a bankroll of at least 400 units (about $4,000 for $10 units) so a normal bad run doesn't wipe you out. Below that, keep practicing with play money.</p>
<h2>Keeping it low-key</h2>
<p>Counting in your head is legal, but casinos can ask you to stop playing blackjack. Count silently, don't stare at the tray, play at a normal pace, and don't jump from 1 unit to 8 in one hand: step up as the count rises. Some tables don't let new players join until the shuffle; look for a "no mid-shoe entry" sign.</p>
<h2>Watch first, then sit</h2>
<p>Some counters count a table while standing behind it and only sit down when the true count reaches +2. This is called back-counting. It skips the low-count hands, but many casinos don't allow mid-shoe entry, and standing behind a table counting gets noticed.</p>`,
      rule: 'Start at 0 whenever you start. Divide by decks left before every bet. Back to 0 at the shuffle.',
      quiz: ['You sit down in the middle of a shoe. What\'s your running count?', [['0', 'Right. You can\'t know the cards you missed, so they don\'t count. Start at 0 and count from here.'], ['Whatever the table\'s count was', 'There\'s no way to know the cards you missed. Start at 0: those cards act like the cards behind the cut card.'], ['You can\'t count until the shuffle', 'You can. Start at 0 and count every card from now on. The math still works.']], 0],
      faq: [
        ['Can you start counting cards in the middle of a shoe?', 'Yes. Start your running count at 0 and divide by the decks left as usual. The cards dealt before you arrived are unknown to you, the same as the cards behind the cut card, so the count stays accurate. You just see fewer cards, so you get fewer high counts.'],
        ['Do you count the burn card?', 'No. You never see it, so it doesn\'t count. It\'s just one more unknown card, like the ones behind the cut card.'],
        ['What if I lose the count?', 'Bet the minimum until the next shuffle, then start again at 0. Guessing a count is worse than not counting.'],
        ['When should I raise my bet?', 'Only between hands, and only when the true count is +2 or higher. Use the ramp: 2 units at +2, 4 at +3, 6 at +4, 8 at +5 or more.'],
      ],
    });
  }

  return out.map(a => Object.assign({ date: D, body: '' }, a, { after: a.extraBody || '' }));
};
