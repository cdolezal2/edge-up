/*
 * Learn from your mistakes: replays spots you got wrong, shuffled, and asks you to choose again.
 * Right this time: the spot is marked learned and you see why the first choice was off.
 * Wrong again: a gentle explanation, and the spot stays in your practice pile.
 */
(function (root) {
  'use strict';
  var C = Core, $ = C.$, money = C.money;
  var queue = [], pos = 0, tally = { right: 0, tried: 0 }, scope = null;

  var NICE = ['Nice. You\'ve got this one now.', 'That\'s the one. Mistake turned into a lesson.', 'Right call this time.', 'Exactly. That\'s how the pros play it.', 'Got it. One less leak in your game.'];
  var SOFT = ['Not quite, but this spot trips up a lot of players.', 'Close. Here\'s what tips it.', 'Not this time. It\'s a sneaky one.', 'Almost. This one takes a couple of tries for most people.'];
  function pick(a) { return a[C.randInt(a.length)]; }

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
    var st = { hard: hard, ace: ace, total: BJ.eff(hard, ace), soft: BJ.isSoft(hard, ace), twoCards: vals.length === 2,
      pairRank: vals.length === 2 && vals[0] === vals[1] ? vals[0] : null, afterSplit: !!d.afterSplit, splitAces: !!d.splitAces, canResplit: !!d.canResplit };
    var e = new BJ.Engine(d.rules, vals.concat([up]));
    var a = e.analyze(st, up);
    return { st: st, up: up, analysis: a, engine: e };
  }
  function moveById(ctx, id) { return ctx.analysis.moves.filter(function (m) { return m.id === id; })[0]; }
  function asSection(html) { return html.replace(/<h2 class="(good|bad)-h">([\s\S]*?)<\/h2>/, '<h3>$2</h3>'); }

  // ---------- question screens ----------
  function header(m) {
    var game = m.game === 'holdem' ? 'Texas Hold\'em' : m.game === 'threecard' ? 'Three Card Poker' : m.game === 'videopoker' ? 'Video Poker' : 'Blackjack';
    return '<div class="drill-head"><span>' + game + '</span><span>Spot ' + (pos + 1) + ' of ' + queue.length + '</span>' + (m.misses > 1 ? '<span>Missed ' + m.misses + ' times</span>' : '') + '</div>';
  }
  function question(m) {
    var d = m.data, html = header(m), buttons = [];
    if (m.game === 'blackjack' && (d.kind === 'ins' || d.kind === 'even')) {
      html += '<h2>' + (d.kind === 'even' ? 'You have blackjack. The dealer shows an Ace.' : 'The dealer shows an Ace.') + '</h2>' +
        '<div class="drill-table"><div><small>Dealer</small><div class="hand">' + bjCards(['A'], 0) + '<div class="card sm back"></div>' + '</div></div></div>' +
        '<p>' + (d.kind === 'even' ? 'Take even money, or play it out for 3:2?' : 'Do you buy insurance?') + '</p>';
      buttons = d.kind === 'even' ? [['yes', 'Take even money'], ['no', 'Play it out']] : [['yes', 'Buy insurance'], ['no', 'No insurance']];
    } else if (m.game === 'blackjack') {
      var ctx = bjCtx(d);
      html += '<h2>What\'s your move?</h2>' +
        '<div class="drill-table"><div><small>Dealer</small><div class="hand">' + bjCards([d.up], 1) + '</div></div>' +
        '<div><small>You' + (d.afterSplit ? ' (after a split)' : '') + '</small><div class="hand">' + bjCards(d.cards, 0) + '</div></div></div>' +
        '<p class="hint">Your ' + Explain.handName(ctx.st) + ' vs. dealer ' + Explain.upName(ctx.up) + '. Rules: dealer ' + (d.rules.h17 ? 'hits' : 'stands on') + ' soft 17' + (d.rules.surrender ? ', surrender allowed' : '') + '.</p>';
      var order = ['hit', 'stand', 'double', 'split', 'surrender'];
      buttons = order.filter(function (id) { return moveById(ctx, id); }).map(function (id) { return [id, moveById(ctx, id).label]; });
    } else if (m.game === 'videopoker') {
      html += '<h2>What do you hold?</h2><p class="hint">' + VPE.TABLES[d.table].name + ', ' + d.coins + ' coin' + (d.coins > 1 ? 's' : '') + '. Tap the cards to keep, then check.</p>' +
        '<div class="vp-mini vp-pick">' + d.hand.map(function (c, i) { return '<button class="vp-mini-c" data-i="' + i + '">' + C.cardHtml(c, { cls: 'sm' }) + '<small></small></button>'; }).join('') + '</div>';
      C.openModal(html, '<button class="btn primary" id="drillCheck">Check my hold</button><button class="link" id="drillSkip">Skip</button>');
      var held = 0;
      $('modalBody').querySelectorAll('.vp-pick .vp-mini-c').forEach(function (b) { b.onclick = function () { var i = +b.dataset.i; held ^= 1 << i; b.classList.toggle('on', !!(held & (1 << i))); b.querySelector('small').textContent = held & (1 << i) ? 'Hold' : ''; }; });
      $('drillCheck').onclick = function () { answer(m, held); };
      $('drillSkip').onclick = next;
      return;
    } else if (m.game === 'threecard') {
      html += '<h2>Play or fold?</h2>' +
        '<div class="drill-table"><div><small>Your cards</small><div class="hand">' + heCards(d.hand) + '</div></div></div>' +
        '<p class="hint">Your ' + ThreeCard.handText(d.hand) + '. Play costs one more ante. Fold loses the ante you already put out.</p>';
      buttons = [['fold', 'Fold'], ['play', 'Play']];
    } else {
      html += '<h2>Call or fold?</h2>' +
        '<div class="drill-table"><div><small>Your cards</small><div class="hand">' + heCards(d.hole) + '</div></div>' +
        (d.board.length ? '<div><small>Board</small><div class="hand">' + heCards(d.board) + '</div></div>' : '') + '</div>' +
        '<p>It costs <b>' + money(d.toCall) + '</b> to call into a pot of <b>' + money(d.pot) + '</b>, against ' + d.opps + ' opponent' + (d.opps > 1 ? 's' : '') + '.</p>';
      buttons = [['fold', 'Fold'], ['call', 'Call']];
    }
    var foot = buttons.map(function (b) { return '<button class="btn" data-ans="' + b[0] + '">' + b[1] + '</button>'; }).join('') +
      '<button class="link" id="drillSkip">Skip</button>';
    C.openModal(html, foot);
    $('modalFoot').querySelectorAll('[data-ans]').forEach(function (b) { b.onclick = function () { answer(m, b.dataset.ans); }; });
    $('drillSkip').onclick = next;
  }

  // ---------- grading ----------
  function grade(m, ans) {
    var d = m.data;
    if (m.game === 'blackjack' && (d.kind === 'ins' || d.kind === 'even')) return { right: ans === 'no' };
    if (m.game === 'blackjack') {
      var ctx = bjCtx(d), mv = moveById(ctx, ans);
      return { right: mv.ev >= ctx.analysis.best.ev - 1e-9, ctx: ctx, move: mv, orig: moveById(ctx, m.chosen) };
    }
    if (m.game === 'videopoker') { var list = VPE.analyze(d.hand, d.table, d.coins), mine = VPE.evOf(list, ans); return { right: mine.ev >= list[0].ev - 1e-9 }; }
    if (m.game === 'threecard') { var a = ThreeCard.analyze(d.hand); return { right: (ans === 'play') === a.play || Math.abs(a.evPlay + 1) < 0.003, a: a }; }
    return { right: ans === 'fold' ? d.eq < d.need + 0.03 : d.eq >= d.need - 0.03 };
  }
  function insuranceText(d, ans) {
    var p = d.p;
    if (d.kind === 'even') return '<p>Taking even money locks in 1 bet. Playing it out wins 1.5 bets whenever the dealer doesn\'t have blackjack (' + C.pct(1 - p, 1) + ' here) and pushes otherwise. That averages ' + (1.5 * (1 - p)).toFixed(2) + ' bets, so playing it out is worth more.</p>';
    return '<p>Insurance pays 2 to 1, so it only breaks even if the dealer has blackjack 33.3% of the time. With the cards you could see, it was ' + C.pct(p, 1) + '. Over time, insurance loses about ' + C.pct(1 - 3 * p, 1) + ' of what you put on it.</p>';
  }
  function holdemText(d, ans, right) {
    var callGood = d.eq >= d.need;
    return '<div class="compare"><div class="odds"><div class="odds-title">You needed</div><div class="big-num">' + C.pct(d.need) + '</div><div class="odds-nums">chance to win to break even</div></div>' +
      '<div class="odds"><div class="odds-title">You had</div><div class="big-num">' + C.pct(d.eq) + '</div><div class="odds-nums">against ' + d.opps + ' opponent' + (d.opps > 1 ? 's' : '') + '</div></div></div>' +
      '<p>' + (callGood
        ? 'Your chance of winning was bigger than your share of the final pot (' + money(d.toCall) + ' of ' + money(d.pot + d.toCall) + '), so calling earns money over many hands even though you\'ll lose this one often.'
        : 'Your share of the final pot (' + money(d.toCall) + ' of ' + money(d.pot + d.toCall) + ') was bigger than your chance of winning, so calling loses money over many hands, even when it works out once.') + '</p>';
  }
  function threecardText(d, g) {
    return '<p class="situation">Your ' + ThreeCard.handText(d.hand) + '</p>' + ThreeCard.oddsRows(g.a) + '<p>' + ThreeCard.verdict(g.a) + '</p>' +
      '<p class="hint">The simple rule: play queen-6-4 or better, fold anything lower.</p>';
  }
  function answer(m, ans) {
    var g = grade(m, ans), d = m.data, html = header(m);
    tally.tried++;
    if (g.right) {
      tally.right++;
      C.markMistake(m.id, true);
      html += '<h2 class="good-h">' + pick(NICE) + '</h2>';
      var was = m.game === 'videopoker' ? VPE.label(d.hand.filter(function (c, i) { return m.chosen & (1 << i); })).toLowerCase() : m.game === 'threecard' ? m.chosen : m.game === 'holdem' ? (m.chosen === 'fold' ? 'fold' : 'call') : m.game === 'blackjack' && d.kind === 'move' ? g.orig && g.orig.label.toLowerCase() : 'take it';
      html += '<h3>Why ' + (was || 'your first answer') + ' was off last time</h3>';
      if (d.kind === 'ins' || d.kind === 'even') html += insuranceText(d, ans);
      else if (m.game === 'blackjack') html += g.orig ? asSection(Explain.whyMove(g.ctx, g.orig)).replace(/^<h3>[\s\S]*?<\/h3>/, '') : '<p>' + Explain.reason(g.ctx) + '</p>';
      else if (m.game === 'threecard') html += threecardText(d, g);
      else if (m.game === 'videopoker') html += VideoPoker.whyHtml(d.hand, m.chosen, d.table, d.coins, d.denom).replace(/^<h2[\s\S]*?<\/h2>/, '');
      else html += holdemText(d, ans, true);
    } else {
      C.markMistake(m.id, false);
      html += '<h2 class="bad-h">' + pick(SOFT) + '</h2>';
      if (d.kind === 'ins' || d.kind === 'even') html += insuranceText(d, ans);
      else if (m.game === 'blackjack') html += asSection(Explain.whyMove(g.ctx, g.move));
      else if (m.game === 'threecard') html += threecardText(d, g);
      else if (m.game === 'videopoker') html += asSection(VideoPoker.whyHtml(d.hand, ans, d.table, d.coins, d.denom));
      else html += holdemText(d, ans, false);
      html += '<p class="hint">This spot stays in your practice pile. You\'ll see it again.</p>';
    }
    var last = pos >= queue.length - 1;
    C.openModal(html, '<button class="btn primary" id="drillNext">' + (last ? 'Finish' : 'Next spot') + '</button>');
    $('drillNext').onclick = next;
    refreshBadges();
  }
  function next() {
    pos++;
    if (pos < queue.length) question(queue[pos]); else summary();
  }
  function summary() {
    var left = C.openMistakes(scope).length;
    var msg = tally.tried === 0 ? 'No answers this round.' :
      tally.right === tally.tried ? 'You fixed all ' + tally.tried + '. Those spots won\'t cost you at a real table.' :
      'You fixed ' + tally.right + ' of ' + tally.tried + '. The rest stay in your pile for next time.';
    C.openModal('<h2>Practice done</h2><p>' + msg + '</p>' +
      '<p class="hint">' + (left ? left + ' spot' + (left > 1 ? 's' : '') + ' left to practice. ' : 'Your practice pile is empty. ') + 'You\'ve learned ' + C.learnedCount() + ' spot' + (C.learnedCount() === 1 ? '' : 's') + ' from past mistakes so far.</p>',
      left ? '<button class="btn" id="drillAgain">Practice again</button><button class="btn primary" id="drillDone">Done</button>' : '<button class="btn primary" id="drillDone">Done</button>');
    $('drillDone').onclick = C.closeModal;
    if ($('drillAgain')) $('drillAgain').onclick = function () { start(scope); };
    refreshBadges();
    if (root.Lobby && !$('view-lobby').hidden) root.Lobby.render();
  }

  // ---------- entry points ----------
  function start(game) {
    scope = game || null; pos = 0; tally = { right: 0, tried: 0 };
    var list = C.openMistakes(scope);
    if (!list.length) {
      C.openModal('<h2>No mistakes to practice</h2><p>' + (C.learnedCount() ? 'You\'ve cleared every spot you missed. Nice work.' : 'When you make a decision the math disagrees with' + (scope === 'holdem' ? ' (calling or folding against the pot odds)' : scope === 'threecard' ? ' (playing or folding)' : '') + ', it lands here so you can try it again later.') + '</p>' +
        '<p class="hint">Mistakes are saved whether the coach is on or off.</p>');
      return;
    }
    // Most-missed spots first among a shuffled set, at most 10 per round.
    queue = C.shuffle(list.slice()).sort(function (a, b) { return b.misses - a.misses; }).slice(0, 10);
    queue = C.shuffle(queue);
    question(queue[0]);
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
    var game = b.dataset.drill || null;
    if (C.busy()) { C.toast('Finish this round first, then practice.', 'bad'); return; }
    start(game);
  });
  window.addEventListener('hashchange', refreshBadges);
  refreshBadges();

  root.Drills = { start: start, refresh: refreshBadges };
})(this);
