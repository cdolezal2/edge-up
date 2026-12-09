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
  var CLOSE = 0.01; // EV gap (1% of a bet) under which we call it a close call
  // Money over many hands, per $100 bet: "loses about $54".
  // fine: show cents, for near-ties where whole dollars would look identical
  function dollars(x, fine) { var d = Math.abs(x) * 100; return fine ? '$' + d.toFixed(2) : d < 0.5 ? 'less than $1' : 'about $' + Math.round(d); }
  function per100(ev, fine) { return (ev >= 0 ? 'wins ' : 'loses ') + dollars(ev, fine); }
  function cents(x) { var c = Math.max(1, Math.round(Math.abs(x) * 10000)); return c >= 100 ? '$' + (c / 100).toFixed(2) : c + (c === 1 ? ' cent' : ' cents'); }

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
        var fine = Math.abs(h.ev - s.ev) < CLOSE;
        var cmp = 'Over many hands, per $100 bet, hitting ' + per100(h.ev, fine) + ' and standing ' + per100(s.ev, fine) + '.';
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

  // What a wrong move costs. Close calls are still wrong: the money says so over many hands.
  function costLine(ctx, move) {
    var best = ctx.analysis.best, gap = best.ev - move.ev;
    if (gap < CLOSE) return 'Close call, but still not the best play. Over many hands, ' + move.label.toLowerCase() + ' ' + per100(move.ev, true) + ' per $100 bet and ' + best.label.toLowerCase() + ' ' + per100(best.ev, true) + '. The gap is only ' + cents(gap) + ' per $100, but ' + best.label.toLowerCase() + ' still comes out ahead.';
    return move.label + ' costs ' + dollars(gap) + ' per $100 bet over many hands compared with ' + best.label.toLowerCase() + '.';
  }

  function cardList(cards) { return cards.map(function (c) { return c === 1 ? 'A' : String(c); }).join('-'); }

  // Composition: when the cards already in your hand change the answer (they can't come out of the shoe).
  function composition(ctx) {
    var st = ctx.st, up = ctx.up, e = ctx.engine, cards = ctx.cards;
    if (!cards || st.soft || st.pairRank || st.total < 12 || st.total > 16 || !e.exactHitStand) return '';
    var a = ctx.analysis, m = byId(a);
    if (!m.hit || !m.stand) return '';
    var playId = m.hit.ev > m.stand.ev ? 'hit' : 'stand';
    var many = cards.length >= 3;
    if (st.total === 16 && up === 10) {
      if (!many) return 'Two-card 16 against a 10 is the closest call in blackjack, and hitting wins by a hair. Once your 16 has three or more cards, the answer depends on which cards. Small cards (Ace to 5) are the ones that save a 16 when you hit. If your 16 is built from them, like 10-4-2, you used up your own outs, so stand. If one of your cards is a 6, that is a card that would have busted you, so hit.';
      var six = cards.indexOf(6) >= 0;
      return 'Most charts say hit a 16 against a 10, but that is for two cards. Your ' + cardList(cards) + ' ' + (playId === 'stand'
        ? 'already holds small cards that would have helped a hit, so fewer of them are left in the shoe. That tips it to stand.'
        : (six ? 'holds a 6, a card that would have busted you, so the shoe is a little friendlier to a hit. That keeps it a hit.' : 'still comes out slightly better hitting.')) + ' The gap is tiny either way.';
    }
    if (!many) return '';
    // other multi-card hands where the cards in hand flip the usual chart answer
    var fastHit = e.hit(st.hard, st.ace, up).ev > e.stand(st.total, up).ev;
    if ((fastHit ? 'hit' : 'stand') === playId) return '';
    return 'The usual chart answer for ' + st.total + ' against a ' + upName(up) + ' is to ' + (fastHit ? 'hit' : 'stand') + '. Your ' + cardList(cards) + ' changes what is left in the shoe enough to make ' + (playId === 'hit' ? 'hitting' : 'standing') + ' slightly better.';
  }

  // The published count index for this spot, if there is one.
  function countPlay(ctx) {
    var K = ctx.counting || root.Counting;
    if (!K || !K.indexFor || ctx.st.soft) return '';
    var ix = K.indexFor(ctx.st, ctx.up, ctx.st.twoCards, !!(ctx.engine.rules && ctx.engine.rules.surrender));
    if (!ix) return '';
    return ix.hi.toLowerCase().replace(/^./, function (c) { return c.toUpperCase(); }) + ' at a true count of ' + K.signed(ix.idx) + ' or higher, ' + ix.lo.toLowerCase() + ' below.' + (ix.note && !(ctx.cards && ctx.cards.length >= 3) ? ' ' + ix.note : '');
  }

  // Popular beliefs behind a wrong move, and why they don't hold.
  function myth(ctx, move) {
    var st = ctx.st, up = ctx.up, e = ctx.engine, best = ctx.analysis.best, t = st.total, U = upName(up);
    var db = e.dealerOutcomes(up)[5], bust1 = e.bustChance(st.hard, st.ace), id = move.id;
    if (st.pairRank === 10 && id === 'split') return '"Two hands are better than one." A 20 is your best hand short of blackjack. Splitting it trades a likely win for two hands that each start from a 10.';
    if (st.pairRank === 5 && id === 'split') return '"A pair is always worth splitting." Two 5s are a 10, a strong hand to build on. Split, they become two weak hands starting from 5.';
    if (st.pairRank === 8 && best.id === 'split') return '"Don\'t split 8s against a strong card, you\'ll just lose twice." Sixteen is the worst total in blackjack. Two hands that start from 8 lose less money together than one 16 does.';
    if (best.id === 'surrender' && (id === 'hit' || id === 'stand')) return '"Surrender is giving up." Losing half your bet every time is cheaper than playing a hand that loses this often.';
    if (best.id === 'double' && id === 'hit') return st.soft
      ? '"Never double on a soft hand." The Ace means one card can\'t bust you, and the dealer\'s ' + U + ' busts ' + pct(db) + ' of the time. That is exactly when more money should be on the table.'
      : '"Don\'t risk more money." When you\'re the favorite, the extra bet is where the profit comes from. Skipping good doubles is one of the most common leaks.';
    if (st.soft && t === 18 && id === 'stand' && best.id === 'hit') return '"18 is a good hand, always stand." Against a ' + U + ', the dealer finishes on 19 or more often enough that soft 18 loses money standing. A hit can\'t bust you, so improving it is free.';
    if (st.soft && t <= 17 && id === 'stand') return '"Stand on 17, like the dealer." A soft ' + t + ' only wins if the dealer busts, and one more card can\'t bust you.';
    if (!st.soft && t === 12 && (up === 2 || up === 3) && id === 'stand' && best.id === 'hit') return '"Never hit a 12, you might bust." Only tens bust a 12, ' + pct(bust1) + ' of cards. A dealer ' + U + ' busts just ' + pct(db) + ' of the time, too rarely to sit on 12.';
    if (!st.soft && t >= 12 && t <= 16 && (up >= 7 || up === 1) && id === 'stand' && (best.id === 'hit' || best.id === 'surrender')) return '"Don\'t bust, let the dealer bust." The dealer\'s ' + U + ' busts only ' + pct(db) + ' of the time. Standing on ' + t + ' wins only when they do, so you need to improve your hand even though it can bust.';
    if (!st.soft && t >= 12 && t <= 16 && up >= 2 && up <= 6 && id === 'hit' && best.id === 'stand') return '"' + t + ' is too low to stand on." Against a ' + U + ', the dealer is the one likely to bust (' + pct(db) + '). Hitting puts that risk on you instead: ' + pct(bust1) + ' of cards bust your ' + t + '.';
    return '';
  }

  // One or two sentences of the reason, for the coach line and the pop-up (drops the per-$100 sentence).
  function shortReason(ctx) {
    var parts = reason(ctx).replace(/<[^>]+>/g, '').match(/[^.!?]+[.!?]+(\s|$)/g) || [reason(ctx)];
    parts = parts.map(function (x) { return x.trim(); }).filter(function (x) { return !/^Over many hands/.test(x); });
    var out = parts[0] || '';
    if (out.length < 50 && parts[1]) out += ' ' + parts[1];
    return out;
  }

  // A rule to remember: the best move for these same cards against every dealer card, grouped.
  var UPS = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1], VERB = { hit: 'hit', stand: 'stand', double: 'double', split: 'split', surrender: 'surrender' };
  var ruleCache = {};
  function upList(ups) {
    var idx = ups.map(function (u) { return UPS.indexOf(u); }).sort(function (a, b) { return a - b; }), runs = [], cur = [idx[0]];
    for (var i = 1; i < idx.length; i++) { if (idx[i] === cur[cur.length - 1] + 1) cur.push(idx[i]); else { runs.push(cur); cur = [idx[i]]; } }
    runs.push(cur);
    var items = [];
    runs.forEach(function (r) {
      if (r.length >= 3) items.push(upName(UPS[r[0]]) + ' to ' + upName(UPS[r[r.length - 1]]));
      else r.forEach(function (j) { items.push(upName(UPS[j])); });
    });
    return items.length > 1 ? items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1] : items[0];
  }
  function rule(ctx) {
    var e = ctx.engine, cards = ctx.cards || [], st = ctx.st, Ctor = e.constructor;
    var key = JSON.stringify([e.rules, cards.slice().sort(), st.twoCards, st.pairRank, st.afterSplit, st.splitAces]);
    if (ruleCache[key]) return ruleCache[key];
    var by = {}, order = [];
    UPS.forEach(function (u) {
      var a = new Ctor(e.rules, cards.concat([u])).analyze(st, u);
      var best = a.moves.reduce(function (p, c) { return c.ev > p.ev + 1e-12 ? c : p; });
      if (!by[best.id]) { by[best.id] = []; order.push(best.id); }
      by[best.id].push(u);
    });
    var name = handName(st);
    if (cards.length >= 3) name += ' made of ' + cardList(cards);
    name = name.charAt(0).toUpperCase() + name.slice(1);
    var txt;
    if (order.length === 1) txt = name + ': ' + VERB[order[0]] + ' against every dealer card.';
    else {
      if (order.length === 2) {
        // "otherwise" covers the group with the dealer's 10, so the rule reads small cards first
        var main = by[order[0]].indexOf(10) >= 0 ? order[0] : order[1], alt = main === order[0] ? order[1] : order[0];
        txt = name + ': ' + VERB[alt] + ' against ' + upList(by[alt]) + ', otherwise ' + VERB[main] + '.';
      } else {
        var parts = order.map(function (id) { return VERB[id] + ' against ' + upList(by[id]); });
        txt = name + ': ' + parts.slice(0, -1).join(', ') + ', and ' + parts[parts.length - 1] + '.';
      }
    }
    return (ruleCache[key] = txt);
  }

  // What a wrong move costs, short.
  function costShort(ctx, move) {
    var gap = ctx.analysis.best.ev - move.ev;
    return gap < CLOSE ? 'Close call: ' + cents(gap) + ' per $100' : 'Costs ' + dollars(gap) + ' per $100 bet';
  }
  function picRow(m, best) {
    var name = m.label + (m.id === 'split' ? ' <small>(each hand)</small>' : m.id === 'double' ? ' <small>(2× bet)</small>' : '');
    return m.id === 'surrender' ? { name: name, best: best, half: 'Lose half, every time' } : { name: name, best: best, w: m.win, p: m.push, l: m.lose };
  }

  /** Pop-up content explaining a move (chosen by the player, or tapped in the coach): picture first, one reason, cost, rule. */
  function whyMove(ctx, move) {
    var C = root.Core, a = ctx.analysis, best = a.best, right = move.id === best.id, close = !right && isClose(ctx, move);
    var other = right ? a.moves.filter(function (m) { return m.id !== best.id; }).reduce(function (p, c) { return !p || c.ev > p.ev ? c : p; }, null) : move;
    var rows = other ? (right ? [picRow(best, true), picRow(other)] : [picRow(move), picRow(best, true)]) : [picRow(best, true)];
    var title = right ? move.label + ' is the best play' : best.label + ' beats ' + move.label.toLowerCase() + (close ? ', barely' : '');
    var cp = countPlay(ctx);
    return '<h2 class="' + (right ? 'good-h' : 'bad-h') + '">' + title + '</h2>' +
      '<p class="situation">Your ' + handName(ctx.st) + (ctx.cards && ctx.cards.length >= 3 ? ' (' + cardList(ctx.cards) + ')' : '') + ' vs. dealer ' + upName(ctx.up) + '</p>' +
      C.picRows(rows, 'wpl') + '<p>' + shortReason(ctx) + '</p>' +
      (right ? '' : C.costPill(costShort(ctx, move), close)) +
      C.ruleBox(rule(ctx)) +
      (cp ? '<p class="count-note"><b>Card counters:</b> ' + cp + '</p>' : '');
  }

  root.Explain = { shortReason: shortReason, rule: rule, costShort: costShort, reason: reason, whyMove: whyMove, costLine: costLine, myth: myth, composition: composition, countPlay: countPlay, per100: per100, bustNote: bustNote, splitMath: splitMath, isClose: isClose, pct: pct, upName: upName, handName: handName, oddsBlock: oddsBlock };
})(this);
