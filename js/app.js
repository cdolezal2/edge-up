/* Blackjack table — game loop, rendering, coaching. Money and stats go through Core. */
(function (root) {
  'use strict';
  var Engine = BJ.Engine, X = Explain, C = Core, $ = C.$, money = C.money;

  // Standard US casino rules. Fixed: 6-deck shoe, blackjack pays 3:2, dealer peeks, split once.
  var US_RULES = { h17: true, das: true, surrender: false };
  var settings = Object.assign({ bots: 0 }, US_RULES, C.load('bjrules', {}));
  function saveSettings() { C.save('bjrules', settings); }
  var bet = 0;
  var MIN_BET = 5, DECKS = 6;
  var wallet = C.wallet;

  // ---------- cards & shoe ----------
  var SUITS = [{ s: '♠︎', c: 'black' }, { s: '♥︎', c: 'red' }, { s: '♦︎', c: 'red' }, { s: '♣︎', c: 'black' }];
  var RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  function val(r) { return r === 'A' ? 1 : (r === 'J' || r === 'Q' || r === 'K') ? 10 : +r; }
  var shoe = [], shoeSize = 0;
  function newShoe() {
    shoe = [];
    for (var d = 0; d < DECKS; d++) SUITS.forEach(function (su) { RANKS.forEach(function (r) { shoe.push({ r: r, s: su.s, color: su.c, v: val(r) }); }); });
    for (var i = shoe.length - 1; i > 0; i--) { var j = Core.randInt(i + 1); var t = shoe[i]; shoe[i] = shoe[j]; shoe[j] = t; }
    shoeSize = shoe.length; rc = 0; handsInShoe = 0;
  }
  function draw() { var c = shoe.pop(); if (c) rc += Counting.tagV(c.v); return c; }

  // ---------- count practice (Hi-Lo) ----------
  // rc is the real running count of every card dealt from this shoe. While the hole card is face down,
  // the count you can actually see leaves it out.
  var rc = 0, handsInShoe = 0, sinceCheck = 0, checkEvery = 3, cc = null;
  function counting() { return !!C.prefs.countPractice && !!root.Counting; }
  function decksLeft() { return shoe.length / 52; }
  function visibleRc() { return rc - (dealer.hidden && dealer.cards[1] ? Counting.tagV(dealer.cards[1].v) : 0); }
  function liveTc() { return Counting.trueCount(visibleRc(), Math.max(0.5, Math.round(decksLeft() * 2) / 2)); }
  function unitSize() { return +C.prefs.countUnit || 10; }
  function openCountCheck() {
    if (!counting() || phase !== 'bet' || busy) return;
    var d = Math.max(0.5, Math.round(decksLeft() * 2) / 2);
    cc = { step: 'rc', rcAns: 0, tcAns: 0, rc: rc, decks: d, tc: Counting.trueCount(rc, d) };
    sinceCheck = 0; checkEvery = nextEvery();
    renderCount();
  }
  function closeCountCheck() { cc = null; renderCount(); }
  // How often the table asks for the count: 'auto' (every 2 to 4 hands), 1 (every hand) or 0 (only when you ask).
  function nextEvery() { var e = C.prefs.countEvery; return e === 0 ? Infinity : e === 1 ? 1 : 2 + C.randInt(3); }
  function renderHud() {
    var el = $('countHud'); if (!el) return;
    if (!counting() || !C.prefs.countShow || !shoe.length) { el.hidden = true; return; }
    var S = Counting.signed, d = Math.max(0.5, Math.round(decksLeft() * 2) / 2), tc = liveTc(), u = Counting.units(tc);
    el.innerHTML = '<span>Running<b>' + S(visibleRc()) + '</b></span><span>Decks left<b>' + d + '</b></span><span>True count<b' + (tc >= 2 ? ' class="hot"' : '') + '>' + S(tc) + '</b></span><span>Ramp<b>' + u + ' unit' + (u > 1 ? 's' : '') + ' (' + money(u * unitSize()) + ')</b></span>';
    el.hidden = false;
  }
  // Did the bet follow the 1-to-8 ramp? Within half a unit counts; at +1 or less anything up to 1.5 units does.
  function checkRamp(tc) {
    var want = Counting.units(tc), unit = unitSize(), units = bet / unit;
    var afford = Math.max(MIN_BET, Math.floor(wallet.balance / 5) * 5);
    var ok = Math.abs(units - want) <= 0.5 || (want === 1 && units <= 1.5) || (want * unit > afford && bet >= afford - unit);
    Counting.recordTable('ramp', ok);
    if (!ok && C.prefs.countBetCheck !== false) C.toast('Bet check: at a true count of ' + Counting.signed(tc) + ' the ramp says ' + want + ' unit' + (want > 1 ? 's' : '') + ' (' + money(want * unit) + '). You bet ' + money(bet) + '.', '', 3200);
  }
  function ccStepper(id, v) { return '<div class="cr-stepper"><button class="btn" data-cc="' + id + '" data-d="-1" aria-label="Minus one">−</button><output>' + Counting.signed(v) + '</output><button class="btn" data-cc="' + id + '" data-d="1" aria-label="Plus one">+</button></div>'; }
  function tcAccept(ans) { var x = cc.rc / cc.decks; return [Math.trunc(x), Math.floor(x), Math.round(x)].indexOf(ans) >= 0; }
  function renderCount() {
    renderHud();
    var el = $('countCheck'); if (!el) return;
    $('btnCount').hidden = !counting();
    if (!cc || !counting() || phase !== 'bet') { el.hidden = true; el.innerHTML = ''; return; }
    var S = Counting.signed, h = '<div class="cc-top"><b>Count check</b><small>' + handsInShoe + ' hand' + (handsInShoe === 1 ? '' : 's') + ' into this shoe</small></div>';
    if (cc.step === 'rc') {
      h += '<div class="cc-row"><span>Running count?</span>' + ccStepper('rc', cc.rcAns) + '</div>' +
        '<div class="cc-acts"><button class="btn primary" id="ccGo">Check</button><button class="btn" id="ccSkip">Skip</button></div>';
    } else {
      var rcOk = cc.rcAns === cc.rc;
      h += '<p class="cc-line ' + (rcOk ? 'ok' : 'miss') + '">Running count <b>' + S(cc.rc) + '</b>. ' + (rcOk ? 'Right.' : 'You had ' + S(cc.rcAns) + '.') + '</p>';
      if (cc.step === 'tc') {
        h += '<div class="cc-row">' + Counting.tray(cc.decks, 6) + '<div><small>About <b>' + cc.decks + '</b> decks left. True count?</small>' + ccStepper('tc', cc.tcAns) + '</div></div>' +
          '<div class="cc-acts"><button class="btn primary" id="ccGo">Check</button><button class="btn" id="ccSkip">Skip</button></div>';
      } else {
        var tcOk = tcAccept(cc.tcAns), edge = Counting.edgeAt(cc.tc, houseEdge()), u = Counting.units(cc.tc), amt = Math.min(u * unitSize(), wallet.balance);
        h += '<p class="cc-line ' + (tcOk ? 'ok' : 'miss') + '">' + S(cc.rc) + ' ÷ ' + cc.decks + ' decks = true count <b>' + S(cc.tc) + '</b>. ' + (tcOk ? 'Right.' : 'You had ' + S(cc.tcAns) + '.') + '</p>' +
          '<div class="cr-edge ' + (edge > 0 ? 'up' : 'down') + '"><small>Your edge on the next hand</small><b>' + (edge > 0 ? '+' : '−') + Math.abs(edge * 100).toFixed(2) + '%</b><span>' +
          (edge > 0 ? 'The cards left favor you. The ramp says bet ' + u + ' units.' : cc.tc >= 1 ? 'Closer, but the house still has the edge. Stay at 1 unit.' : 'The house has the edge. Bet the minimum, 1 unit.') + '</span></div>' +
          '<div class="cc-acts"><button class="btn primary" id="ccBet">Bet ' + money(amt) + '</button><button class="btn" id="ccSkip">Close</button></div>';
      }
    }
    el.innerHTML = h; el.hidden = false;
    el.querySelectorAll('[data-cc]').forEach(function (b) { b.onclick = function () { var k = b.dataset.cc === 'rc' ? 'rcAns' : 'tcAns'; cc[k] += +b.dataset.d; b.parentNode.querySelector('output').textContent = Counting.signed(cc[k]); }; });
    if ($('ccSkip')) $('ccSkip').onclick = closeCountCheck;
    if ($('ccGo')) $('ccGo').onclick = function () {
      if (cc.step === 'rc') { cc.step = 'tc'; renderCount(); return; }
      Counting.recordTable('check', tcAccept(cc.tcAns), { rcOk: cc.rcAns === cc.rc });
      cc.step = 'sum'; renderCount();
    };
    if ($('ccBet')) $('ccBet').onclick = function () {
      var amt = Math.min(Counting.units(cc.tc) * unitSize(), wallet.balance);
      bet = Math.max(MIN_BET, Math.round(amt / 5) * 5); if (bet > wallet.balance) bet = 0;
      spotLand = true; closeCountCheck(); render();
    };
  }

  function handInfo(cards) {
    var hard = 0, ace = false;
    cards.forEach(function (c) { hard += c.v; if (c.v === 1) ace = true; });
    return { hard: hard, ace: ace, total: BJ.eff(hard, ace), soft: BJ.isSoft(hard, ace) };
  }
  function isBJ(cards) { return cards.length === 2 && handInfo(cards).total === 21; }

  // ---------- engine cache ----------
  var engineCache = {}, edgeCache = null;
  function rules() { return { h17: settings.h17, das: settings.das, surrender: settings.surrender, bjPays: 1.5, decks: DECKS }; }
  function engineFor(removed) {
    var key = removed.slice().sort().join(',');
    if (!engineCache[key]) engineCache[key] = new Engine(Object.assign({ exact: true }, rules()), removed);
    return engineCache[key];
  }
  function houseEdge() { if (edgeCache === null) edgeCache = -new Engine(rules()).gameEV(); return edgeCache; }

  // ---------- game state ----------
  var seats = [], dealer = { cards: [], hidden: true }, phase = 'bet', busy = false;
  var activeSeat = -1;
  var sleep = C.sleep;

  function buildSeats() {
    seats = [];
    var n = settings.bots, left = Math.ceil(n / 2);
    for (var i = 0; i < n + 1; i++) {
      var you = i === left;
      seats.push({ you: you, name: you ? 'You' : 'Player ' + (i < left ? i + 1 : i), hands: [], active: 0 });
    }
  }

  function decisionState(hand, seat) {
    var info = handInfo(hand.cards), two = hand.cards.length === 2;
    return {
      hard: info.hard, ace: info.ace, total: info.total, soft: info.soft,
      pairRank: two && hand.cards[0].v === hand.cards[1].v ? hand.cards[0].v : null,
      twoCards: two, afterSplit: seat.hands.length > 1, splitAces: hand.splitAces,
      canResplit: seat.hands.length < 4 && !hand.splitAces,
    };
  }
  function analyzeHand(hand, seat) {
    var st = decisionState(hand, seat), up = dealer.cards[0].v;
    var e = engineFor(hand.cards.map(function (c) { return c.v; }).concat([up]));
    var a = e.analyze(st, up);
    a.moves = a.moves.filter(function (m) {
      return !((m.id === 'double' || m.id === 'split') && seat.you && wallet.balance < hand.bet);
    });
    a.best = a.moves.reduce(function (p, c) { return c.ev > p.ev + 1e-12 ? c : p; });
    return { st: st, up: up, analysis: a, engine: e, cards: hand.cards.map(function (c) { return c.v; }) };
  }

  // ---------- rendering ----------
  var dealt = new WeakSet(), flipped = new WeakSet(), spotLand = false;
  function cardEl(c, hidden) {
    var d = document.createElement('div'), anim = '';
    if (!dealt.has(c)) { dealt.add(c); anim = ' deal-in'; }
    else if (!hidden && dealer.cards[1] === c && !flipped.has(c)) { flipped.add(c); anim = ' flip-in'; }
    if (hidden) { d.className = 'card back' + anim; return d; }
    var face = c.r === 'J' || c.r === 'Q' || c.r === 'K';
    d.className = 'card ' + c.color + (face ? ' face' : '') + anim;
    d.setAttribute('aria-label', c.r + ' ' + c.s);
    d.innerHTML = '<div class="corner tl">' + c.r + '<small>' + c.s + '</small></div>' +
      '<div class="pip">' + (face ? C.faceArt(c.r, c.s) : c.s) + '</div>' +
      '<div class="corner br">' + c.r + '<small>' + c.s + '</small></div>';
    return d;
  }
  // Soft totals show both values (7/17) only while the hand is still being played.
  // A two-card 21 is only blackjack on the opening deal. After a split it's a plain 21 (pays 1 to 1).
  function totalText(cards, final, split) {
    var i = handInfo(cards);
    if (isBJ(cards) && !split) return 'BJ';
    return !final && i.soft && i.total < 21 ? (i.total - 10) + '/' + i.total : String(i.total);
  }

  function render() {
    var dh = $('dealerHand'); dh.innerHTML = '';
    dealer.cards.forEach(function (c, i) { dh.appendChild(cardEl(c, i === 1 && dealer.hidden)); });
    $('dealerTotal').textContent = dealer.cards.length ? (dealer.hidden ? totalText([dealer.cards[0]]) : totalText(dealer.cards, true)) : '';

    var wrap = $('seats'); wrap.innerHTML = '';
    seats.forEach(function (seat, si) {
      var el = document.createElement('div');
      el.className = 'seat ' + (seat.you ? 'you' : 'bot');
      el.innerHTML = '<div class="label">' + seat.name + '</div>';
      var hs = document.createElement('div'); hs.className = 'hands';
      if (!seat.hands.length && seat.you) hs.innerHTML = '<div class="hand empty"></div>';
      seat.hands.forEach(function (h, hi) {
        var he = document.createElement('div');
        he.className = 'phand' + (phase === 'play' && si === activeSeat && hi === seat.active && seat.you && seat.hands.length > 1 ? ' active' : '');
        var cards = document.createElement('div'); cards.className = 'hand';
        h.cards.forEach(function (c) { cards.appendChild(cardEl(c)); });
        he.appendChild(cards);
        var meta = document.createElement('div'); meta.className = 'meta';
        meta.innerHTML = h.cards.length ? '<span class="total">' + totalText(h.cards, h.done || phase === 'bet', seat.hands.length > 1) + '</span>' : '';
        he.appendChild(meta);
        if (phase !== 'bet') {
          var stk = document.createElement('div'); stk.className = 'hand-stack'; stk.id = 'bjHS-' + si + '-' + hi;
          stk.innerHTML = C.chipStack(h.bet, { small: !seat.you, land: h.land }); h.land = false;
          he.appendChild(stk);
        }
        var res = document.createElement('div'); res.className = 'result ' + (h.resultClass || ''); res.textContent = h.result || '';
        he.appendChild(res);
        hs.appendChild(he);
      });
      el.appendChild(hs);
      if (seat.you && phase === 'bet') {
        var spot = document.createElement('div'); spot.className = 'bet-spot' + (bet ? '' : ' empty'); spot.id = 'bjSpot';
        spot.innerHTML = bet ? C.chipStack(bet, { land: spotLand }) : ''; spotLand = false;
        el.appendChild(spot);
      }
      wrap.appendChild(el);
    });

    $('betAmount').textContent = money(bet);
    $('btnDeal').disabled = bet < MIN_BET || bet > wallet.balance || busy;
    $('btnClear').disabled = bet === 0;
    $('betRow').hidden = phase !== 'bet';
    $('actionRow').hidden = phase !== 'play' || !isYourTurn();
    $('bjEdge').textContent = 'House edge ' + (houseEdge() * 100).toFixed(2) + '% with perfect play';
    renderActions();
    renderCount();
  }

  function isYourTurn() { return activeSeat >= 0 && seats[activeSeat] && seats[activeSeat].you; }
  function currentHand() { var s = seats[activeSeat]; return s && s.hands[s.active]; }

  function renderActions() {
    var coach = $('coach');
    if (phase !== 'play' || !isYourTurn()) { coach.hidden = true; return; }
    var ctx = analyzeHand(currentHand(), seats[activeSeat]);
    var avail = {}; ctx.analysis.moves.forEach(function (m) { avail[m.id] = true; });
    var showCoach = C.hints();
    var byMove = {}; ctx.analysis.moves.forEach(function (m) { byMove[m.id] = m; });
    document.querySelectorAll('#actionRow [data-act]').forEach(function (b) {
      var id = b.dataset.act, m = byMove[id];
      if (!b.dataset.label) b.dataset.label = b.textContent.trim();
      b.disabled = busy || !avail[id];
      // the coach puts each move's chance to win right on its button
      var sub = showCoach && m ? (id === 'surrender' ? 'get half back' : X.pct(m.win) + ' win' + (id === 'split' ? ' each' : '')) : '';
      C.btnOdds(b, b.dataset.label, sub, showCoach && id === ctx.analysis.best.id);
    });
    coach.hidden = !showCoach;
    if (showCoach) renderCoach(ctx);
  }

  function renderCoach(ctx) {
    var a = ctx.analysis, best = a.best;
    var ix = counting() && Counting.indexFor(ctx.st, ctx.up, ctx.st.twoCards, settings.surrender);
    var ins = ix ? '<p class="hint"><b>Count play.</b> ' + ix.hi + ' at a true count of ' + Counting.signed(ix.idx) + ' or higher, ' + ix.lo.toLowerCase() + ' below.</p>' : '';
    $('coach').innerHTML =
      '<div class="coach-head"><span class="rec">Coach: ' + best.label + '</span><span class="sub">your ' + X.handName(ctx.st) + ' vs. dealer ' + X.upName(ctx.up) + '</span></div>' +
      '<p class="coach-line">' + X.shortReason(ctx) + '<button class="why-link" id="coachWhy">Why?</button></p>' + ins;
    $('coachWhy').onclick = function () { C.openModal(X.whyMove(ctx, best)); };
  }

  // ---------- practice one spot (links from the Playbook: ?spot=hard-16-vs-10, soft-18, pair-8s-vs-a) ----------
  // Every deal gives you that hand against that dealer card (or a random one), until you press Stop.
  var spot = null;
  function parseSpot(q) {
    var m = /^(hard|soft|pair)-(\d+|a)s?(?:-vs-(\d+|a))?$/.exec(String(q || '').toLowerCase());
    if (!m) return null;
    var n = m[2] === 'a' ? 1 : +m[2], up = m[3] ? (m[3] === 'a' ? 1 : +m[3]) : 0;
    if (m[1] === 'hard' && (n < 5 || n > 20) || m[1] === 'soft' && (n < 13 || n > 20) || m[1] === 'pair' && (n < 1 || n > 10) || up > 10) return null;
    return { kind: m[1], n: n, up: up };
  }
  function spotName(sp) {
    var h = sp.kind === 'pair' ? 'a pair of ' + (sp.n === 1 ? 'Aces' : sp.n === 10 ? 'tens' : sp.n + 's') : sp.kind + ' ' + sp.n;
    return h + (sp.up ? ' against ' + (sp.up === 1 ? 'an Ace' : sp.up === 8 ? 'an 8' : 'a ' + sp.up) : ' against any dealer card');
  }
  function rankOf(v) { return v === 1 ? 'A' : v === 10 ? ['10', 'J', 'Q', 'K'][C.randInt(4)] : String(v); }
  function randV() { var v = 1 + C.randInt(13); return v > 10 ? 10 : v; }
  function spotCards(sp) {
    if (sp.kind === 'pair') return [sp.n, sp.n];
    if (sp.kind === 'soft') return [1, sp.n - 11];
    var opts = [];
    for (var a = 2; a <= 10; a++) { var b = sp.n - a; if (b >= 2 && b <= 10 && b !== a) opts.push([a, b]); }
    return opts.length ? opts[C.randInt(opts.length)] : [sp.n / 2, sp.n / 2];
  }
  function card(v) { var su = SUITS[C.randInt(4)]; return { r: rankOf(v), s: su.s, color: su.c, v: v }; }
  function stackSpot() {
    // Deal order: seats left to right, dealer, repeat. draw() takes from the end of the shoe.
    var me = spotCards(spot), up = spot.up || randV(), hole = randV(), seq = [];
    if (up === 1 && hole === 10) hole = 9; if (up === 10 && hole === 1) hole = 2; // keep the hand playable: no dealer blackjack
    [0, 1].forEach(function (r) {
      seats.forEach(function (s) { seq.push(s.you ? me[r] : randV()); });
      seq.push(r === 0 ? up : hole);
    });
    seq.reverse().forEach(function (v) { shoe.push(card(v)); });
  }
  function renderSpot() {
    var el = C.$('bjSpot'); if (!el) return;
    el.hidden = !spot;
    if (spot) el.innerHTML = '<span>Practicing <b>' + spotName(spot) + '</b>. Every deal is this hand.</span><button class="link" id="bjSpotStop">Stop</button>';
  }
  function readSpot() {
    var q = new URLSearchParams(location.search).get('spot');
    if (!q) return;
    spot = parseSpot(q);
    history.replaceState(null, '', location.pathname + location.hash); // a reload goes back to normal play
    renderSpot();
  }
  document.addEventListener('click', function (e) {
    if (e.target && e.target.id === 'bjSpotStop') { spot = null; renderSpot(); C.toast('Back to normal dealing.', '', 1600); }
  });

  // ---------- round flow ----------
  var DEAL_GAP = 300, roundWager = 0;
  async function deal() {
    if (busy || bet < MIN_BET || bet > wallet.balance) return;
    var reshuffle = !shoe.length || shoe.length < shoeSize * 0.25;
    if (reshuffle) newShoe();
    if (counting()) {
      var betTc = Counting.trueCount(rc, Math.max(0.5, Math.round(decksLeft() * 2) / 2));
      Counting.recordTable('bet', true, { tc: betTc, bet: bet });
    }
    if (cc) closeCountCheck();
    handsInShoe++; sinceCheck++;
    busy = true; C.hideToast();
    if (counting()) {
      if (reshuffle && handsInShoe === 1 && sinceCheck > 1) C.toast('New shoe. The count starts again at 0.', '', 1800);
      else checkRamp(betTc);
    }
    buildSeats();
    if (spot) { if (shoe.length < 60) newShoe(); stackSpot(); }
    wallet.take(bet); roundWager = bet;
    seats.forEach(function (s) { s.hands = [{ cards: [], bet: s.you ? bet : 25 }]; s.active = 0; });
    dealer = { cards: [], hidden: true };
    phase = 'dealing'; render();
    for (var round = 0; round < 2; round++) {
      for (var i = 0; i < seats.length; i++) { await sleep(DEAL_GAP); seats[i].hands[0].cards.push(draw()); render(); }
      await sleep(DEAL_GAP); dealer.cards.push(draw()); render();
    }
    await sleep(DEAL_GAP);
    var up = dealer.cards[0].v, mine = seats.filter(function (s) { return s.you; })[0].hands[0];
    C.tally('blackjack', 'hands');
    if (isBJ(mine.cards)) C.tally('blackjack', 'natural');
    if (isBJ(dealer.cards)) C.tally('blackjack', 'dealerBJ');
    if (up === 1) C.tally('blackjack', 'upAce');
    if (up === 10) C.tally('blackjack', 'upTen');
    if (up === 1) await offerInsurance(mine);
    seats.forEach(function (s) { var h = s.hands[0]; if (isBJ(h.cards)) { h.done = true; h.bj = true; } });
    if ((up === 1 || up === 10) && isBJ(dealer.cards)) { dealer.hidden = false; return finish(); }
    if (up === 1 && (mine.insurance || mine.evenMoney)) C.toast('Dealer checked: no blackjack.', '', 1800);
    busy = false;
    phase = 'play'; activeSeat = -1;
    nextSeat();
  }

  // ---------- insurance / even money ----------
  // Chance the hole card is a ten, from the cards you can see (your hand, other players' cards, the upcard).
  function holeTenChance() {
    var seen = [dealer.cards[0]];
    seats.forEach(function (s) { s.hands.forEach(function (h) { seen = seen.concat(h.cards); }); });
    var tens = DECKS * 16 - seen.filter(function (c) { return c.v === 10; }).length;
    return tens / (DECKS * 52 - seen.length);
  }
  function insuranceWhy(p, took, even) {
    var need = even ? 'Taking even money locks in a 1-to-1 win. Declining pays 3:2 unless the dealer also has blackjack.' : 'Insurance pays 2 to 1, so it needs the dealer to have blackjack at least 33.3% of the time to break even.';
    var verdict = even
      ? 'Declining wins 1.5 bets ' + C.pct(1 - p, 1) + ' of the time and pushes otherwise. That averages ' + (1.5 * (1 - p)).toFixed(2) + ' bets, more than the 1 bet you lock in.'
      : 'Here the dealer has a ten underneath only ' + C.pct(p, 1) + ' of the time, so insurance loses about ' + C.pct(1 - 3 * p, 1) + ' of what you put on it.';
    return '<h2>' + (even ? 'Even money' : 'Insurance') + (took ? ' is a losing bet' : ': declining is right') + '</h2>' +
      '<p>' + need + '</p><p>' + verdict + '</p>' +
      '<p class="hint">Insurance is a side bet on the dealer\'s hole card, not protection for your hand. Card counters take it when the shoe is rich in tens. Everyone else should skip it.</p>';
  }
  function offerInsurance(h) {
    var even = isBJ(h.cards), cost = h.bet / 2, p = holeTenChance(), choice = 'no';
    var countIns = counting(), insTc = countIns ? liveTc() : 0, takeIt = countIns && insTc >= 3;
    var canAfford = even || wallet.balance >= cost;
    var coach = C.teach() && countIns ? '<p class="hint">Count play: take ' + (even ? 'even money' : 'insurance') + ' at a true count of +3 or higher, when more than a third of the cards left are tens. Use your count.</p>'
      : C.teach() ? '<p class="hint">Coach: the dealer has blackjack ' + C.pct(p, 1) + ' of the time from here. ' + (even ? 'Playing it out is worth more on average, so decline.' : 'Insurance needs 33.3% to break even, so decline.') + '</p>' : '';
    var body = even
      ? '<h2>Even money?</h2><p>You have blackjack and the dealer shows an Ace. Take even money (' + money(h.bet) + ' now) or play it out for 3:2 (' + money(h.bet * 1.5) + '), which pushes if the dealer also has blackjack.</p>' + coach
      : '<h2>Insurance?</h2><p>The dealer shows an Ace. Insurance costs ' + money(cost) + ' and pays 2 to 1 if the dealer has blackjack.</p>' + coach;
    var foot = even
      ? '<button class="btn" id="insYes">Take even money</button><button class="btn primary" id="insNo">Play it out</button>'
      : '<button class="btn" id="insYes"' + (canAfford ? '' : ' disabled') + '>Buy insurance (' + money(cost) + ')</button><button class="btn primary" id="insNo">No insurance</button>';
    var done = C.openModal(body, foot, { required: true });
    $('insYes').onclick = function () { choice = 'yes'; C.closeModal(); };
    $('insNo').onclick = function () { choice = 'no'; C.closeModal(); };
    return done.then(function () {
      var took = choice === 'yes';
      if (took) {
        if (even) { h.evenMoney = true; h.done = true; }
        else { wallet.take(cost); roundWager += cost; h.insurance = cost; }
      }
      if (countIns) {
        var okc = took === takeIt;
        Counting.recordTable('play', okc);
        C.recordDecision('blackjack', okc, 0);
        render();
        if (!C.feedback()) return;
        C.toast(okc ? 'Correct count play.' + (took ? ' The shoe is rich in tens, so insurance pays here.' : '') : (took ? 'The count wasn\'t high enough. Insurance needs a true count of +3.' : 'The count was +3 or higher, so insurance was worth taking.'), okc ? 'good' : 'bad', 3500);
        return;
      }
      C.recordDecision('blackjack', !took, even ? (1.5 * (1 - p) - 1) * h.bet : cost * (1 - 3 * p));
      if (took) C.addMistake('blackjack', even ? 'even' : 'ins', { kind: even ? 'even' : 'ins', p: p }, 'yes', 'no');
      render();
      if (!C.feedback()) return;
      if (!took) { if (C.teach()) C.toast('Correct. Declining is the right call.', 'good', 1500); return; }
      if (C.prefs.autoExplain) return C.openModal(insuranceWhy(p, true, even));
      C.toast('That side bet loses money over time. <button class="btn small" id="toastWhy">Why?</button>', 'bad', 6000);
      $('toastWhy').onclick = function () { C.openModal(insuranceWhy(p, true, even)); };
    });
  }

  async function nextSeat() {
    activeSeat++;
    while (activeSeat < seats.length) {
      var s = seats[activeSeat];
      if (s.you) {
        s.active = 0;
        while (s.active < s.hands.length && s.hands[s.active].done) s.active++;
        if (s.active < s.hands.length) { render(); return; }
      } else {
        await playBot(s);
      }
      activeSeat++;
    }
    dealerPlay();
  }

  async function playBot(s) {
    var h = s.hands[0];
    busy = true; render();
    while (!h.done) {
      await sleep(450);
      var m = analyzeHand(h, s).analysis.moves.filter(function (x) { return x.id !== 'split'; })[0]; // bots don't split
      if (m.id === 'stand') h.done = true;
      else if (m.id === 'surrender') { h.done = true; h.surrendered = true; }
      else if (m.id === 'double') { h.bet *= 2; h.cards.push(draw()); h.done = true; }
      else { h.cards.push(draw()); if (handInfo(h.cards).total >= 21) h.done = true; }
      render();
    }
    busy = false;
  }

  async function act(id) {
    if (busy || phase !== 'play' || !isYourTurn() || $('modal').open) return;
    var seat = seats[activeSeat], h = currentHand();
    var ctx = analyzeHand(h, seat), a = ctx.analysis;
    var chosen = a.moves.filter(function (m) { return m.id === id; })[0];
    if (!chosen) return;
    busy = true; render();

    // grade the decision (recorded in both modes; feedback with the coach on, or off with "flag wrong moves")
    var correct = chosen.ev >= a.best.ev - 1e-9;
    var ix = counting() && Counting.indexFor(ctx.st, ctx.up, ctx.st.twoCards, settings.surrender), ixMove = null, ixTc = 0;
    if (ix) {
      ixTc = liveTc(); ixMove = (ixTc >= ix.idx ? ix.hi : ix.lo).toLowerCase();
      if (!a.moves.some(function (m) { return m.id === ixMove; })) ix = null;
    }
    if (ix) {
      correct = id === ixMove;
      Counting.recordTable('play', correct);
      C.recordDecision('blackjack', correct, correct ? 0 : Math.max(0, a.best.ev - chosen.ev) * h.bet);
      if (C.feedback() && (!correct || ixMove !== a.best.id)) {
        var ixMsg = 'Count play: ' + ix.name + ' is ' + ix.hi.toLowerCase() + ' at a true count of ' + Counting.signed(ix.idx) + ' or higher. The count here called for <b>' + ixMove + '</b>.';
        C.toast((correct ? 'Correct. ' : 'Not the count play. ') + ixMsg, correct ? 'good' : 'bad', 5000);
      } else if (C.feedback() && correct && C.teach()) C.toast('Correct. ' + chosen.label + ' is the best play.', 'good', 1600);
    } else {
    C.recordDecision('blackjack', correct, (a.best.ev - chosen.ev) * h.bet);
    if (!correct) C.addMistake('blackjack', h.cards.map(function (c) { return c.v; }).join('-') + 'v' + ctx.up + (ctx.st.afterSplit ? 's' : '') + '|' + (settings.h17 ? 1 : 0) + (settings.das ? 1 : 0) + (settings.surrender ? 1 : 0),
      { kind: 'move', cards: h.cards.map(function (c) { return c.r; }), up: dealer.cards[0].r, afterSplit: ctx.st.afterSplit, splitAces: !!h.splitAces, canResplit: ctx.st.canResplit, rules: rules() }, id, a.best.id);
    if (C.feedback()) {
      if (correct) { if (C.teach()) C.toast('Correct. ' + chosen.label + ' is the best play.', 'good', 1600); }
      else if (C.prefs.autoExplain) {
        C.hideToast();
        await C.openModal(X.whyMove(ctx, chosen),
          '<label class="check"><input type="checkbox" id="autoExplainBox" checked> Explain automatically when I make a mistake</label>');
      } else {
        C.toast('Not the best play. ' + a.best.label + ' was better. <button class="btn small" id="toastWhy">Why?</button>', 'bad', 7000);
        $('toastWhy').onclick = function () { C.openModal(X.whyMove(ctx, chosen)); };
      }
    }
    }

    if (id === 'stand') h.done = true;
    else if (id === 'hit') { h.cards.push(draw()); if (handInfo(h.cards).total >= 21) h.done = true; }
    else if (id === 'double') {
      wallet.take(h.bet); roundWager += h.bet; h.bet *= 2; h.land = true;
      var hiD = seat.hands.indexOf(h); render(); C.flyChip(document.querySelector('[data-act="double"]'), $('bjHS-' + activeSeat + '-' + hiD), h.bet / 2);
      await sleep(DEAL_GAP); h.cards.push(draw()); h.done = true;
    }
    else if (id === 'surrender') { h.done = true; h.surrendered = true; }
    else if (id === 'split') {
      wallet.take(h.bet); roundWager += h.bet;
      var aces = h.cards[0].v === 1;
      var h2 = { cards: [h.cards.pop()], bet: h.bet, splitAces: aces };
      h.splitAces = aces;
      seat.hands.push(h2); h2.land = true;
      render(); C.flyChip(document.querySelector('[data-act="split"]'), $('bjHS-' + activeSeat + '-' + (seat.hands.length - 1)), h.bet);
      await sleep(DEAL_GAP);
      h.cards.push(draw()); render(); await sleep(DEAL_GAP);
      h2.cards.push(draw());
      seat.hands.forEach(function (x) { if (aces || handInfo(x.cards).total === 21) x.done = true; });
    }
    render(); await sleep(DEAL_GAP);
    busy = false;
    while (seat.active < seat.hands.length && seat.hands[seat.active].done) seat.active++;
    if (seat.active < seat.hands.length) { render(); return; }
    nextSeat();
  }

  async function dealerPlay() {
    phase = 'dealer'; activeSeat = -1; busy = true;
    dealer.hidden = false; render(); await sleep(500);
    var needed = seats.some(function (s) { return s.hands.some(function (h) { return !h.bj && !h.surrendered && handInfo(h.cards).total <= 21; }); });
    while (needed) {
      var i = handInfo(dealer.cards);
      if (i.total > 17 || (i.total === 17 && !(settings.h17 && i.soft))) break;
      dealer.cards.push(draw()); render(); await sleep(550);
    }
    busy = false;
    finish();
  }

  function finish() {
    dealer.hidden = false;
    var d = handInfo(dealer.cards), dBJ = isBJ(dealer.cards), roundNet = 0;
    seats.forEach(function (s) {
      s.hands.forEach(function (h) {
        var p = handInfo(h.cards).total, pay = 0, res, cls;
        if (h.insurance && dBJ) wallet.give(h.insurance * 3);
        if (h.evenMoney) { pay = h.bet * 2; res = 'Even money'; cls = 'win'; }
        else if (h.surrendered) { pay = h.bet / 2; res = 'Surrendered'; cls = 'push'; }
        else if (h.bj && s.hands.length === 1 && !dBJ) { pay = h.bet * 2.5; res = 'Blackjack'; cls = 'win'; }
        else if (dBJ) { if (h.bj) { pay = h.bet; res = 'Push'; cls = 'push'; } else { res = 'Dealer blackjack'; cls = 'lose'; } }
        else if (p > 21) { res = 'Bust'; cls = 'lose'; }
        else if (d.total > 21 || p > d.total) { pay = h.bet * 2; res = 'Win'; cls = 'win'; }
        else if (p === d.total) { pay = h.bet; res = 'Push'; cls = 'push'; }
        else { res = 'Lose'; cls = 'lose'; }
        if (s.you) {
          wallet.give(pay);
          var net = pay - h.bet;
          if (h.insurance) { net += dBJ ? h.insurance * 2 : -h.insurance; if (dBJ) res += ', insurance paid'; }
          roundNet += net;
          if (net !== 0) res += ' ' + money(net, { plus: true });
        }
        h.result = res; h.resultClass = cls;
      });
    });
    C.recordRound('blackjack', { wagered: roundWager, net: roundNet, edge: houseEdge() });
    phase = 'bet'; busy = false;
    if (bet > wallet.balance) bet = 0;
    render();
    C.checkBroke(MIN_BET);
    if (counting()) {
      if (shoe.length < shoeSize * 0.25) C.toast('Shuffle on the next hand. The count resets to 0.', '', 2200);
      else if (C.prefs.countEvery !== 0 && (C.prefs.countEvery === 1 || sinceCheck >= checkEvery)) setTimeout(openCountCheck, 700);
    }
  }

  // ---------- modals ----------
  function rulesText() {
    return '6 decks, blackjack pays 3:2, dealer ' + (settings.h17 ? 'hits' : 'stands on') + ' soft 17, ' +
      (settings.das ? 'double after split allowed' : 'no double after split') + ', ' + (settings.surrender ? 'late surrender allowed' : 'no surrender');
  }
  function chartHtml(highlight) {
    var ups = [2, 3, 4, 5, 6, 7, 8, 9, 10, 1];
    var hardCards = { 5: [2, 3], 6: [2, 4], 7: [2, 5], 8: [3, 5], 9: [4, 5], 10: [4, 6], 11: [5, 6], 12: [10, 2], 13: [10, 3], 14: [10, 4], 15: [10, 5], 16: [10, 6], 17: [10, 7] };
    function code(cards, up) {
      var e = engineFor(cards.concat([up])), a = cards[0], b = cards[1];
      return e.chartCode({ hard: a + b, ace: a === 1 || b === 1, pairRank: a === b ? a : null, twoCards: true }, up);
    }
    function table(title, rows) {
      var h = '<h3>' + title + '</h3><div class="chart-wrap"><table class="chart"><tr><th></th>' + ups.map(function (u) { return '<th>' + (u === 1 ? 'A' : u) + '</th>'; }).join('') + '</tr>';
      rows.forEach(function (r) {
        h += '<tr><th>' + r.name + '</th>' + ups.map(function (u) {
          var c = code(r.cards, u), cur = highlight && highlight.key === r.key && highlight.up === u ? ' cur' : '';
          return '<td class="' + c + cur + '">' + c + '</td>';
        }).join('') + '</tr>';
      });
      return h + '</table></div>';
    }
    var hard = [], soft = [], pairs = [];
    for (var t = 5; t <= 17; t++) hard.push({ name: t === 17 ? '17+' : t, cards: hardCards[t], key: 'h' + t });
    for (var x = 2; x <= 9; x++) soft.push({ name: 'A,' + x, cards: [1, x], key: 's' + (11 + x) });
    [2, 3, 4, 5, 6, 7, 8, 9, 10, 1].forEach(function (p) { pairs.push({ name: p === 1 ? 'A,A' : p === 10 ? '10,10' : p + ',' + p, cards: [p, p], key: 'p' + p }); });
    return '<h2>Basic strategy chart</h2><p class="legend">Dealer\'s upcard across the top. Rules: ' + rulesText() + '.</p>' +
      table('Hard totals', hard) + table('Soft totals', soft) + table('Pairs', pairs) +
      '<p class="legend"><b>H</b> hit · <b>S</b> stand · <b>D</b> double (else hit) · <b>Ds</b> double (else stand) · <b>P</b> split · <b>Rh</b> surrender (else hit) · <b>Rs</b> surrender (else stand)</p>';
  }
  function currentChartKey() {
    if (phase !== 'play' || !isYourTurn()) return null;
    var h = currentHand(); if (h.cards.length !== 2) return null;
    var st = decisionState(h, seats[activeSeat]);
    return { key: st.pairRank ? 'p' + st.pairRank : st.soft ? 's' + st.total : 'h' + Math.min(Math.max(st.total, 5), 17), up: dealer.cards[0].v };
  }

  function rulesHtml() {
    function tog(name, title, hint) {
      return '<label class="toggle"><span><b>' + title + '</b><small>' + hint + '</small></span><input type="checkbox" name="' + name + '"' + (settings[name] ? ' checked' : '') + '></label>';
    }
    var standard = settings.h17 === US_RULES.h17 && settings.das === US_RULES.das && settings.surrender === US_RULES.surrender;
    var bots = [0, 1, 2, 3, 4, 5, 6].map(function (n) { return '<option value="' + n + '"' + (n === settings.bots ? ' selected' : '') + '>' + (n ? n : 'Just me') + '</option>'; }).join('');
    return '<h2>Blackjack table rules</h2><div class="settings" id="bjRulesForm">' +
      '<p class="hint">Every table uses a 6-deck shoe, pays 3:2 on blackjack, and the dealer checks for blackjack. The defaults below match most US casinos.' + (standard ? '' : ' <b>You\'ve changed the defaults.</b>') + '</p>' +
      tog('h17', 'Dealer hits soft 17', 'On at most US casinos. Off means the dealer stands on every 17, which is better for you.') +
      tog('das', 'Double after split', 'Allowed at almost every US casino.') +
      tog('surrender', 'Late surrender', 'Only offered at some casinos, mostly in Las Vegas. Off by default.') +
      '<p><button class="btn small" id="btnUSRules"' + (standard ? ' disabled' : '') + '>Restore standard US rules</button></p>' +
      '<label>Other players at the table <select name="bots">' + bots + '</select></label>' +
      '<p class="hint">Other players don\'t change the right move. Their cards are random draws from the same shoe, just like cards you never see.</p>' +
      '<p class="hint">House edge with these rules and perfect play: <b>' + (houseEdge() * 100).toFixed(2) + '%</b></p></div>';
  }
  function applySetting(name, value) {
    settings[name] = value; saveSettings();
    engineCache = {}; edgeCache = null;
    if (name === 'bots' && phase === 'bet') buildSeats();
    render(); refreshRules();
  }
  function bindRules() {
    var form = $('bjRulesForm');
    form.querySelector('select').onchange = function (e) { applySetting('bots', +e.target.value); };
    form.querySelectorAll('input[type=checkbox]').forEach(function (c) { c.onchange = function () { applySetting(c.name, c.checked); }; });
    $('btnUSRules').onclick = function () { Object.assign(settings, US_RULES); applySetting('h17', US_RULES.h17); };
  }
  function refreshRules() { if ($('bjRulesForm')) { $('modalBody').innerHTML = rulesHtml(); bindRules(); } }

  // ---------- wiring ----------
  document.querySelectorAll('[data-chip]').forEach(function (b) {
    b.onclick = function () {
      if (phase !== 'bet') return;
      var add = +b.dataset.chip;
      if (bet + add > wallet.balance) { C.toast('Not enough chips for that bet.', 'bad', 1800); return; }
      bet += add; spotLand = true; render();
      C.flyChip(b, $('bjSpot'), add);
    };
  });
  $('btnClear').onclick = function () { bet = 0; render(); };
  $('btnCount').onclick = function () { if (phase !== 'bet') { C.toast('Count checks happen between hands.', '', 1800); return; } if (cc) closeCountCheck(); else openCountCheck(); };
  $('btnDeal').onclick = deal;
  document.querySelectorAll('#actionRow [data-act]').forEach(function (b) { b.onclick = function () { act(b.dataset.act); }; });
  $('btnChart').onclick = function () { C.openModal(chartHtml(currentChartKey())); };
  $('btnBjRules').onclick = function () { if (phase !== 'bet') { C.toast('Change rules between hands.', 'bad'); return; } C.openModal(rulesHtml()); bindRules(); };
  $('modalFoot').addEventListener('change', function (e) {
    if (e.target.id === 'autoExplainBox') C.setPref('autoExplain', e.target.checked);
  });
  var visible = false;
  document.addEventListener('keydown', function (e) {
    if (!visible || $('modal').open) return;
    var k = e.key.toLowerCase();
    if (phase === 'bet' && k === 'enter') { e.preventDefault(); deal(); return; }
    var map = { h: 'hit', s: 'stand', d: 'double', p: 'split', r: 'surrender' };
    if (map[k]) act(map[k]);
  });
  C.onChange(function () { if (visible) render(); });

  // Test hook: ?debug lets tests stack the next cards (deal order: seats left to right, dealer, repeat).
  if (/debug/.test(location.search)) window.BJC = {
    stack: function (ranks) { if (!shoe.length) newShoe(); ranks.slice().reverse().forEach(function (r) { shoe.push({ r: r, s: '♠︎', color: 'black', v: val(r) }); }); },
  };

  // Closing or reloading mid-hand returns the money you had out (the hand is void).
  window.addEventListener('pagehide', function () { if (phase !== 'bet' && roundWager) { wallet.give(roundWager); roundWager = 0; } });

  buildSeats(); newShoe();
  C.register('blackjack', {
    enter: function () { visible = true; readSpot(); render(); if (!spot) C.firstVisitGuide('blackjack'); },
    leave: function () { visible = false; },
    fresh: function () { if (phase !== 'bet') return; seats.forEach(function (s) { s.hands = []; }); dealer = { cards: [], hidden: true }; bet = 0; },
    canLeave: function () { return phase === 'bet'; },
    busy: function () { return phase !== 'bet'; },
    houseEdge: houseEdge,
  });
})(this);
