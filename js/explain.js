/* Plain-English explanations built from the engine's numbers, in percentages. */
(function (root) {
  'use strict';

  function pct(x) {
    if (x > 0 && x < 0.005) return '<1%';
    return Math.round(x * 100) + '%';
  }
  function upName(up) { return up === 1 ? 'Ace' : up === 10 ? '10' : String(up); }
  function handName(st) {
    if (st.pairRank && st.twoCards) return 'pair of ' + (st.pairRank === 1 ? 'Aces' : st.pairRank === 10 ? 'tens' : st.pairRank + 's');
    return (st.soft ? 'soft ' : 'hard ') + st.total;
  }
  function byId(a) { var o = {}; a.moves.forEach(function (m) { o[m.id] = m; }); return o; }
  var CLOSE = 0.02; // EV gap (2% of a bet) under which we call it a close call

  // Why the best move is best.
  function reason(ctx) {
    var st = ctx.st, up = ctx.up, e = ctx.engine, a = ctx.analysis, best = a.best, m = byId(a);
    var t = st.total, db = e.dealerOutcomes(up)[5], bust1 = e.bustChance(st.hard, st.ace);
    var weakUp = up >= 2 && up <= 6, U = upName(up), s = m.stand, h = m.hit;

    switch (best.id) {
      case 'stand':
        if ((!st.soft && t >= 17) || (st.soft && t >= 19)) return 'You already have ' + t + '. If you hit, ' + pct(bust1) + ' of cards would bust you, and most of the rest don\'t make your hand better.';
        if (weakUp) return 'The dealer shows a ' + U + ' and must keep hitting until 17. They bust ' + pct(db) + ' of the time. If you hit your ' + t + ', ' + pct(bust1) + ' of cards bust you. Let the dealer take that risk instead.';
        return 'Standing on ' + t + ' wins ' + pct(s.win) + ' of the time. Hitting would bust you ' + pct(bust1) + ' of the time without improving your chances enough.';
      case 'hit':
        if (!st.soft && t <= 11) return 'No card can bust ' + (t === 8 || t === 11 ? 'an ' : 'a ') + t + ', so taking a card can only help.';
        if (st.soft) return 'A soft ' + t + ' can\'t bust on the next card because the Ace just drops to 1. Standing would only win ' + pct(s.win) + ' of the time, so take the free card.';
        var cmp = h.lose < s.lose
          ? 'Hitting, you lose ' + pct(h.lose) + ' of the time; standing, you lose ' + pct(s.lose) + '.'
          : 'Hitting wins ' + pct(h.win) + ' of the time; standing wins only ' + pct(s.win) + '.';
        if (!weakUp) return 'The dealer\'s ' + U + ' is strong. They bust only ' + pct(db) + ' of the time, so a ' + t + ' rarely holds up. Hitting busts you ' + pct(bust1) + ' of the time, but it\'s still the better gamble. ' + cmp;
        return 'Only ' + pct(bust1) + ' of cards bust your ' + t + ', and the dealer\'s ' + U + ' busts just ' + pct(db) + ' of the time. ' + cmp;
      case 'double':
        if (best.win > best.lose) return 'With ' + (st.soft ? 'soft ' : '') + t + ' against a ' + U + ', taking one card wins ' + pct(best.win) + ' of the time and loses only ' + pct(best.lose) + '. You\'re the favorite, so put more money on the table.';
        return 'Doubling wins almost as often as hitting (' + pct(best.win) + ' vs. ' + pct(h.win) + '), and every win pays twice as much. With the dealer showing a weak ' + U + ' (busts ' + pct(db) + '), the bigger payout is worth it.';
      case 'split':
        var keep = (h && h.ev > s.ev) ? h : s;
        if (st.pairRank === 1) return 'Two Aces are only a soft 12. Split them and each Ace gets a fresh card. Each hand wins ' + pct(best.win) + ' of the time.';
        if (st.pairRank === 8) return 'Hard 16 is the worst hand in blackjack. Played as one hand you\'d lose ' + pct(keep.lose) + ' of the time. Split, each hand loses only ' + pct(best.lose) + '.';
        if (best.win > keep.win) return 'Each hand that starts with a ' + st.pairRank + ' wins ' + pct(best.win) + ' of the time, better than the ' + pct(keep.win) + ' you\'d get playing your ' + t + ' as one hand.';
        return 'The dealer\'s ' + U + ' busts ' + pct(db) + ' of the time. Splitting puts two bets on the table while the dealer is weak, and each hand starting with a ' + st.pairRank + ' is a decent start.';
      case 'surrender':
        var on = h && h.ev > s.ev ? h : s;
        return 'This is one of the worst spots in blackjack. If you keep playing (best is to ' + on.label.toLowerCase() + '), you lose ' + pct(on.lose) + ' of the time. Surrendering gets you half your bet back right away, which costs you less over many hands.';
    }
    return '';
  }

  // Splitting means a second bet, so the right comparison is money, not odds per hand:
  // two split hands together vs. the best way to play the pair as one hand.
  function splitMath(ctx) {
    var a = ctx.analysis, sp = null, keep = null;
    a.moves.forEach(function (m) { if (m.id === 'split') sp = m; else if (!keep || m.ev > keep.ev) keep = m; });
    if (!sp || !keep || sp.perHand === undefined) return '';
    function p(x) { var r = Math.round(Math.abs(x) * 100); return r < 1 ? 'less than 1%' : r + '%'; }
    function v(x) { return ((x >= 0 ? 'wins about ' : 'loses about ') + p(x)).replace('about less than', 'less than'); }
    function cap(x) { return x.charAt(0).toUpperCase() + x.slice(1); }
    var per = sp.perHand, two = sp.ev, t = ctx.st.total;
    var one = { stand: 'standing on your ', hit: 'hitting your ', double: 'doubling on your ', surrender: 'surrendering your ' }[keep.id] + t;
    if (a.best.id === 'split') {
      if (per < 0) return 'Each split hand still ' + v(per) + ' of its bet on average, so splitting puts more money on hands that lose. It\'s still right, because the two together lose about ' + p(two) + ' of your original bet, less than the ' + p(keep.ev) + ' you lose ' + one + '. When every option loses, pick the one that loses the least money, not the one with the best odds.';
      return 'Each split hand ' + v(per) + ' of its bet on average, about ' + p(two) + ' of your original bet for the two. ' + cap(one) + ' ' + v(keep.ev) + '. When a hand is ahead, a second bet on it is worth making.';
    }
    if (per < 0 && per > keep.ev) return 'Each split hand does better than ' + one + ' would: it loses about ' + p(per) + ' of its bet instead of ' + p(keep.ev) + '. But splitting means a second bet, and each hand still loses more often than it wins. Two hands losing ' + p(per) + ' each add up to about ' + p(two) + ' of your original bet, more than the ' + p(keep.ev) + ' you lose ' + one + '. Better odds per hand don\'t help when you have to bet twice on a losing hand.';
    if (per < 0) return 'Each split hand would lose about ' + p(per) + ' of its bet, worse than the ' + p(keep.ev) + ' you lose ' + one + ', and splitting doubles the money on it.';
    return 'Each split hand would ' + v(per).replace('wins', 'win') + ' of its bet, about ' + p(two) + ' of your original bet for the two. ' + cap(one) + ' ' + v(keep.ev) + ', which is more.';
  }

  function bustNote(ctx, move) {
    var st = ctx.st, t = st.total;
    switch (move.id) {
      case 'stand': return t < 17 ? 'A ' + t + ' only wins if the dealer busts, because the dealer always finishes on 17 or higher.' : '';
      case 'hit': return ctx.engine.bustChance(st.hard, st.ace) > 0 ? pct(ctx.engine.bustChance(st.hard, st.ace)) + ' of cards would bust you on the next hit.' : 'No card can bust you on this hit.';
      case 'double': return 'Doubling doubles your bet. You get exactly one more card, then stand.';
      case 'split': return 'Odds shown are for each of the two hands.' + (st.pairRank === 1 ? ' Split Aces get one card each.' : '');
      case 'surrender': return 'You give up the hand and get half your bet back.';
    }
    return '';
  }

  // Stacked win/push/lose bar + numbers for one move.
  function oddsBlock(move, title) {
    if (move.id === 'surrender') {
      return '<div class="odds"><div class="odds-title">' + title + '</div><div class="stack"><span class="half" style="width:100%"></span></div><div class="odds-nums">Lose half your bet, every time</div></div>';
    }
    return '<div class="odds"><div class="odds-title">' + title + '</div>' +
      '<div class="stack"><span class="w" style="width:' + move.win * 100 + '%"></span><span class="p" style="width:' + move.push * 100 + '%"></span><span class="l" style="width:' + move.lose * 100 + '%"></span></div>' +
      '<div class="odds-nums"><span class="tw">Win ' + pct(move.win) + '</span><span class="tp">Push ' + pct(move.push) + '</span><span class="tl">Lose ' + pct(move.lose) + '</span></div></div>';
  }

  function isClose(ctx, move) { return ctx.analysis.best.ev - move.ev < CLOSE; }

  /** Pop-up content explaining a move (chosen by the player, or tapped in the coach). */
  function whyMove(ctx, move) {
    var best = ctx.analysis.best, right = move.id === best.id;
    var html = '<p class="situation">Your ' + handName(ctx.st) + ' vs. dealer ' + upName(ctx.up) + '</p>';
    if (right) {
      html = '<h2 class="good-h">' + move.label + ' is the best play</h2>' + html + oddsBlock(move, move.label);
    } else {
      html = '<h2 class="bad-h">' + move.label + ' isn\'t the best play. ' + best.label + ' is.</h2>' + html +
        '<div class="compare">' + oddsBlock(move, move.label) + oddsBlock(best, best.label + ' (best)') + '</div>';
      if (isClose(ctx, move)) html += '<p class="close">Close call: these two plays are nearly equal.</p>';
    }
    var note = bustNote(ctx, move);
    var sm = (move.id === 'split' || best.id === 'split') ? splitMath(ctx) : '';
    html += (note ? '<p class="note">' + note + '</p>' : '') + '<h3>Why ' + best.label.toLowerCase() + '?</h3><p>' + reason(ctx) + '</p>' + (sm ? '<p class="split-math">' + sm + '</p>' : '');
    return html;
  }

  root.Explain = { reason: reason, whyMove: whyMove, bustNote: bustNote, splitMath: splitMath, isClose: isClose, pct: pct, upName: upName, handName: handName, oddsBlock: oddsBlock };
})(this);
