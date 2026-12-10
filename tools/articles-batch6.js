/*
 * Video poker beyond Jacks or Better: Deuces Wild strategy, Double Double Bonus strategy, the best games
 * ranked, and how to read a pay table. Paybacks and hand frequencies are exact (tools/vp-multi.js); every
 * worked example is the exact best hold, checked over every possible draw.
 */
'use strict';
const VM = require('./vp-multi.js');
module.exports = function (ctx) {
  const L = ctx.L, D = '2026-12-10', out = [], data = VM.data();
  const dz = data.games.deuces, bo = data.games.bonus;
  const p2 = x => (x * 100).toFixed(2) + '%', p1 = x => (x * 100).toFixed(1) + '%';
  const oneIn = x => '1 in ' + Math.round(1 / x).toLocaleString('en-US');
  const SYM = { s: '♠', h: '♥', d: '♦', c: '♣' };
  const card = (c, held) => `<span class="${'hd'.includes(c[1]) ? 'r' : ''}${held ? '' : ' x'}">${c[0] === 'T' ? '10' : c[0]}${SYM[c[1]]}</span>`;
  const handHtml = (str, held) => '<span class="vph">' + str.split(' ').map(c => card(c, held.includes(c))).join('') + '</span>';
  // A table of worked hands: the hand with the best hold shown, its value, and the runner-up.
  function examples(fam, table, list) {
    return `<div class="tablewrap"><table class="odds vpx"><thead><tr><th>Hand (hold the bright cards)</th><th>Best</th><th>Next best</th></tr></thead><tbody>
${list.map(([str, note]) => { const a = VM.example(fam, table, str), b = a[0], n = a[1]; return `<tr><td>${handHtml(str, b.held)}<br><small>${note}</small></td><td><b>${b.ev.toFixed(2)}</b></td><td>${n.ev.toFixed(2)}<br><small>${n.held.length ? 'hold ' + n.held.map(c => (c[0] === 'T' ? '10' : c[0]) + SYM[c[1]]).join(' ') : 'draw five'}</small></td></tr>`; }).join('\n')}
</tbody></table></div><p class="small">Average coins back per coin bet, exact over every possible draw, ${table}, 5 coins.</p>`;
  }

  // =====================================================================
  // Deuces Wild strategy
  // =====================================================================
  {
    const T = dz.tables, FP = T['Deuces Wild, full pay'], NSU = T['Deuces Wild, NSU'], C = dz.cats, bd = FP.byDeuces;
    const tbl = 'Deuces Wild, full pay';
    out.push({
      slug: 'deuces-wild-strategy', kicker: 'Video poker', app: '#videopoker',
      title: 'Deuces Wild Strategy: What to Hold With 0, 1, 2, 3 or 4 Deuces',
      desc: `Full pay Deuces Wild pays back ${p2(FP.ret)}, more than you bet. The strategy by number of deuces, checked hand by hand with exact math, plus NSU and short-pay tables and how often four deuces hit (${oneIn(FP.final[9])}).`,
      h1: 'What\'s the strategy for Deuces Wild video poker?',
      cta: ['Play video poker', 'Practice the draw-and-hold rhythm on Jacks or Better with the coach checking every hold.', 'Play video poker'],
      related: ['best-video-poker-games', 'how-to-read-a-video-poker-pay-table', 'video-poker-max-coins'],
      answer: `Sort every hand by <strong>how many deuces</strong> you have. <strong>Never throw a deuce away.</strong> With 3 or 4 deuces, keep just the deuces unless you already have a wild royal or five of a kind. With 2, keep the deuces plus any four of a kind or better, 4 to a royal, or 4 to a straight flush (6-7 suited or higher). With 1 or none, follow the lists below. Played perfectly, <strong>full pay</strong> Deuces Wild returns <strong>${p2(FP.ret)}</strong>.`,
      top: L.bars(bd.map((x, i) => ({ name: i + (i === 1 ? ' deuce' : ' deuces'), sub: p1(x.p) + ' of deals', value: x.ev, text: x.ev.toFixed(2) + ' back', cls: x.ev >= 1 ? 'g' : 'r' })).slice(0, 4), 'Average coins back per coin bet, by deuces dealt (full pay, perfect play)'),
      steps: [
        ['4 deuces', 'Hold all four. They pay 200 for 1 no matter what the fifth card is.'],
        ['3 deuces', 'Hold a dealt wild royal or five of a kind. Otherwise hold only the three deuces, even if you have four of a kind or a straight flush.'],
        ['2 deuces', 'Hold four of a kind or better (drop a kicker), 4 to a royal, or 4 to a straight flush with two suited cards from 6-7 up. Otherwise hold only the two deuces.'],
        ['1 deuce', 'In order: four of a kind or better, 4 to a royal, full house, 4 to a straight flush with no gap, three of a kind, flush or straight, 4 to a straight flush with a gap, 3 to a royal, 3 to a straight flush with two suited cards from 6-7 up. Otherwise hold the deuce alone.'],
        ['No deuces', 'In order: royal flush, 4 to a royal, any straight or better, three of a kind, 4 to a straight flush, 3 to a royal, one pair (from two pair keep one), 4 to a flush, 4 to an open straight, 3 to a straight flush, 2 to a royal (no ace), 4 to an inside straight. Otherwise draw five.'],
      ].map(([a, b]) => [a, b]),
      body: `<h2>Checked hand by hand</h2>
<p>Each line below is the exact best hold, compared with the next best.</p>
${examples('deuces', tbl, [
  ['2s 2h 2d Ks 7c', 'Three deuces: hold only the deuces'],
  ['2s 2h 8c 9c 4d', 'Two deuces and 8-9 suited: hold for the straight flush'],
  ['2s 2h 5c 6c 9d', 'Two deuces and 5-6 suited: too low, hold just the deuces'],
  ['2s 2h 7c 7d 4h', 'Two deuces and a pair: hold the four of a kind, drop the kicker'],
  ['2s 5h 6h 8h Kc', 'One deuce and 4 to a straight flush, even with a gap'],
  ['2s 9h 9d 5c Kd', 'One deuce and a pair: hold three of a kind'],
  ['2s 7h 8h 9h 9c', 'One deuce: 4 to a straight flush with no gap beats three of a kind'],
  ['2s 6h 7h 9h 9c', 'With a gap, three of a kind wins'],
  ['2s Kh Qh 5c 8d', 'One deuce and K-Q suited: 3 to a royal'],
  ['2s 4h 6c 9d Kd', 'One deuce and nothing: hold the deuce alone'],
  ['Th Jh Qh Kh 9c', 'No deuces: break the straight for 4 to a royal'],
  ['9h 9d 5c 5d Kd', 'No deuces, two pair: keep only one pair'],
  ['Th Jh Qh 5c 5d', '3 to a royal beats a pair'],
  ['5h 5d 9h Jh Qh', 'A pair beats 4 to a flush'],
  ['Ah 5c 8d Jh Kd', 'Nothing worth keeping: even A-J suited goes'],
])}
<h2>Pay tables</h2>
<table class="odds"><thead><tr><th>Pay table (5K-SF-4K-FH-F-S-3K)</th><th>Payback</th></tr></thead><tbody>
${Object.entries(T).map(([n, o]) => `<tr><td>${n.replace('Deuces Wild, ', '')} (${[7, 6, 5, 4, 3, 2, 1].map(i => o.pays[i]).join('-')})</td><td>${p2(o.ret)}</td></tr>`).join('')}
</tbody></table>
<p class="small">All four pay 800 for a natural royal, 200 for four deuces and 25 for a wild royal at 5 coins. Exact, perfect play for each table. The strategy above is for full pay; other tables shift a few close calls.</p>
<h2>How often each hand comes</h2>
<table class="odds"><thead><tr><th>Final hand (full pay)</th><th>How often</th><th>Pays</th></tr></thead><tbody>
${[10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map(i => `<tr><td>${C[i]}</td><td>${oneIn(FP.final[i])}</td><td>${FP.pays[i]}</td></tr>`).join('')}
</tbody></table>
<p>Three of a kind is the most common paying hand, ${p1(FP.final[1])} of the time, and it only gives your bet back. The money comes from four of a kind (${oneIn(FP.final[5])}) and the rare big hands.</p>`,
      rule: 'Never discard a deuce. Sort every hand by how many you have, then follow the list.',
      quiz: ['You\'re dealt 2♠ 2♥ 2♦ K♠ 7♣. What do you hold?', [['Just the three deuces', 'Right. Holding the King gives up chances at five of a kind and four deuces.'], ['The deuces and the King', 'That plays for a wild royal, but three deuces alone are worth more.'], ['All five', 'That\'s four of a kind, which pays 5. Drawing two cards to the three deuces is worth about 15.']], 0],
      faq: [
        ['What is the payback of full pay Deuces Wild?', `${p2(FP.ret)} with perfect play and 5 coins. NSU Deuces is ${p2(NSU.ret)}.`],
        ['How often do you get four deuces?', `${oneIn(FP.final[9])} hands with perfect full-pay strategy.`],
        ['How do you spot full pay Deuces Wild?', 'Look for four of a kind paying 5 and five of a kind paying 15, with straight flush 9, full house 3, flush 2, straight 2 and three of a kind 1.'],
      ],
    });
  }

  // =====================================================================
  // Double Double Bonus strategy
  // =====================================================================
  {
    const T = bo.tables, DD = T['Double Double Bonus 9/6'], C = bo.cats, tbl = 'Double Double Bonus 9/6';
    const dd = Object.entries(T).filter(([n]) => /^Double Double/.test(n));
    out.push({
      slug: 'double-double-bonus-strategy', kicker: 'Video poker', app: '#videopoker',
      title: 'Double Double Bonus Strategy: Aces, Kickers and When to Break a Full House',
      desc: `9/6 Double Double Bonus returns ${p2(DD.ret)} with perfect play. The plays that surprise people: drop the kicker with three aces, break aces full, keep only the aces from two pair. Every one checked with exact math.`,
      h1: 'What\'s the strategy for Double Double Bonus?',
      cta: ['Play video poker', 'Practice on Jacks or Better with the coach checking every hold.', 'Play video poker'],
      related: ['best-video-poker-games', 'how-to-read-a-video-poker-pay-table', 'deuces-wild-strategy'],
      answer: `Most of Double Double Bonus plays like Jacks or Better, but <strong>aces change everything</strong>. Four aces pay 160 for 1, or 400 with a 2, 3 or 4 kicker. So: with <strong>three aces, hold just the aces</strong> (drop even a 2-4 kicker), <strong>break a full house of aces</strong> to draw two, and from <strong>two pair with aces, keep only the aces</strong>. Two pair pays only 1, so keep two pair otherwise. The 9/6 table returns <strong>${p2(DD.ret)}</strong>.`,
      top: L.bars([[11, 'Four Aces with a 2, 3 or 4'], [10, 'Four Aces'], [9, 'Four 2s-4s with an A, 2, 3 or 4'], [8, 'Four 2s, 3s or 4s'], [7, 'Four 5s through Kings']].map(([i, n]) => ({ name: n, sub: 'pays ' + DD.pays[i], value: DD.final[i] * DD.pays[i], text: (DD.final[i] * DD.pays[i] * 100).toFixed(1) + '¢', cls: 'g' })), 'What each four of a kind adds to the payback, per $1 bet (9/6, perfect play)'),
      steps: [
        ['Three aces: hold only the aces', 'Drawing two cards gives you two shots at the fourth ace and a chance at the 400-for-1 kicker. Keeping a kicker gives you only one.'],
        ['Aces full: break it', 'A full house pays 9. Three aces drawing two are worth more than 12 on average.'],
        ['Two pair with aces: keep the aces', 'Two pair pays only 1 for 1 in this game. A pair of aces drawing three has more upside. With two pair without aces, keep both pairs.'],
        ['High cards: hold an ace alone over A-K offsuit', 'An ace keeps the four-aces dream alive. With A-J suited or a K with nothing else, follow the usual high-card order.'],
      ],
      body: `<h2>Checked hand by hand</h2>
${examples('bonus', tbl, [
  ['As Ah Ad 3c 9h', 'Three aces with a 3: drop the kicker'],
  ['As Ah Ad 9c 9h', 'Aces full: break it, hold the aces'],
  ['As Ah 9c 9d 5h', 'Aces up: keep only the aces'],
  ['Ks Kh 9c 9d 5h', 'Two pair without aces: keep both'],
  ['As Ah Ks Qs Js', '4 to a royal beats a pair of aces'],
  ['Js Jh 9s 8s 7s', '4 to a straight flush beats a high pair'],
  ['Kh Qh 9h 4h 4c', '4 to a flush beats a low pair'],
  ['Ah Kd 9c 8h 3s', 'Ace alone beats A-K offsuit'],
  ['Ah Kd Qc Jh 8s', 'A-K-Q-J: hold for the straight'],
])}
<h2>Pay tables</h2>
<table class="odds"><thead><tr><th>Double Double Bonus</th><th>Full house / flush</th><th>Payback</th></tr></thead><tbody>
${dd.map(([n, o]) => `<tr><td>${n.replace('Double Double Bonus ', '')}</td><td>${o.pays[6]} / ${o.pays[5]}</td><td>${p2(o.ret)}</td></tr>`).join('')}
</tbody></table>
<h2>How often the big hands come</h2>
<table class="odds"><thead><tr><th>Final hand (9/6)</th><th>How often</th><th>Pays</th></tr></thead><tbody>
${[13, 11, 10, 9, 8, 7, 12, 6].map(i => `<tr><td>${C[i]}</td><td>${oneIn(DD.final[i])}</td><td>${DD.pays[i]}</td></tr>`).join('')}
</tbody></table>
<p>Double Double Bonus swings hard: much of the payback sits in four of a kind, so long losing stretches are normal. Its standard deviation is about ${DD.sd.toFixed(1)} coins per coin bet, against ${T['Jacks or Better 9/6'].sd.toFixed(1)} for Jacks or Better.</p>`,
      rule: 'Play for four aces: hold three aces alone, break aces full, and keep aces over aces-up.',
      quiz: ['You\'re dealt A♠ A♥ A♦ 9♣ 9♥, a full house. What\'s best?', [['Hold the three aces and draw two', 'Right: about 12.7 back on average, against 9 for the full house.'], ['Keep the full house', 'It pays 9, but three aces drawing two are worth more.'], ['Hold the aces and one 9', 'Drawing one card gives fewer chances at the fourth ace.']], 0],
      faq: [
        ['What is the payback of 9/6 Double Double Bonus?', `${p2(DD.ret)} with perfect play and 5 coins.`],
        ['Should you keep the kicker with three aces?', 'No, in 9/6 Double Double Bonus hold just the three aces, even with a 2, 3 or 4.'],
        ['How often do you hit four aces with a kicker?', `${oneIn(DD.final[11])} hands with perfect play.`],
      ],
    });
  }

  // =====================================================================
  // The best video poker games, ranked
  // =====================================================================
  {
    const all = [].concat(Object.entries(bo.tables), Object.entries(dz.tables)).map(([n, o]) => ({ n, ret: o.ret, sd: o.sd })).sort((a, b) => b.ret - a.ret);
    const diff = n => /Deuces/.test(n) ? 'Harder' : /Double Double|Double Bonus/.test(n) ? 'Medium' : 'Easiest';
    out.push({
      slug: 'best-video-poker-games', kicker: 'Video poker', app: '#videopoker',
      title: 'Best Video Poker Games Ranked by Payback, Difficulty and Swings',
      desc: `Full pay Deuces Wild (${p2(all[0].ret)}) and 10/7 Double Bonus (${p2(all[1].ret)}) pay back more than you bet with perfect play. All ${all.length} common pay tables ranked, with how hard each is to play and how much it swings.`,
      h1: 'Which video poker game has the best odds?',
      cta: ['Play 9/6 Jacks or Better', 'The easiest high-payback game, with the coach showing the best hold on every deal.', 'Play video poker'],
      related: ['how-to-read-a-video-poker-pay-table', 'deuces-wild-strategy', 'double-double-bonus-strategy'],
      answer: `With perfect play: <strong>full pay Deuces Wild</strong> returns <strong>${p2(all[0].ret)}</strong> and <strong>10/7 Double Bonus</strong> ${p2(all[1].ret)}, both more than you bet. Among the games you'll actually find, <strong>9/6 Jacks or Better</strong> (${p2(bo.tables['Jacks or Better 9/6'].ret)}) is the easiest to play well and swings the least. The pay table matters more than the game: the same game can range by 4 points or more.`,
      top: L.bars(all.map(x => ({ name: x.n, sub: diff(x.n) + ' strategy, swings ' + x.sd.toFixed(1), value: x.ret - 0.93, text: p2(x.ret), cls: x.ret >= 0.99 ? 'g' : x.ret >= 0.97 ? 'y' : 'r' })), 'Payback with perfect play, 5 coins. Bars start at 93%.', 0.08),
      steps: [
        ['Payback first', 'Every point of payback is 1% of everything you bet. At 600 hands an hour on a $1.25 machine, one point is about $7.50 an hour.'],
        ['Then difficulty', 'Jacks or Better has the simplest strategy. Deuces Wild and the bonus games have more exceptions, and mistakes cost more of the payback.'],
        ['Then swings', 'Higher swings (standard deviation) mean longer dry spells. Double Double Bonus swings about 50% more than Jacks or Better.'],
      ],
      body: `<h2>The full ranking</h2>
<table class="odds"><thead><tr><th>Game and pay table</th><th>Payback</th><th>Swings</th><th>Strategy</th></tr></thead><tbody>
${all.map(x => `<tr><td>${x.n}</td><td>${p2(x.ret)}</td><td>${x.sd.toFixed(2)}</td><td>${diff(x.n)}</td></tr>`).join('')}
</tbody></table>
<p class="small">Exact over every deal and every hold, 5 coins, perfect strategy for each pay table. "Swings" is the standard deviation of one hand in coins per coin bet.</p>
<h2>What it costs per hour</h2>
<p>At 600 hands an hour on a quarter machine (5 coins, $1.25 a hand), 9/6 Jacks or Better costs about $${((1 - bo.tables['Jacks or Better 9/6'].ret) * 750).toFixed(2)} an hour with perfect play. 8/5 Jacks or Better costs $${((1 - bo.tables['Jacks or Better 8/5'].ret) * 750).toFixed(2)}. Full pay Deuces Wild pays you about $${((dz.tables['Deuces Wild, full pay'].ret - 1) * 750).toFixed(2)} an hour, before comps, if you play it perfectly.</p>
<h2>Where to find them</h2>
<p>Full pay Deuces and 10/7 Double Bonus are rare now, mostly in locals casinos away from the Las Vegas Strip, often at low limits. 9/6 Jacks or Better and 9/6 Double Double Bonus are easier to find. Check the pay table before you sit down; see <a href="how-to-read-a-video-poker-pay-table.html">how to read a pay table</a>.</p>`,
      rule: 'Pick the pay table first. 9/6 Jacks or Better is the best easy game you\'ll commonly find.',
      quiz: ['Which costs you more: 8/5 Jacks or Better played perfectly, or 9/6?', [['8/5', `Right: ${p2(1 - bo.tables['Jacks or Better 8/5'].ret)} vs ${p2(1 - bo.tables['Jacks or Better 9/6'].ret)}. The full house and flush payouts are worth over 2 points.`], ['9/6', 'The 9/6 table pays more for full houses and flushes, so it costs less.'], ['They\'re the same game', 'Same game, different pay table, about 2.2 points apart.']], 0],
      faq: [
        ['What video poker game has the best odds?', `Full pay Deuces Wild at ${p2(all[0].ret)}, then 10/7 Double Bonus at ${p2(all[1].ret)}, with perfect play. Both are rare.`],
        ['What is the easiest video poker game to play well?', '9/6 Jacks or Better. Its strategy is the simplest, and it pays back 99.54%.'],
      ],
    });
  }

  // =====================================================================
  // How to read a pay table
  // =====================================================================
  {
    const B = bo.tables, Z = dz.tables, r = n => (B[n] || Z[n]).ret;
    const rows = [
      ['Jacks or Better', 'Full house and flush, for 1 coin', '9 / 6', r('Jacks or Better 9/6'), '8 / 5', r('Jacks or Better 8/5')],
      ['Bonus Poker', 'Full house and flush', '8 / 5', r('Bonus Poker 8/5'), '7 / 5', r('Bonus Poker 7/5')],
      ['Bonus Poker Deluxe', 'Full house and flush', '8 / 6', r('Bonus Poker Deluxe 8/6'), '8 / 5', r('Bonus Poker Deluxe 8/5')],
      ['Double Bonus', 'Full house, flush and straight', '10 / 7 / 5', r('Double Bonus 10/7'), '9 / 6 / 4', r('Double Bonus 9/6/4')],
      ['Double Double Bonus', 'Full house and flush', '9 / 6', r('Double Double Bonus 9/6'), '8 / 5', r('Double Double Bonus 8/5')],
      ['Deuces Wild', 'Four of a kind and five of a kind', '5 and 15 (with SF 9, FH 3)', r('Deuces Wild, full pay'), '4 and 15 (FH 3)', r('Deuces Wild, 25/15/9/4/3/2/2')],
    ];
    out.push({
      slug: 'how-to-read-a-video-poker-pay-table', kicker: 'Video poker', app: '#videopoker',
      title: 'How to Read a Video Poker Pay Table in 10 Seconds',
      desc: 'Find the one or two numbers that tell you a machine\'s payback: full house and flush in Jacks or Better (9/6 = 99.54%, 8/5 = 97.30%), four of a kind in Deuces Wild. A lookup table for every common game.',
      h1: 'How do you read a video poker pay table?',
      cta: ['Play 9/6 Jacks or Better', 'The full-pay table, with the coach showing the best hold on every deal.', 'Play video poker'],
      related: ['best-video-poker-games', 'video-poker-max-coins', 'how-to-play-video-poker'],
      answer: `Look at the <strong>1-coin column</strong> and find the game's <strong>key numbers</strong>, usually the full house and flush. "9/6 Jacks or Better" means full house pays 9 and flush pays 6: that's <strong>${p2(r('Jacks or Better 9/6'))}</strong>. The same game at 8/5 is <strong>${p2(r('Jacks or Better 8/5'))}</strong>. In Deuces Wild, look at four of a kind: 5 is full pay. Then check that the royal jumps to 4,000 at 5 coins.`,
      top: `<div class="tablewrap"><table class="odds"><thead><tr><th>Game</th><th>Look at</th><th>Good</th><th>Common short pay</th></tr></thead><tbody>
${rows.map(x => `<tr><td>${x[0]}</td><td>${x[1]}</td><td><b>${x[2]}</b><br><small>${p2(x[3])}</small></td><td>${x[4]}<br><small>${p2(x[5])}</small></td></tr>`).join('\n')}
</tbody></table></div><p class="small">Paybacks exact with perfect play and 5 coins.</p>`,
      steps: [
        ['Name the game', 'The name is on the screen. Each game has its own key numbers; the same "9/6" means different things in different games.'],
        ['Read the 1-coin column', 'Find the key payouts in the table above. Ignore the big jackpots: they hardly change between pay tables.'],
        ['Check the royal at 5 coins', 'The 5-coin royal should be 4,000 (800 per coin), not 1,250. If it isn\'t, the machine is worse than its table looks.'],
      ],
      body: `<h2>Why one number matters so much</h2>
<p>A full house comes about once every 87 hands in Jacks or Better. Cutting its payout from 9 to 8 costs 1 coin on each, about 1.15 points of payback. Cutting the flush from 6 to 5 costs about 1.1 points more. Together that's the 2.2-point gap between 9/6 and 8/5.</p>
<h2>Traps to watch for</h2>
<p><b>Same name, different game.</b> "9/6" Double Bonus (with straight 4) is ${p2(r('Double Bonus 9/6/4'))}, far below 9/6 Jacks or Better.</p>
<p><b>Two pair paying 1.</b> In the bonus games two pair pays only 1, which is made up by bigger four-of-a-kind payouts. That's fine, it's part of the game. Compare within the same game.</p>
<p><b>Short-pay Deuces.</b> Deuces Wild with four of a kind at 4 and full house at 3 drops to ${p2(r('Deuces Wild, 25/15/9/4/3/2/2'))}.</p>
<h2>If you can't find a good table</h2>
<p>Play a lower denomination on a better table rather than a higher one on a worse table. A point of payback is worth more than the comps on most machines.</p>`,
      rule: 'Check the full house and flush (or four of a kind in Deuces) before you put in a dollar.',
      quiz: ['A Jacks or Better machine pays 8 for a full house and 5 for a flush. What\'s its payback?', [['About 97.3%', 'Right. That\'s 8/5 Jacks or Better, 2.2 points below 9/6.'], ['About 99.5%', 'That\'s 9/6: full house 9, flush 6.'], ['About 100%', 'No Jacks or Better table reaches 100% with standard payouts.']], 0],
      faq: [
        ['What does 9/6 mean in video poker?', 'Full house pays 9 for 1 and flush pays 6 for 1. In Jacks or Better that\'s the full-pay table, 99.54%.'],
        ['What is the payback of 8/5 Jacks or Better?', `${p2(r('Jacks or Better 8/5'))} with perfect play and 5 coins.`],
      ],
    });
  }

  return out.map(a => Object.assign({ date: D, body: '' }, a));
};
