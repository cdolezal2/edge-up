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

  var cfg = Object.assign({ stakes: 0, opponents: 5, buyin: 200 }, C.load('heCfg', {}));
  var T = null; // table state while seated
  var visible = false, busy = false, waiting = false, handOver = true, prevBets = [];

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
  function seat(name, stack, bot) { return { name: name, stack: stack, bot: bot, cards: [], folded: false, allIn: false, bet: 0, contrib: 0, acted: false, last: '', loose: 0.85 + Math.random() * 0.4 }; }

  function sitDown() {
    var st = STAKES[cfg.stakes], amt = Math.max(st.min, Math.min(st.max, cfg.buyin));
    if (amt > wallet.balance) { C.toast('You need at least ' + money(st.min) + ' to sit at this table.', 'bad'); return; }
    wallet.take(amt);
    T = { stakesIdx: cfg.stakes, seats: [seat('You', amt, false)], button: 0, board: [], deck: [], street: '', currentBet: 0, minRaise: 0, toAct: -1, log: '', results: [] };
    for (var i = 1; i <= cfg.opponents; i++) T.seats.push(newBot(i));
    T.button = C.randInt(T.seats.length);
    handOver = true; syncWallet(); render();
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
  function canAct(s) { return inHand(s) && !s.allIn; }

  async function startHand() {
    if (!T || busy) return;
    var st = stakes();
    // replace busted computer players, check your stack
    T.seats.forEach(function (s, i) { if (s.bot && s.stack < st.bb) T.seats[i] = newBot(i); });
    if (you().stack < st.bb) { rebuyPrompt(); return; }
    busy = true; handOver = false;
    T.seats.forEach(function (s) { s.cards = []; s.folded = false; s.allIn = false; s.bet = 0; s.contrib = 0; s.acted = false; s.last = ''; s.won = 0; s.show = false; });
    T.board = []; T.deck = shuffle(); T.results = []; T.rake = 0;
    T.chipsAtStart = T.seats.reduce(function (a, x) { return a + x.stack; }, 0);
    T.button = next(T.button);
    var n = T.seats.length, sbI = n === 2 ? T.button : next(T.button), bbI = next(sbI);
    commit(T.seats[sbI], Math.min(st.sb, T.seats[sbI].stack)); T.seats[sbI].last = 'Small blind';
    commit(T.seats[bbI], Math.min(st.bb, T.seats[bbI].stack)); T.seats[bbI].last = 'Big blind';
    T.sbI = sbI; T.bbI = bbI;
    T.currentBet = st.bb; T.minRaise = st.bb; T.street = 'preflop'; T.log = 'New hand. Blinds ' + money(st.sb) + '/' + money(st.bb) + '.';
    syncWallet(); render();
    for (var r = 0; r < 2; r++) { var i = next(T.button); for (var k = 0; k < n; k++) { T.seats[i].cards.push(T.deck.pop()); render(); await C.sleep(110); i = next(i); } }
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
    while (T && !handOver) {
      if (T.seats.filter(inHand).length === 1) return finishFold();
      if (roundDone()) { var more = await nextStreet(); if (!more) return; continue; }
      var s = T.seats[T.toAct];
      if (!canAct(s)) { T.toAct = next(T.toAct); continue; }
      if (!s.bot) { waiting = true; render(); return; }
      busy = true; render();
      await C.sleep(650);
      botAct(s);
      busy = false;
      T.toAct = next(T.toAct);
      render();
    }
  }
  async function nextStreet() {
    T.seats.forEach(function (s) { s.bet = 0; s.acted = false; if (inHand(s) && !s.allIn && s.last !== 'Folded') s.last = ''; });
    T.currentBet = 0; T.minRaise = stakes().bb;
    var order = { preflop: 'flop', flop: 'turn', turn: 'river', river: 'showdown' };
    T.street = order[T.street];
    if (T.street === 'showdown') { await showdown(); return false; }
    T.deck.pop(); // burn
    var n = T.street === 'flop' ? 3 : 1;
    for (var i = 0; i < n; i++) { T.board.push(T.deck.pop()); render(); await C.sleep(220); }
    T.log = T.street.charAt(0).toUpperCase() + T.street.slice(1) + '.';
    T.toAct = next(T.button);
    if (T.seats.filter(canAct).length <= 1) { render(); await C.sleep(700); }
    return true;
  }

  function apply(s, action, to) {
    var toCall = T.currentBet - s.bet;
    if (action === 'fold') { s.folded = true; s.last = 'Folded'; }
    else if (action === 'check') { s.last = 'Check'; }
    else if (action === 'call') { var c = Math.min(toCall, s.stack); commit(s, c); s.last = s.allIn ? 'All-in ' + money(s.bet) : 'Call ' + money(c); }
    else if (action === 'raise') {
      to = Math.min(to, s.bet + s.stack);
      var raiseBy = to - T.currentBet;
      commit(s, to - s.bet);
      if (raiseBy >= T.minRaise) { T.minRaise = raiseBy; T.seats.forEach(function (o) { if (o !== s) o.acted = false; }); }
      var wasBet = T.currentBet === 0;
      T.currentBet = Math.max(T.currentBet, to);
      s.last = (s.allIn ? 'All-in ' : wasBet ? 'Bet ' : 'Raise to ') + money(s.bet);
    }
    s.acted = true;
    T.log = s.name + ': ' + s.last + '.';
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
  function recommend(s, sit) {
    var st = stakes(), free = sit.toCall === 0, raiseTo = raiseSize(s);
    var canRaise = s.stack > sit.toCall;
    if (T.street === 'preflop') {
      var unopened = T.currentBet <= st.bb;
      if (sit.tier <= 2) return canRaise ? { id: 'raise', to: raiseTo } : { id: 'call' };
      if (sit.tier === 3) {
        if (unopened) return canRaise && (sit.late || !free) ? { id: 'raise', to: raiseTo } : free ? { id: 'check' } : { id: 'call' };
        return sit.eq.equity >= sit.potOdds ? { id: 'call' } : { id: 'fold' };
      }
      if (free) return { id: 'check' };
      // Cheap spots against few players (like completing the small blind) are worth a call when the price is right.
      var cheap = sit.toCall <= st.bb * 2 && sit.eq.equity >= sit.potOdds + 0.05;
      if (sit.tier === 4) return (sit.late || sit.opps <= 2) && cheap ? { id: 'call' } : { id: 'fold' };
      return sit.opps <= 2 && cheap ? { id: 'call' } : { id: 'fold' };
    }
    if (free) return sit.rel > 1.5 && canRaise ? { id: 'raise', to: raiseTo } : { id: 'check' };
    if (sit.eq.equity < sit.potOdds) return { id: 'fold' };
    if (sit.rel > 1.8 && canRaise) return { id: 'raise', to: raiseTo };
    return { id: 'call' };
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
    var btn = $(id === 'call' ? 'heCall' : id === 'raise' ? 'heRaise' : 'heFold'), fromRect = btn && btn.getBoundingClientRect();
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
    var before = s.bet;
    apply(s, id, to);
    busy = false;
    T.toAct = next(T.toAct);
    syncWallet(); render();
    if (s.bet > before && fromRect) C.flyChip(fromRect, $('heBet' + T.seats.indexOf(s)), s.bet - before);
    loop();
  }
  function mistakeHtml(id, sit) {
    var eq = sit.eq.equity, need = sit.potOdds;
    var head = id === 'fold' ? 'Folding gave up a profitable call' : 'That call costs you money over time';
    return '<h2 class="bad-h">' + head + '</h2>' +
      '<p class="situation">You had to call ' + money(sit.toCall) + ' to win a pot of ' + money(sit.pot) + '.</p>' +
      '<div class="compare"><div class="odds"><div class="odds-title">You needed</div><div class="big-num">' + C.pct(need) + '</div><div class="odds-nums">chance to win, to break even on the call</div></div>' +
      '<div class="odds"><div class="odds-title">You had</div><div class="big-num">' + C.pct(eq) + '</div><div class="odds-nums">against ' + sit.opps + ' opponent' + (sit.opps > 1 ? 's' : '') + '</div></div></div>' +
      '<h3>Why it matters</h3><p>' + (id === 'fold'
        ? 'When your chance of winning is bigger than the share of the pot you have to put in, calling makes money in the long run, even though you\'ll lose this particular hand often.'
        : 'When your chance of winning is smaller than the share of the pot you have to put in, every call loses money in the long run, even when it occasionally works out.') + '</p>' +
      '<p class="note">These odds assume your opponents could hold any two cards. Players who bet big usually have something, so in real games lean toward folding when it\'s close.</p>';
  }

  // ---------- end of hand ----------
  function takeRake(p) { return T.board.length >= 3 ? Math.min(RAKE_CAP, Math.floor(p * RAKE_PCT)) : 0; }
  async function finishFold() {
    var w = T.seats.filter(inHand)[0], p = pot(), rake = takeRake(p);
    w.stack += p - rake; w.won = p - rake; T.rake = rake;
    T.log = w.name + ' wins ' + money(p - rake) + (rake ? ' (rake ' + money(rake) + ')' : '') + '. Everyone else folded.';
    endHand();
  }
  async function showdown() {
    var players = T.seats.filter(inHand);
    while (T.board.length < 5) { T.deck.pop(); T.board.push(T.deck.pop()); render(); await C.sleep(400); }
    players.forEach(function (s) { s.show = true; s.score = P.evaluate(s.cards.concat(T.board)); s.handName = P.describe(s.score); });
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
    endHand();
  }
  function endHand() {
    handOver = true; waiting = false;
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
  function rebuyPrompt() {
    var st = stakes();
    C.openModal('<h2>Your stack is gone</h2><p>Buy back in for ' + money(st.max) + ' from your bankroll, or leave the table.</p>',
      '<button class="btn primary" id="heRebuy">Rebuy ' + money(Math.min(st.max, wallet.balance)) + '</button> <button class="btn" id="heLeaveBroke">Leave table</button>', { required: true });
    $('heRebuy').onclick = function () {
      var amt = Math.min(st.max, wallet.balance);
      if (amt < st.min) { C.closeModal(); T = null; syncWallet(); render(); C.checkBroke(st.min); return; }
      wallet.take(amt); you().stack += amt; syncWallet(); C.closeModal(); render();
    };
    $('heLeaveBroke').onclick = function () { C.closeModal(); T = null; syncWallet(); render(); C.checkBroke(1); };
  }

  // ---------- rendering ----------
  function cardHtml(c, hidden, small) {
    var cls = 'card' + (small ? ' sm' : '');
    if (hidden) return '<div class="' + cls + ' back"></div>';
    var r = P.RANK_CH[P.rank(c)], s = SUIT[P.suit(c)], face = 'JQK'.indexOf(r) >= 0;
    return '<div class="' + cls + ' ' + SUIT_COLOR[P.suit(c)] + (face ? ' face' : '') + '" data-c="' + c + '"><div class="corner tl">' + r + '<small>' + s + '</small></div><div class="pip">' + (face ? Core.faceArt(r, s) : s) + '</div><div class="corner br">' + r + '<small>' + s + '</small></div></div>';
  }
  function render() {
    var sitRow = $('heSitRow'), acts = $('heActions');
    $('heEdge').textContent = 'No house edge: you play other players. The casino takes 10% of each pot, max $5.';
    if (!T) {
      $('heSeats').innerHTML = ''; $('heCommunity').innerHTML = ''; $('hePot').textContent = ''; $('heLog').textContent = '';
      var st = STAKES[cfg.stakes];
      sitRow.hidden = false; acts.hidden = true;
      sitRow.innerHTML = '<label class="mini-select">Stakes <select id="heStakes">' + STAKES.map(function (x, i) { return '<option value="' + i + '"' + (i === cfg.stakes ? ' selected' : '') + '>' + money(x.sb) + '/' + money(x.bb) + '</option>'; }).join('') + '</select></label>' +
        '<label class="mini-select">Opponents <select id="heOpp">' + [1, 2, 3, 4, 5, 6, 7, 8].map(function (n) { return '<option' + (n === cfg.opponents ? ' selected' : '') + '>' + n + '</option>'; }).join('') + '</select></label>' +
        '<label class="mini-select">Buy-in <select id="heBuy">' + [st.min, st.max / 2, st.max].map(function (v) { return '<option value="' + v + '"' + (v === cfg.buyin ? ' selected' : '') + '>' + money(v) + '</option>'; }).join('') + '</select></label>' +
        '<button class="btn primary" id="heSit">Sit down</button>';
      $('heStakes').onchange = function (e) { cfg.stakes = +e.target.value; cfg.buyin = STAKES[cfg.stakes].max; C.save('heCfg', cfg); render(); };
      $('heOpp').onchange = function (e) { cfg.opponents = +e.target.value; C.save('heCfg', cfg); };
      $('heBuy').onchange = function (e) { cfg.buyin = +e.target.value; C.save('heCfg', cfg); };
      $('heSit').onclick = sitDown;
      $('heCoach').hidden = !C.teach();
      if (C.teach()) $('heCoach').innerHTML = '<div class="coach-head"><span class="rec">How Hold\'em works</span></div><p>Everyone gets two private cards. Five shared cards come out in stages (the flop, turn and river), with a round of betting after each. Your best five-card hand from all seven cards wins, or you win by making everyone else fold.</p><p>There\'s no house edge here: you\'re playing the other players, not the casino. The casino makes its money from the <b>rake</b>, a cut of each pot. Skill decides who wins over time.</p><p class="ins">Pick your stakes and buy-in, then sit down. Your buy-in comes out of your bankroll and goes back when you leave.</p>';
      $('heLeave').disabled = true;
      return;
    }
    $('heLeave').disabled = !handOver;
    var n = T.seats.length;
    $('heSeats').innerHTML = T.seats.map(function (s, i) {
      var turn = !handOver && i === T.toAct && (waiting || busy) && canAct(s);
      var cards = s.folded && s.bot ? '' : s.cards.map(function (c) { return cardHtml(c, s.bot && !s.show, s.bot); }).join(''); // folded cards are mucked
      var tags = (i === T.button ? '<span class="dealer-btn">D</span>' : '');
      return '<div class="seat he ' + (s.bot ? 'bot-seat' : 'you') + (s.folded ? ' folded' : '') + (turn ? ' turn' : '') + (s.won > 0 && handOver ? ' winner' : '') + '">' +
        '<div class="label">' + s.name + ' ' + tags + '</div><div class="hand he-hole">' + cards + '</div>' +
        '<div class="meta"><span class="total">' + money(s.stack) + '</span></div>' +
        '<div class="he-betstack" id="heBet' + i + '">' + (s.bet && !handOver ? C.chipStack(s.bet, { small: true, land: s.bet > (prevBets[i] || 0) }) : '') + '</div>' +
        '<div class="result ' + (s.won > 0 && handOver ? 'win' : '') + '">' + (handOver && s.won > 0 ? 'Wins ' + money(s.won) : s.show && s.handName ? s.handName : s.last) + '</div></div>';
    }).join('');
    $('heCommunity').innerHTML = T.board.map(function (c) { return cardHtml(c); }).join('') + '<div class="card slot"></div>'.repeat(5 - T.board.length);
    prevBets = T.seats.map(function (s) { return handOver ? 0 : s.bet; });
    $('hePot').innerHTML = handOver ? '' : '<div class="he-potstack">' + C.chipStack(pot(), { noAmt: true, max: 14 }) + '</div>Pot ' + money(pot());
    $('heLog').textContent = T.log;
    // animate only newly shown cards
    document.querySelectorAll('#view-holdem .card[data-c]').forEach(function (el) { var k = el.parentNode.id + el.dataset.c; if (!seenCards[k]) { el.classList.add('deal-in'); seenCards[k] = 1; } });

    if (handOver) {
      acts.hidden = true; sitRow.hidden = false;
      sitRow.innerHTML = '<span class="bet-amount">Your stack <b>' + money(you().stack) + '</b></span><button class="link" id="heTopUp">Add chips</button><button class="btn primary" id="heNext">Deal next hand</button>';
      $('heNext').onclick = function () { seenCards = {}; startHand(); };
      $('heTopUp').onclick = topUp;
      renderCoach(null);
      return;
    }
    sitRow.hidden = true;
    var mine = waiting && T.seats[T.toAct] === you();
    acts.hidden = !mine;
    if (mine) renderActions(); else $('heCoach').hidden = true;
  }
  var seenCards = {};

  function topUp() {
    var st = stakes(), room = st.max - you().stack;
    if (room <= 0) { C.toast('You already have the table maximum (' + money(st.max) + ').', '', 2200); return; }
    var amt = Math.min(room, wallet.balance);
    if (amt <= 0) { C.toast('Your bankroll is empty.', 'bad'); return; }
    wallet.take(amt); you().stack += amt; syncWallet(); render();
    C.toast('Added ' + money(amt) + ' to your stack.', '', 2000);
  }

  var lastSit = null;
  function renderActions() {
    var s = you(), sit = situation(s, 3000), rec = recommend(s, sit), st = stakes();
    lastSit = sit;
    var toCall = sit.toCall, maxTo = s.bet + s.stack, minTo = Math.min(Math.max(T.currentBet + T.minRaise, st.bb), maxTo);
    $('heFold').disabled = toCall === 0; // never fold when you can check for free
    $('heCall').textContent = toCall === 0 ? 'Check' : toCall >= s.stack ? 'Call all-in ' + money(s.stack) : 'Call ' + money(toCall);
    var canRaise = s.stack > toCall;
    var slider = $('heRaiseSlider');
    slider.min = minTo; slider.max = maxTo; slider.step = 1;
    if (!slider.dataset.touched || +slider.value < minTo || +slider.value > maxTo) slider.value = rec.id === 'raise' ? rec.to : minTo;
    $('heRaise').disabled = !canRaise;
    slider.disabled = !canRaise;
    updateRaiseLabel();
    var show = C.hints();
    [['heFold', 'fold'], ['heCall', toCall ? 'call' : 'check'], ['heRaise', 'raise']].forEach(function (p) { $(p[0]).classList.toggle('suggested', show && rec.id === p[1]); });
    if (show && rec.id === 'raise') { slider.value = rec.to; updateRaiseLabel(); }
    renderCoach(sit, rec);
  }
  function updateRaiseLabel() {
    var v = +$('heRaiseSlider').value, s = you();
    $('heRaise').textContent = v >= s.bet + s.stack ? 'All-in ' + money(v) : (T.currentBet ? 'Raise to ' : 'Bet ') + money(v);
  }

  function renderCoach(sit, rec) {
    var el = $('heCoach');
    if (!C.teach() || !T) { el.hidden = true; return; }
    if (!sit) {
      el.hidden = false;
      el.innerHTML = '<div class="coach-head"><span class="rec">Hand over</span></div><p>' + T.log + '</p>' + (T.rake ? '<p class="ins">The casino took ' + money(T.rake) + ' from that pot. That rake is how a poker room makes money, so it\'s the "house edge" you face here.</p>' : '');
      return;
    }
    el.hidden = false;
    var s = you(), eq = sit.eq, made = T.board.length ? P.describe(P.evaluate(s.cards.concat(T.board))) : null;
    var code = P.handCode(s.cards), tierName = ['', 'Premium', 'Strong', 'Playable', 'Speculative', 'Weak'][sit.tier];
    var label = { fold: 'Fold', check: 'Check', call: 'Call', raise: T.currentBet ? 'Raise to ' + money(rec.to) : 'Bet ' + money(rec.to) }[rec.id];
    var lose = Math.max(0, 1 - eq.win - eq.tie);
    var tell = C.hints();
    var html = '<div class="coach-head"><span class="rec">' + (tell ? 'Coach: ' + label : 'Your odds') + '</span><span class="sub">' + (made ? made : code + ' · ' + tierName + ' starting hand') + '</span></div>' +
      '<div class="odds dark"><div class="odds-title">Your chance against ' + sit.opps + ' opponent' + (sit.opps > 1 ? 's' : '') + '</div><div class="stack"><span class="w" style="width:' + eq.win * 100 + '%"></span><span class="p" style="width:' + eq.tie * 100 + '%"></span><span class="l" style="width:' + lose * 100 + '%"></span></div>' +
      '<div class="odds-nums"><span class="tw">Win ' + C.pct(eq.win) + '</span><span class="tp">Tie ' + C.pct(eq.tie) + '</span><span class="tl">Lose ' + C.pct(lose) + '</span></div></div>';
    if (sit.toCall > 0) html += '<p><b>Pot odds:</b> call ' + money(sit.toCall) + ' to win ' + money(sit.pot) + '. You need to win <b>' + C.pct(sit.potOdds) + '</b> of the time to break even, and you have <b>' + C.pct(eq.equity) + '</b>.' + (tell ? ' ' + (eq.equity >= sit.potOdds ? 'Calling is profitable.' : 'Calling loses money over time.') : '') + '</p>';
    var o = P.outs(s.cards, T.board);
    if (o && o.total) {
      var unseen = 52 - 2 - T.board.length, nextCard = o.total / unseen, byRiver = T.board.length === 3 ? 1 - (1 - o.total / unseen) * (1 - o.total / (unseen - 1)) : nextCard;
      html += '<p><b>Draw:</b> ' + (o.flush ? 'flush draw' : '') + (o.flush && o.straight ? ' plus ' : '') + (o.straight ? 'straight draw' : '') + ', ' + o.total + ' outs. ' + C.pct(nextCard) + ' to hit on the next card' + (T.board.length === 3 ? ', ' + C.pct(byRiver) + ' by the river' : '') + '. Quick rule: outs × ' + (T.board.length === 3 ? '4' : '2') + ' ≈ your percentage.</p>';
    }
    if (!tell) { /* suggestions off: show the numbers, the player decides */ }
    else if (T.street === 'preflop') html += '<p><b>' + code + '</b> is a ' + tierName.toLowerCase() + ' starting hand. ' + ({ 1: 'Raise from any seat.', 2: 'Raise from any seat; you can call a raise.', 3: 'Good to play, especially from late position (near the dealer button).', 4: 'Only play cheaply from late position.', 5: 'Fold unless you\'re in the big blind and can check for free.' })[sit.tier] + (sit.late ? ' You\'re in late position, which lets you act after most players.' : '') + '</p>';
    else if (rec.id === 'raise') html += '<p>You\'re well ahead of an average hand here. Bet so worse hands pay you, and make draws pay to chase.</p>';
    html += '<p class="ins">Odds assume opponents could hold any two cards. Someone who bets big usually has a real hand, so be more careful against heavy action.</p>';
    el.innerHTML = html;
  }

  // ---------- wiring ----------
  $('heFold').onclick = function () { act('fold'); };
  $('heCall').onclick = function () { act(you() && T.currentBet - you().bet > 0 ? 'call' : 'check'); };
  $('heRaise').onclick = function () { act('raise', +$('heRaiseSlider').value); };
  $('heRaiseSlider').oninput = function () { this.dataset.touched = '1'; updateRaiseLabel(); };
  document.querySelectorAll('#heActions [data-pre]').forEach(function (b) {
    b.onclick = function () {
      var s = you(), sl = $('heRaiseSlider'), p = pot() + (T.currentBet - s.bet), v;
      if (b.dataset.pre === 'all') v = s.bet + s.stack; else v = T.currentBet + Math.round(p * +b.dataset.pre);
      sl.value = Math.max(+sl.min, Math.min(+sl.max, v)); sl.dataset.touched = '1'; updateRaiseLabel();
    };
  });
  $('heLeave').onclick = leaveTable;
  $('heRanks').onclick = function () {
    C.openModal('<h2>Poker hand rankings</h2><p>Best to worst. Your best five cards out of seven count.</p><ol class="ranks">' +
      ['Royal flush: A K Q J 10, all one suit', 'Straight flush: five in a row, one suit', 'Four of a kind', 'Full house: three of a kind plus a pair', 'Flush: five of one suit', 'Straight: five in a row', 'Three of a kind', 'Two pair', 'One pair', 'High card'].map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ol>');
  };
  $('modalFoot').addEventListener('change', function (e) { if (e.target.id === 'autoExplainBoxHe') C.setPref('autoExplain', e.target.checked); });
  C.onChange(function () { if (visible) render(); });

  if (/debug/.test(location.search)) window.HEC = { hands: [] };

  C.register('holdem', {
    enter: function () { visible = true; render(); C.firstVisitGuide('holdem'); },
    // Walking away cashes out your stack so the bankroll follows you to the next table.
    leave: function () { visible = false; if (T && handOver) { wallet.give(you().stack); T = null; syncWallet(); } },
    canLeave: function () { return !T || handOver ? true : 'Finish this hand first. Your chips stay at the table until you press Leave table.'; },
    busy: function () { return T && !handOver; },
  });
})();
