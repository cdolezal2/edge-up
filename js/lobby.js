/* Lobby, stats history, global settings and help. */
(function (root) {
  'use strict';
  var C = Core, $ = C.$, money = C.money;

  var GAMES = [
    { id: 'blackjack', name: 'Blackjack', blurb: 'Beat the dealer to 21. Your decisions matter more here than in any other table game.', edge: function () { return 'House edge ' + (bjEdge() * 100).toFixed(2) + '% with perfect play'; }, skill: 'High', decisions: true },
    { id: 'craps', name: 'Craps', blurb: 'Bet on the dice. The right bets are nearly free; the wrong ones are the worst in the house.', edge: function () { return 'House edge 0% to 16.7%, depending on the bet'; }, skill: 'Bet choice', decisions: false },
    { id: 'roulette', name: 'Roulette', blurb: 'Pick numbers, colors or groups. No decision changes the odds, but the wheel you choose does.', edge: function () { return 'House edge 2.70% to 7.89%, depending on the wheel'; }, skill: 'Wheel choice', decisions: false },
    { id: 'holdem', name: 'Texas Hold\'em', blurb: 'Play against other players, not the house. Learn pot odds and when the math says call.', edge: function () { return 'No house edge. The casino takes a rake from each pot.'; }, skill: 'Highest', decisions: true },
    { id: 'threecard', name: 'Three Card Poker', blurb: 'Your three cards against the dealer\'s. One decision per hand: play or fold. Learn the line that splits them.', edge: function () { return 'House edge 3.37% on the ante with best play'; }, skill: 'One decision', decisions: true },
    { id: 'baccarat', name: 'Baccarat', blurb: 'Bet on Player, Banker or Tie, then the cards play themselves. The bet you pick is the whole game.', edge: function () { return 'House edge 1.06% on Banker'; }, skill: 'Bet choice', decisions: false },
    { id: 'videopoker', name: 'Video Poker', isNew: true, blurb: 'Jacks or Better: five cards, one draw. Hold the right cards on the right machine and the house edge drops under half a percent.', edge: function () { return 'House edge 0.46% on a 9/6 machine with perfect play'; }, skill: 'Every hand', decisions: true },
  ];
  function bjEdge() { try { return -new BJ.Engine(Object.assign({ h17: true, das: true, surrender: false, decks: 6 }, C.load('bjrules', {}))).gameEV(); } catch (e) { return 0.0067; } }

  // ---------- emblems ----------
  // Small hand-drawn SVG marks, one per table. Colors come from the casino palette in games.css.
  var EMBLEM = {
    blackjack: '<svg viewBox="0 0 120 90" aria-hidden="true">' +
      '<g transform="rotate(-12 50 60)"><rect x="22" y="14" width="44" height="62" rx="6" class="em-card"/><text x="29" y="33" class="em-ink">A</text><text x="44" y="58" class="em-ink em-big">♠</text></g>' +
      '<g transform="rotate(10 70 60)"><rect x="52" y="12" width="44" height="62" rx="6" class="em-card"/><text x="59" y="31" class="em-red">K</text><text x="74" y="56" class="em-red em-big">♥</text></g></svg>',
    roulette: '<svg viewBox="0 0 120 90" aria-hidden="true"><g transform="translate(60 45)">' +
      '<circle r="40" class="em-rim"/>' + (function () {
        var out = '', n = 18;
        for (var i = 0; i < n; i++) {
          var a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2, r = 34;
          var cls = i === 0 ? 'em-green' : i % 2 ? 'em-redfill' : 'em-blackfill';
          out += '<path d="M0 0 L' + (r * Math.sin(a0)).toFixed(1) + ' ' + (-r * Math.cos(a0)).toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + (r * Math.sin(a1)).toFixed(1) + ' ' + (-r * Math.cos(a1)).toFixed(1) + 'Z" class="' + cls + '"/>';
        }
        return out;
      })() + '<circle r="20" class="em-felt"/><circle r="9" class="em-brass"/><path d="M0 -15 V15 M-15 0 H15" class="em-spoke"/><circle cx="22" cy="-26" r="4" class="em-ball"/></g></svg>',
    craps: '<svg viewBox="0 0 120 90" aria-hidden="true">' +
      '<g transform="rotate(-14 42 50)"><rect x="18" y="26" width="46" height="46" rx="9" class="em-die"/>' +
      '<circle cx="30" cy="38" r="4.2" class="em-pip"/><circle cx="52" cy="38" r="4.2" class="em-pip"/><circle cx="30" cy="60" r="4.2" class="em-pip"/><circle cx="52" cy="60" r="4.2" class="em-pip"/></g>' +
      '<g transform="rotate(16 82 40)"><rect x="60" y="16" width="44" height="44" rx="9" class="em-die"/>' +
      '<circle cx="71" cy="27" r="4" class="em-pip"/><circle cx="82" cy="38" r="4" class="em-pip"/><circle cx="93" cy="49" r="4" class="em-pip"/></g></svg>',
    holdem: '<svg viewBox="0 0 120 90" aria-hidden="true">' +
      '<g transform="rotate(-10 66 44)"><rect x="46" y="14" width="34" height="48" rx="5" class="em-card"/><text x="51" y="29" class="em-ink em-sm">A</text><text x="58" y="50" class="em-ink">♣</text></g>' +
      '<g transform="rotate(9 84 44)"><rect x="66" y="16" width="34" height="48" rx="5" class="em-card"/><text x="71" y="31" class="em-red em-sm">A</text><text x="78" y="52" class="em-red">♦</text></g>' +
      '<g transform="translate(38 60)"><circle r="21" cy="2.5" class="em-chipshadow"/><circle r="21" class="em-chip"/>' +
      [0, 60, 120, 180, 240, 300].map(function (a) { return '<rect x="-3.2" y="-21" width="6.4" height="6.5" rx="1" transform="rotate(' + a + ')" class="em-chipedge"/>'; }).join('') +
      '<circle r="13.5" class="em-chipring"/><circle r="10" class="em-chipcenter"/></g></svg>',
  };
  EMBLEM.threecard = '<svg viewBox="0 0 120 90" aria-hidden="true">' +
    '<g transform="rotate(-18 60 80)"><rect x="40" y="16" width="38" height="54" rx="5" class="em-card"/><text x="45" y="32" class="em-ink em-sm">J</text><text x="53" y="54" class="em-ink">♠</text></g>' +
    '<g><rect x="41" y="12" width="38" height="54" rx="5" class="em-card"/><text x="46" y="28" class="em-ink em-sm">Q</text><text x="54" y="50" class="em-ink">♠</text></g>' +
    '<g transform="rotate(18 60 80)"><rect x="42" y="16" width="38" height="54" rx="5" class="em-card"/><text x="47" y="32" class="em-ink em-sm">K</text><text x="55" y="54" class="em-ink">♠</text></g>' +
    '</svg>';
  // A natural nine (King + 9) with the red Banker and blue Player markers from the scoreboard.
  EMBLEM.baccarat = '<svg viewBox="0 0 120 90" aria-hidden="true">' +
    '<g transform="rotate(-10 48 48)"><rect x="24" y="16" width="40" height="58" rx="5" class="em-card"/><text x="30" y="33" class="em-ink em-sm">K</text><text x="38" y="58" class="em-ink">♠</text></g>' +
    '<g transform="rotate(8 66 48)"><rect x="48" y="14" width="40" height="58" rx="5" class="em-card"/><text x="54" y="31" class="em-red em-sm">9</text><text x="62" y="56" class="em-red">♥</text></g>' +
    '<g transform="translate(100 30)"><circle r="11" class="em-bead-b"/><text y="4.5" text-anchor="middle" class="em-bead">B</text></g>' +
    '<g transform="translate(100 58)"><circle r="11" class="em-bead-p"/><text y="4.5" text-anchor="middle" class="em-bead">P</text></g></svg>';
  // A video poker screen: five cards with two held, under a lit pay line.
  EMBLEM.videopoker = '<svg viewBox="0 0 120 90" aria-hidden="true"><rect x="6" y="10" width="108" height="70" rx="8" class="em-screen"/><rect x="14" y="17" width="92" height="9" rx="2" class="em-payline"/>' +
    [0, 1, 2, 3, 4].map(function (i) {
      var x = 15 + i * 18.5, held = i === 1 || i === 2, r = ['5', 'K', 'K', '9', '2'][i], red = i === 2 || i === 4;
      return '<rect x="' + x + '" y="' + (held ? 32 : 36) + '" width="16" height="23" rx="2.5" class="em-card"/><text x="' + (x + 3) + '" y="' + (held ? 44 : 48) + '" class="' + (red ? 'em-red' : 'em-ink') + ' em-xs">' + r + '</text>' +
        (held ? '<rect x="' + (x - 0.5) + '" y="61" width="17" height="7" rx="1.5" class="em-held"/>' : '');
    }).join('') + '</svg>';
  var PLACARD = {
    blackjack: function () { return ['House edge', (bjEdge() * 100).toFixed(2) + '%', 'with perfect play']; },
    craps: function () { return ['House edge', '0–16.7%', 'by the bet you pick']; },
    roulette: function () { return ['House edge', '2.70–7.69%', 'by the wheel you pick']; },
    holdem: function () { return ['No house edge', '10% rake', 'capped at $5 a pot']; },
    threecard: function () { return ['House edge', '3.37%', 'on the ante, best play']; },
    baccarat: function () { return ['House edge', '1.06%', 'betting Banker']; },
    videopoker: function () { return ['House edge', '0.46%', '9/6 machine, best play']; },
  };

  // ---------- lobby ----------
  function bulbs(n) { var h = ''; for (var i = 0; i < n; i++) h += '<i style="--i:' + i + '"></i>'; return h; }
  function render() {
    var s = C.stats();
    var cards = GAMES.map(function (g) {
      var t = (s.games[g.id] || {}).teach, k = (s.games[g.id] || {}).casino;
      var played = (t ? t.rounds : 0) + (k ? k.rounds : 0), pl = PLACARD[g.id]();
      return '<a class="table-door" href="#' + g.id + '" data-game="' + g.id + '">' +
        '<div class="td-felt">' + EMBLEM[g.id] + (g.isNew ? '<span class="td-new">New</span>' : '') + '</div>' +
        '<div class="td-body"><h2>' + g.name + '</h2><p>' + g.blurb + '</p></div>' +
        '<div class="td-foot"><div class="placard"><small>' + pl[0] + '</small><b>' + pl[1] + '</b><small>' + pl[2] + '</small></div>' +
        '<div class="td-meta">' + (played ? played + ' rounds played' : 'Not played yet') + '<span class="td-go">Take a seat</span></div></div></a>';
    }).join('');
    $('lobby').innerHTML =
      '<section class="marquee"><div class="bulbs top">' + bulbs(24) + '</div>' +
        '<h1>Edge Up</h1><p class="marquee-sub">Know the odds. Shrink the edge. Then play.</p>' +
        '<div class="bulbs bottom">' + bulbs(24) + '</div></section>' +
      '<p class="lobby-intro">Seven games, play money, one bankroll that follows you around the floor. With the <b>coach on</b>, you see the live odds and the best move. Turn it <b>off</b> to play like a real casino and see how you\'d really do.</p>' +
      dailyBanner() +
      '<section class="floor">' + cards + '</section>' +
      '<section class="club-row">' + clubCard() +
        practiceCard() +
      '</section>' +
      '<a class="ct-strip" href="#count"><div><h2>Card counting trainer</h2><p>Learn the Hi-Lo count the way pros practice it, then see how it fits into a real blackjack game: when to bet more, when to take insurance and which plays change with the count.</p></div>' +
        '<div class="ct-strip-tags"><span><b>+1</b>2 to 6</span><span><b>0</b>7 to 9</span><span><b>−1</b>10 to A</span></div>' +
        '<span class="btn primary">Open the trainer</span></a>' +
      '<section class="pb-band"><div class="pb-head"><h2>The Playbook</h2><p>The right play for every situation, with the real odds.</p></div>' +
        '<nav class="pb-links">' + [['how-to-get-an-edge-at-the-casino', 'How to get an edge on the house'], ['how-to-count-cards-in-blackjack', 'How to count cards'], ['best-and-worst-casino-bets', 'Best and worst bets'], ['side-bets/index', 'Side bets, exposed'], ['blackjack/index', 'Every blackjack hand'], ['blackjack-insurance', 'Should you take insurance?']].map(function (l) { return '<a href="playbook/' + l[0] + '.html">' + l[1] + '</a>'; }).join('') + '</nav><a class="pb-all" href="playbook/index.html">Browse the Playbook</a></section>' +
      '<p class="feedback-line">Ideas or something broken? <button class="link" id="lobbyFeedback">Submit feedback here</button> or email <a href="mailto:feedback@edge-up.com">feedback@edge-up.com</a>.</p>' +
      '<p class="footnote">For learning and entertainment only. No real money is used or won. If gambling stops being fun, call 1-800-GAMBLER.<br>© ' + new Date().getFullYear() + ' Edge Up. All rights reserved. <a href="playbook/privacy.html">Privacy</a></p>';
    $('lobbyFair').onclick = function () { statsTab = 'fair'; openStats(); };
    document.querySelectorAll('[data-prgame]').forEach(function (b) { b.onclick = function () { if (C.busy()) return; if (root.Drills) root.Drills.start(b.dataset.prgame); }; });
    var club = $('clubCard');
    club.onclick = function () { statsTab = 'all'; openStats(); };
    club.onkeydown = function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); club.onclick(); } };
    $('lobbyFeedback').onclick = openFeedback;
    if (location.hash === '#feedback') { history.replaceState(null, '', '#lobby'); setTimeout(openFeedback, 50); }
    if (root.Drills) root.Drills.refresh();
  }
  var PR_GAMES = [['blackjack', 'Blackjack'], ['holdem', 'Hold\'em'], ['threecard', 'Three Card'], ['videopoker', 'Video Poker']];
  function practiceCard() {
    var open = C.openMistakes().length, learned = C.learnedCount(), slips = slipsHtml(), pl = function (n, w) { return n + ' ' + w + (n === 1 ? '' : 's'); };
    var games = PR_GAMES.map(function (g) {
      var n = C.openMistakes(g[0]).length;
      return n ? '<button type="button" class="pr-game" data-prgame="' + g[0] + '" aria-label="Practice ' + pl(n, 'spot') + ' from ' + g[1] + '"><span>' + g[1] + '</span><b>' + n + '</b></button>'
        : '<div class="pr-game is-clear"><span>' + g[1] + '</span><b>0</b></div>';
    }).join('');
    var body = open
      ? (slips || '<p class="pr-note">Spots where the math disagreed with you. Replay them, shuffled, and see if you\'d play them differently now.</p>') +
        '<div class="pr-foot"><button class="btn primary" data-drill="">Practice ' + pl(open, 'spot') + '</button><span>Shuffled, from every game</span></div>'
      : '<p class="pr-note">' + (learned ? 'Your practice pile is empty. Every spot you missed, you\'ve since played right.' : 'Every blackjack, Hold\'em, Three Card Poker or video poker decision the math disagrees with lands here, so you can try it again later.') + '</p>';
    return '<div class="practice"><h2>Learn from your mistakes</h2>' +
      '<div class="pr-stats"><div><b>' + open + '</b><span>to replay</span></div><div><b>' + learned + '</b><span>turned into lessons</span></div></div>' +
      '<div class="pr-games">' + games + '</div>' + body +
      '<p class="fair-link">Wondering if it\'s rigged? <button class="link" id="lobbyFair">See the fairness check</button></p></div>';
  }
  function dailyBanner() {
    if (!root.Daily) return '';
    var d = Daily.status();
    var msg = d.done ? 'Today: <b>' + d.time + ', ' + d.tier + '</b>' + (d.perfect ? ', a perfect deck' : '') + '. Come back tomorrow for a new deck.' : d.started ? 'You\'re partway through today\'s deck. The clock is stopped until you deal again.' : 'One deck, the same 52 cards for everyone. Deal it yourself and count it as fast as you can. The pro bar is 25 seconds.';
    return '<a class="daily-banner" href="#daily"><div class="db-title"><span>Deck Dash</span><b>No. ' + d.number + '</b></div><p>' + msg + '</p>' +
      '<div class="db-side"><span class="db-streak"><b>' + d.streak + '</b> day streak</span><span class="btn primary">' + (d.done ? 'See results' : d.started ? 'Keep dealing' : 'Count today\'s deck') + '</span></div></a>';
  }
  // Your most common slips, grouped into patterns (weighted by how often you repeated them).
  var MOVE_ING = { hit: 'Hitting', stand: 'Standing on', double: 'Doubling', split: 'Splitting', surrender: 'Surrendering' };
  var MOVE_TO = { hit: 'hit', stand: 'stand', double: 'double', split: 'split', surrender: 'surrender' };
  function bjKind(cards) {
    var v = cards.map(function (r) { return r === 'A' ? 1 : /^[JQK]$/.test(r) ? 10 : +r; });
    if (v.length === 2 && v[0] === v[1]) return 'pairs';
    var t = v.reduce(function (a, b) { return a + b; }, 0);
    return v.indexOf(1) >= 0 && t + 10 <= 21 ? 'soft hands' : 'hard hands';
  }
  function slipName(m) {
    var d = m.data || {};
    if (d.kind === 'ins') return 'Taking insurance';
    if (d.kind === 'even') return 'Taking even money';
    if (m.game === 'blackjack' && d.cards && MOVE_ING[m.chosen] && MOVE_TO[m.best]) return MOVE_ING[m.chosen] + ' ' + bjKind(d.cards) + ' you should ' + MOVE_TO[m.best];
    if (m.game === 'threecard') return m.best === 'play' ? 'Folding Three Card Poker hands worth playing' : 'Playing Three Card Poker hands you should fold';
    if (m.game === 'holdem') return m.best === 'call' ? 'Folding in Hold\'em when the pot odds say call' : 'Calling in Hold\'em without the odds';
    if (m.game === 'videopoker' && d.hand && root.VPE && root.VideoPoker) {
      var k = VPE.kind(d.hand.filter(function (c, i) { return m.best & (1 << i); }));
      var name = VideoPoker.KIND[k];
      if (k === 'none') return 'Video poker: keeping cards instead of drawing five';
      if (name && k !== 'other') return 'Video poker: not holding ' + (/^([0-9]|Two|One)/.test(name) ? '' : 'a ') + name.replace(/ \(.*\)$/, '').replace(/^\w/, function (c) { return c.toLowerCase(); });
    }
    return null;
  }
  function slipsHtml() {
    var tally = {}, last = {}, list = [];
    C.allMistakes().forEach(function (m) {
      var n = slipName(m); if (!n) return;
      if (!tally[n]) { tally[n] = 0; last[n] = 0; list.push(n); }
      tally[n] += m.misses || 1; last[n] = Math.max(last[n], m.t || 0);
    });
    if (!list.length) return '';
    list.sort(function (a, b) { return tally[b] - tally[a] || last[b] - last[a]; });
    return '<div class="slips"><h3>Where you slip most</h3><ul>' + list.slice(0, 3).map(function (n) {
      return '<li><span>' + n + '</span><b>' + tally[n] + '×</b></li>';
    }).join('') + '</ul></div>';
  }

  function clubCard() {
    var tot = { teach: agg('teach'), casino: agg('casino') }, list = GAMES.map(function (g) { return readiness(g.id); });
    var ready = list.filter(function (r) { return r.ready; }).length;
    return '<div class="club-card" id="clubCard" role="button" tabindex="0" aria-label="Players club: open your full stats"><div class="club-top"><span class="club-name">Players club</span><span class="club-bank">' + money(C.wallet.balance + C.wallet.atTable) + '</span></div>' +
      '<div class="club-q"><b>Ready for a real casino?</b><span>' + ready + ' of ' + GAMES.length + ' tables cleared</span></div>' + readyGrid(list) +
      '<div class="club-foot"><span>Coach off <b>' + money(tot.casino.net, { plus: true }) + '</b></span><span>' + (tot.teach.rounds + tot.casino.rounds) + ' rounds</span><span class="btn primary small">Full stats</span></div></div>';
  }
  // A table is "casino ready" after 100 coach-off hands played well. Winning more than half your hands
  // isn't the bar: in house games even perfect play loses a little more often than it wins, so the
  // test is whether you play the way that loses the least. Win rate is shown next to what perfect play gets.
  var NEED = 100;
  var READY = {
    blackjack: { unit: 'decisions', acc: 0.95, par: 0.464, parText: 'Perfect play wins about 46% of hands that don\'t push.', skill: 'decisions right' },
    holdem: { unit: 'decisions', acc: 0.85, skill: 'calls and folds right' },
    threecard: { unit: 'hands', acc: 0.95, skill: 'play or fold right' },
    videopoker: { unit: 'hands', acc: 0.95, skill: 'holds right' },
    craps: { unit: 'rolls', edge: 0.015, par: 0.493, parText: 'The pass line wins 49.3% of the time.', skill: 'edge on your bets' },
    roulette: { unit: 'spins', edge: 0.053, par: 0.474, parText: 'Red or black wins 47.4% on a double-zero wheel.', skill: 'edge on your bets' },
    baccarat: { unit: 'hands', edge: 0.0125, par: 0.507, parText: 'Banker wins 50.7% of hands that don\'t tie.', skill: 'edge on your bets' },
  };
  function readiness(game) {
    var b = (C.stats().games[game] || {}).casino || {}, R = READY[game], n = b.rounds || 0;
    var decided = (b.wins || 0) + (b.losses || 0), won = decided ? b.wins / decided : null;
    var skillOk, skillVal, skillTxt;
    if (R.acc) {
      var rec = b.recent && b.recent.length ? b.recent.reduce(function (x, y) { return x + y; }, 0) / b.recent.length : null;
      skillOk = rec !== null && rec >= R.acc; skillVal = rec;
      skillTxt = rec === null ? 'No decisions yet' : Math.round(rec * 100) + '% ' + R.skill + ' (need ' + Math.round(R.acc * 100) + '%)';
    } else {
      var e = b.wagered ? b.edgeMoney / b.wagered : null;
      skillOk = e !== null && e <= R.edge; skillVal = e;
      skillTxt = e === null ? 'No bets yet' : (e * 100).toFixed(2) + '% ' + R.skill + ' (need ' + (R.edge * 100).toFixed(1) + '% or less)';
    }
    // Recent play: the last 100 decisions (or, for bet-choice games, the last 100 rounds' bets).
    // Coach-off play counts first, since that's what the casino-ready test uses; otherwise coach-on.
    var last = null, modes = [['casino', ''], ['teach', 'coach on']];
    for (var mi = 0; mi < modes.length && !last; mi++) {
      var mb = (C.stats().games[game] || {})[modes[mi][0]] || {};
      var arr = R.acc ? mb.recent : (mb.recentEdge || []).map(function (x) { return x <= R.edge + 1e-9 ? 1 : 0; });
      if (arr && arr.length) { var good = arr.reduce(function (x, y) { return x + y; }, 0); last = { pct: good / arr.length, miss: arr.length - good, n: arr.length, mode: modes[mi][1] }; }
    }
    var isReady = n >= NEED && skillOk;
    var state = isReady ? 'ready' : n === 0 ? 'new' : n < NEED ? 'play' : 'work';
    var status = isReady ? 'Casino ready' : n === 0 ? 'Not started' : n < NEED ? (NEED - n) + ' more hands' : 'Keep practicing';
    return { game: game, name: { holdem: 'Hold\'em', threecard: 'Three Card', videopoker: 'Video Poker' }[game] || GAMES.filter(function (g) { return g.id === game; })[0].name, n: n, won: won, decided: decided, ready: isReady, state: state, status: status, last: last, unit: R.unit, kind: R.acc ? 'decision' : 'bet', skillOk: skillOk, skillTxt: skillTxt, par: R.par, parText: R.parText };
  }
  function readyGrid(list, light) {
    return '<div class="ready-grid' + (light ? ' light' : '') + '">' + list.map(function (r) {
      return '<div class="rg-item rg-' + r.state + '"><div class="rg-top"><b>' + r.name + '</b><span class="rg-pill">' + r.status + '</span></div>' +
        (light ? '<div class="rg-won"><b>' + (r.won === null ? '–' : Math.round(r.won * 100) + '%') + '</b><span>hands won</span></div>' : lastHtml(r)) +
        '<div class="meter" title="' + Math.min(r.n, NEED) + ' of ' + NEED + ' hands with the coach off"><span style="width:' + Math.round(Math.min(1, r.n / NEED) * 100) + '%"></span></div>' +
        '<small>' + Math.min(r.n, NEED) + ' of ' + NEED + ' hands, coach off</small>' +
        (light ? '<small class="rg-skill ' + (r.skillOk ? 'ok' : '') + '">' + r.skillTxt + '</small>' + (r.parText ? '<small>' + r.parText + '</small>' : '') : '') + '</div>';
    }).join('') + '</div>';
  }
  function lastHtml(r) {
    var L = r.last, bets = r.kind === 'bet';
    if (!L) return '<div class="rg-won"><b>–</b><span>' + (bets ? 'No bets yet' : 'No decisions yet') + '</span></div>';
    var unit = L.n === 1 ? r.unit.replace(/s$/, '') : r.unit;
    var miss = L.miss ? '<span class="rg-miss">' + L.miss + (bets ? ' costly bet' : ' mistake') + (L.miss > 1 ? 's' : '') + '</span>' : '<span class="rg-miss ok">No ' + (bets ? 'costly bets' : 'mistakes') + '</span>';
    return '<div class="rg-won"><b>' + Math.round(L.pct * 100) + '%</b><span>' + (bets ? 'good bets' : 'right') + '</span></div>' +
      '<small class="rg-last">Last ' + (L.n === 1 ? '' : L.n + ' ') + unit + (L.mode ? ', ' + L.mode : '') + '</small>' + miss;
  }
  function readinessStrip() { return readyGrid(GAMES.map(function (g) { return readiness(g.id); }), true); }

  // ---------- stats ----------
  var statsTab = 'all';
  function statsHtml(pageMode) {
    var s = C.stats(), tabs = [['all', 'Overview']].concat(GAMES.map(function (g) { return [g.id, g.name]; })).concat(root.Counting ? [['count', 'Counting trainer']] : []).concat([['fair', 'Fairness check']]);
    var h = (pageMode ? '' : '<h2>Your stats</h2>') + '<div class="tabs" role="tablist">' + tabs.map(function (t) { return '<button class="tab' + (t[0] === statsTab ? ' on' : '') + '" data-tab="' + t[0] + '">' + t[1] + '</button>'; }).join('') + '</div>';
    if (statsTab === 'fair') return h + fairnessHtml();
    if (statsTab === 'count') return h + Counting.statsHtml();
    if (statsTab === 'all') {
      var tot = { teach: agg('teach'), casino: agg('casino') };
      if (!pageMode) h += '<div class="stat-grid">' + tile('Bankroll', money(C.wallet.balance + C.wallet.atTable)) + tile('Coach on net', money(tot.teach.net, { plus: true })) + tile('Coach off net', money(tot.casino.net, { plus: true })) + tile('Bankroll resets', String(s.resets || 0)) + '</div>';
      h += netByGame() + costTable();
      h += '<h3>Bankroll over time</h3>' + chart(s.log);
      if (pageMode) h += slipsHtml();
      h += '<h3>Ready for the casino?</h3>' + (pageMode ? readyGrid(GAMES.map(function (x) { return readiness(x.id); })) : readinessStrip()) +
        '<p class="legend">Readiness counts only play with the coach off, where you get no hints. A table turns green after 100 hands played well: the right decisions in blackjack, Hold\'em, Three Card Poker and video poker, and low-edge bets in craps, roulette and baccarat. Winning more than half your hands isn\'t the test, because in house games even perfect play usually wins a bit less than half. Hands won counts hands that didn\'t push.</p>';
    } else {
      var g = GAMES.filter(function (x) { return x.id === statsTab; })[0];
      if (pageMode) h += gameSummary(statsTab, g);
      h += '<table class="stat-table"><thead><tr><th></th><th>Coach on</th><th>Coach off</th></tr></thead><tbody>' + rows(statsTab, g).join('') + '</tbody></table>';
      var gl = s.log.filter(function (p) { return p.g === statsTab; });
      if (gl.length > 1) h += '<h3>Results in this game, round by round</h3>' + chart(cumulative(gl), true);
    }
    h += '<p><button class="link danger" id="btnResetStats">Reset all stats</button></p>';
    return h;
  }
  // ---------- fairness check ----------
  // Observed counts next to the exact probability, with the range 95% of honest sessions land in.
  function fairRow(label, k, n, p) {
    if (!n) return '<tr><td>' + label + '</td><td>' + (p * 100).toFixed(2) + '%</td><td class="muted" colspan="2">No data yet</td></tr>';
    var obs = k / n, sd = Math.sqrt(p * (1 - p) / n), lo = Math.max(0, p - 1.96 * sd), hi = Math.min(1, p + 1.96 * sd);
    var ok = obs >= lo && obs <= hi, few = n * Math.min(p, 1 - p) < 5;
    return '<tr><td>' + label + '</td><td>' + (p * 100).toFixed(2) + '%</td><td><b>' + (obs * 100).toFixed(2) + '%</b> <small class="muted">' + k + ' of ' + n + '</small></td>' +
      '<td class="' + (few ? 'muted' : ok ? 'up' : 'warn') + '">' + (few ? 'Too few yet' : ok ? 'In range' : 'Outside range') + '<small class="muted"> ' + (lo * 100).toFixed(1) + '–' + (hi * 100).toFixed(1) + '%</small></td></tr>';
  }
  function fairnessHtml() {
    var f = C.fairness(), bj = f.blackjack || {}, rl = f.roulette || {}, cr = f.craps || {}, he = f.holdem || {};
    var nat = 2 * (24 / 312) * (96 / 311);
    var head = '<table class="stat-table fair"><thead><tr><th>What happened</th><th>Math says</th><th>You saw</th><th>Range</th></tr></thead><tbody>';
    var h = '<p>Every card, spin and roll here comes from your browser\'s cryptographic random number generator, the kind used for encryption keys. Nothing is weighted, nothing reacts to your bets, and every outcome a real table can produce can happen here, including blackjacks, zeros and the hard way.</p>' +
      '<p>This tab counts what has actually happened to you and compares it with the exact math. Over a long session, about 19 rows in 20 should read <b>In range</b>. The occasional miss is what real randomness looks like.</p>';
    h += '<h3>Blackjack</h3>' + head +
      fairRow('You were dealt blackjack', bj.natural || 0, bj.hands || 0, nat) +
      fairRow('Dealer had blackjack', bj.dealerBJ || 0, bj.hands || 0, nat) +
      fairRow('Dealer showed an Ace', bj.upAce || 0, bj.hands || 0, 1 / 13) +
      fairRow('Dealer showed a 10, J, Q or K', bj.upTen || 0, bj.hands || 0, 4 / 13) + '</tbody></table>';
    var wheels = [[38, 'Double zero'], [37, 'Single zero'], [39, 'Triple zero']].filter(function (w) { return rl['spins' + w[0]]; });
    h += '<h3>Roulette</h3>' + (wheels.length ? '' : '<p class="muted">No spins yet.</p>');
    wheels.forEach(function (w) {
      var n = rl['spins' + w[0]];
      h += head.replace('What happened', w[1] + ' wheel') + fairRow('Red', rl['red' + w[0]] || 0, n, 18 / w[0]) + fairRow('Black', rl['black' + w[0]] || 0, n, 18 / w[0]) + fairRow('Green (zeros)', rl['green' + w[0]] || 0, n, (w[0] - 36) / w[0]) + '</tbody></table>';
    });
    var ways = { 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 7: 6, 8: 5, 9: 4, 10: 3, 11: 2, 12: 1 };
    h += '<h3>Craps</h3>' + head.replace('What happened', 'Dice total');
    for (var t = 2; t <= 12; t++) h += fairRow('Rolled ' + t, cr['t' + t] || 0, cr.rolls || 0, ways[t] / 36);
    h += '</tbody></table>';
    h += '<h3>Texas Hold\'em</h3>' + head.replace('What happened', 'Your two cards') +
      fairRow('A pocket pair', he.pair || 0, he.hands || 0, 1 / 17) +
      fairRow('Suited, not a pair', he.suited || 0, he.hands || 0, 4 / 17) + '</tbody></table>';
    var tc = f.threecard || {}, bc = f.baccarat || {};
    h += '<h3>Three Card Poker</h3>' + head.replace('What happened', 'Three-card hands') +
      fairRow('You had a pair or better', tc.pairUp || 0, tc.hands || 0, 5660 / 22100) +
      fairRow('Dealer qualified (queen-high or better)', tc.dealerQual || 0, tc.hands || 0, window.ThreeCard ? ThreeCard.DEALER_QUAL : 0.6959) + '</tbody></table>';
    h += '<h3>Baccarat</h3>' + head.replace('What happened', 'Hand result') +
      fairRow('Banker won', bc.banker || 0, bc.hands || 0, 0.458597) +
      fairRow('Player won', bc.player || 0, bc.hands || 0, 0.446247) +
      fairRow('Tie', bc.tie || 0, bc.hands || 0, 0.095156) + '</tbody></table>';
    var vp = f.videopoker || {};
    h += '<h3>Video poker</h3>' + head.replace('What happened', 'First five cards') +
      fairRow('Dealt a paying hand (jacks or better)', vp.dealtPay || 0, vp.hands || 0, window.VideoPoker ? VideoPoker.DEALT_PAY : 0.206275) + '</tbody></table>';
    h += '<p class="legend">The range is a 95% interval: the band 19 of 20 honest sessions of this length fall inside. Rows marked "Too few yet" need more hands before the comparison means much.</p>' +
      '<p><button class="link danger" id="btnResetFair">Reset fairness counts</button></p>';
    return h;
  }

  function agg(mode) {
    var out = { net: 0, rounds: 0 }; var g = C.stats().games;
    Object.keys(g).forEach(function (k) { if (g[k][mode]) { out.net += g[k][mode].net; out.rounds += g[k][mode].rounds; } });
    return out;
  }
  // ---------- what your play costs ----------
  // Expected cost = house edge on the bets you chose + what wrong decisions gave up. Luck is everything else.
  var PER_HOUR = { blackjack: 70, craps: 100, roulette: 40, holdem: 30, threecard: 60, baccarat: 70, videopoker: 600 };
  var UNIT = { blackjack: 'hands', craps: 'rolls', roulette: 'spins', holdem: 'hands', threecard: 'hands', baccarat: 'hands', videopoker: 'hands' };
  var BEST = { blackjack: null, craps: [0.0141, 'the Pass line (lower still with odds)'], roulette: [0.027, 'any bet on a single-zero wheel'], holdem: null, threecard: [0.0337, 'the ante alone'], baccarat: [0.0106, 'Banker'], videopoker: [0.0046, 'a 9/6 machine with 5 coins'] };
  function cost(game, x) { // x = { rounds, wagered, edgeMoney, mistakeCost }
    var w = x.wagered || 0; if (!w) return null;
    var edge = (x.edgeMoney || 0) / w, mis = (x.mistakeCost || 0) / w, best = BEST[game];
    var choice = best ? Math.max(0, edge - best[0]) : 0;
    var avg = w / Math.max(1, x.rounds), hr = PER_HOUR[game];
    return { edge: edge, mis: mis, total: edge + mis, choice: choice, best: best, avg: avg, perHour: (edge + mis) * avg * hr, bestHour: (best ? Math.min(edge, best[0]) : edge) * avg * hr, hr: hr };
  }
  function pctTxt(x) { return (x * 100).toFixed(2) + '%'; }
  function costBar(c) {
    var max = Math.max(c.total, 0.0001), e = c.edge / max * 100, m = c.mis / max * 100;
    return '<div class="cost-bar" aria-hidden="true"><span class="cb-edge" style="width:' + e + '%"></span><span class="cb-mis" style="width:' + m + '%"></span></div>' +
      '<div class="cost-key"><span><i class="cb-edge"></i>House edge ' + pctTxt(c.edge) + '</span>' + (c.mis ? '<span><i class="cb-mis"></i>Mistakes ' + pctTxt(c.mis) + '</span>' : '') + '<span><b>Total ' + pctTxt(c.total) + '</b> of what you bet</span></div>';
  }
  function gameName(id) { return GAMES.filter(function (g) { return g.id === id; })[0].name; }
  function sessionHtml(s) {
    var c = cost(s.game, s), mins = Math.max(1, Math.round((Date.now() - s.start) / 60000));
    var h = '<h2>' + gameName(s.game) + ' session</h2><div class="stat-grid light">' +
      tile(UNIT[s.game][0].toUpperCase() + UNIT[s.game].slice(1), String(s.rounds)) +
      tile('Net', '<span class="' + (s.net > 0 ? 'up' : s.net < 0 ? 'down' : '') + '">' + money(C.round2(s.net), { plus: true }) + '</span>') +
      tile('Total bet', money(C.round2(s.wagered))) +
      (s.decisions ? tile('Decisions right', s.correct + ' of ' + s.decisions) : tile('Time', mins + ' min')) + '</div>';
    if (!c) return h;
    var expected = s.edgeMoney + s.mistakeCost, luck = s.net + expected;
    h += '<h3>What this session cost</h3>' + costBar(c) +
      '<p>The house edge on your bets takes ' + pctTxt(c.edge) + ' of everything you bet' + (s.mistakes ? ', and your ' + s.mistakes + ' mistake' + (s.mistakes > 1 ? 's' : '') + ' gave up another ' + pctTxt(c.mis) : '') + '. On ' + money(C.round2(s.wagered)) + ' in bets, that\'s an expected cost of ' + money(C.round2(expected)) + '. ' +
      'You ' + (s.net >= 0 ? 'finished ' + money(C.round2(s.net), { plus: true }) : 'lost ' + money(C.round2(-s.net))) + ', so luck ran ' + (luck >= 0 ? money(C.round2(luck)) + ' in your favor' : money(C.round2(-luck)) + ' against you') + '. Luck evens out over time. The percentage doesn\'t.</p>';
    if (c.choice > 0.0005) h += '<p class="hint">The best bet here is ' + c.best[1] + ' at ' + pctTxt(c.best[0]) + '. Your bets averaged ' + pctTxt(c.edge) + ', so bet choice alone cost an extra ' + pctTxt(c.choice) + '.</p>';
    h += '<div class="real-cost"><span>At a real table</span><b>about ' + money(Math.round(c.perHour)) + ' an hour</b><small>betting your average ' + money(Math.round(c.avg)) + ' at about ' + c.hr + ' ' + UNIT[s.game] + ' an hour' + (c.perHour - c.bestHour >= 1 ? '. Perfect play would cost about ' + money(Math.round(c.bestHour)) + '.' : '.') + '</small></div>';
    return h;
  }
  function costTable() {
    var all = C.stats().games, list = GAMES.map(function (g) {
      var t = (all[g.id] || {}).teach || {}, k = (all[g.id] || {}).casino || {};
      var x = { rounds: (t.rounds || 0) + (k.rounds || 0), wagered: (t.wagered || 0) + (k.wagered || 0), edgeMoney: (t.edgeMoney || 0) + (k.edgeMoney || 0), mistakeCost: (t.mistakeCost || 0) + (k.mistakeCost || 0) };
      return { g: g, c: cost(g.id, x) };
    }).filter(function (x) { return x.c; });
    if (!list.length) return '';
    return '<h3>What your play costs</h3><table class="stat-table"><thead><tr><th>Game</th><th>House edge</th><th>Mistakes</th><th>Total</th><th>Real table, per hour</th></tr></thead><tbody>' +
      list.map(function (x) { return '<tr><td>' + x.g.name + '</td><td>' + pctTxt(x.c.edge) + '</td><td>' + (x.c.mis ? pctTxt(x.c.mis) : '–') + '</td><td><b>' + pctTxt(x.c.total) + '</b></td><td>' + money(Math.round(x.c.perHour)) + '<small class="muted"> at ' + money(Math.round(x.c.avg)) + '</small></td></tr>'; }).join('') +
      '</tbody></table><p class="legend">The share of every bet you\'re expected to give up: the house edge on the bets you picked, plus what decisions the math disagrees with cost on average. Per hour uses your average bet and a typical real-table pace. Unlike your net, these numbers don\'t depend on luck.</p>';
  }
  C.onSessionEnd(function (s) { if (!$('modal').open) C.openModal(sessionHtml(s)); });

  // One row per game: rounds, net with the coach on and off, and net as a share of what was bet, with a bar on a shared zero line.
  function netByGame() {
    var all = C.stats().games, list = GAMES.map(function (g) {
      var t = (all[g.id] || {}).teach || {}, k = (all[g.id] || {}).casino || {};
      var rounds = (t.rounds || 0) + (k.rounds || 0), net = C.round2((t.net || 0) + (k.net || 0)), wag = (t.wagered || 0) + (k.wagered || 0);
      return { g: g, rounds: rounds, net: net, on: t.net || 0, off: k.net || 0, ret: wag ? net / wag : null };
    }).filter(function (x) { return x.rounds; });
    if (!list.length) return '<h3>Net by game</h3><p class="legend">Play a few rounds and each game you try shows up here with what you\'ve won or lost.</p>';
    var max = Math.max.apply(null, list.map(function (x) { return Math.abs(x.ret || 0); })) || 1;
    var cls = function (v) { return v > 0 ? 'up' : v < 0 ? 'down' : ''; };
    var sorted = list.slice().sort(function (a, b) { return b.net - a.net; });
    var note = list.length > 1 ? '<p class="legend">Best so far: <b>' + sorted[0].g.name + '</b> (' + money(sorted[0].net, { plus: true }) + '). ' +
      (sorted[sorted.length - 1].net < 0 ? 'Toughest: <b>' + sorted[sorted.length - 1].g.name + '</b> (' + money(sorted[sorted.length - 1].net, { plus: true }) + '). ' : '') +
      'Return is net as a share of everything you bet in that game, so games with different bet sizes compare fairly. Over many rounds it drifts toward minus the house edge.</p>' : '';
    return '<h3>Net by game</h3><table class="stat-table net-game"><thead><tr><th>Game</th><th>Rounds</th><th>Coach on</th><th>Coach off</th><th>Total</th><th class="ng-barh">Return</th></tr></thead><tbody>' +
      list.map(function (x) {
        var w = Math.round(Math.abs(x.ret || 0) / max * 50);
        var bar = '<span class="ng-bar"><span class="ng-fill ' + cls(x.net) + '" style="' + ((x.ret || 0) >= 0 ? 'left:50%' : 'right:50%') + ';width:' + w + '%"></span></span>';
        return '<tr><td>' + x.g.name + '</td><td>' + x.rounds + '</td><td class="' + cls(x.on) + '">' + money(x.on, { plus: true }) + '</td><td class="' + cls(x.off) + '">' + money(x.off, { plus: true }) + '</td>' +
          '<td><b class="' + cls(x.net) + '">' + money(x.net, { plus: true }) + '</b></td><td class="ng-ret">' + bar + '<span class="' + cls(x.ret || 0) + '">' + (x.ret === null ? '–' : (x.ret > 0 ? '+' : x.ret < 0 ? '−' : '') + Math.abs(x.ret * 100).toFixed(1) + '%') + '</span></td></tr>';
      }).join('') + '</tbody></table>' + note;
  }
  function tile(label, val) { return '<div class="stat-tile"><span>' + label + '</span><b>' + val + '</b></div>'; }
  function rows(id, g) {
    var t = (C.stats().games[id] || {}).teach || {}, k = (C.stats().games[id] || {}).casino || {};
    function r(label, f) { return '<tr><td>' + label + '</td><td>' + f(t) + '</td><td>' + f(k) + '</td></tr>'; }
    var n = function (b, x) { return b[x] || 0; };
    var out = [
      r(id === 'holdem' ? 'Hands played' : id === 'craps' ? 'Rolls with action' : id === 'roulette' ? 'Spins' : 'Hands', function (b) { return n(b, 'rounds'); }),
      r('Won / lost / even', function (b) { return n(b, 'wins') + ' / ' + n(b, 'losses') + ' / ' + n(b, 'pushes'); }),
      r('Net result', function (b) { return '<b class="' + (n(b, 'net') > 0 ? 'up' : n(b, 'net') < 0 ? 'down' : '') + '">' + money(n(b, 'net'), { plus: true }) + '</b>'; }),
      r('Total bet', function (b) { return money(n(b, 'wagered')); }),
      r('Biggest bet', function (b) { return money(n(b, 'biggestBet')); }),
      r('Biggest win', function (b) { return money(n(b, 'biggestWin')); }),
      r('Biggest loss', function (b) { return money(n(b, 'biggestLoss')); }),
    ];
    if (g.decisions) {
      out.push(r(id === 'holdem' ? 'Call/fold decisions right' : 'Correct decisions', function (b) { return b.decisions ? b.correct + ' of ' + b.decisions + ' (' + Math.round(100 * b.correct / b.decisions) + '%)' : '–'; }));
      out.push(r('Last 100 decisions', function (b) { return b.recent && b.recent.length ? Math.round(100 * b.recent.reduce(function (a, x) { return a + x; }, 0) / b.recent.length) + '%' : '–'; }));
    }
    if (id === 'roulette' || id === 'craps' || id === 'threecard' || id === 'baccarat' || id === 'videopoker') out.push(r('Average house edge on your bets', function (b) { return b.wagered ? (100 * b.edgeMoney / b.wagered).toFixed(2) + '%' : '–'; }));
    if (g.decisions) out.push(r('Cost of mistakes', function (b) { return b.mistakeCost ? money(b.mistakeCost) + (b.wagered ? ' <small class="muted">' + pctTxt(b.mistakeCost / b.wagered) + '</small>' : '') : '–'; }));
    if (id === 'holdem') out.push(r('Rake paid to the casino', function (b) { return money(b.rake || 0); }));
    return out;
  }
  function cumulative(log) { var c = 0; return log.map(function (p) { c += p.n; return { t: p.t, b: c, m: p.m }; }); }

  // Single-series line chart with a hover crosshair and tooltip.
  // Drawn at the size of the box it lands in (first at a guess, then redrawn once it's measured), so the
  // line and labels are never stretched: a wide panel gets a wide, taller chart instead of a flattened one.
  function chart(points, isNet, width) {
    if (!points || points.length < 2) return '<p class="legend">Play a few rounds to see your history here.</p>';
    var W = Math.max(280, Math.round(width || 640)), H = W >= 700 ? 280 : W >= 480 ? 240 : 200;
    var pts = points.slice(-300), padL = 52, padR = 12, padT = 12, padB = 24;
    var vals = pts.map(function (p) { return p.b; });
    var lo = Math.min.apply(null, vals.concat(isNet ? [0] : [])), hi = Math.max.apply(null, vals.concat(isNet ? [0] : []));
    if (hi === lo) { hi += 1; lo -= 1; }
    var span = hi - lo; lo -= span * 0.08; hi += span * 0.08;
    var x = function (i) { return padL + i / (pts.length - 1) * (W - padL - padR); };
    var y = function (v) { return padT + (hi - v) / (hi - lo) * (H - padT - padB); };
    var d = pts.map(function (p, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(p.b).toFixed(1); }).join(' ');
    var ticks = [lo + (hi - lo) * 0.1, (lo + hi) / 2, hi - (hi - lo) * 0.1];
    var grid = ticks.map(function (t) { return '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(t) + '" y2="' + y(t) + '" class="ch-grid"/><text x="' + (padL - 6) + '" y="' + (y(t) + 4) + '" class="ch-axis" text-anchor="end">' + money(Math.round(t)) + '</text>'; }).join('');
    var base = isNet ? '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(0) + '" y2="' + y(0) + '" class="ch-zero"/>' : '<line x1="' + padL + '" x2="' + (W - padR) + '" y1="' + y(C.START_BANKROLL) + '" y2="' + y(C.START_BANKROLL) + '" class="ch-zero"/>';
    var id = 'ch' + Math.floor(Math.random() * 1e6);
    setTimeout(function () { wireChart(id, pts, x, y, isNet, W, H, points); }, 0);
    return '<div class="chart-box" id="' + id + '"><svg viewBox="0 0 ' + W + ' ' + H + '" style="height:auto;aspect-ratio:' + W + '/' + H + '" role="img" aria-label="' + (isNet ? 'Running net result' : 'Bankroll') + ' over the last ' + pts.length + ' rounds">' + grid + base +
      '<path d="' + d + '" class="ch-line"/><line class="ch-cross" y1="' + padT + '" y2="' + (H - padB) + '" x1="-10" x2="-10"/><circle class="ch-dot" r="4" cx="-10" cy="-10"/>' +
      '<text x="' + padL + '" y="' + (H - 6) + '" class="ch-axis">' + pts.length + ' rounds ago</text><text x="' + (W - padR) + '" y="' + (H - 6) + '" class="ch-axis" text-anchor="end">Now</text></svg><div class="ch-tip" hidden></div>' +
      '<p class="legend">' + (isNet ? 'Running total for this game. The dashed line is break-even.' : 'Dashed line: your $1,000 starting bankroll.') + '</p></div>';
  }
  function wireChart(id, pts, x, y, isNet, W, H, points) {
    var box = document.getElementById(id); if (!box) return;
    var cw = box.clientWidth - (parseFloat(getComputedStyle(box).paddingLeft) || 0) - (parseFloat(getComputedStyle(box).paddingRight) || 0);
    if (cw > 0 && Math.abs(cw - W) > 6) { box.outerHTML = chart(points, isNet, cw); return; }
    var svg = box.querySelector('svg'), tip = box.querySelector('.ch-tip'), cross = box.querySelector('.ch-cross'), dot = box.querySelector('.ch-dot');
    function move(e) {
      var r = svg.getBoundingClientRect(), cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left, vbx = cx / r.width * W;
      var i = Math.round((vbx - 52) / (W - 64) * (pts.length - 1)); i = Math.max(0, Math.min(pts.length - 1, i));
      var p = pts[i];
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); dot.setAttribute('cx', x(i)); dot.setAttribute('cy', y(p.b));
      tip.hidden = false; tip.style.left = (x(i) / W * r.width) + 'px'; tip.style.top = (y(p.b) / H * r.height) + 'px';
      tip.innerHTML = '<b>' + money(p.b, isNet ? { plus: true } : null) + '</b><span>' + new Date(p.t).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + (p.m ? ' · ' + (p.m === 'teach' ? 'Coach on' : 'Coach off') : '') + '</span>';
    }
    svg.addEventListener('mousemove', move); svg.addEventListener('touchmove', move, { passive: true });
    svg.addEventListener('mouseleave', function () { tip.hidden = true; cross.setAttribute('x1', -10); cross.setAttribute('x2', -10); dot.setAttribute('cx', -10); });
  }
  // ---------- the stats screen ----------
  // Its own screen (#stats) in the red velvet of the players lounge. Leaving a table for it and coming
  // straight back keeps the table's session going (see the router in core.js).
  var statsFrom = null;
  var GUIDE = { blackjack: 'blackjack-basic-strategy', craps: 'craps-strategy-best-bets', roulette: 'roulette-odds-and-strategy', holdem: 'texas-holdem-strategy-for-beginners', threecard: 'three-card-poker-strategy', baccarat: 'baccarat-strategy', videopoker: 'how-to-play-video-poker' };
  function gameSummary(id, g) {
    var t = (C.stats().games[id] || {}).teach || {}, k = (C.stats().games[id] || {}).casino || {}, r = readiness(id);
    var net = C.round2((t.net || 0) + (k.net || 0)), dec = (t.decisions || 0) + (k.decisions || 0), right = (t.correct || 0) + (k.correct || 0);
    var cls = net > 0 ? 'up' : net < 0 ? 'down' : '';
    return '<div class="st-tiles">' +
      stTile('Rounds', String((t.rounds || 0) + (k.rounds || 0))) +
      stTile('Net', '<span class="' + cls + '">' + money(net, { plus: true }) + '</span>') +
      (g.decisions ? stTile('Decisions right', dec ? Math.round(100 * right / dec) + '%' : '–', dec ? right + ' of ' + dec : '') : stTile('Edge on your bets', r.skillTxt.replace(/ \(need.*$/, '').replace(/ edge on your bets$/, ''))) +
      stTile('Casino ready', r.status, Math.min(r.n, NEED) + ' of ' + NEED + ' coach-off ' + r.unit) + '</div>' +
      '<p class="st-links"><a class="btn primary small" href="#' + id + '">Play ' + g.name + '</a> <a class="link" href="playbook/' + GUIDE[id] + '.html">Read the ' + g.name + ' guide</a></p>';
  }
  function stTile(label, val, sub) { return '<div class="st-tile"><span>' + label + '</span><b>' + val + '</b>' + (sub ? '<small>' + sub + '</small>' : '') + '</div>'; }
  function statsPage() {
    var s = C.stats(), tot = { teach: agg('teach'), casino: agg('casino') }, list = GAMES.map(function (g) { return readiness(g.id); });
    var ready = list.filter(function (r) { return r.ready; }).length, cls = function (v) { return v > 0 ? 'up' : v < 0 ? 'down' : ''; };
    var back = statsFrom && statsFrom !== 'lobby' && statsFrom !== 'stats' ? '<a class="btn small st-back" href="#' + statsFrom + '">Back to ' + (statsFrom === 'count' ? 'the trainer' : statsFrom === 'practice' ? 'practice' : statsFrom === 'daily' ? 'Deck Dash' : GAMES.some(function (g) { return g.id === statsFrom; }) ? gameName(statsFrom) : 'where you were') + '</a>' : '<a class="btn small st-back" href="#lobby">Back to the floor</a>';
    return '<header class="st-head"><div><span class="st-kicker">Players club</span><h1>Your stats</h1></div>' +
      '<div class="st-bank"><span>Bankroll</span><b>' + money(C.wallet.balance + C.wallet.atTable) + '</b>' + back + '</div></header>' +
      '<div class="st-tiles">' +
        stTile('Coach on net', '<span class="' + cls(tot.teach.net) + '">' + money(C.round2(tot.teach.net), { plus: true }) + '</span>', tot.teach.rounds + ' rounds') +
        stTile('Coach off net', '<span class="' + cls(tot.casino.net) + '">' + money(C.round2(tot.casino.net), { plus: true }) + '</span>', tot.casino.rounds + ' rounds') +
        stTile('Tables casino ready', ready + ' of ' + GAMES.length, 'Coach-off play only') +
        stTile('Mistakes turned into lessons', String(C.learnedCount()), C.openMistakes().length + ' left to replay') +
        stTile('Bankroll resets', String(s.resets || 0)) + '</div>' +
      '<div class="st-panel">' + statsHtml(true) + '</div>';
  }
  // Mid-round a table can't be left, so the stats open over it in a dialog instead.
  var statsInModal = false;
  function renderStatsPage() {
    if (statsInModal) { if ($('modal').open) { $('modalBody').innerHTML = statsHtml(); bindStats($('modalBody')); } return; }
    var el = $('stRoom'); if (!el) return; el.innerHTML = statsPage(); bindStats(el);
  }
  function openStats(tab) {
    if (tab) statsTab = tab;
    var here = (location.hash || '#lobby').slice(1);
    if (here === 'stats') { statsInModal = false; renderStatsPage(); return; }
    if (!C.canLeaveNow()) { statsInModal = true; C.openModal(statsHtml()); bindStats($('modalBody')); return; }
    statsInModal = false; statsFrom = here;
    location.hash = '#stats';
  }
  function bindStats(el) {
    el = el || $('stRoom');
    el.querySelectorAll('[data-tab]').forEach(function (b) { b.onclick = function () { statsTab = b.dataset.tab; renderStatsPage(); }; });
    if (el.querySelector('#btnResetFair')) el.querySelector('#btnResetFair').onclick = function () { C.resetFair(); renderStatsPage(); };
    if (el.querySelector('#statsToTrainer')) el.querySelector('#statsToTrainer').onclick = function () { if (statsInModal) C.closeModal(); };
    if (!el.querySelector('#btnResetStats')) return;
    el.querySelector('#btnResetStats').onclick = function () {
      if (!confirm('Erase all of your stats? This can\'t be undone.')) return;
      C.resetStats(); renderStatsPage(); render();
    };
  }
  // Phones fire resize when the address bar slides in and out, so only a change in width redraws.
  var statsResize, statsW = window.innerWidth;
  window.addEventListener('resize', function () { clearTimeout(statsResize); statsResize = setTimeout(function () { if (window.innerWidth === statsW) return; statsW = window.innerWidth; if ((location.hash || '') === '#stats' && !statsInModal) renderStatsPage(); }, 200); });
  C.register('stats', { enter: function () { statsInModal = false; renderStatsPage(); }, leave: function () { statsFrom = null; } });

  // ---------- feedback ----------
  // Opens the player's own email app with the message filled in. Set FEEDBACK_EMAIL to the inbox you want.
  var FEEDBACK_EMAIL = 'feedback@edge-up.com';
  function openFeedback() {
    C.openModal('<h2>Send feedback</h2><p>Found a bug, want a game, or have an idea for the tables? It goes straight to the person who builds Edge Up. You can also email <a href="mailto:feedback@edge-up.com">feedback@edge-up.com</a> directly.</p>' +
      '<div class="settings" id="fbForm"><label>About <select name="topic"><option>An idea</option><option>Something looks off</option><option>A bug</option><option>The odds or a strategy</option><option>Something else</option></select></label>' +
      '<label class="fb-text">Your message<textarea name="msg" rows="5" placeholder="What would make Edge Up better?"></textarea></label></div>',
      '<button class="btn primary" id="fbSend">Send message</button>');
    $('fbSend').onclick = function () {
      var f = $('fbForm'), topic = f.querySelector('[name=topic]').value, msg = f.querySelector('[name=msg]').value.trim();
      var body = msg + '\n\n---\nScreen: ' + innerWidth + 'x' + innerHeight + '\nBrowser: ' + navigator.userAgent;
      location.href = 'mailto:' + FEEDBACK_EMAIL + '?subject=' + encodeURIComponent('Edge Up feedback: ' + topic) + '&body=' + encodeURIComponent(body);
      C.closeModal(); C.toast('Thanks. Your email app should open with the message ready to send.', 'good', 3000);
    };
  }

  // ---------- settings ----------
  function settingsHtml() {
    var p = C.prefs;
    return '<h2>Settings</h2><div class="settings" id="gSettings">' +
      '<label>Coach <select name="mode"><option value="teach"' + (p.mode === 'teach' ? ' selected' : '') + '>On: live odds and the best move</option><option value="casino"' + (p.mode === 'casino' ? ' selected' : '') + '>Off: no help, tracked separately</option></select></label>' +
      '<label class="toggle"><span><b>Flag wrong moves with the coach off</b><small>No hints before you act, but you\'ll be told right after a decision the math disagrees with. Leave off to play exactly like a real casino.</small></span><input type="checkbox" name="flagOff"' + (p.flagOff ? ' checked' : '') + '></label>' +
      '<label class="toggle"><span><b>Explain my mistakes</b><small>Open the full explanation automatically after a wrong move. When off, you get a short note with a Why button.</small></span><input type="checkbox" name="autoExplain"' + (p.autoExplain ? ' checked' : '') + '></label>' +
      '<label class="toggle"><span><b>Count practice at the blackjack table</b><small>The table keeps the real Hi-Lo count. Every few hands it asks for your running and true count, then shows your edge and the bet the count calls for.</small></span><input type="checkbox" name="countPractice"' + (p.countPractice ? ' checked' : '') + '></label>' +
      '<label>Betting unit for count practice <select name="countUnit">' + [5, 10, 25, 50].map(function (u) { return '<option value="' + u + '"' + ((+p.countUnit || 10) === u ? ' selected' : '') + '>' + money(u) + '</option>'; }).join('') + '</select></label>' +
      '<label>Animation speed <select name="speed">' + [[0.6, 'Slow'], [1, 'Normal'], [2, 'Fast']].map(function (o) { return '<option value="' + o[0] + '"' + (+p.speed === o[0] ? ' selected' : '') + '>' + o[1] + '</option>'; }).join('') + '</select></label>' +
      '<p class="hint">Table rules for each game are on that game\'s table.</p>' +
      '<h3>Your saved history</h3>' +
      '<p class="hint">No account needed. Your bankroll, stats and mistakes are saved in this browser and stay after you close the tab or restart. They don\'t sync to other devices, and clearing your browser\'s site data erases them. On an iPhone, add Edge Up to your home screen so Safari keeps them. A backup file lets you move your history to another device or browser.</p>' +
      '<p class="btn-line"><button class="btn small" id="gExport">Download backup</button><label class="btn small file-btn">Restore from backup<input type="file" id="gImport" accept="application/json,.json" hidden></label></p>' +
      '<p><button class="link danger" id="gResetBank">Reset bankroll to ' + money(C.START_BANKROLL) + '</button></p></div>';
  }
  function openSettings() {
    C.openModal(settingsHtml());
    var f = $('gSettings');
    f.querySelectorAll('select').forEach(function (s) { s.onchange = function () { C.setPref(s.name, s.name === 'speed' || s.name === 'countUnit' ? +s.value : s.value); }; });
    f.querySelector('[name=flagOff]').onchange = function (e) { C.setPref('flagOff', e.target.checked); };
    f.querySelector('[name=countPractice]').onchange = function (e) { C.setPref('countPractice', e.target.checked); };
    f.querySelector('[name=autoExplain]').onchange = function (e) { C.setPref('autoExplain', e.target.checked); };
    $('gExport').onclick = function () { C.exportData(); C.toast('Backup downloaded.', 'good', 2000); };
    $('gImport').onchange = function (e) {
      var file = e.target.files[0]; if (!file) return;
      if (!confirm('Replace your current bankroll, stats and mistakes with this backup?')) { e.target.value = ''; return; }
      C.importData(file).then(function () { location.reload(); }).catch(function (err) { C.toast(err.message || 'That backup couldn\'t be read.', 'bad', 3500); e.target.value = ''; });
    };
    $('gResetBank').onclick = function () { C.wallet.reset(); C.toast('Bankroll reset to ' + money(C.START_BANKROLL) + '.', '', 2000); render(); };
  }

  var HELP = '<h2>How Edge Up works</h2>' +
    '<p>Pick a table from the lobby. Your bankroll goes with you from table to table. If you run out, you can reset it, and your stats remember how often that happened.</p>' +
    '<h3>The coach</h3><p>With the <b>coach on</b>, you see live odds, the best move, and explanations when you slip up. Turn it <b>off</b> to play like a real casino and see how you\'d really do. Stats are kept separately for each, and readiness is based on coach-off play only.</p>' +
    '<h3>Where the numbers come from</h3><p>Every number is calculated, not copied. Blackjack odds come from an exact analysis of a 6-deck shoe. Roulette and craps odds are exact probabilities for the bets on the table. Hold\'em odds are simulated thousands of times per decision. Three Card Poker checks your hand against all 18,424 dealer hands it could face, baccarat uses the exact 8-deck results, and video poker scores all 32 ways to hold your hand against every possible draw.</p>' +
    '<h3>The house edge</h3><p>The house edge is the share of each bet the casino keeps over time. It\'s shown on every table and compared on the lobby. No strategy removes it, except in poker, where you play other people and the casino takes a rake.</p>' +
    '<h3>Feedback</h3><p>Ideas, bugs or a game you want to see? Email <a href="mailto:feedback@edge-up.com">feedback@edge-up.com</a>.</p>' +
    '<p class="legend">For learning and entertainment only. No real money. If gambling stops being fun, call 1-800-GAMBLER.</p><p class="legend">© ' + new Date().getFullYear() + ' Edge Up. All rights reserved. <a href="playbook/privacy.html">Privacy policy</a></p>';

  $('btnStats').onclick = function () { openStats(); };
  $('btnSettings').onclick = openSettings;
  $('btnHelp').onclick = function () { C.openModal(HELP); };
  C.onChange(function () { if (!$('view-lobby').hidden) render(); });
  if (!C.load('seenHelp', false)) { setTimeout(function () { C.openModal(HELP); }, 50); C.save('seenHelp', true); }

  root.Lobby = { render: render, openStats: openStats };
})(this);
