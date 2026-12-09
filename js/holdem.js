/*
 * No-limit Texas Hold'em cash game against computer players.
 * With the coach on, the table shows your equity (chance to win against random hands), pot odds, draws and a suggested action.
 * The casino's cut is the rake: 10% of each pot that sees a flop, capped at $5 ("no flop, no drop").
 */
(function () {
  'use strict';
  var C = Core, $ = C.$, money = C.money, wallet = C.wallet, P = Poker;

  var STAKES = [{ sb: 1, bb: 2, min: 40, max: 200 }, { sb: 2, bb: 5, min: 100, max: 500 }, { sb: 5, bb: 10, min: 200, max: 1000 }];
  var RAKE_PCT = 0.10, RAKE_CAP = 5;
  var BOT_NAMES = ['Ava', 'Ben', 'Cruz', 'Dana', 'Eli', 'Faye', 'Gus', 'Hana', 'Ike', 'Jo', 'Kai', 'Lou', 'Mo', 'Nia', 'Oz', 'Pia'];
  var SUIT = ['♠︎', '♥︎', '♦︎', '♣︎'], SUIT_COLOR = ['black', 'red', 'red', 'black'];

  var DEFAULT_BUYIN = 100;
  var cfg = Object.assign({ stakes: 0, opponents: 5, buyin: DEFAULT_BUYIN }, C.load('heCfg', {}));
  var T = null; // table state while seated
  // Every hand gets an id. Async steps (dealing, the betting loop, streets, showdown) check it after each
  // pause and stop if a newer hand or a new table has started, so two loops can never deal into one board.
  var handSeq = 0, looping = 0;
  function stale(id, t) { return id !== handSeq || T !== t || !T; }
  var visible = false, busy = false, waiting = false, handOver = true, prevBets = [];
  var PHONE = window.matchMedia ? window.matchMedia('(max-width: 560px)') : { matches: false };

  function stakes() { return STAKES[T ? T.stakesIdx : cfg.stakes]; }
  function you() { return T && T.seats[0]; }
  // The stack at the table is still your money: persist it so closing the page mid-session doesn't lose it.
  function syncWallet() { wallet.atTable = T ? you().stack + (handOver ? 0 : you().contrib) : 0; C.save('heStack', wallet.atTable); C.renderTop(); }
  (function returnStrandedStack() { var st = C.load('heStack', 0); if (st > 0) { wallet.give(st); C.save('heStack', 0); } })();

  // ---------- table setup ----------
  function newBot(i) {
    var st = stakes(), used = T ? T.seats.map(function (s) { return s.name; }) : [];
    var name = BOT_NAMES.filter(function (n) { return used.indexOf(n) < 0; })[Math.floor(Math.random() * 8)] || 'Player ' + i;
    var stack = Math.round((st.min + Math.random() * (st.max - st.min)) / st.bb) * st.bb;
    return seat(name, stack, true);
  }
  function seat(name, stack, bot) { return { name: name, stack: stack, bot: bot, cards: [], folded: false, allIn: false, bet: 0, contrib: 0, acted: false, last: '', kind: '', loose: 0.85 + Math.random() * 0.4 }; }

  function sitDown() {
    var st = STAKES[cfg.stakes], amt = Math.max(st.min, Math.min(st.max, cfg.buyin));
    if (amt > wallet.balance) { C.toast('You need at least ' + money(st.min) + ' to sit at this table.', 'bad'); return; }
    wallet.take(amt);
    T = { stakesIdx: cfg.stakes, seats: [seat('You', amt, false)], button: 0, board: [], deck: [], street: '', currentBet: 0, minRaise: 0, toAct: -1, log: '', results: [] };
    for (var i = 1; i <= cfg.opponents; i++) T.seats.push(newBot(i));
    T.button = C.randInt(T.seats.length);
    handOver = true; busy = false; waiting = false; prevBets = []; seenCards = {}; syncWallet(); render();
    startHand();
  }
  function leaveTable() {
    if (!T) return;
    if (!handOver) { C.toast('Finish this hand first, or fold.', 'bad'); return; }
    wallet.give(you().stack);
    C.toast('You left the table with ' + money(you().stack) + '.', '', 2500);
    T = null; syncWallet(); render();
  }

  // ---------- dealing ----------
  function shuffle() { var d = []; for (var i = 0; i < 52; i++) d.push(i); for (i = 51; i > 0; i--) { var j = C.randInt(i + 1); var t = d[i]; d[i] = d[j]; d[j] = t; } return d; }
  function next(i) { return (i + 1) % T.seats.length; }
  function inHand(s) { return !s.folded && s.cards.length; }
  // Once you've folded, the rest of the hand plays out three times as fast.
  function youOut() { var me = T && T.seats && T.seats.filter(function (s) { return !s.bot; })[0]; return !!(me && me.folded); }
  function wait(ms) { return C.sleep(youOut() ? ms / 3 : ms); }
  function canAct(s) { return inHand(s) && !s.allIn; }

  async function startHand() {
    if (!T || busy || !handOver) return; // never deal twice (a double tap on Deal next hand)
    var st = stakes();
    // replace busted computer players, check your stack
    T.seats.forEach(function (s, i) { if (s.bot && s.stack < st.bb) T.seats[i] = newBot(i); });
    if (you().stack < st.bb) { rebuyPrompt(); return; }
    busy = true; handOver = false;
    var hid = ++handSeq, ht = T;
    T.seats.forEach(function (s) { s.cards = []; s.folded = false; s.allIn = false; s.bet = 0; s.contrib = 0; s.acted = false; s.last = ''; s.kind = ''; s.won = 0; s.show = false; });
    T.flash = null; T.thinking = null; seenCards = {}; prevBets = [];
    T.board = []; T.deck = shuffle(); T.results = []; T.rake = 0;
    T.chipsAtStart = T.seats.reduce(function (a, x) { return a + x.stack; }, 0);
    T.button = next(T.button);
    var n = T.seats.length, sbI = n === 2 ? T.button : next(T.button), bbI = next(sbI);
    T.sbI = sbI; T.bbI = bbI; T.street = 'preflop'; T.trail = [];
    T.log = 'New hand. ' + T.seats[T.button].name + (T.seats[T.button].bot ? ' has' : ' have') + ' the dealer button.';
    syncWallet(); render(); await wait(600); if (stale(hid, ht)) return;
    // The two seats left of the button post the blinds: forced bets that start the pot.
    commit(T.seats[sbI], Math.min(st.sb, T.seats[sbI].stack)); T.seats[sbI].last = 'Small blind ' + money(T.seats[sbI].bet); T.seats[sbI].kind = 'blind';
    T.log = T.seats[sbI].name + (T.seats[sbI].bot ? ' posts' : ' post') + ' the small blind (' + money(st.sb) + ').'; render(); await wait(650); if (stale(hid, ht)) return;
    commit(T.seats[bbI], Math.min(st.bb, T.seats[bbI].stack)); T.seats[bbI].last = 'Big blind ' + money(T.seats[bbI].bet); T.seats[bbI].kind = 'blind';
    T.log = T.seats[bbI].name + (T.seats[bbI].bot ? ' posts' : ' post') + ' the big blind (' + money(st.bb) + ').'; render(); await wait(650); if (stale(hid, ht)) return;
    T.currentBet = st.bb; T.minRaise = st.bb;
    syncWallet(); T.log = 'Dealing two cards to each player.'; render();
    for (var r = 0; r < 2; r++) { var i = next(T.button); for (var k = 0; k < n; k++) { T.seats[i].cards.push(T.deck.pop()); render(); await wait(150); if (stale(hid, ht)) return; i = next(i); } }
    await wait(300); if (stale(hid, ht)) return;
    var yc = you().cards; C.tally('holdem', 'hands');
    if (P.rank(yc[0]) === P.rank(yc[1])) C.tally('holdem', 'pair'); else if (P.suit(yc[0]) === P.suit(yc[1])) C.tally('holdem', 'suited');
    busy = false;
    T.toAct = next(bbI);
    loop();
  }
  function commit(s, amt) { s.stack -= amt; s.bet += amt; s.contrib += amt; if (s.stack <= 0) { s.stack = 0; s.allIn = true; } }
  function pot() { return T.seats.reduce(function (a, s) { return a + s.contrib; }, 0); }

  // ---------- betting loop ----------
  function roundDone() {
    var actors = T.seats.filter(canAct);
    if (!actors.length) return true;
    if (actors.length === 1 && actors[0].bet >= T.currentBet && T.seats.filter(inHand).length > 1) return true;
    return actors.every(function (s) { return s.acted && s.bet === T.currentBet; });
  }
  async function loop() {
    var id = handSeq, t = T;
    if (looping === id) return; // this hand's loop is already running
    looping = id;
    try { await runLoop(id, t); } finally { if (looping === id) looping = 0; }
  }
  async function runLoop(id, t) {
    while (!stale(id, t) && !handOver) {
      if (T.seats.filter(inHand).length === 1) return finishFold(id, t);
      if (roundDone()) { var more = await nextStreet(id, t); if (!more || stale(id, t)) return; continue; }
      var s = T.seats[T.toAct];
      if (!canAct(s)) { T.toAct = next(T.toAct); continue; }
      if (!s.bot) { waiting = true; render(); return; }
      busy = true; T.thinking = T.toAct; render();
      await wait(1150);
      if (stale(id, t)) return;
      T.thinking = null;
      botAct(s);
      busy = false;
      T.toAct = next(T.toAct);
      render();
      await wait(450);
      if (stale(id, t)) return;
    }
  }
  async function nextStreet(id, t) {
    await sweepBets(); if (stale(id, t)) return false;
    T.seats.forEach(function (s) { s.bet = 0; s.acted = false; if (inHand(s) && !s.allIn && s.kind !== 'fold') { s.last = ''; s.kind = ''; } });
    T.flash = null;
    T.currentBet = 0; T.minRaise = stakes().bb;
    var order = { preflop: 'flop', flop: 'turn', turn: 'river', river: 'showdown' };
    T.street = order[T.street];
    if (T.street === 'showdown') { await showdown(id, t); return false; }
    T.deck.pop(); // burn
    var n = T.street === 'flop' ? 3 : 1;
    T.log = 'Dealing the ' + T.street + '.'; render(); await wait(400); if (stale(id, t)) return false;
    for (var i = 0; i < n && T.board.length < 5; i++) { T.board.push(T.deck.pop()); render(); await wait(380); if (stale(id, t)) return false; }
    T.toAct = next(T.button);
    var fi = T.toAct, guard = 0;
    while (!canAct(T.seats[fi]) && guard++ < T.seats.length) fi = next(fi);
    var first = T.seats[fi];
    T.log = 'The ' + T.street + (T.seats.filter(canAct).length > 1 ? '. ' + first.name + (first.bot ? ' acts' : ' act') + ' first.' : '.');
    render(); await wait(T.seats.filter(canAct).length <= 1 ? 900 : 500);
    return !stale(id, t);
  }

  function apply(s, action, to) {
    var toCall = T.currentBet - s.bet, he = s.bot, said;
    if (action === 'fold') { s.folded = true; s.last = 'Fold'; s.kind = 'fold'; said = he ? 'folds' : 'fold'; }
    else if (action === 'check') { s.last = 'Check'; s.kind = 'check'; said = he ? 'checks' : 'check'; }
    else if (action === 'call') {
      var c = Math.min(toCall, s.stack); commit(s, c);
      s.last = s.allIn ? 'All-in ' + money(s.bet) : 'Call ' + money(c); s.kind = s.allIn ? 'allin' : 'call';
      said = s.allIn ? (he ? 'calls all-in for ' : 'call all-in for ') + money(c) : (he ? 'calls ' : 'call ') + money(c);
    }
    else if (action === 'raise') {
      to = Math.min(to, s.bet + s.stack);
      var raiseBy = to - T.currentBet;
      commit(s, to - s.bet);
      if (raiseBy >= T.minRaise) { T.minRaise = raiseBy; T.seats.forEach(function (o) { if (o !== s) o.acted = false; }); }
      var wasBet = T.currentBet === 0;
      T.currentBet = Math.max(T.currentBet, to);
      s.last = (s.allIn ? 'All-in ' : wasBet ? 'Bet ' : 'Raise to ') + money(s.bet); s.kind = s.allIn ? 'allin' : 'raise';
      said = s.allIn ? (he ? 'goes all-in for ' : 'go all-in for ') + money(s.bet) : wasBet ? (he ? 'bets ' : 'bet ') + money(s.bet) : (he ? 'raises to ' : 'raise to ') + money(s.bet);
    }
    s.acted = true;
    T.flash = T.seats.indexOf(s);
    T.log = s.name + ' ' + said + '.';
  }

  // ---------- advice (shared by the coach and the computer players) ----------
  function situation(s, iters) {
    var opps = T.seats.filter(function (o) { return o !== s && inHand(o); }).length;
    var eq = P.equity(s.cards, T.board, Math.max(opps, 1), iters);
    var toCall = Math.min(T.currentBet - s.bet, s.stack), potNow = pot();
    var potOdds = toCall > 0 ? toCall / (potNow + toCall) : 0;
    var n = T.seats.length, seatsAfterButton = (T.seats.indexOf(s) - T.button + n) % n;
    var late = seatsAfterButton === 0 || seatsAfterButton >= n - 2 && n > 3;
    return { eq: eq, opps: opps, toCall: toCall, pot: potNow, potOdds: potOdds, rel: eq.equity * (opps + 1), late: late, tier: P.startingTier(s.cards) };
  }
  function raiseSize(s, x) {
    var st = stakes(), p = pot();
    var size = T.street === 'preflop'
      ? (T.currentBet <= st.bb ? st.bb * 3 : T.currentBet * 3)
      : T.currentBet === 0 ? Math.round(p * 0.66) : T.currentBet * 3;
    if (x) size = Math.round(size * x);
    size = Math.max(size, T.currentBet + T.minRaise);
    return Math.min(size, s.bet + s.stack);
  }
  // Each advice carries why: open, 3bet, value, semi (semi-bluff), control (keep the pot small), price (pot odds), weak.
  function recommend(s, sit) {
    var st = stakes(), free = sit.toCall === 0, raiseTo = raiseSize(s);
    var canRaise = s.stack > sit.toCall;
    if (T.street === 'preflop') {
      var unopened = T.currentBet <= st.bb;
      if (sit.tier <= 2) return canRaise ? { id: 'raise', to: raiseTo, why: unopened ? 'open' : '3bet' } : { id: 'call', why: 'price' };
      if (sit.tier === 3) {
        if (unopened) return canRaise && (sit.late || !free) ? { id: 'raise', to: raiseTo, why: 'open' } : free ? { id: 'check' } : { id: 'call' };
        return sit.eq.equity >= sit.potOdds ? { id: 'call' } : { id: 'fold' };
      }
      if (free) return { id: 'check' };
      // Cheap spots against few players (like completing the small blind) are worth a call when the price is right.
      var cheap = sit.toCall <= st.bb * 2 && sit.eq.equity >= sit.potOdds + 0.05;
      if (sit.tier === 4) return (sit.late || sit.opps <= 2) && cheap ? { id: 'call' } : { id: 'fold' };
      return sit.opps <= 2 && cheap ? { id: 'call' } : { id: 'fold' };
    }
    var o = T.board.length < 5 ? P.outs(s.cards, T.board) : null, outs = o ? o.total : 0;
    if (free) {
      if (sit.rel > 1.3 && canRaise) return { id: 'raise', to: raiseTo, why: 'value' };
      if (outs >= 8 && sit.opps <= 2 && canRaise) return { id: 'raise', to: raiseTo, why: 'semi' };
      return { id: 'check', why: 'control' };
    }
    if (sit.eq.equity < sit.potOdds) return { id: 'fold', why: 'price' };
    if (sit.rel > 1.8 && canRaise) return { id: 'raise', to: raiseTo, why: 'value' };
    if (outs >= 12 && sit.opps <= 2 && canRaise && T.board.length === 3) return { id: 'raise', to: raiseTo, why: 'semi' };
    return { id: 'call', why: 'control' };
  }

  function botAct(s) {
    var sit = situation(s, 300), rec = recommend(s, sit), r = Math.random();
    // a little personality so the computer players aren't predictable
    if (rec.id === 'raise' && r < 0.15) rec = { id: sit.toCall ? 'call' : 'check' };
    else if (rec.id === 'check' && r < 0.07 * s.loose && s.stack > 0) rec = { id: 'raise', to: raiseSize(s, 0.6) };
    else if (rec.id === 'fold' && sit.potOdds < 0.3 && r < 0.12 * s.loose) rec = { id: 'call' };
    if (rec.id === 'check' && sit.toCall > 0) rec = { id: 'call' };
    if (rec.id === 'raise' && rec.to <= T.currentBet) rec = { id: sit.toCall ? 'call' : 'check' };
    apply(s, rec.id, rec.to);
  }

  // ---------- your actions ----------
  async function act(id, to) {
    if (!waiting || busy || $('modal').open) return;
    var s = you(), sit = situation(s, 2500);
    waiting = false; busy = true;
    // grade call/fold decisions against pot odds (only when facing a bet; 3% leeway for close calls)
    if (sit.toCall > 0) {
      var eq = sit.eq.equity, need = sit.potOdds;
      var correct = id === 'fold' ? eq < need + 0.03 : eq >= need - 0.03;
      C.recordDecision('holdem', correct, Math.abs(eq * (sit.pot + sit.toCall) - sit.toCall));
      if (!correct) C.addMistake('holdem', P.handCode(s.cards) + '|' + T.board.join('.') + '|' + sit.toCall,
        { kind: 'callfold', hole: s.cards.slice(), board: T.board.slice(), street: T.street, toCall: sit.toCall, pot: sit.pot, opps: sit.opps, eq: eq, need: need },
        id === 'fold' ? 'fold' : 'call', id === 'fold' ? 'call' : 'fold');
      if (C.feedback() && !correct) {
        if (C.prefs.autoExplain) await C.openModal(mistakeHtml(id, sit), '<label class="check"><input type="checkbox" id="autoExplainBoxHe" checked> Explain automatically when I make a mistake</label>');
        else { C.toast('The pot odds said ' + (id === 'fold' ? 'call' : 'fold') + '. <button class="btn small" id="toastWhy">Why?</button>', 'bad', 6000); $('toastWhy').onclick = function () { C.openModal(mistakeHtml(id, sit)); }; }
      }
    }
    apply(s, id, to);
    T.toAct = next(T.toAct);
    syncWallet(); render();
    await wait(500);
    busy = false;
    loop();
  }
  var TIER_TIP = { 1: 'Raise from any seat.', 2: 'Raise from any seat; you can call a raise.', 3: 'Play it, best from late position.', 4: 'Only play it cheaply from late position.', 5: 'Fold unless you can check for free.' };
  function coachLine(sit, rec, tell, code, tierName) {
    var eq = C.pct(sit.eq.equity);
    if (T.street === 'preflop' && tell) return code + ' is a ' + tierName.toLowerCase() + ' starting hand. ' + TIER_TIP[sit.tier];
    if (sit.toCall > 0) return 'You win ' + eq + ' and the call needs ' + C.pct(sit.potOdds) + '.' + (!tell ? '' : rec.id === 'fold' ? ' That\'s not enough, so fold.' : rec.id === 'raise' ? ' You\'re well ahead, so raise to ' + money(rec.to) + '.' : ' That\'s enough, so call.');
    return 'You win ' + eq + ' against ' + sit.opps + ' player' + (sit.opps > 1 ? 's' : '') + '.' + (!tell ? '' : rec.why === 'value' ? ' Bet ' + money(rec.to) + ' so worse hands pay you.' : rec.why === 'semi' ? ' Bet ' + money(rec.to) + ': your draw hits often, and they may fold now.' : ' Check and keep the pot small.');
  }
  function mistakeHtml(id, sit) {
    var eq = sit.eq.equity, need = sit.potOdds, cost = Math.abs(eq * (sit.pot + sit.toCall) - sit.toCall);
    return '<h2 class="bad-h">' + (id === 'fold' ? 'Call beats fold' : 'Fold beats call') + '</h2>' +
      '<p class="situation">Call ' + money(sit.toCall) + ' to win a pot of ' + money(sit.pot) + '</p>' +
      C.picRows([{ name: 'Call needs', frac: need, cls: 'p', text: C.pct(need) }, { name: 'You had', frac: eq, cls: eq >= need ? 'w' : 'l', text: C.pct(eq) }], 'Chance to win the hand, against ' + sit.opps + ' opponent' + (sit.opps > 1 ? 's' : '')) +
      '<p>' + (id === 'fold' ? 'Your chance beats the price, so calls like this make money over time, even though you lose this hand often.' : 'Your chance is below the price, so calls like this lose money over time, even when one works out.') + '</p>' +
      C.costPill('Costs about ' + money(C.round2(cost)) + ' on this decision', cost < 0.5) +
      C.ruleBox('Call when your chance to win is bigger than call ÷ (pot + call).');
  }

  // ---------- end of hand ----------
  function takeRake(p) { return T.board.length >= 3 ? Math.min(RAKE_CAP, Math.floor(p * RAKE_PCT)) : 0; }
  async function finishFold(id, t) {
    busy = true;
    await wait(400); if (stale(id, t)) { busy = false; return; }
    await sweepBets(); if (stale(id, t)) { busy = false; return; }
    T.seats.forEach(function (s) { s.bet = 0; }); render();
    var w = T.seats.filter(inHand)[0], p = pot(), rake = takeRake(p);
    await glidePot([T.seats.indexOf(w)]); if (stale(id, t)) { busy = false; return; }
    w.stack += p - rake; w.won = p - rake; T.rake = rake;
    T.log = w.name + (w.bot ? ' wins ' : ' win ') + money(p - rake) + (rake ? ' (rake ' + money(rake) + ')' : '') + '. Everyone else folded.';
    busy = false;
    endHand();
  }
  async function showdown(id, t) {
    var players = T.seats.filter(inHand);
    while (T.board.length < 5) { T.deck.pop(); T.board.push(T.deck.pop()); render(); await wait(400); if (stale(id, t)) return; }
    players.forEach(function (s) { s.show = true; s.score = P.evaluate(s.cards.concat(T.board)); s.handName = P.describe(s.score); s.last = s.handName; s.kind = 'show'; });
    T.flash = null; T.log = 'Showdown. Cards up.'; busy = true; render(); await wait(1300); if (stale(id, t)) return;
    // side pots
    var levels = T.seats.map(function (s) { return s.contrib; }).filter(function (c, i, a) { return c > 0 && a.indexOf(c) === i; }).sort(function (a, b) { return a - b; });
    var prev = 0, rake = takeRake(pot()), pots = [];
    levels.forEach(function (lv) {
      var amt = T.seats.reduce(function (a, s) { return a + Math.max(0, Math.min(s.contrib, lv) - prev); }, 0);
      var elig = players.filter(function (s) { return s.contrib >= lv; });
      if (amt > 0) pots.push({ amt: amt, elig: elig });
      prev = lv;
    });
    // merge pots that have the same eligible players
    var merged = [];
    pots.forEach(function (pt) { var last = merged[merged.length - 1]; if (last && last.elig.length === pt.elig.length) last.amt += pt.amt; else merged.push(pt); });
    if (merged.length) merged[0].amt -= rake;
    T.rake = rake;
    var lines = [];
    merged.forEach(function (pt, i) {
      if (!pt.elig.length) return;
      var best = Math.max.apply(null, pt.elig.map(function (s) { return s.score; }));
      var winners = pt.elig.filter(function (s) { return s.score === best; });
      var share = Math.floor(pt.amt / winners.length), rem = pt.amt - share * winners.length;
      winners.forEach(function (w, k) { var g = share + (k === 0 ? rem : 0); w.stack += g; w.won += g; });
      lines.push((merged.length > 1 ? (i === 0 ? 'Main pot' : 'Side pot') + ': ' : '') + winners.map(function (w) { return w.name; }).join(' and ') + ' win' + (winners.length === 1 && winners[0].bot ? 's' : '') + ' ' + money(pt.amt) + ' with ' + winners[0].handName);
    });
    T.log = lines.join('. ') + '.' + (rake ? ' Rake ' + money(rake) + '.' : '');
    await glidePot(T.seats.map(function (s, i) { return s.won > 0 ? i : -1; }).filter(function (i) { return i >= 0; }));
    if (stale(id, t)) { busy = false; return; }
    busy = false;
    endHand();
  }
  function endHand() {
    handOver = true; waiting = false; T.thinking = null;
    T.seats.forEach(function (s) { if (s.won > 0) { s.kind = 'win'; s.last = 'Wins ' + money(s.won); } });
    var chipsNow = T.seats.reduce(function (a, x) { return a + x.stack; }, 0);
    if (Math.abs(chipsNow + T.rake - T.chipsAtStart) > 0.001) console.error('Chip count mismatch', T.chipsAtStart, chipsNow, T.rake);
    if (window.HEC) window.HEC.hands.push({ start: T.chipsAtStart, end: chipsNow, rake: T.rake, you: you().won - you().contrib, log: T.log });
    var y = you();
    if (y.contrib > 0) {
      var paidRake = y.won > 0 && T.rake ? T.rake : 0;
      C.recordRound('holdem', { wagered: y.contrib, net: y.won - y.contrib, edge: paidRake / y.contrib });
      var b = C.bucket('holdem'); b.rake = C.round2((b.rake || 0) + paidRake);
      if (y.won - y.contrib > 0) C.toast('You won ' + money(y.won - y.contrib) + '.', 'good', 2500);
    }
    syncWallet(); render();
  }
  // Out of chips: buy back in for an amount you choose (between the table minimum and maximum), or leave.
  function rebuyPrompt() {
    var st = stakes(), hi = Math.min(st.max, wallet.balance);
    function leave() { C.closeModal(); T = null; syncWallet(); render(); C.checkBroke(1); }
    if (hi < st.min) {
      C.openModal('<h2>Your stack is gone</h2><p>This table needs at least ' + money(st.min) + ' to buy back in, and your bankroll has ' + money(wallet.balance) + '.</p>', '<button class="btn primary" id="heLeaveBroke">Leave table</button>', { required: true });
      $('heLeaveBroke').onclick = function () { C.closeModal(); T = null; syncWallet(); render(); C.checkBroke(st.min); };
      return;
    }
    var presets = [st.min, st.max / 2, st.max].filter(function (v, i, arr) { return v <= hi && arr.indexOf(v) === i; });
    var amt = st.min;
    C.openModal('<h2>Your stack is gone</h2><p class="situation">Buy back in from your bankroll (' + money(wallet.balance) + '), or leave the table. At ' + money(st.sb) + '/' + money(st.bb) + ' you can buy in for ' + money(st.min) + ' to ' + money(hi) + '.</p>' +
      '<div class="he-field"><span>Amount</span><div class="seg">' + presets.map(function (v) { return '<button type="button" data-buy-amt="' + v + '">' + money(v) + '</button>'; }).join('') + '</div></div>' +
      '<div class="he-field"><span>Or type an amount</span><div class="he-add-row"><span>$</span><input id="heBuyAmt" type="number" inputmode="numeric" min="' + st.min + '" max="' + hi + '" step="1"></div><small id="heBuyNote"></small></div>',
      '<button class="btn primary" id="heBuyGo">Buy in</button> <button class="link" id="heLeaveBroke">Leave table</button>', { required: true });
    function show(note) {
      $('heBuyNote').textContent = note || Math.round(amt / st.bb) + ' big blinds.';
      $('heBuyGo').textContent = 'Buy in for ' + money(amt); $('heBuyGo').disabled = amt < st.min || amt > hi;
      $('modalBody').querySelectorAll('[data-buy-amt]').forEach(function (b) { b.classList.toggle('on', +b.dataset.buyAmt === amt); });
    }
    $('modalBody').querySelectorAll('[data-buy-amt]').forEach(function (b) { b.onclick = function () { amt = +b.dataset.buyAmt; $('heBuyAmt').value = amt; show(); }; });
    $('heBuyAmt').value = amt;
    $('heBuyAmt').oninput = function () {
      amt = Math.floor(+this.value || 0);
      show(amt < st.min ? 'The table minimum is ' + money(st.min) + '.' : amt > hi ? 'The most you can buy in for is ' + money(hi) + '.' : '');
    };
    $('heBuyGo').onclick = function () {
      if (amt < st.min || amt > hi || !T) return;
      wallet.take(amt); you().stack += amt; syncWallet(); C.closeModal(); render();
    };
    $('heLeaveBroke').onclick = leave;
    show();
  }

  // ---------- rendering ----------
  function cardHtml(c, hidden, small) {
    var cls = 'card' + (small ? ' sm' : '');
    if (hidden) return '<div class="' + cls + ' back"></div>';
    var r = P.RANK_CH[P.rank(c)], s = SUIT[P.suit(c)], face = 'JQK'.indexOf(r) >= 0;
    return '<div class="' + cls + ' ' + SUIT_COLOR[P.suit(c)] + (face ? ' face' : '') + '" data-c="' + c + '"><div class="corner tl">' + r + '<small>' + s + '</small></div><div class="pip">' + (face ? Core.faceArt(r, s) : s) + '</div><div class="corner br">' + r + '<small>' + s + '</small></div></div>';
  }
  // Seat spots around an oval: you at the bottom, the others clockwise (the direction the action moves).
  function spots(n) {
    var ph = PHONE.matches, rx = ph ? 40 : 44, ry = ph ? 41 : 38, out = [];
    // Leave room around your seat at the bottom (more on a phone, where seats are close together).
    var gap = ph ? Math.max(360 / n, 62) : 360 / n;
    for (var i = 0; i < n; i++) {
      var deg = i === 0 ? 90 : n === 2 ? 270 : 90 + gap + (i - 1) * (360 - 2 * gap) / (n - 2);
      var a = deg * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), bf = i === 0 ? (ph ? 0.5 : 0.48) : (ph ? 0.6 : 0.62);
      // cards sit just inside the rail; the name plate sits outside it
      var po = ph ? 1.1 : 1.14, ci = ph ? 0.9 : 0.86, cix = ph ? 0.68 : ci; // phones: pull side cards in so the plates fit beside them
      out.push({ x: 50 + rx * c, y: 50 + ry * sn, cx: 50 + rx * cix * c, cy: 50 + ry * ci * sn,
        px: Math.max(ph ? 9 : 7, Math.min(ph ? 91 : 93, 50 + rx * po * c)), py: Math.max(4, Math.min(92, 50 + ry * po * sn)), bx: 50 + rx * bf * c, by: 50 + ry * bf * sn, dx: 50 + rx * (bf + 0.14) * Math.cos(a + 0.3), dy: 50 + ry * (bf + 0.14) * Math.sin(a + 0.3) });
    }
    return out;
  }
  // Name plates sit outside the rail. If a plate still lands on that player's cards (narrow screens,
  // side seats), slide the cards toward the middle of the table until they're clear.
  function unstack(felt) {
    var fr = felt.getBoundingClientRect(), cxF = fr.left + fr.width / 2, cyF = fr.top + fr.height / 2;
    felt.querySelectorAll('.he-seatplate').forEach(function (pl) {
      var seat = $('heSeat' + pl.dataset.seat); if (!seat) return;
      var cards = seat.querySelector('.he-cards'), a = pl.getBoundingClientRect(), b = cards.getBoundingClientRect();
      if (!b.width) return;
      var ox = Math.min(a.right, b.right) - Math.max(a.left, b.left), oy = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (ox <= -4 || oy <= -4) return;
      var mx = (b.left + b.width / 2) - cxF, my = (b.top + b.height / 2) - cyF, dx = 0, dy = 0;
      // move along whichever axis needs the smaller shift, toward the center
      if (ox + 6 < oy + 6 && Math.abs(mx) > 20) dx = (mx > 0 ? -1 : 1) * (ox + 6); else dy = (my > 0 ? -1 : 1) * (oy + 6);
      seat.style.transform = 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px))';
    });
  }
  function collected() { return T.seats.reduce(function (a, s) { return a + s.contrib - s.bet; }, 0); }
  function setupBlurb() {
    return '<p class="he-setup-note"><b>Blinds</b> are forced bets that start every pot. Before the cards are dealt, the two players to the left of the dealer button put in the <b>small blind</b> and the <b>big blind</b>. The button moves one seat each hand, so everyone pays them in turn. There are <b>no antes</b> at this table: antes show up in tournaments and some high-stakes games, not in a regular casino cash game like this one.</p>';
  }
  function render() {
    var sitRow = $('heSitRow'), acts = $('heActions'), felt = $('heFelt');
    $('heEdge').textContent = 'No house edge: you play other players. The casino takes 10% of each pot, max $5.';
    felt.classList.toggle('phone', PHONE.matches);
    if (!T) {
      var st0 = STAKES[cfg.stakes];
      felt.innerHTML = '<div class="he-center"><div class="he-empty"><b>Texas Hold\'em</b><span>Blinds ' + money(st0.sb) + '/' + money(st0.bb) + ', no antes</span></div></div>';
      sitRow.hidden = false; acts.hidden = true;
      sitRow.innerHTML = '<button class="btn primary" id="heSit">Take a seat</button>';
      $('heSit').onclick = openSetup;
      $('heCoach').hidden = !C.teach();
      if (C.teach()) $('heCoach').innerHTML = '<div class="coach-head"><span class="rec">How Hold\'em works</span></div><p>Everyone gets two private cards. Five shared cards come out in stages (the flop, turn and river), with a round of betting after each. Your best five-card hand from all seven cards wins, or you win by making everyone else fold.</p><p>There\'s no house edge here: you\'re playing the other players, not the casino. The casino makes its money from the <b>rake</b>, a cut of each pot. Skill decides who wins over time.</p>' + setupBlurb();
      $('heLeave').disabled = true;
      return;
    }
    $('heLeave').disabled = !handOver;
    var n = T.seats.length, sp = spots(n), ph = PHONE.matches;
    var html = T.seats.map(function (s, i) {
      var p = sp[i], turn = !handOver && i === T.toAct && (waiting || busy) && canAct(s) && (T.thinking === i || (waiting && !s.bot));
      var cards = s.folded && s.bot ? '' : s.cards.map(function (c) { return cardHtml(c, s.bot && !s.show, s.bot); }).join('');
      var pos = i === T.sbI && !handOver ? '<span class="he-pos">SB</span>' : i === T.bbI && !handOver ? '<span class="he-pos">BB</span>' : '';
      var pill = T.thinking === i ? '<span class="he-act thinking"><i></i><i></i><i></i></span>' : s.last ? '<span class="he-act ' + s.kind + (T.flash === i ? ' fresh' : '') + '">' + s.last + '</span>' : '';
      var where = i === 0 ? 'left:' + p.x + '%;bottom:6px' : 'left:' + p.cx + '%;top:' + p.cy + '%';
      var betHtml = s.bet > 0 && !handOver ? C.chipStack(s.bet, { small: true }) : '';
      // Your bet and dealer button sit just above your cards, so your hand never covers them.
      var mineBet = i === 0 ? '<div class="he-bet mine" id="heBet0">' + betHtml + '</div>' + (i === T.button ? '<div class="he-button mine">D</div>' : '') : '';
      var state = (s.folded ? ' folded' : '') + (turn ? ' turn' : '') + (s.won > 0 && handOver ? ' winner' : '');
      var plate = '<div class="he-plate"><span class="he-name">' + s.name + pos + '</span><span class="he-stack" id="heStack' + i + '">' + money(s.stack) + '</span></div>';
      return '<div class="he-seat' + (s.bot ? '' : ' you') + state + '" id="heSeat' + i + '" style="' + where + '">' + mineBet +
        '<div class="he-cards">' + cards + '</div>' + (i === 0 ? plate : '') +
        '<div class="he-pill">' + pill + '</div></div>' +
        (i === 0 ? '' : '<div class="he-seatplate' + state + '" data-seat="' + i + '" style="left:' + p.px + '%;top:' + p.py + '%">' + plate + '</div>') +
        (i === 0 ? '' : '<div class="he-bet" id="heBet' + i + '" style="left:' + p.bx + '%;top:' + p.by + '%">' + betHtml + '</div>' +
        (i === T.button ? '<div class="he-button" style="left:' + p.dx + '%;top:' + p.dy + '%">D</div>' : ''));
    }).join('');
    var potAmt = handOver ? 0 : collected();
    html += '<div class="he-center"><div class="he-pot" id="hePot">' + (potAmt > 0 ? '<span id="hePotChips">' + C.chipStack(potAmt, { noAmt: true, max: 12 }) + '</span><b>Pot ' + money(potAmt) + '</b>' : '<span id="hePotChips"></span>') + '</div>' +
      '<div class="hand he-community" id="heCommunity">' + T.board.map(function (c) { return cardHtml(c, false, ph); }).join('') + ('<div class="card slot' + (ph ? ' sm' : '') + '"></div>').repeat(Math.max(0, 5 - T.board.length)) + '</div>' +
      '<div class="he-log" id="heLog">' + T.log + '</div></div>';
    felt.innerHTML = html;
    unstack(felt);
    // chips fly from a player's stack to their bet whenever they put money in
    T.seats.forEach(function (s, i) {
      var was = prevBets[i] || 0;
      if (!handOver && s.bet > was) C.flyChip($('heStack' + i), $('heBet' + i), s.bet - was);
    });
    prevBets = T.seats.map(function (s) { return handOver ? 0 : s.bet; });
    // animate only newly shown cards
    document.querySelectorAll('#view-holdem .card[data-c]').forEach(function (el) { var k = el.parentNode.parentNode.id + el.parentNode.id + el.dataset.c; if (!seenCards[k]) { el.classList.add('deal-in'); seenCards[k] = 1; } });

    if (handOver) {
      acts.hidden = true; sitRow.hidden = false;
      sitRow.innerHTML = '<span class="bet-amount">Your stack <b>' + money(you().stack) + '</b></span><button class="link" id="heTopUp">Add chips</button><button class="btn primary" id="heNext">Deal next hand</button>';
      $('heNext').onclick = function () { startHand(); };
      $('heTopUp').onclick = topUp;
      renderCoach(null);
      return;
    }
    sitRow.hidden = true;
    var mine = waiting && T.seats[T.toAct] === you();
    acts.hidden = !mine;
    if (mine) renderActions(); else $('heCoach').hidden = true;
  }

  // ---------- chip movement ----------
  function reduced() { return window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  // Slide a copy of an element's chips to another element, then drop the copy.
  function glide(fromEl, toEl, ms) {
    if (!fromEl || !toEl || reduced() || !document.body.animate) return;
    var a = fromEl.getBoundingClientRect(), b = toEl.getBoundingClientRect();
    if (!a.width || !b.width) return;
    var ghost = fromEl.cloneNode(true);
    ghost.removeAttribute('id'); ghost.classList.add('he-ghost');
    ghost.style.left = a.left + 'px'; ghost.style.top = a.top + 'px'; ghost.style.width = a.width + 'px'; ghost.style.height = a.height + 'px';
    document.body.appendChild(ghost);
    var dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    var anim = ghost.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: 'translate(' + dx + 'px,' + dy + 'px)', opacity: 0.85 }], { duration: ms / (C.prefs.speed || 1), easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' });
    anim.onfinish = function () { ghost.remove(); };
    setTimeout(function () { ghost.remove(); }, ms / (C.prefs.speed || 1) + 200);
  }
  // End of a betting round: every bet in front of a player slides into the pot.
  async function sweepBets() {
    if (!T || !T.seats.some(function (s) { return s.bet > 0; })) return;
    var target = $('hePotChips') || $('heCommunity');
    T.seats.forEach(function (s, i) { var el = $('heBet' + i); if (s.bet > 0 && el) { glide(el.querySelector('.chip-stack') || el, target, 520); el.style.visibility = 'hidden'; } });
    await wait(560);
  }
  // The pot slides to the winner(s).
  async function glidePot(idx) {
    var potEl = $('hePot');
    if (!potEl || !idx.length) return;
    idx.forEach(function (i) { glide(potEl.querySelector('.chip-stack') || potEl, $('heStack' + i), 650); });
    potEl.style.visibility = 'hidden';
    await wait(720);
  }

  // ---------- sitting down ----------
  function openSetup() {
    if (T) return;
    function defAmt(i) { var st = STAKES[i]; return Math.max(st.min, Math.min(st.max, DEFAULT_BUYIN)); }
    var draft = { stakes: cfg.stakes, opponents: cfg.opponents, amt: defAmt(cfg.stakes) };
    function body() {
      var st = STAKES[draft.stakes], amt = Math.min(draft.amt, wallet.balance);
      var presets = [st.min, DEFAULT_BUYIN, st.max / 2, st.max].filter(function (v, i, a) { return v >= st.min && v <= st.max && a.indexOf(v) === i; }).sort(function (x, y) { return x - y; });
      return '<h2>Take a seat</h2><p class="situation">No-limit Texas Hold\'em against computer players. Your buy-in comes out of your bankroll and goes back when you leave the table.</p>' +
        '<div class="he-setup"><div class="he-field"><span>Stakes (small blind / big blind)</span><div class="seg">' + STAKES.map(function (x, i) { return '<button type="button" data-st="' + i + '" class="' + (i === draft.stakes ? 'on' : '') + '">' + money(x.sb) + '/' + money(x.bb) + '</button>'; }).join('') + '</div></div>' +
        '<div class="he-field"><span>Opponents</span><div class="seg">' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (k) { return '<button type="button" data-op="' + k + '" class="' + (k === draft.opponents ? 'on' : '') + '">' + k + '</button>'; }).join('') + '</div></div>' +
        '<div class="he-field"><span>Buy-in (' + money(st.min) + ' to ' + money(st.max) + ')</span><div class="seg">' + presets.map(function (v) { return '<button type="button" data-buy="' + v + '" class="' + (v === draft.amt ? 'on' : '') + '">' + money(v) + '</button>'; }).join('') + '</div>' +
        '<label class="he-type" for="heBuyIn">Or type an amount</label><div class="he-add-row"><span>$</span><input id="heBuyIn" type="number" inputmode="numeric" min="' + st.min + '" max="' + st.max + '" step="1" value="' + draft.amt + '" aria-label="Buy-in amount"></div>' +
        '<small id="heBuyNote">' + buyNote(st, draft.amt) + '</small></div></div>' + setupBlurb();
    }
    function buyNote(st, v) {
      if (!(v >= st.min)) return 'The minimum here is ' + money(st.min) + '.';
      if (v > st.max) return 'The maximum here is ' + money(st.max) + '.';
      return Math.floor(v / st.bb) + ' big blinds.' + (v > wallet.balance ? ' Your bankroll only covers ' + money(wallet.balance) + '.' : '');
    }
    function paint() {
      $('modalBody').innerHTML = body();
      $('modalBody').querySelectorAll('[data-st]').forEach(function (b) { b.onclick = function () { draft.stakes = +b.dataset.st; draft.amt = defAmt(draft.stakes); paint(); }; });
      $('heBuyIn').oninput = function () { var st = STAKES[draft.stakes]; draft.amt = Math.floor(+this.value || 0); $('heBuyNote').textContent = buyNote(st, draft.amt); $('modalBody').querySelectorAll('[data-buy]').forEach(function (b) { b.classList.toggle('on', +b.dataset.buy === draft.amt); }); };
      $('modalBody').querySelectorAll('[data-op]').forEach(function (b) { b.onclick = function () { draft.opponents = +b.dataset.op; paint(); }; });
      $('modalBody').querySelectorAll('[data-buy]').forEach(function (b) { b.onclick = function () { draft.amt = +b.dataset.buy; paint(); }; });
    }
    C.openModal(body(), '<button class="btn primary" id="heSitGo">Sit down</button> <button class="link" id="heSitLater">Not now</button>');
    paint();
    $('heSitLater').onclick = function () { C.closeModal(); };
    $('heSitGo').onclick = function () {
      var st = STAKES[draft.stakes], want = Math.min(st.max, draft.amt);
      if (!(want >= st.min)) { C.toast('The buy-in here is ' + money(st.min) + ' to ' + money(st.max) + '.', 'bad'); return; }
      cfg.stakes = draft.stakes; cfg.opponents = draft.opponents; cfg.buyin = Math.min(want, wallet.balance); C.save('heCfg', cfg);
      if (cfg.buyin < st.min) { C.toast('You need at least ' + money(st.min) + ' to sit at this table.', 'bad'); return; }
      C.closeModal(); sitDown();
    };
  }
  // Coming to the table from the lobby opens the setup, after the first-visit guide if that's showing.
  function promptSetup() {
    var tries = 0;
    (function waitFor() {
      if (!visible || T) return;
      if ($('modal').open) { if (tries++ < 600) setTimeout(waitFor, 300); return; }
      openSetup();
    })();
  }
  var seenCards = {};

  // Add chips from your bankroll, up to the table maximum. You pick the amount.
  function topUp() {
    var st = stakes(), room = Math.min(st.max - you().stack, wallet.balance);
    if (st.max - you().stack <= 0) { C.toast('You already have the table maximum (' + money(st.max) + ').', '', 2200); return; }
    if (room <= 0) { C.toast('Your bankroll is empty.', 'bad'); return; }
    var presets = [st.bb * 10, st.bb * 25, st.bb * 50].filter(function (v) { return v < room; });
    var amt = presets.length ? presets[0] : room;
    function paint() {
      $('heAddAmt').value = amt;
      $('heAddSum').innerHTML = 'Your stack goes from ' + money(you().stack) + ' to <b>' + money(you().stack + amt) + '</b>.';
      $('heAddGo').textContent = 'Add ' + money(amt);
      $('modalBody').querySelectorAll('[data-add]').forEach(function (b) { b.classList.toggle('on', +b.dataset.add === amt); });
    }
    C.openModal('<h2>Add chips</h2><p class="situation">Chips come from your bankroll (' + money(wallet.balance) + '). This table allows up to ' + money(st.max) + ' in front of you, so you can add up to ' + money(room) + '.</p>' +
      '<div class="he-field"><span>Amount</span><div class="seg">' + presets.map(function (v) { return '<button type="button" data-add="' + v + '">' + money(v) + '</button>'; }).join('') + '<button type="button" data-add="' + room + '">Up to max ' + money(room) + '</button></div></div>' +
      '<div class="he-field"><span>Or type an amount</span><div class="he-add-row"><span>$</span><input id="heAddAmt" type="number" inputmode="numeric" min="1" max="' + room + '" step="1"></div><small id="heAddSum"></small></div>',
      '<button class="btn primary" id="heAddGo">Add</button> <button class="link" id="heAddCancel">Cancel</button>');
    $('modalBody').querySelectorAll('[data-add]').forEach(function (b) { b.onclick = function () { amt = +b.dataset.add; paint(); }; });
    $('heAddAmt').oninput = function () {
      var v = Math.floor(+this.value || 0); amt = Math.max(0, Math.min(room, v));
      $('heAddSum').innerHTML = v > room ? 'The most you can add is ' + money(room) + '.' : 'Your stack goes from ' + money(you().stack) + ' to <b>' + money(you().stack + amt) + '</b>.';
      $('heAddGo').textContent = 'Add ' + money(amt); $('heAddGo').disabled = amt < 1;
      $('modalBody').querySelectorAll('[data-add]').forEach(function (b) { b.classList.toggle('on', +b.dataset.add === amt); });
    };
    $('heAddCancel').onclick = function () { C.closeModal(); };
    $('heAddGo').onclick = function () {
      if (amt < 1 || !T || !handOver) return;
      wallet.take(amt); you().stack += amt; syncWallet(); C.closeModal(); render();
      C.toast('Added ' + money(amt) + ' to your stack.', '', 2000);
    };
    paint();
  }

  var lastSit = null;
  function renderActions() {
    var s = you(), sit = situation(s, 3000), rec = recommend(s, sit), st = stakes();
    lastSit = sit;
    var toCall = sit.toCall, maxTo = s.bet + s.stack, minTo = Math.min(Math.max(T.currentBet + T.minRaise, st.bb), maxTo);
    $('heFold').disabled = toCall === 0; // never fold when you can check for free
    var show = C.hints(), eqTxt = C.pct(sit.eq.equity);
    C.btnOdds($('heFold'), 'Fold', show && toCall ? 'save ' + money(toCall) : '', show && rec.id === 'fold');
    C.btnOdds($('heCall'), toCall === 0 ? 'Check' : toCall >= s.stack ? 'Call all-in ' + money(s.stack) : 'Call ' + money(toCall),
      show ? (toCall ? 'win ' + eqTxt + ' · need ' + C.pct(sit.potOdds) : 'free') : '', show && rec.id === (toCall ? 'call' : 'check'));
    var canRaise = s.stack > toCall;
    if (T.street && !T.trail.some(function (x) { return x.street === T.street; })) {
      var o0 = T.board.length && T.board.length < 5 ? P.outs(s.cards, T.board) : null;
      T.trail.push({ street: T.street, eq: sit.eq.equity, opps: sit.opps, made: T.board.length ? P.category(P.evaluate(s.cards.concat(T.board))) : -1, madeName: T.board.length ? P.describe(P.evaluate(s.cards.concat(T.board))) : '', outs: o0 ? o0.total : 0 });
    }
    raiseCtx = { minTo: minTo, maxTo: maxTo, rec: rec, val: rec.id === 'raise' ? rec.to : minTo };
    closeRaise();
    $('heRaise').disabled = !canRaise;
    C.btnOdds($('heRaise'), maxTo <= T.currentBet || minTo >= maxTo ? 'All-in ' + money(maxTo) : T.currentBet ? 'Raise' : 'Bet',
      show && rec.id === 'raise' && rec.to ? 'to ' + money(rec.to) : '', show && rec.id === 'raise');
    renderCoach(sit, rec);
  }

  // ---------- the raise pop-up: quick sizes, or type an exact amount ----------
  var raiseCtx = null;
  function raiseSizes() {
    var s = you(), st = stakes(), c = raiseCtx, toCall = T.currentBet - s.bet, potAfter = pot() + toCall, out = [];
    function add(label, v) { v = Math.round(v); v = Math.max(c.minTo, Math.min(c.maxTo, v)); if (!out.some(function (o) { return o.v === v; })) out.push({ label: label, v: v }); }
    if (T.street === 'preflop' && T.currentBet <= st.bb) { add('2.5 BB', st.bb * 2.5); add('3 BB', st.bb * 3); add('4 BB', st.bb * 4); }
    else if (T.street === 'preflop') { add('Min', c.minTo); add('3× raise', T.currentBet * 3); add('4× raise', T.currentBet * 4); }
    else { add('½ pot', T.currentBet + potAfter * 0.5); add('⅔ pot', T.currentBet + potAfter * 0.66); add('Pot', T.currentBet + potAfter); }
    add('All-in', c.maxTo);
    return out.sort(function (a, b) { return a.v - b.v; });
  }
  function raiseNote(v) {
    var s = you(), toCall = T.currentBet - s.bet, potBefore = pot() + toCall, put = v - T.currentBet;
    if (put <= 0) return '';
    var need = (v - T.currentBet) / (pot() + (v - s.bet) + (v - T.currentBet));
    return (T.street === 'preflop' ? Math.round(v / stakes().bb * 10) / 10 + ' big blinds. ' : Math.round(put / potBefore * 100) + '% of the pot. ') + 'Anyone calling needs to win ' + C.pct(need) + ' of the time.';
  }
  function paintRaise() {
    var pop = $('heRaisePop'), c = raiseCtx, s = you(), show = C.hints() && c.rec.id === 'raise';
    var verb = function (v) { return v >= c.maxTo ? 'All-in ' + money(v) : (T.currentBet ? 'Raise to ' : 'Bet ') + money(v); };
    pop.innerHTML = '<div class="hrp-head"><b>' + (T.currentBet ? 'Raise to' : 'Bet') + '</b><button class="hrp-x" id="hrpClose" aria-label="Close">×</button></div>' +
      '<div class="hrp-sizes">' + raiseSizes().map(function (o) { return '<button type="button" data-v="' + o.v + '" class="' + (o.v === c.val ? 'on' : '') + '"><span>' + o.label + '</span><b>' + money(o.v) + '</b>' + (show && o.v === c.rec.to ? '<i>Coach</i>' : '') + '</button>'; }).join('') +
      (show && !raiseSizes().some(function (o) { return o.v === c.rec.to; }) ? '<button type="button" data-v="' + c.rec.to + '" class="' + (c.rec.to === c.val ? 'on' : '') + '"><span>Coach</span><b>' + money(c.rec.to) + '</b></button>' : '') + '</div>' +
      '<div class="hrp-entry"><button type="button" class="btn" id="hrpMinus" aria-label="Less">−</button><label><span>$</span><input id="hrpAmt" type="number" inputmode="numeric" min="' + c.minTo + '" max="' + c.maxTo + '" step="1" value="' + c.val + '" aria-label="Amount"></label><button type="button" class="btn" id="hrpPlus" aria-label="More">+</button></div>' +
      '<small class="hrp-note" id="hrpNote">' + raiseNote(c.val) + '</small><small class="hrp-range">From ' + money(c.minTo) + ' to ' + money(c.maxTo) + (s.stack ? '' : '') + '</small>' +
      '<button class="btn primary hrp-go" id="hrpGo">' + verb(c.val) + '</button>';
    function setVal(v, fromInput) {
      c.val = v; var ok = v >= c.minTo && v <= c.maxTo;
      if (!fromInput) $('hrpAmt').value = v;
      $('hrpGo').disabled = !ok; $('hrpGo').textContent = ok ? verb(v) : 'Enter ' + money(c.minTo) + ' to ' + money(c.maxTo);
      $('hrpNote').textContent = ok ? raiseNote(v) : v < c.minTo ? 'The smallest raise allowed is to ' + money(c.minTo) + '.' : 'You only have ' + money(c.maxTo) + ' in total.';
      pop.querySelectorAll('[data-v]').forEach(function (b) { b.classList.toggle('on', +b.dataset.v === v); });
    }
    pop.querySelectorAll('[data-v]').forEach(function (b) { b.onclick = function () { setVal(+b.dataset.v); }; });
    var step = stakes().bb;
    $('hrpMinus').onclick = function () { setVal(Math.max(c.minTo, Math.min(c.maxTo, (Math.ceil(c.val / step) - 1) * step))); };
    $('hrpPlus').onclick = function () { setVal(Math.min(c.maxTo, Math.max(c.minTo, (Math.floor(c.val / step) + 1) * step))); };
    $('hrpAmt').oninput = function () { setVal(Math.floor(+this.value || 0), true); };
    $('hrpAmt').onkeydown = function (e) { if (e.key === 'Enter' && !$('hrpGo').disabled) $('hrpGo').click(); };
    $('hrpClose').onclick = closeRaise;
    $('hrpGo').onclick = function () { var v = c.val; closeRaise(); act('raise', v); };
  }
  function openRaise() {
    if (!raiseCtx || $('heRaise').disabled) return;
    if (raiseCtx.minTo >= raiseCtx.maxTo) { act('raise', raiseCtx.maxTo); return; } // only all-in is left
    var pop = $('heRaisePop'); pop.hidden = false; $('heRaise').setAttribute('aria-expanded', 'true'); paintRaise();
    var inp = $('hrpAmt'); if (inp && !PHONE.matches) { inp.focus(); inp.select(); }
  }
  function closeRaise() { var pop = $('heRaisePop'); if (pop && !pop.hidden) { pop.hidden = true; $('heRaise').setAttribute('aria-expanded', 'false'); } }

  function renderCoach(sit, rec) {
    var el = $('heCoach');
    if (!C.teach() || !T) { el.hidden = true; return; }
    if (!sit) {
      el.hidden = false;
      el.innerHTML = '<div class="coach-head"><span class="rec">Hand over</span></div><p>' + T.log + '</p>' + trailHtml(true) + (T.rake ? '<p class="ins">The casino took ' + money(T.rake) + ' from that pot. That rake is how a poker room makes money, so it\'s the "house edge" you face here.</p>' : '');
      return;
    }
    el.hidden = false;
    var s = you(), eq = sit.eq, made = T.board.length ? P.describe(P.evaluate(s.cards.concat(T.board))) : null;
    var code = P.handCode(s.cards), tierName = ['', 'Premium', 'Strong', 'Playable', 'Speculative', 'Weak'][sit.tier];
    var label = { fold: 'Fold', check: 'Check', call: 'Call', raise: T.currentBet ? 'Raise to ' + money(rec.to) : 'Bet ' + money(rec.to) }[rec.id];
    var lose = Math.max(0, 1 - eq.win - eq.tie);
    var tell = C.hints();
    var html = '<div class="coach-head"><span class="rec">' + (tell ? 'Coach: ' + label : 'Your odds') + '</span><span class="sub">' + (made ? made : code + ' · ' + tierName + ' starting hand') + '</span></div>' +
      '<div class="odds dark"><div class="stack"><span class="w" style="width:' + eq.win * 100 + '%"></span><span class="p" style="width:' + eq.tie * 100 + '%"></span><span class="l" style="width:' + lose * 100 + '%"></span></div>' +
      '<div class="odds-nums"><span class="tw">Win ' + C.pct(eq.win) + '</span><span class="tp">Tie ' + C.pct(eq.tie) + '</span><span class="tl">Lose ' + C.pct(lose) + '</span><span>against ' + sit.opps + ' opponent' + (sit.opps > 1 ? 's' : '') + '</span></div></div>' +
      '<p class="coach-line">' + coachLine(sit, rec, tell, code, tierName) + '</p>';
    var more = '';
    if (sit.toCall > 0) more += '<p><b>Pot odds:</b> call ' + money(sit.toCall) + ' to win ' + money(sit.pot) + '. You need to win ' + C.pct(sit.potOdds) + ' of the time to break even, and you have ' + C.pct(eq.equity) + '.</p>';
    var o = P.outs(s.cards, T.board);
    if (o && o.total) {
      var unseen = 52 - 2 - T.board.length, nextCard = o.total / unseen, byRiver = T.board.length === 3 ? 1 - (1 - o.total / unseen) * (1 - o.total / (unseen - 1)) : nextCard;
      more += '<p><b>Draw:</b> ' + (o.flush ? 'flush draw' : '') + (o.flush && o.straight ? ' plus ' : '') + (o.straight ? 'straight draw' : '') + ', ' + o.total + ' outs. ' + C.pct(nextCard) + ' to hit on the next card' + (T.board.length === 3 ? ', ' + C.pct(byRiver) + ' by the river' : '') + '. Quick rule: outs × ' + (T.board.length === 3 ? '4' : '2') + ' ≈ your percentage.</p>';
    }
    if (T.street !== 'preflop') more += trailHtml(false);
    if (tell) more += raiseAdvice(sit, rec);
    more += '<p class="ins">Odds assume opponents could hold any two cards. Someone who bets big usually has a real hand, so be more careful against heavy action.</p>';
    html += '<details class="coach-more"><summary>More about this hand</summary>' + more + '</details>';
    el.innerHTML = html;
  }

  // How your chance has moved street by street, and why.
  var STREET = { preflop: 'Before the flop', flop: 'Flop', turn: 'Turn', river: 'River' };
  function trailHtml(done) {
    var tr = T && T.trail; if (!tr || tr.length < (done ? 1 : 2)) return '';
    var rows = tr.map(function (x, i) {
      var prev = tr[i - 1], d = prev ? x.eq - prev.eq : 0, why = [];
      if (prev) {
        if (x.made > prev.made && x.made >= 1) why.push('you made ' + x.madeName.toLowerCase());
        else if (prev.made >= 1 && x.made === prev.made && d < -0.04) why.push('the board helped other hands more than yours');
        if (x.opps < prev.opps) why.push((prev.opps - x.opps) + ' fewer opponent' + (prev.opps - x.opps > 1 ? 's' : ''));
        if (x.outs >= 8 && !why.length) why.push('you picked up a draw (' + x.outs + ' outs)');
        if (!why.length) why.push(d > 0.02 ? 'the card helped you' : d < -0.02 ? 'the card didn\'t help, and one fewer card to come' : 'little changed');
      } else why.push(x.opps + ' opponent' + (x.opps > 1 ? 's' : '') + ', any two cards');
      return '<li><span>' + STREET[x.street] + '</span><b>' + C.pct(x.eq) + '</b>' + (prev ? '<em class="' + (d >= 0 ? 'up' : 'down') + '">' + (d >= 0 ? '+' : '−') + Math.round(Math.abs(d) * 100) + '</em>' : '<em></em>') + '<small>' + why.join(', ') + '</small></li>';
    }).join('');
    return '<div class="he-trail"><b>How your chance has moved</b><ul>' + rows + '</ul><small>Your chance rises when cards help you or players fold, and falls when the board helps more hands than yours. Draws lose value as fewer cards are left to come.</small></div>';
  }
  // When and how big to raise, for this spot.
  function raiseAdvice(sit, rec) {
    var st = stakes(), s = you(), p = pot() + sit.toCall, why = rec.why, o = T.board.length && T.board.length < 5 ? P.outs(s.cards, T.board) : null;
    var size = rec.to ? rec.to - T.currentBet : 0, need = size ? size / (p + 2 * size) : 0;
    var h = '<div class="he-raise-tip"><b>' + (rec.id === 'raise' ? 'Why raise, and how much' : 'Why not raise') + '</b><p>';
    if (why === 'open') h += 'Nobody has raised yet, so open with a raise to about 3 big blinds (' + money(st.bb * 3) + '), plus one more big blind for each player who just called. Raising instead of calling can win the blinds right away and gives you the lead in the hand.';
    else if (why === '3bet') h += 'Someone raised and your hand is strong enough to re-raise (a "3-bet"). Make it about 3 times their raise (' + money(rec.to) + '). Calling lets worse hands see a cheap flop.';
    else if (why === 'value') h += 'You\'re ahead of most hands that would call. Bet about two thirds of the pot (' + money(rec.to) + '): worse hands still pay you, and anyone chasing a draw has to win ' + C.pct(need) + ' of the time to call, more than a one-card draw usually has.';
    else if (why === 'semi') h += 'A semi-bluff: you\'re not ahead yet, but with ' + (o ? o.total : 'many') + ' outs you hit often, and a bet can also make them fold now. It works best against one or two players. Bet ' + money(rec.to) + '.';
    else if (rec.id === 'raise') h += 'Raise to ' + money(rec.to) + '.';
    else if (T.street === 'preflop') h += rec.id === 'fold' ? 'This hand loses money when you put chips in from here. Raising it only builds a pot you\'re likely to lose.' : 'This hand plays best cheaply. Raise with your strongest hands so the raise means something.';
    else if (rec.id === 'fold') h += 'Your chance is below what the price needs. Raising as a bluff rarely works against several players.';
    else h += 'A middle-strength hand: raising mostly gets called by better hands and folds out worse ones. ' + (rec.id === 'check' ? 'Checking' : 'Calling') + ' keeps the pot small.';
    return h + '</p><small>Sizing rule of thumb: 3 big blinds to open, 3× a raise to re-raise, ½ to ¾ of the pot after the flop.</small></div>';
  }

  // ---------- wiring ----------
  $('heFold').onclick = function () { act('fold'); };
  $('heCall').onclick = function () { act(you() && T.currentBet - you().bet > 0 ? 'call' : 'check'); };
  $('heRaise').onclick = function (e) { e.stopPropagation(); if ($('heRaisePop').hidden) openRaise(); else closeRaise(); };
  $('heRaisePop').addEventListener('click', function (e) { e.stopPropagation(); });
  document.addEventListener('click', closeRaise);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !$('heRaisePop').hidden) { closeRaise(); $('heRaise').focus(); } });
  $('heFold').addEventListener('click', closeRaise); $('heCall').addEventListener('click', closeRaise);
  $('heLeave').onclick = leaveTable;
  $('heRanks').onclick = function () {
    C.openModal('<h2>Poker hand rankings</h2><p>Best to worst. Your best five cards out of seven count.</p><ol class="ranks">' +
      ['Royal flush: A K Q J 10, all one suit', 'Straight flush: five in a row, one suit', 'Four of a kind', 'Full house: three of a kind plus a pair', 'Flush: five of one suit', 'Straight: five in a row', 'Three of a kind', 'Two pair', 'One pair', 'High card'].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>');
  };
  $('modalFoot').addEventListener('change', function (e) { if (e.target.id === 'autoExplainBoxHe') C.setPref('autoExplain', e.target.checked); });
  C.onChange(function () { if (visible) render(); });

  if (/debug/.test(location.search)) window.HEC = { hands: [] };

  function cashOut() { if (T && handOver) { wallet.give(you().stack); T = null; syncWallet(); } }
  if (PHONE.addEventListener) PHONE.addEventListener('change', function () { if (visible) render(); });
  C.register('holdem', {
    enter: function () { visible = true; render(); C.firstVisitGuide('holdem'); if (!T) setTimeout(promptSetup, 450); },
    // Stepping out to practice keeps your seat. The session ending (going to the lobby) cashes out your stack.
    leave: function () { visible = false; },
    end: cashOut,
    fresh: cashOut,
    canLeave: function () { return !T || handOver ? true : 'Finish this hand first. Your chips stay at the table until you press Leave table.'; },
    busy: function () { return T && !handOver; },
  });
})();
