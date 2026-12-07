/* How-to-play guides. Each opens the first time you sit at that table and from the "How to play" button. */
(function () {
  'use strict';
  var C = Core;

  C.setGuide('blackjack', '<h2>How blackjack works</h2>' +
    '<p>You play against the dealer, not the other players. Get closer to 21 than the dealer without going over.</p>' +
    '<h3>Card values</h3><p>2 through 10 count their number. J, Q and K count 10. An Ace counts 1 or 11, whichever helps. A hand with an Ace counted as 11 is <b>soft</b> (A-6 is soft 17), because it can\'t bust on the next card.</p>' +
    '<h3>A round</h3><p>Place your bet, then everyone gets two cards face up. The dealer gets one up and one face down. If the dealer shows an Ace or a ten, they check for blackjack before anyone plays.</p>' +
    '<h3>Your choices</h3><ul>' +
    '<li><b>Hit</b>: take another card. Go over 21 and you bust, losing right away.</li>' +
    '<li><b>Stand</b>: keep what you have.</li>' +
    '<li><b>Double</b>: double your bet and take exactly one more card.</li>' +
    '<li><b>Split</b>: with a pair, split it into two hands, each with its own bet. You can split again up to four hands, except Aces, which get one card each.</li>' +
    '<li><b>Surrender</b>: where the table allows it, give up and get half your bet back.</li></ul>' +
    '<h3>The dealer</h3><p>The dealer has no choices. They draw until they reach 17 or more. At most US tables the dealer also hits soft 17, which costs you about 0.2%.</p>' +
    '<h3>Payouts</h3><p>A win pays 1 to 1. A ten-value card and an Ace on your first two cards is <b>blackjack</b> and pays 3 to 2. A tie is a push: you keep your bet. Avoid tables that pay 6 to 5 for blackjack. They cost you about 1.4% more.</p>' +
    '<h3>Insurance</h3><p>When the dealer shows an Ace, you\'ll be offered insurance, a side bet that the dealer has blackjack. It loses money unless you count cards, so decline it.</p>' +
    '<h3>Table manners</h3><p>Use hand signals as well as words: tap the table to hit, wave your hand flat to stand. In shoe games, don\'t touch your cards. Put a double or split bet next to your original bet, never on top of it.</p>');

  C.setGuide('roulette', '<h2>How roulette works</h2>' +
    '<p>The dealer spins a wheel and drops a ball. You bet on where it lands: a single number, a group of numbers, a color or odd and even.</p>' +
    '<h3>Pick your wheel first</h3><p>That\'s the biggest decision in roulette. A single-zero (European) wheel has a 2.70% house edge. Double zero (American) is 5.26%. Triple zero is 7.69%. Every bet on a wheel carries the same edge, so the wheel matters more than the bet.</p>' +
    '<h3>Inside bets</h3><p>These go on the numbers themselves. Tap a number for a straight-up bet, or tap a line or corner between numbers to cover two, three, four or six at once.</p>' +
    '<table class="stat-table"><thead><tr><th>Bet</th><th>Numbers</th><th>Pays</th></tr></thead><tbody>' +
    '<tr><td>Straight up</td><td>1</td><td>35 to 1</td></tr><tr><td>Split</td><td>2</td><td>17 to 1</td></tr><tr><td>Street</td><td>3</td><td>11 to 1</td></tr>' +
    '<tr><td>Corner</td><td>4</td><td>8 to 1</td></tr><tr><td>Six line</td><td>6</td><td>5 to 1</td></tr></tbody></table>' +
    '<h3>Outside bets</h3><p>Red or black, odd or even, 1–18 or 19–36 pay 1 to 1. Dozens and columns cover 12 numbers and pay 2 to 1. The zeros lose on every outside bet. That\'s where the house edge comes from.</p>' +
    '<h3>The one bet to skip</h3><p>On a double-zero wheel, the five-number bet (0, 00, 1, 2, 3) pays 6 to 1 and has a 7.89% edge, the worst on the table.</p>' +
    '<h3>Table manners</h3><p>Each player gets their own chip color. When the dealer says "no more bets," hands off the layout. Wait until the dealer removes the marker from the winning number before you place new bets.</p>');

  C.setGuide('craps', '<h2>How craps works</h2>' +
    '<p>One player (the shooter) rolls two dice. Everyone bets on the outcome. The game has two phases.</p>' +
    '<h3>1. The come-out roll</h3><p>Pass line bets win on <b>7 or 11</b> and lose on <b>2, 3 or 12</b> ("craps"). Any other number (4, 5, 6, 8, 9, 10) becomes <b>the point</b>, and the puck flips to ON.</p>' +
    '<h3>2. Rolling for the point</h3><p>The shooter keeps rolling. If the point comes up again before a 7, pass line bets win. If a 7 comes first ("seven out"), they lose and a new come-out starts.</p>' +
    '<h3>The best bets</h3><ul><li><b>Pass line</b> (1.41% edge), then <b>odds</b> behind it once the point is set (0% edge, pays true odds).</li><li><b>Don\'t pass</b> (1.36%) is the mirror image: you bet against the shooter.</li><li><b>Come / don\'t come</b> work like pass / don\'t pass, starting from the next roll.</li><li><b>Place 6 or 8</b> in $6 units (1.52%).</li></ul>' +
    '<h3>Bets to avoid</h3><p>Everything in the center: any 7 (16.7%), any craps, yo and hardways (9 to 14%). Place 4 and 10 (6.67%) are also expensive.</p>' +
    '<h3>Rebet</h3><p>Rebet puts back the bets you had out before the last roll, as long as they can be placed right now.</p>' +
    '<h3>Table manners</h3><p>Don\'t say "seven" at the table, keep your hands out of the way while the dice are flying, and hand cash to the dealer rather than putting it on the layout during a roll.</p>');

  C.setGuide('holdem', '<h2>How Texas Hold\'em works</h2>' +
    '<p>You play against the other players, not the casino. Win chips by having the best hand at the end, or by betting so that everyone else folds.</p>' +
    '<h3>Blinds</h3><p>Two players post forced bets before the cards are dealt: the small blind and the big blind. They move one seat to the left every hand, following the dealer button, so everyone pays them in turn. The blinds are the only forced bets here. There are no antes: those show up in tournaments and some high-stakes games, not in a regular casino cash game.</p>' +
    '<h3>A hand, street by street</h3><ul>' +
    '<li><b>Preflop</b>: everyone gets two private cards. Betting starts left of the big blind.</li>' +
    '<li><b>Flop</b>: three shared cards go face up in the middle. Another round of betting.</li>' +
    '<li><b>Turn</b>: a fourth shared card. Another round.</li>' +
    '<li><b>River</b>: a fifth and final shared card. A last round, then the showdown.</li></ul>' +
    '<h3>Your choices</h3><p><b>Fold</b> to give up the hand. <b>Check</b> to pass when there\'s no bet to you. <b>Call</b> to match a bet. <b>Bet</b> or <b>raise</b> to put more in. You can never lose more than the chips in front of you. If you\'re all in, you play for the part of the pot you could match.</p>' +
    '<h3>Showdown</h3><p>Your best five-card hand from your two cards and the five on the board wins. See Hand rankings for the order, from high card up to a royal flush.</p>' +
    '<h3>Pot odds</h3><p>The coach compares the price of a call with your chance of winning. If calling $10 into a $30 pot, you put in a quarter of the final pot, so you need to win more than 25% of the time. That one idea decides most call-or-fold spots.</p>' +
    '<h3>The rake</h3><p>The casino takes 10% of each pot that sees a flop, up to $5. That\'s how a poker room makes money.</p>' +
    '<h3>Table manners</h3><p>Act only when it\'s your turn. Say "raise" before you move chips, or put the full raise out in one motion. Keep your cards on the table where the dealer can see them.</p>');

  C.setGuide('threecard', '<h2>How Three Card Poker works</h2>' +
    '<p>You and the dealer each get three cards. You\'re only playing against the dealer, so the other players don\'t matter.</p>' +
    '<h3>A round</h3><p>Put chips on <b>Ante</b>, and on <b>Pair Plus</b> if you want the side bet. Look at your three cards, then choose: <b>Fold</b> and lose the ante, or <b>Play</b> by putting out a bet equal to your ante.</p>' +
    '<h3>The one decision</h3><p>Play with queen-6-4 or better, fold anything worse. That simple rule is the best strategy there is. Q-6-4 plays and Q-6-3 folds. Any pair or better always plays.</p>' +
    '<h3>Hand rankings</h3><p>With three cards, a straight is harder to make than a flush, so it ranks higher. From best: straight flush, three of a kind, straight, flush, pair, high card. A-2-3 is the lowest straight.</p>' +
    '<h3>The dealer must qualify</h3><p>The dealer needs queen-high or better. If not, your ante pays 1 to 1 and your Play bet pushes. That happens about 30% of the time. If the dealer qualifies, the better hand wins both bets.</p>' +
    '<h3>Ante bonus</h3><p>A straight or better pays a bonus on your ante whether or not you beat the dealer: straight 1 to 1, three of a kind 4 to 1, straight flush 5 to 1.</p>' +
    '<h3>Pair Plus</h3><p>A separate bet on your own hand. It pays on a pair or better no matter what the dealer has: pair 1, flush 4, straight 6, trips 30, straight flush 40 to 1. Its edge here is 2.32%.</p>' +
    '<h3>Table manners</h3><p>Keep your cards in front of you and don\'t show other players before you decide. To play, place the bet on the Play spot. To fold, slide your cards toward the dealer face down.</p>');

  C.setGuide('baccarat', '<h2>How baccarat works</h2>' +
    '<p>Two hands are dealt, one called Player and one called Banker. You bet on which will finish closer to 9, or on a tie. Nobody makes decisions once the cards are out.</p>' +
    '<h3>Card values</h3><p>Aces count 1, 2 through 9 count face value, and 10, J, Q and K count 0. Only the last digit of the total counts, so 7 + 8 = 15 counts as 5. The highest possible hand is 9.</p>' +
    '<h3>A round</h3><p>Bet on Player, Banker or Tie. Each hand gets two cards. A total of 8 or 9 is a <b>natural</b> and both hands stand. Otherwise fixed drawing rules decide whether each hand takes a third card. Tap Drawing rules at the table to see them.</p>' +
    '<h3>Payouts</h3><p>Player pays 1 to 1. Banker pays 1 to 1 minus a 5% commission, so 0.95 to 1. Tie pays 8 to 1, and Player and Banker bets push on a tie.</p>' +
    '<h3>Which bet to make</h3><p>Banker wins 45.9% of hands and Player 44.6%, because the drawing rules favor the Banker. Even after the commission, Banker has the lowest edge at 1.06%. Player is 1.24%. Tie is 14.36%, one of the worst bets in the casino.</p>' +
    '<h3>Patterns and roads</h3><p>Casinos post the results of past hands, and some players chase streaks. Every hand is dealt fresh from the shoe, and past results don\'t change the odds of the next one.</p>' +
    '<h3>Table manners</h3><p>At big tables players may squeeze and flip the cards. At most mini-baccarat tables the dealer does everything, and you just place your chips in the right box before the deal.</p>');

  C.setGuide('videopoker', '<h2>How video poker works</h2>' +
    '<p>Video poker is five-card draw against a machine. There\'s no dealer to beat: the machine pays according to the hand you finish with, using the pay table printed on the glass. This one is <b>Jacks or Better</b>, the classic game.</p>' +
    '<h3>A hand</h3><p>Pick a coin size and bet 1 to 5 coins. Press <b>Deal</b> for five cards. Tap the cards you want to keep (they light up <b>Held</b>), then press <b>Draw</b>. Every card you didn\'t hold is replaced, once, and the machine pays your final hand.</p>' +
    '<h3>What pays</h3><p>A pair of jacks, queens, kings or aces gets your bet back. Two pair pays 2 for 1, three of a kind 3, a straight 4, then the flush and full house, which change from machine to machine, up to 4,000 coins for a royal flush on a 5-coin bet.</p>' +
    '<h3>Read the pay table first</h3><p>The full house and flush pays name the machine. A 9/6 machine pays 9 for a full house and 6 for a flush and returns 99.54% with perfect play. An 8/5 machine looks identical and returns 97.30%. Compare machines at the table to see all four.</p>' +
    '<h3>Always bet 5 coins</h3><p>The royal flush pays 250 per coin on 1 to 4 coins but 800 per coin on 5. Skipping that costs about 1.2% on every bet. If 5 coins is too much, use a smaller coin.</p>' +
    '<h3>Your decision</h3><p>The skill is in what you hold. The coach checks all 32 ways to hold your hand against every possible draw and shows you the best one. Strategy at the table gives you the simple list that gets within a few hundredths of a percent of perfect.</p>' +
    '<h3>Keys</h3><p>On a keyboard, 1 to 5 hold cards and Enter deals or draws.</p>');

  // Players who already saw the old craps guide shouldn't get it again.
  if (C.load('crSeenHow', false)) { var seen = C.load('seenGuides', {}); seen.craps = 1; C.save('seenGuides', seen); }

  document.querySelectorAll('[data-guide]').forEach(function (b) { b.onclick = function () { C.showGuide(b.dataset.guide); }; });
})();
