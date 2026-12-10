/*
 * Links from the older Playbook guides to the newer ones that answer the next question a reader has.
 * Each entry adds a short "Next questions" paragraph to the guide's body and puts the same guides first in
 * its "Keep reading" list. Every slug is checked at build time, so a renamed guide can't leave a dead link.
 */
'use strict';
const LINKS = {
  // ---------- Blackjack ----------
  'blackjack-basic-strategy': [
    ['when-to-double-down-in-blackjack', 'When should you double, and what is each double worth?'],
    ['when-to-split-pairs-in-blackjack', 'Which pairs should you split, against which dealer cards?'],
    ['when-to-surrender-in-blackjack', 'When is surrender the right play?'],
    ['hit-soft-17-vs-stand-on-soft-17', 'What changes when the dealer hits soft 17?'],
  ],
  'should-you-hit-or-stand-on-16': [
    ['dealer-bust-odds-by-upcard', 'How often does the dealer bust with each up card?'],
    ['when-to-surrender-in-blackjack', 'When should you surrender 16 instead?'],
    ['bad-third-base-player-blackjack', 'Does another player\'s hit change your odds?'],
  ],
  'blackjack-insurance': [
    ['blackjack-odds-of-winning', 'What are your real odds of winning a hand?'],
    ['6-to-5-vs-3-to-2-blackjack', 'How much does a 6:5 blackjack payout cost you?'],
  ],
  'how-to-count-cards-in-blackjack': [
    ['can-you-win-at-blackjack-long-term', 'Can you really win at blackjack in the long run?'],
    ['should-you-split-10s', 'At what count should you split 10s?'],
    ['do-burn-cards-change-the-odds', 'Do burn cards or shuffle machines change anything?'],
  ],
  'running-count-vs-true-count': [
    ['should-you-split-10s', 'At what true count should you split 10s?'],
    ['do-burn-cards-change-the-odds', 'Does the cut card or a burn card change the count?'],
  ],
  'card-counting-index-plays': [
    ['should-you-split-10s', 'The 10s split index, worked out'],
    ['can-you-win-at-blackjack-long-term', 'How many hours before a counter is likely ahead?'],
  ],
  'how-to-count-cards-at-a-real-table': [
    ['does-the-number-of-players-matter-in-blackjack', 'Does the number of players at the table matter?'],
    ['do-burn-cards-change-the-odds', 'What changes when the casino uses a shuffle machine?'],
  ],
  'is-card-counting-illegal': [
    ['can-you-win-at-blackjack-long-term', 'How much can a counter actually expect to win?'],
  ],
  // ---------- Money and the whole casino ----------
  'house-edge-of-every-casino-bet': [
    ['how-much-will-you-lose-per-hour-gambling', 'What does the house edge cost you per hour?'],
    ['how-casino-comps-are-calculated', 'How do casinos turn the house edge into your comps?'],
    ['how-long-will-your-money-last-at-the-casino', 'How long will $200 last at each game?'],
  ],
  'best-and-worst-casino-bets': [
    ['how-much-will-you-lose-per-hour-gambling', 'What each game costs per hour at $5, $10 and $25'],
    ['chance-of-leaving-the-casino-a-winner', 'What are your chances of leaving ahead?'],
  ],
  'how-to-get-an-edge-at-the-casino': [
    ['best-video-poker-games', 'Which video poker games pay back more than 100%?'],
    ['how-casino-comps-are-calculated', 'How comps are worked out, and when they help'],
    ['can-you-win-at-blackjack-long-term', 'Can you win at blackjack in the long run?'],
  ],
  'are-side-bets-worth-it': [
    ['six-card-bonus-odds', 'The 6 Card Bonus, worked out over every deal'],
    ['how-much-will-you-lose-per-hour-gambling', 'What a high-edge bet costs per hour'],
  ],
  'does-the-martingale-work': [
    ['blackjack-losing-streaks', 'How often do 5, 7 or 10 losses in a row happen?'],
    ['roulette-red-streaks', 'How long can a roulette color streak run?'],
  ],
  // ---------- Craps ----------
  'craps-strategy-best-bets': [
    ['craps-odds-bet', 'How much odds should you take?'],
    ['buy-vs-place-4-and-10', 'Should you buy or place the 4 and 10?'],
    ['how-long-does-a-craps-shooter-last', 'How long does a shooter usually last?'],
  ],
  'craps-bet-sizes': [
    ['craps-odds-bet', 'The odds bet: no house edge, more swing'],
    ['iron-cross-craps-strategy', 'What does the Iron Cross really cost?'],
  ],
  // ---------- Roulette ----------
  'roulette-odds-and-strategy': [
    ['roulette-red-streaks', 'How often does red come up 5, 10 or 20 times in a row?'],
    ['how-often-does-a-roulette-number-repeat', 'How often does a number repeat, or sleep?'],
    ['la-partage-and-en-prison', 'What la partage and en prison do to the odds'],
  ],
  'american-vs-european-roulette': [
    ['la-partage-and-en-prison', 'La partage and en prison: the best roulette rules'],
    ['biased-roulette-wheels-and-dealer-signature', 'Can a biased wheel or dealer be beaten?'],
  ],
  'roulette-betting-systems': [
    ['roulette-red-streaks', 'How long color streaks really run'],
    ['biased-roulette-wheels-and-dealer-signature', 'Biased wheels and dealer signature, by the numbers'],
  ],
  // ---------- Baccarat ----------
  'baccarat-strategy': [
    ['baccarat-odds-of-winning', 'Your chance of being ahead after a session'],
    ['baccarat-third-card-odds-and-the-squeeze', 'Third-card rules and your odds from every two-card total'],
  ],
  'baccarat-commission-explained': [
    ['baccarat-third-card-odds-and-the-squeeze', 'Why Banker wins more often: the third-card rules'],
  ],
  'baccarat-patterns-and-streaks': [
    ['baccarat-third-card-odds-and-the-squeeze', 'Does the squeeze change anything?'],
    ['baccarat-odds-of-winning', 'What are your real odds over a session?'],
  ],
  // ---------- Three Card Poker ----------
  'three-card-poker-strategy': [
    ['three-card-poker-dealer-qualify', 'How often does the dealer qualify?'],
    ['six-card-bonus-odds', 'Is the 6 Card Bonus worth it?'],
  ],
  'how-to-play-three-card-poker': [
    ['three-card-poker-dealer-qualify', 'How often does the dealer qualify?'],
    ['three-card-poker-at-home', 'How to run a fair game at home'],
  ],
  'is-pair-plus-a-good-bet': [
    ['six-card-bonus-odds', 'How the 6 Card Bonus compares'],
  ],
  // ---------- Video poker ----------
  'how-to-play-video-poker': [
    ['best-video-poker-games', 'Which video poker games have the best odds?'],
    ['how-to-read-a-video-poker-pay-table', 'How to read a pay table in 10 seconds'],
    ['deuces-wild-strategy', 'Deuces Wild strategy'],
    ['double-double-bonus-strategy', 'Double Double Bonus strategy'],
  ],
  'video-poker-low-pair-or-high-cards': [
    ['how-often-does-a-royal-flush-hit', 'How often does a royal flush hit?'],
    ['video-poker-max-coins', 'Should you always play max coins?'],
    ['deuces-wild-strategy', 'How strategy changes when deuces are wild'],
  ],
  // ---------- Hold'em ----------
  'texas-holdem-strategy-for-beginners': [
    ['pocket-aces-odds-against-multiple-players', 'How often do pocket aces hold up?'],
    ['how-much-does-poker-rake-cost', 'How much does the rake cost you per hour?'],
  ],
  'holdem-starting-hands-by-position': [
    ['pocket-aces-odds-against-multiple-players', 'Pocket aces against 1 to 8 players'],
    ['odds-of-flopping-a-set', 'How often does a pocket pair flop a set?'],
    ['aces-vs-kings-odds', 'Aces against kings, every board'],
  ],
  'poker-pot-odds-and-outs': [
    ['flush-draw-odds', 'Flush draw odds, flop and turn'],
    ['odds-of-flopping-a-set', 'Set odds, and set mining'],
    ['how-much-does-poker-rake-cost', 'How rake changes the price of a call'],
  ],
};

function apply(articles) {
  const bySlug = new Map(articles.map(a => [a.slug, a]));
  return articles.map(a => {
    const list = LINKS[a.slug]; if (!list) return a;
    list.forEach(([s]) => { if (!bySlug.has(s)) throw new Error('crosslinks: ' + a.slug + ' links to missing guide ' + s); });
    const para = '<h2>Next questions</h2><ul class="nextq">' + list.map(([s, q]) => `<li><a href="${s}.html">${q}</a></li>`).join('') + '</ul>';
    const related = Array.from(new Set(list.map(x => x[0]).concat(a.related || []))).filter(s => s !== a.slug).slice(0, 5);
    return Object.assign({}, a, { body: (a.body || '') + para, related });
  });
}
module.exports = { apply, LINKS };
