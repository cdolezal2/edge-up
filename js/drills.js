/*
 * Practice your mistakes: a full screen that replays spots you got wrong, shuffled.
 * You answer first. Then you see what you chose last time and why it was off, and why the right play is right.
 * Wrong again: try again as often as you like, or show the answer (the spot stays in your pile).
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$, money = C.money;
  var queue = [], pos = 0, tally = { right: 0, tried: 0 }, scope = null, back = '#lobby', visible = false;
  var st = null; // current spot: { stage: 'ask' | 'right' | 'wrong' | 'reveal', tries, ans, held }

  var NICE = ['You fixed it.', 'That\'s the one. Mistake turned into a lesson.', 'Right call this time.', 'Exactly. That\'s how the pros play it.', 'Got it. One less leak in your game.'];
  var SOFT = ['Not quite. Give it another look.', 'Not this time. This spot trips up a lot of players.', 'Close, but not the best play.', 'Not yet. Most people need a couple of tries here.'];
  function pick(a) { return a[C.randInt(a.length)]; }
  var GAME = { blackjack: 'Blackjack', holdem: 'Texas Hold\'em', threecard: 'Three Card Poker', videopoker: 'Video Poker' };

  // ---------- cards ----------
  var BJ_SUITS = [['♠︎', 'black'], ['♥︎', 'red'], ['♣︎', 'black'], ['♦︎', 'red']];
  function card(r, s, color) {
    var face = 'JQK'.indexOf(r) >= 0;
    return '<div class="card sm ' + color + (face ? ' face' : '') + '"><div class="corner tl">' + r + '<small>' + s + '</small></div><div class="pip">' + (face ? Core.faceArt(r, s) : s) + '</div><div class="corner br">' + r + '<small>' + s + '</small></div></div>';
  }
  function bjCards(ranks, offset) { return ranks.map(function (r, i) { var su = BJ_SUITS[(i + offset) % 4]; return card(r, su[0], su[1]); }).join(''); }
  var HE_SUIT = ['♠︎', '♥︎', '♦︎', '♣︎'], HE_COLOR = ['black', 'red', 'red', 'black'];
  function heCards(list) { return list.map(function (c) { return card(Poker.RANK_CH[Poker.rank(c)], HE_SUIT[Poker.suit(c)], HE_COLOR[Poker.suit(c)]); }).join(''); }

  // ---------- blackjack spots ----------
  function rv(r) { return r === 'A' ? 1 : 'JQK'.indexOf(r) >= 0 || r === '10' ? 10 : +r; }
  function bjCtx(d) {
    var vals = d.cards.map(rv), up = rv(d.up), hard = vals.reduce(function (a, b) { return a + b; }, 0), ace = vals.indexOf(1) >= 0;
    var s = { hard: hard, ace: ace, total: BJ.eff(hard, ace), soft: BJ.isSoft(hard, ace), twoCards: vals.length === 2,
      pairRank: vals.length === 2 && vals[0] === vals[1] ? vals[0] : null, afterSplit: !!d.afterSplit, splitAces: !!d.splitAces, canResplit: !!d.canResplit };
    var e = new BJ.Engine(Object.assign({ exact: true }, d.rules), vals.concat([up]));
    return { st: s, up: up, analysis: e.analyze(s, up), engine: e, cards: vals };
  }
  function moveById(ctx, id) { return ctx.analysis.moves.filter(function (m) { return m.id === id; })[0]; }
  function isIns(m) { return m.game === 'blackjack' && (m.data.kind === 'ins' || m.data.kind === 'even'); }

  // ---------- the spot ----------
  function spotHtml(m) {
    var d = m.data;
    if (isIns(m)) return { q: d.kind === 'even' ? 'You have blackjack. The dealer shows an Ace.' : 'The dealer shows an Ace.',
      table: '<div><small>Dealer</small><div class="hand">' + bjCards(['A'], 0) + '<div class="card sm back"></div></div></div>',
      hint: d.kind === 'even' ? 'Take even money, or play it out for 3:2?' : 'Do you buy insurance?' };
    if (m.game === 'blackjack') {
      var ctx = bjCtx(d);
      return { q: 'What\'s your move?', ctx: ctx,
        table: '<div><small>Dealer</small><div class="hand">' + bjCards([d.up], 1) + '</div></div><div><small>You' + (d.afterSplit ? ' (after a split)' : '') + '</small><div class="hand">' + bjCards(d.cards, 0) + '</div></div>',
        hint: 'Your ' + Explain.handName(ctx.st) + ' vs. dealer ' + Explain.upName(ctx.up) + '. Rules: dealer ' + (d.rules.h17 ? 'hits' : 'stands on') + ' soft 17' + (d.rules.surrender ? ', surrender allowed' : '') + '.' };
    }
    if (m.game === 'threecard') return { q: 'Play or fold?', table: '<div><small>Your cards</small><div class="hand">' + heCards(d.hand) + '</div></div>',
      hint: 'Your ' + ThreeCard.handText(d.hand) + '. Play costs one more ante. Fold loses the ante you already put out.' };
    if (m.game === 'videopoker') return { q: 'What do you hold?', vp: true,
      hint: VPE.TABLES[d.table].name + ', ' + d.coins + ' coin' + (d.coins > 1 ? 's' : '') + '. Tap the cards to keep, then check your hold.' };
    return { q: 'Call or fold?', table: '<div><small>Your cards</small><div class="hand">' + heCards(d.hole) + '</div></div>' + (d.board.length ? '<div><small>Board</small><div class="hand">' + heCards(d.board) + '</div></div>' : ''),
      hint: 'It costs <b>' + money(d.toCall) + '</b> to call into a pot of <b>' + money(d.pot) + '</b>, against ' + d.opps + ' opponent' + (d.opps > 1 ? 's' : '') + '.' };
  }
  function choices(m, sp) {
    if (isIns(m)) return m.data.kind === 'even' ? [['yes', 'Take even money'], ['no', 'Play it out']] : [['yes', 'Buy insurance'], ['no', 'No insurance']];
    if (m.game === 'blackjack') return ['hit', 'stand', 'double', 'split', 'surrender'].filter(function (id) { return moveById(sp.ctx, id); }).map(function (id) { return [id, moveById(sp.ctx, id).label]; });
    if (m.game === 'threecard') return [['fold', 'Fold'], ['play', 'Play']];
    if (m.game === 'holdem') return [['fold', 'Fold'], ['call', 'Call']];
    return [];
  }
  function vpCardsHtml(d, mask, locked) {
    return '<div class="vp-mini vp-pick">' + d.hand.map(function (c, i) { var on = mask & (1 << i); return '<button class="vp-mini-c' + (on ? ' on' : '') + '" data-i="' + i + '"' + (locked ? ' disabled' : '') + '>' + C.cardHtml(c, { cls: 'sm' }) + '<small>' + (on ? 'Hold' : '') + '</small></button>'; }).join('') + '</div>';
  }

  // ---------- grading ----------
  function grade(m, ans) {
    var d = m.data;
    if (isIns(m)) return ans === 'no';
    if (m.game === 'blackjack') { var ctx = bjCtx(d); return moveById(ctx, ans).ev >= ctx.analysis.best.ev - 1e-9; }
    if (m.game === 'videopoker') { var list = VPE.analyze(d.hand, d.table, d.coins); return VPE.evOf(list, ans).ev >= list[0].ev - 1e-9; }
    if (m.game === 'threecard') { var a = ThreeCard.analyze(d.hand); return (ans === 'play') === a.play || Math.abs(a.evPlay + 1) < 0.003; }
    return ans === 'fold' ? d.eq < d.need + 0.03 : d.eq >= d.need - 0.03;
  }
  // Names for a choice, and the right answer.
  function choiceName(m, ans) {
    if (m.game === 'videopoker') return ans ? VPE.label(m.data.hand.filter(function (c, i) { return ans & (1 << i); })) : 'Drawing five new cards';
    var c = choices(m, spotHtml(m)).filter(function (x) { return x[0] === ans; })[0];
    return c ? c[1] : ans;
  }
  function bestAns(m) {
    var d = m.data;
    if (isIns(m)) return 'no';
    if (m.game === 'blackjack') return bjCtx(d).analysis.best.id;
    if (m.game === 'videopoker') return VPE.analyze(d.hand, d.table, d.coins)[0].mask;
    if (m.game === 'threecard') return ThreeCard.analyze(d.hand).play ? 'play' : 'fold';
    return d.eq >= d.need ? 'call' : 'fold';
  }

  // ---------- explanations: why a choice was off, and why the best one is right ----------
  function whyWrong(m, ans) {
    var d = m.data;
    if (isIns(m)) return d.kind === 'even' ? '<p>Even money locks in 1 bet. It feels safe, but it gives up the 3:2 payout most of the time.</p>' : '<p>Insurance is a side bet that the dealer has blackjack. It pays 2 to 1, which is less than the odds against it.</p>';
    if (m.game === 'blackjack') {
      var ctx = bjCtx(d), mv = moveById(ctx, ans), best = ctx.analysis.best;
      function row(x, b) { return x.id === 'surrender' ? { name: x.label, best: b, half: 'Lose half' } : { name: x.label + (x.id === 'split' ? ' <small>(each)</small>' : ''), best: b, w: x.win, p: x.push, l: x.lose }; }
      return C.picRows([row(mv), row(best, true)], 'wpl') + (mv.id !== best.id ? C.costPill(Explain.costShort(ctx, mv), Explain.isClose(ctx, mv)) : '');
    }
    if (m.game === 'threecard') {
      var a = ThreeCard.analyze(d.hand);
      return ans === 'fold' ? '<p>Folding loses your ante every time: −1.00 ante. Playing this hand averages ' + (a.evPlay >= 0 ? '+' : '−') + Math.abs(a.evPlay).toFixed(2) + ' antes, so folding gave up more than it had to.</p>'
        : '<p>Playing puts out a second ante. With this hand that averages ' + (a.evPlay >= 0 ? '+' : '−') + Math.abs(a.evPlay).toFixed(2) + ' antes, worse than the −1.00 you lose by folding.</p>';
    }
    if (m.game === 'holdem') {
      var share = d.toCall / (d.pot + d.toCall);
      return ans === 'call' ? '<p>Calling put in ' + money(d.toCall) + ', ' + C.pct(share) + ' of the final pot, with only a ' + C.pct(d.eq) + ' chance of winning it. You need at least ' + C.pct(d.need) + ' to break even.</p>'
        : '<p>Folding gave up a pot you win ' + C.pct(d.eq) + ' of the time, when calling only needed ' + C.pct(d.need) + ' to break even.</p>';
    }
    var list = VPE.analyze(d.hand, d.table, d.coins), mine = VPE.evOf(list, ans), b = list[0];
    return '<p>' + (ans ? 'Holding ' + lowerFirst(mine.label) : 'Drawing five new cards') + ' gets back ' + mine.ev.toFixed(3) + ' coins per coin bet on average. ' + b.label + ' gets back ' + b.ev.toFixed(3) + '. That\'s ' + ((b.ev - mine.ev) * 100).toFixed(1) + '% of your bet given up, every time this hand comes up.</p>';
  }
  function whyRight(m) {
    var d = m.data;
    if (isIns(m)) {
      var p = d.p;
      if (d.kind === 'even') return '<p>Playing it out wins 1.5 bets whenever the dealer doesn\'t have blackjack (' + C.pct(1 - p, 1) + ' here) and pushes otherwise. That averages ' + (1.5 * (1 - p)).toFixed(2) + ' bets, more than the 1 bet even money locks in.</p>';
      return '<p>Insurance only breaks even if the dealer has blackjack 33.3% of the time. With the cards you could see, it was ' + C.pct(p, 1) + '. Over time insurance loses about ' + C.pct(1 - 3 * p, 1) + ' of what you put on it, so skipping it keeps that money.</p>';
    }
    if (m.game === 'blackjack') {
      var ctx = bjCtx(d), cp = Explain.countPlay(ctx);
      return '<p>' + Explain.shortReason(ctx) + '</p>' + C.ruleBox(Explain.rule(ctx)) + (cp ? '<p class="count-note"><b>Card counters:</b> ' + cp + '</p>' : '');
    }
    if (m.game === 'threecard') { var a = ThreeCard.analyze(d.hand); return (ans === 'play') === a.play || Math.abs(a.evPlay + 1) < 0.003; }
    return ans === 'fold' ? d.eq < d.need + 0.03 : d.eq >= d.need - 0.03;
  }
  // Names for a choice, and the right answer.
  function choiceName(m, ans) {
    if (m.game === 'videopoker') return ans ? VPE.label(m.data.hand.filter(function (c, i) { return ans & (1 << i); })) : 'Drawing five new cards';
    var c = choices(m, spotHtml(m)).filter(function (x) { return x[0] === ans; })[0];
    return c ? c[1] : ans;
  }
  function bestAns(m) {
    var d = m.data;
    if (isIns(m)) return 'no';
    if (m.game === 'blackjack') return bjCtx(d).analysis.best.id;
    if (m.game === 'videopoker') return VPE.analyze(d.hand, d.table, d.coins)[0].mask;
    if (m.game === 'threecard') return ThreeCard.analyze(d.hand).play ? 'play' : 'fold';
    return d.eq >= d.need ? 'call' : 'fold';
  }

  // ---------- explanations: why a choice was off, and why the best one is right ----------
  function whyWrong(m, ans) {
    var d = m.data;
    if (isIns(m)) return d.kind === 'even' ? '<p>Even money locks in 1 bet. It feels safe, but it gives up the 3:2 payout most of the time.</p>' : '<p>Insurance is a side bet that the dealer has blackjack. It pays 2 to 1, which is less than the odds against it.</p>';
    if (m.game === 'blackjack') {
      var ctx = bjCtx(d), mv = moveById(ctx, ans), best = ctx.analysis.best;
      function row(x, b) { return x.id === 'surrender' ? { name: x.label, best: b, half: 'Lose half' } : { name: x.label + (x.id === 'split' ? ' <small>(each)</small>' : ''), best: b, w: x.win, p: x.push, l: x.lose }; }
      return C.picRows([row(mv), row(best, true)], 'wpl') + (mv.id !== best.id ? C.costPill(Explain.costShort(ctx, mv), Explain.isClose(ctx, mv)) : '');
    }
    if (m.game === 'threecard') {
      var a = ThreeCard.analyze(d.hand);
      return ans === 'fold' ? '<p>Folding loses your ante every time: −1.00 ante. Playing this hand averages ' + (a.evPlay >= 0 ? '+' : '−') + Math.abs(a.evPlay).toFixed(2) + ' antes, so folding gave up more than it had to.</p>'
        : '<p>Playing puts out a second ante. With this hand that averages ' + (a.evPlay >= 0 ? '+' : '−') + Math.abs(a.evPlay).toFixed(2) + ' antes, worse than the −1.00 you lose by folding.</p>';
    }
    if (m.game === 'holdem') {
      var share = d.toCall / (d.pot + d.toCall);
      return ans === 'call' ? '<p>Calling put in ' + money(d.toCall) + ', ' + C.pct(share) + ' of the final pot, with only a ' + C.pct(d.eq) + ' chance of winning it. You need at least ' + C.pct(d.need) + ' to break even.</p>'
        : '<p>Folding gave up a pot you win ' + C.pct(d.eq) + ' of the time, when calling only needed ' + C.pct(d.need) + ' to break even.</p>';
    }
    var list = VPE.analyze(d.hand, d.table, d.coins), mine = VPE.evOf(list, ans), b = list[0];
    return '<p>' + (ans ? 'Holding ' + lowerFirst(mine.label) : 'Drawing five new cards') + ' gets back ' + mine.ev.toFixed(3) + ' coins per coin bet on average. ' + b.label + ' gets back ' + b.ev.toFixed(3) + '. That\'s ' + ((b.ev - mine.ev) * 100).toFixed(1) + '% of your bet given up, every time this hand comes up.</p>';
  }
  function whyRight(m) {
    var d = m.data;
    if (isIns(m)) {
      var p = d.p;
      if (d.kind === 'even') return '<p>Playing it out wins 1.5 bets whenever the dealer doesn\'t have blackjack (' + C.pct(1 - p, 1) + ' here) and pushes otherwise. That averages ' + (1.5 * (1 - p)).toFixed(2) + ' bets, more than the 1 bet even money locks in.</p>';
      return '<p>Insurance only breaks even if the dealer has blackjack 33.3% of the time. With the cards you could see, it was ' + C.pct(p, 1) + '. Over time insurance loses about ' + C.pct(1 - 3 * p, 1) + ' of what you put on it, so skipping it keeps that money.</p>';
    }
    if (m.game === 'blackjack') {
      var ctx = bjCtx(d), sm = (ctx.analysis.best.id === 'split' || m.chosen === 'split') ? Explain.splitMath(ctx) : '';
      var cd = Explain.composition(ctx), cp = Explain.countPlay(ctx);
      return '<p>' + Explain.reason(ctx) + '</p>' + (sm ? '<p class="split-math">' + sm + '</p>' : '') +
        (cd ? '<p class="cd-note"><b>Your cards matter here.</b> ' + cd + '</p>' : '') +
        (cp ? '<p class="count-note"><b>Card counters:</b> ' + cp + '</p>' : '');
    }
    if (m.game === 'threecard') { var a = ThreeCard.analyze(d.hand); return ThreeCard.picture(a, a.play) + '<p>' + ThreeCard.line(d.hand, a) + '</p>' + C.ruleBox(ThreeCard.RULE); }
    if (m.game === 'holdem') {
      var callGood = d.eq >= d.need;
      return '<div class="compare"><div class="odds"><div class="odds-title">You needed</div><div class="big-num">' + C.pct(d.need) + '</div><div class="odds-nums">chance to win to break even</div></div>' +
        '<div class="odds"><div class="odds-title">You had</div><div class="big-num">' + C.pct(d.eq) + '</div><div class="odds-nums">against ' + d.opps + ' opponent' + (d.opps > 1 ? 's' : '') + '</div></div></div>' +
        '<p>' + (callGood ? 'Your chance of winning is bigger than your share of the final pot, so calling earns money over many hands, even though you\'ll lose this one often.'
          : 'Your share of the final pot is bigger than your chance of winning, so calling loses money over many hands, even when it works out once.') + '</p>';
    }
    return VideoPoker.whyHtml(d.hand, m.chosen, d.table, d.coins, d.denom).replace(/^<h2[\s\S]*?<\/h2>/, '').replace(/<h3>Why\?<\/h3>/, '');
  }

  // ---------- screen ----------
  function render() {
    if (!visible) return;
    var room = $('prRoom');
    if (!queue.length) { room.innerHTML = emptyHtml(); wire(); return; }
    if (pos >= queue.length) { room.innerHTML = summaryHtml(); wire(); return; }
    var m = queue[pos], sp = spotHtml(m), best = bestAns(m), stage = st.stage;
    var head = '<header class="cr-head"><div><span class="cr-kicker">Practice your mistakes</span><h1>Try it again</h1></div>' +
      '<div class="cr-mastery"><span>Spot <b>' + (pos + 1) + '</b> of ' + queue.length + (tally.right ? ' · ' + tally.right + ' fixed' : '') + '</span><div class="cr-bar"><i style="width:' + Math.round(pos / queue.length * 100) + '%"></i></div></div></header>';
    var h = '<div class="drill-head"><span>' + GAME[m.game] + '</span>' + (m.misses > 1 ? '<span>Missed ' + m.misses + ' times</span>' : '') + '</div>';
    if (stage === 'ask') h += '<h2>' + sp.q + '</h2>';
    else if (stage === 'right') h += '<h2 class="good-h">' + st.msg + '</h2>';
    else if (stage === 'wrong') h += '<h2 class="bad-h">' + st.msg + '</h2>';
    else h += '<h2>The answer: ' + choiceName(m, best) + '</h2>';
    var reveal = stage === 'right' || stage === 'reveal';
    if (sp.vp) h += vpCardsHtml(m.data, stage === 'ask' ? st.held : reveal ? best : st.ans, stage !== 'ask');
    else h += '<div class="drill-table">' + sp.table + '</div>';
    h += '<p class="hint">' + (sp.vp && stage !== 'ask' ? VPE.TABLES[m.data.table].name + ', ' + m.data.coins + ' coin' + (m.data.coins > 1 ? 's' : '') + '.' : sp.hint) + '</p>';
    var acts = '';
    if (stage === 'ask') {
      acts = sp.vp ? '<button class="btn primary" id="prCheck">Check my hold</button>' : choices(m, sp).map(function (c) { return '<button class="btn" data-ans="' + c[0] + '">' + c[1] + '</button>'; }).join('');
      acts += '<button class="link" id="prSkip">Skip this spot</button>';
    } else if (stage === 'wrong') {
      h += '<p>' + choiceName(m, st.ans) + ' isn\'t the best play here' + (st.tries > 1 ? ' either' : '') + '. Take another look' + (m.game === 'videopoker' ? ' at which cards work together' : '') + ', or see the answer.</p>';
      acts = '<button class="btn primary" id="prRetry">Try again</button><button class="btn" id="prReveal">Show me the answer</button><button class="link" id="prSkip">Skip this spot</button>';
    } else {
      var lastWrong = m.chosen !== undefined && !sameAns(m.chosen, best);
      if (stage === 'right') h += '<p class="pr-fixed">' + (st.tries > 1 ? 'You got there on try ' + st.tries + '. ' : '') + 'This spot is off your practice pile.</p>';
      else h += '<p class="pr-fixed miss">This spot stays in your practice pile so you can try it again later.</p>';
      if (lastWrong) h += '<section class="pr-sec bad"><h3>What you did last time: ' + choiceName(m, m.chosen) + '</h3>' + whyWrong(m, m.chosen) + '</section>';
      if (stage === 'reveal' && st.ans !== null && !sameAns(st.ans, m.chosen) && !sameAns(st.ans, best)) h += '<section class="pr-sec bad"><h3>What you tried just now: ' + choiceName(m, st.ans) + '</h3>' + whyWrong(m, st.ans) + '</section>';
      h += '<section class="pr-sec good"><h3>Why ' + lowerFirst(choiceName(m, best)) + ' is ' + (m.game === 'videopoker' ? 'the right hold' : 'right') + '</h3>' + whyRight(m) + '</section>';
      acts = '<button class="btn primary" id="prNext">' + (pos >= queue.length - 1 ? 'Finish' : 'Next spot') + '</button>';
    }
    room.innerHTML = head + '<div class="pr-paper modal-body">' + h + '<div class="pr-actions">' + acts + '</div></div>' +
      '<p class="pr-back"><a href="' + back + '">' + (back === '#lobby' ? 'Back to the lobby' : 'Back to the table') + '</a></p>';
    wire();
  }
  function lowerFirst(t) { return /^[A-Z][a-z]/.test(t) && !/^(Ace|Jack|Queen|King)/.test(t) ? t[0].toLowerCase() + t.slice(1) : t; }
  function sameAns(a, b) { return a === b || (typeof a === 'number' && typeof b === 'number' && a === b); }
  function emptyHtml() {
    return '<header class="cr-head"><div><span class="cr-kicker">Practice your mistakes</span><h1>Nothing to practice</h1></div></header><div class="pr-paper modal-body"><h2>' +
      (C.learnedCount() ? 'You\'ve cleared every spot you missed. Nice work.' : 'No mistakes yet') + '</h2><p>When you make a decision the math disagrees with' + (scope === 'holdem' ? ' (calling or folding against the pot odds)' : scope === 'threecard' ? ' (playing or folding)' : scope === 'videopoker' ? ' (which cards to hold)' : '') + ', it lands here so you can try it again later. Mistakes are saved whether the coach is on or off.</p>' +
      '<div class="pr-actions"><a class="btn primary" href="' + back + '">' + (back === '#lobby' ? 'Back to the lobby' : 'Back to the table') + '</a></div></div>';
  }
  function summaryHtml() {
    var left = C.openMistakes(scope).length;
    var msg = tally.tried === 0 ? 'No answers this round.' : tally.right === tally.tried ? 'You fixed all ' + tally.tried + '. Those spots won\'t cost you at a real table.' : 'You fixed ' + tally.right + ' of ' + tally.tried + '. The rest stay in your pile for next time.';
    return '<header class="cr-head"><div><span class="cr-kicker">Practice your mistakes</span><h1>Practice done</h1></div></header><div class="pr-paper modal-body"><h2>' + msg + '</h2>' +
      '<p>' + (left ? left + ' spot' + (left > 1 ? 's' : '') + ' left to practice. ' : 'Your practice pile is empty. ') + 'You\'ve learned ' + C.learnedCount() + ' spot' + (C.learnedCount() === 1 ? '' : 's') + ' from past mistakes so far.</p>' +
      '<div class="pr-actions">' + (left ? '<button class="btn" id="prAgain">Practice again</button>' : '') + '<a class="btn primary" href="' + back + '">' + (back === '#lobby' ? 'Back to the lobby' : 'Back to the table') + '</a></div></div>';
  }

  // ---------- actions ----------
  function answer(ans) {
    var m = queue[pos];
    st.tries++; st.ans = ans;
    if (st.tries === 1) tally.tried++;
    if (grade(m, ans)) {
      if (!st.revealed) { tally.right++; C.markMistake(m.id, true); }
      st.stage = 'right'; st.msg = pick(NICE);
    } else {
      if (!st.missed) { st.missed = true; C.markMistake(m.id, false); }
      st.stage = 'wrong'; st.msg = pick(SOFT);
    }
    refreshBadges(); render(); window.scrollTo(0, 0);
  }
  function next() { pos++; st = { stage: 'ask', tries: 0, ans: null, held: 0 }; render(); window.scrollTo(0, 0); }
  function wire() {
    var room = $('prRoom');
    room.querySelectorAll('[data-ans]').forEach(function (b) { b.onclick = function () { answer(b.dataset.ans); }; });
    room.querySelectorAll('.vp-pick .vp-mini-c:not([disabled])').forEach(function (b) {
      b.onclick = function () { var i = +b.dataset.i; st.held ^= 1 << i; var on = !!(st.held & (1 << i)); b.classList.toggle('on', on); b.querySelector('small').textContent = on ? 'Hold' : ''; };
    });
    var on = function (id, fn) { var b = $(id); if (b) b.onclick = fn; };
    on('prCheck', function () { answer(st.held); });
    on('prSkip', next); on('prNext', next);
    on('prRetry', function () { st.stage = 'ask'; st.held = 0; render(); });
    on('prReveal', function () { st.revealed = true; st.stage = 'reveal'; render(); });
    on('prAgain', function () { begin(scope); render(); });
  }

  // ---------- entry points ----------
  function begin(game) {
    scope = game || null; pos = 0; tally = { right: 0, tried: 0 };
    var list = C.openMistakes(scope);
    // Most-missed spots first among a shuffled set, at most 10 per round, then shuffled.
    queue = C.shuffle(C.shuffle(list.slice()).sort(function (a, b) { return b.misses - a.misses; }).slice(0, 10));
    st = { stage: 'ask', tries: 0, ans: null, held: 0 };
  }
  function start(game) {
    var from = location.hash || '#lobby';
    back = from === '#practice' ? back : from;
    begin(game);
    if (location.hash === '#practice') render(); else location.hash = '#practice';
  }
  function refreshBadges() {
    document.querySelectorAll('[data-drill]:not([data-drill=""])').forEach(function (b) {
      var n = C.openMistakes(b.dataset.drill || null).length;
      b.textContent = 'Practice mistakes' + (n ? ' (' + n + ')' : '');
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-drill]');
    if (!b) return;
    if (C.busy()) { C.toast('Finish this round first, then practice.', 'bad'); return; }
    if ($('modal').open) C.closeModal();
    start(b.dataset.drill || null);
  });
  window.addEventListener('hashchange', refreshBadges);
  refreshBadges();

  C.register('practice', {
    enter: function () { visible = true; document.body.classList.add('in-count'); if (!st) begin(null); render(); },
    leave: function () { visible = false; document.body.classList.remove('in-count'); },
  });
  root.Drills = { start: start, refresh: refreshBadges };
})(this);
