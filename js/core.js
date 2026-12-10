/*
 * Edge Up core: shared wallet, coach on/off (internally 'teach'/'casino'), stats history, modal/toast, router.
 * Every game reads and writes money through Core.wallet so the bankroll follows you table to table.
 */
(function (root) {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };

  // Ask the browser to keep this site's storage when space runs low, so stats aren't cleared to make room.
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) { /* not supported */ }
  function load(key, def) { try { var v = localStorage.getItem('cc.' + key); return v ? JSON.parse(v) : def; } catch (e) { return def; } }
  function save(key, val) { try { localStorage.setItem('cc.' + key, JSON.stringify(val)); } catch (e) { /* storage unavailable */ } }

  var START_BANKROLL = 1000;

  // ---------- global settings ----------
  var prefs = Object.assign({ mode: 'teach', autoExplain: true, speed: 1, flagOff: false }, load('prefs', {}));
  var listeners = [];
  function onChange(fn) { listeners.push(fn); }
  function emit() { listeners.forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }
  function setPref(k, v) { prefs[k] = v; save('prefs', prefs); renderTop(); emit(); }
  function teach() { return prefs.mode === 'teach'; }
  // The coach shows the best move before you act whenever it's on.
  function hints() { return teach(); }
  // Tell the player after a wrong decision: always with the coach on, and with it off only if they asked for that.
  function feedback() { return teach() || !!prefs.flagOff; }

  // ---------- money ----------
  function money(n, opts) {
    var a = Math.abs(n), cents = a % 1 > 0.0001;
    var s = a.toLocaleString(undefined, { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 });
    var sign = n < 0 ? '−' : (opts && opts.plus && n > 0 ? '+' : '');
    return sign + '$' + s;
  }

  // ---------- wallet ----------
  var wallet = {
    balance: load('bankroll', START_BANKROLL),
    atTable: 0, // chips currently on a table (poker stack), still yours
    take: function (amt) {
      if (amt > this.balance + 1e-9) return false;
      this.balance = round2(this.balance - amt); this.persist(); return true;
    },
    give: function (amt) { this.balance = round2(this.balance + amt); this.persist(); },
    persist: function () { save('bankroll', this.balance); renderTop(); },
    reset: function () {
      this.balance = START_BANKROLL; this.persist();
      stats.resets = (stats.resets || 0) + 1; saveStats();
      logPoint('reset', 0);
    },
  };
  function round2(x) { return Math.round(x * 100) / 100; }

  // Called by games after money settles. Prompts a reset when the player can't afford the table minimum.
  function checkBroke(minBet) {
    if (wallet.balance + wallet.atTable >= minBet) return;
    openModal('<h2>You\'re out of chips</h2><p>Your bankroll is ' + money(wallet.balance) + ', below this table\'s ' + money(minBet) + ' minimum. Every game here has a house edge, so over enough hands the casino wins. That\'s worth remembering at a real table.</p><p>Reset your bankroll to ' + money(START_BANKROLL) + ' to keep playing. Your stats keep a record of every reset.</p>',
      '<button class="btn primary" id="brokeReset">Reset to ' + money(START_BANKROLL) + '</button>', { required: true });
    $('brokeReset').onclick = function () { wallet.reset(); closeModal(); };
  }

  // ---------- stats ----------
  // stats.games[game][mode] = { rounds, wins, losses, pushes, wagered, net, biggestBet, biggestWin, biggestLoss,
  //                             decisions, correct, recent: [1/0...], edgeMoney }
  var stats = load('stats', { games: {}, log: [], resets: 0, since: Date.now() });
  function bucket(game, mode) {
    stats.games[game] = stats.games[game] || {};
    var b = stats.games[game][mode || prefs.mode];
    if (!b) b = stats.games[game][mode || prefs.mode] = { rounds: 0, wins: 0, losses: 0, pushes: 0, wagered: 0, net: 0, biggestBet: 0, biggestWin: 0, biggestLoss: 0, decisions: 0, correct: 0, recent: [], edgeMoney: 0 };
    return b;
  }
  function saveStats() { save('stats', stats); }
  function logPoint(game, net) {
    stats.log.push({ t: Date.now(), g: game, m: prefs.mode, n: round2(net), b: round2(wallet.balance + wallet.atTable) });
    if (stats.log.length > 1000) stats.log.splice(0, stats.log.length - 1000);
  }
  /**
   * Record one finished round. r = { wagered, net, edge (house edge as fraction, money-weighted for this round) }
   */
  function recordRound(game, r) {
    var b = bucket(game);
    b.rounds++; b.wagered = round2(b.wagered + r.wagered); b.net = round2(b.net + r.net);
    if (r.net > 0.0001) b.wins++; else if (r.net < -0.0001) b.losses++; else b.pushes++;
    b.biggestBet = Math.max(b.biggestBet, r.wagered);
    if (r.net > b.biggestWin) b.biggestWin = round2(r.net);
    if (-r.net > b.biggestLoss) b.biggestLoss = round2(-r.net);
    var em = typeof r.edge === 'number' && isFinite(r.edge) ? r.edge * r.wagered : 0;
    b.edgeMoney = round2(b.edgeMoney + em);
    // Last 100 rounds' house edge on the bets chosen, for the players club's recent-play numbers.
    if (r.wagered > 0 && typeof r.edge === 'number' && isFinite(r.edge)) { b.recentEdge = b.recentEdge || []; b.recentEdge.push(Math.round(r.edge * 1e5) / 1e5); if (b.recentEdge.length > 100) b.recentEdge.shift(); }
    if (session && session.game === game) { session.rounds++; session.wagered += r.wagered; session.net += r.net; session.edgeMoney += em; }
    logPoint(game, r.net);
    saveStats();
  }
  // cost: what the wrong choice gives up on average, in dollars (0 when correct).
  function recordDecision(game, correct, cost) {
    var b = bucket(game);
    b.decisions++; if (correct) b.correct++;
    cost = !correct && cost > 0 ? cost : 0;
    b.mistakeCost = round2((b.mistakeCost || 0) + cost);
    if (session && session.game === game) { session.decisions++; if (correct) session.correct++; session.mistakeCost += cost; if (!correct) session.mistakes++; }
    b.recent.push(correct ? 1 : 0); if (b.recent.length > 100) b.recent.shift();
    saveStats();
  }
  function resetStats() { stats = { games: {}, log: [], resets: 0, since: Date.now() }; saveStats(); }

  // ---------- modal & toast ----------
  var modalResolve = null, modalRequired = false;
  // opts.required: the player must answer with a button (out of chips, insurance); tapping outside or Escape won't close it.
  function openModal(html, foot, opts) {
    if (modalResolve) { var prev = modalResolve; modalResolve = null; prev(); } // never strand an earlier waiter
    $('modalBody').innerHTML = html; $('modalFoot').innerHTML = foot || '';
    modalRequired = !!(opts && opts.required);
    var m = $('modal'); if (!m.open) m.showModal();
    m.scrollTop = 0;
    return new Promise(function (res) { modalResolve = res; });
  }
  // Resolve whoever is waiting on the dialog. Called directly on every close path, and again by the
  // 'close' event as a backstop, so a delayed or missing event can never leave a game waiting.
  function settleModal() { modalRequired = false; var r = modalResolve; modalResolve = null; if (r) r(); }
  function closeModal() { var m = $('modal'); if (m.open) m.close(); settleModal(); }
  function wireModal() {
    var m = $('modal');
    m.addEventListener('close', settleModal);
    m.querySelector('form').addEventListener('submit', function () { setTimeout(settleModal, 0); });
    m.addEventListener('cancel', function (e) { if (modalRequired) e.preventDefault(); else setTimeout(settleModal, 0); });
    // Tap the dimmed area outside the box to close it.
    m.addEventListener('click', function (e) {
      if (e.target !== m || modalRequired) return;
      var r = m.getBoundingClientRect();
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) closeModal();
    });
  }
  var toastTimer;
  function toast(html, kind, ms) {
    var t = $('toast'); t.innerHTML = html; t.className = 'toast ' + (kind || ''); t.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { t.hidden = true; }, ms || 3000);
  }
  function hideToast() { $('toast').hidden = true; }
  function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms / (prefs.speed || 1)); }); }

  // ---------- top bar ----------
  function renderTop() {
    var b = $('bankroll'); if (!b) return;
    b.textContent = money(wallet.balance);
    $('atTable').hidden = !wallet.atTable;
    $('atTable').innerHTML = '+ ' + money(wallet.atTable) + '<span class="at-word"> at table</span>';
    var sw = $('coachSwitch'), on = prefs.mode === 'teach';
    document.querySelectorAll('.coach-switch').forEach(function (sw) { sw.classList.toggle('on', on); sw.setAttribute('aria-checked', on); sw.querySelector('.cs-state').textContent = on ? 'On' : 'Off'; });
    document.body.classList.toggle('casino-mode', prefs.mode === 'casino');
  }

  // ---------- sessions ----------
  // One visit to a table. When you leave, the lobby shows what the visit cost (house edge plus mistakes).
  var session = null, sessionHook = null;
  function startSession(game) { session = { game: game, mode: prefs.mode, start: Date.now(), rounds: 0, wagered: 0, net: 0, edgeMoney: 0, mistakeCost: 0, decisions: 0, correct: 0, mistakes: 0 }; }
  function endSession() { var s = session; session = null; return s && s.rounds ? s : null; }

  // ---------- router ----------
  var games = {}, current = null;
  function register(name, game) { games[name] = game; }
  function canLeaveNow() { return !(current && games[current] && games[current].canLeave) || games[current].canLeave() === true; }
  function route() {
    var name = (location.hash || '#lobby').slice(1);
    if (!games[name] && name !== 'lobby') name = 'lobby';
    var ok = current && games[current] && games[current].canLeave ? games[current].canLeave() : true;
    if (ok !== true) {
      toast(typeof ok === 'string' ? ok : 'Finish this round before leaving the table.', 'bad', 3500);
      history.replaceState(null, '', '#' + current); return;
    }
    if (current && games[current] && games[current].leave) games[current].leave();
    if (current !== name && $('modal').open) closeModal(); // a dialog belongs to the screen that opened it
    // Stepping out to practice mistakes and back to the same table keeps the table's session going.
    // A new session (coming in from the lobby) starts at a cleared table: no cards or chips left from last time.
    var side = function (n) { return n === 'practice' || n === 'stats'; };
    var keep = side(name) || (side(current) && session && session.game === name);
    // When a session really ends, the table it belonged to gets to tidy up (Hold'em cashes out your stack).
    var endingGame = current !== name && !keep && session ? session.game : null;
    if (endingGame && games[endingGame] && games[endingGame].end) games[endingGame].end();
    var ended = current !== name && !keep ? endSession() : null;
    document.querySelectorAll('.view').forEach(function (v) { v.hidden = v.id !== 'view-' + name; });
    current = name;
    $('btnLobby').hidden = name === 'lobby';
    if (games[name] && games[name].enter) { if (!side(name) && (!session || session.game !== name)) { startSession(name); if (games[name].fresh) games[name].fresh(); } games[name].enter(); }
    if (name === 'lobby' && root.Lobby) root.Lobby.render();
    if (ended && sessionHook) setTimeout(function () { sessionHook(ended); }, 60);
    window.scrollTo(0, 0);
  }

  // ---------- fair randomness ----------
  // Every shuffle, spin and roll uses the browser's cryptographic generator, never Math.random and never a
  // weighted result. randInt uses rejection sampling so no outcome is even slightly favored.
  var rbuf = new Uint32Array(64), rpos = 64;
  function rand32() {
    if (rpos >= rbuf.length) {
      if (root.crypto && root.crypto.getRandomValues) root.crypto.getRandomValues(rbuf);
      else for (var i = 0; i < rbuf.length; i++) rbuf[i] = Math.floor(Math.random() * 4294967296);
      rpos = 0;
    }
    return rbuf[rpos++];
  }
  function randInt(n) { // uniform integer in [0, n)
    var limit = 4294967296 - (4294967296 % n), x;
    do { x = rand32(); } while (x >= limit);
    return x % n;
  }
  function random() { return (rand32() * 2097152 + (rand32() >>> 11)) / 9007199254740992; } // [0,1), 53 bits
  function shuffle(a) { for (var i = a.length - 1; i > 0; i--) { var j = randInt(i + 1), t = a[i]; a[i] = a[j]; a[j] = t; } return a; }

  // Fairness tallies: counts of what actually happened, compared later with what the math says should happen.
  var fair = load('fair', {});
  var fairDirty = false;
  function tally(game, key, n) {
    var g = fair[game] = fair[game] || {};
    g[key] = (g[key] || 0) + (n == null ? 1 : n);
    if (!fairDirty) { fairDirty = true; setTimeout(function () { fairDirty = false; save('fair', fair); }, 400); }
  }
  function fairness() { return fair; }
  function resetFair() { fair = {}; save('fair', fair); }

  // ---------- mistakes (for drills) ----------
  // Each entry: { id, game, key (situation), data, chosen, best, t, misses, learned }
  var mistakes = load('mistakes', []);
  function addMistake(game, key, data, chosen, best) {
    var m = mistakes.find(function (x) { return x.game === game && x.key === key && !x.learned; });
    if (m) { m.misses++; m.t = Date.now(); m.chosen = chosen; m.data = data; }
    else mistakes.push({ id: Date.now().toString(36) + randInt(1e6).toString(36), game: game, key: key, data: data, chosen: chosen, best: best, t: Date.now(), misses: 1, learned: false });
    var open = mistakes.filter(function (x) { return !x.learned; });
    if (open.length > 100) { var oldest = open.sort(function (a, b) { return a.t - b.t; })[0]; mistakes.splice(mistakes.indexOf(oldest), 1); }
    if (mistakes.length > 300) mistakes = mistakes.filter(function (x) { return !x.learned; }).concat(mistakes.filter(function (x) { return x.learned; }).slice(-100));
    save('mistakes', mistakes);
    if (root.Drills) root.Drills.refresh();
  }
  function openMistakes(game) { return mistakes.filter(function (m) { return !m.learned && (!game || m.game === game); }); }
  function markMistake(id, learned) {
    var m = mistakes.find(function (x) { return x.id === id; }); if (!m) return;
    if (learned) { m.learned = true; m.learnedAt = Date.now(); } else m.misses++;
    save('mistakes', mistakes);
  }
  function learnedCount() { return mistakes.filter(function (m) { return m.learned; }).length; }

  // ---------- how-to-play guides ----------
  // Each game registers its guide HTML; it opens automatically the first time you sit down.
  var guides = {};
  function setGuide(game, html) { guides[game] = html; }
  function showGuide(game) { if (guides[game]) openModal(guides[game]); }
  function firstVisitGuide(game) {
    var seen = load('seenGuides', {});
    if (seen[game] || !guides[game]) return;
    // Only if you're still at that table: passing through on the way elsewhere shouldn't leave its guide open.
    setTimeout(function () {
      if ((location.hash || '').slice(1) !== game || $('modal').open) return;
      seen[game] = 1; save('seenGuides', seen); showGuide(game);
    }, 250);
  }

  // ---------- backup ----------
  function exportData() {
    var out = { app: 'casino-coach', v: 1, at: new Date().toISOString(), data: {} };
    for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf('cc.') === 0) out.data[k] = localStorage.getItem(k); }
    var blob = new Blob([JSON.stringify(out)], { type: 'application/json' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob);
    a.download = 'casino-coach-backup-' + new Date().toISOString().slice(0, 10) + '.json';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
  }
  function importData(file) {
    return file.text().then(function (txt) {
      var j = JSON.parse(txt);
      if (!j || j.app !== 'casino-coach' || !j.data) throw new Error('That file isn\'t an Edge Up backup.');
      Object.keys(localStorage).filter(function (k) { return k.indexOf('cc.') === 0; }).forEach(function (k) { localStorage.removeItem(k); });
      Object.keys(j.data).forEach(function (k) { if (k.indexOf('cc.') === 0) localStorage.setItem(k, j.data[k]); });
    });
  }
  // Ask the browser not to evict our saved history when space runs low.
  if (navigator.storage && navigator.storage.persist) { try { navigator.storage.persist(); } catch (e) { /* not supported */ } }

  // ---------- chips on the table ----------
  var DENOMS = [500, 100, 25, 5, 1];
  function chipClassFor(v) { return v >= 500 ? 'c500' : v >= 100 ? 'c100' : v >= 25 ? 'c25' : v >= 5 ? 'c5' : 'c1'; }
  // Break an amount into casino chips, biggest first (the stack is drawn bottom-up).
  function chipsFor(amount) {
    var out = [], left = Math.floor(amount + 1e-9);
    DENOMS.forEach(function (d) { while (left >= d && out.length < 40) { out.push(d); left -= d; } });
    return out;
  }
  /** A stack of chips for an amount, with the dollar figure beside it. opts: { land: animate the top chip in, small } */
  function chipStack(amount, opts) {
    opts = opts || {};
    if (!(amount > 0)) return '<span class="chip-stack empty' + (opts.small ? ' small' : '') + '"></span>';
    var list = chipsFor(amount), shown = list.slice(0, opts.max || 10), step = opts.small ? 3 : 4;
    var chips = shown.map(function (d, i) {
      return '<i class="sc ' + chipClassFor(d) + '" style="bottom:' + (i * step) + 'px"></i>';
    }).join('');
    return '<span class="chip-stack' + (opts.small ? ' small' : '') + '"><span class="cs-pile' + (opts.land ? ' land' : '') + '" style="height:' + ((opts.small ? 12 : 16) + (shown.length - 1) * step) + 'px">' + chips + '</span>' + (opts.noAmt ? '' : '<b class="cs-amt">' + money(amount) + '</b>') + '</span>';
  }
  /** Animate one chip from an element (a rack chip or button) to a spot on the table. */
  function flyChip(from, to, value) {
    if (!from || !to || (root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
    var top = to.querySelector && to.querySelector('.cs-pile .sc:last-child');
    var a = from.getBoundingClientRect ? from.getBoundingClientRect() : from, b = (top || to).getBoundingClientRect(); // from: element or a saved rect
    if ((!b.width && !b.height) || (!a.width && !a.height)) return;
    var sx = a.left + a.width / 2, sy = a.top + a.height / 2, dx = b.left + b.width / 2 - sx, dy = b.top + b.height / 2 - sy;
    var el = document.createElement('div');
    el.className = 'fly-chip ' + chipClassFor(value || 5);
    el.style.left = sx + 'px'; el.style.top = sy + 'px';
    document.body.appendChild(el);
    var lift = Math.min(90, Math.abs(dx) * 0.25 + 40), dur = 360 / (prefs.speed || 1);
    if (!el.animate) { el.remove(); return; }
    var anim = el.animate([
      { transform: 'translate(-50%, -50%) scale(1)' },
      { transform: 'translate(calc(-50% + ' + dx / 2 + 'px), calc(-50% + ' + (dy / 2 - lift) + 'px)) scale(1.08)', offset: 0.5 },
      { transform: 'translate(calc(-50% + ' + dx + 'px), calc(-50% + ' + dy + 'px)) scale(.7)' },
    ], { duration: dur, easing: 'cubic-bezier(.35,.6,.45,1)' });
    anim.onfinish = function () { el.remove(); };
    setTimeout(function () { el.remove(); }, dur + 400);
  }

  // ---------- cards (0..51: rank = c >> 2 with 0 = deuce, suit = c & 3) ----------
  var RANK_CH = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'], SUIT_CH = ['♠︎', '♥︎', '♦︎', '♣︎'], SUIT_COL = ['black', 'red', 'red', 'black'];
  // seenKey: a stable id for this card's spot, so only newly dealt cards animate.
  var seenCards = {};
  function cardHtml(c, opts) {
    opts = opts || {};
    var anim = '';
    if (opts.key) { var state = seenCards[opts.key]; if (!state) anim = ' deal-in'; else if (state === 'down' && !opts.hidden) anim = ' flip-in'; seenCards[opts.key] = opts.hidden ? 'down' : 'up'; }
    if (opts.hidden) return '<div class="card back' + anim + '"></div>';
    var r = RANK_CH[c >> 2], s = SUIT_CH[c & 3], face = 'JQK'.indexOf(r) >= 0;
    return '<div class="card ' + SUIT_COL[c & 3] + (face ? ' face' : '') + anim + (opts.cls ? ' ' + opts.cls : '') + '" aria-label="' + r + ' ' + s + '"><div class="corner tl">' + r + '<small>' + s + '</small></div><div class="pip">' + (face ? faceArt(r, s) : s) + '</div><div class="corner br">' + r + '<small>' + s + '</small></div></div>';
  }
  // Court-card artwork: a simple, original double-headed figure (King, Queen or Jack) as inline SVG.
  // The robe uses currentColor, so it follows the card's suit color. Sized to sit between the corner indexes.
  var FACE_CACHE = {};
  function faceArt(r) {
    if (FACE_CACHE[r]) return FACE_CACHE[r];
    var G = '#c99a2e', SK = '#f4dcb8', HR = '#5a3b1e', BL = '#2b5ea8';
    var half = '<path d="M3 35 Q4 24 11 23 L23 23 Q30 24 31 35 Z" fill="currentColor"/>' +
      '<path d="M11 23 L17 29 L23 23" fill="none" stroke="' + G + '" stroke-width="1.4"/>';
    if (r === 'Q') half += '<path d="M11.5 13 Q10.5 22 13.5 22.5 L13.5 13 Z M22.5 13 Q23.5 22 20.5 22.5 L20.5 13 Z" fill="' + HR + '"/>';
    half += '<circle cx="17" cy="15" r="5.5" fill="' + SK + '"/>';
    if (r === 'K') half += '<path d="M12.5 16.5 Q17 24 21.5 16.5 Q17 19 12.5 16.5 Z" fill="' + HR + '"/><path d="M11 10.5 L11.5 4.5 L14.3 7.5 L17 3.5 L19.7 7.5 L22.5 4.5 L23 10.5 Z" fill="' + G + '"/>';
    else if (r === 'Q') half += '<path d="M12 10.5 Q17 3.5 22 10.5 Z" fill="' + G + '"/><circle cx="17" cy="5.6" r="1.2" fill="' + G + '"/>';
    else half += '<path d="M11 11.5 Q17 4 24 9 L23 11.5 Z" fill="' + BL + '"/>';
    var svg = '<svg class="face-art" viewBox="0 0 34 70" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><rect width="34" height="70" fill="#fbf4e2"/>' +
      '<g>' + half + '</g><g transform="rotate(180 17 35)">' + half + '</g><line x1="0" y1="35" x2="34" y2="35" stroke="' + G + '" stroke-width=".8"/></svg>';
    return (FACE_CACHE[r] = svg);
  }
  function resetSeen(prefix) { Object.keys(seenCards).forEach(function (k) { if (k.indexOf(prefix) === 0) delete seenCards[k]; }); }

  // Chip selector shared by roulette and craps.
  function chipRack(el, values, onPick, initial) {
    var sel = initial || values[0];
    el.innerHTML = values.map(function (v) { return '<button class="chip c' + v + '" data-v="' + v + '">' + (v >= 1000 ? v / 1000 + 'k' : v) + '</button>'; }).join('');
    function paint() { el.querySelectorAll('.chip').forEach(function (b) { b.classList.toggle('selected', +b.dataset.v === sel); }); }
    el.querySelectorAll('.chip').forEach(function (b) { b.onclick = function () { sel = +b.dataset.v; paint(); if (onPick) onPick(sel); }; });
    paint();
    return { value: function () { return sel; } };
  }

  // ---------- coach explanation pieces (shared by every game) ----------
  // Picture rows: [{ name, best, w, p, l }] for win/push/lose bars, or [{ name, best, frac, text }] for a single filled bar.
  function pctTxt(x) { return x > 0 && x < 0.005 ? '<1%' : Math.round(x * 100) + '%'; }
  function picRows(rows, key) {
    var html = '<div class="pic">' + rows.map(function (r) {
      var bar;
      if (r.frac !== undefined) {
        var f = Math.max(1.5, Math.min(100, r.frac * 100)), out = f < 38;
        bar = '<div class="pic-bar one"><span class="' + (r.cls || 'w') + '" style="flex:0 0 ' + f + '%"></span><b class="pv' + (out ? ' out' : '') + '" style="left:' + (out ? 'calc(' + f + '% + 6px)' : '8px') + '">' + (r.text || '') + '</b></div>';
      }
      else if (r.half) bar = '<div class="pic-bar"><span class="p" style="flex:1">' + r.half + '</span></div>';
      else bar = '<div class="pic-bar">' + [['w', r.w], ['p', r.p], ['l', r.l]].map(function (x) {
        // every slice keeps room for its number, however thin it is
        return x[1] > 0.004 ? '<span class="' + x[0] + (x[1] < 0.16 ? ' thin' : '') + '" style="flex:' + x[1] + ' 1 0">' + pctTxt(x[1]) + '</span>' : '';
      }).join('') + '</div>';
      return '<div class="pic-row' + (r.best ? ' best' : '') + '"><span class="nm">' + r.name + '</span>' + bar + '</div>';
    }).join('') + '</div>';
    if (key === 'wpl') html += '<div class="pic-key"><span><i class="w"></i>Win</span><span><i class="p"></i>Push</span><span><i class="l"></i>Lose</span></div>';
    else if (key) html += '<div class="pic-key">' + key + '</div>';
    return html;
  }
  function ruleBox(text) { return text ? '<div class="rule-box"><span class="rule-pill">Rule</span><span>' + text + '</span></div>' : ''; }
  function costPill(text, close) { return '<p class="cost-pill' + (close ? ' close' : '') + '">' + text + '</p>'; }
  // Odds under an action button's label when the coach is on; the best move gets a "Best" tag.
  function btnOdds(btn, label, sub, best) {
    if (!btn) return;
    btn.innerHTML = '<span class="bl">' + label + '</span>' + (sub ? '<small class="bo">' + sub + '</small>' : '');
    btn.classList.toggle('has-odds', !!sub);
    btn.classList.toggle('suggested', !!best);
  }

  root.Core = {
    $: $, load: load, save: save, money: money, round2: round2, sleep: sleep,
    prefs: prefs, setPref: setPref, teach: teach, hints: hints, feedback: feedback, onChange: onChange,
    cardHtml: cardHtml, faceArt: faceArt, resetSeen: resetSeen,
    wallet: wallet, checkBroke: checkBroke, START_BANKROLL: START_BANKROLL,
    stats: function () { return stats; }, onSessionEnd: function (fn) { sessionHook = fn; }, session: function () { return session; }, bucket: bucket, recordRound: recordRound, recordDecision: recordDecision, resetStats: resetStats,
    openModal: openModal, closeModal: closeModal, toast: toast, hideToast: hideToast,
    register: register, canLeaveNow: canLeaveNow, route: route, renderTop: renderTop, chipRack: chipRack,
    chipStack: chipStack, flyChip: flyChip, chipClassFor: chipClassFor,
    random: random, randInt: randInt, shuffle: shuffle, tally: tally, fairness: fairness, resetFair: resetFair,
    addMistake: addMistake, openMistakes: openMistakes, allMistakes: function () { return mistakes.slice(); }, markMistake: markMistake, learnedCount: learnedCount,
    setGuide: setGuide, showGuide: showGuide, firstVisitGuide: firstVisitGuide,
    exportData: exportData, importData: importData,
    current: function () { return current; },
    busy: function () { return !!(current && games[current] && games[current].busy && games[current].busy()); },
    picRows: picRows, ruleBox: ruleBox, costPill: costPill, btnOdds: btnOdds,
    pct: function (x, d) { if (x > 0 && x < 0.005 && !d) return '<1%'; return (x * 100).toFixed(d || 0) + '%'; },
    init: function () {
      wireModal();
      // Mode switch: always accepts the click. Mid-round, it waits for the round to end so a hand is never
      // half-coached (and Casino-mode stats stay honest).
      var pendingMode = null, pendingTimer = null;
      function applyPending() {
        if (pendingMode && !root.Core.busy()) { var m = pendingMode; pendingMode = null; clearInterval(pendingTimer); pendingTimer = null; setPref('mode', m); paintPending(); }
      }
      function paintPending() { document.querySelectorAll('.coach-switch').forEach(function (sw) { sw.classList.toggle('pending', !!pendingMode); }); }
      $('coachSwitch').onclick = function () {
        var want = (pendingMode || prefs.mode) === 'teach' ? 'casino' : 'teach';
        if (want === prefs.mode) { pendingMode = null; clearInterval(pendingTimer); pendingTimer = null; paintPending(); return; } // undo a queued change
        if (!root.Core.busy()) { setPref('mode', want); return; }
        pendingMode = want; paintPending();
        toast('Coach turns ' + (want === 'teach' ? 'on' : 'off') + ' when this hand ends.', '', 2200);
        if (!pendingTimer) pendingTimer = setInterval(applyPending, 250);
      };
      // A copy of the switch sits in every coach panel, right where the advice is, so it is easy to turn off.
      function addMini(panel) {
        if (panel.querySelector(':scope > .coach-switch')) return;
        var b = document.createElement('button');
        b.className = 'coach-switch mini' + ($('coachSwitch').classList.contains('on') ? ' on' : '') + (pendingMode ? ' pending' : '');
        b.type = 'button'; b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', prefs.mode === 'teach');
        b.setAttribute('aria-label', 'Coach');
        b.innerHTML = '<span class="cs-label">Coach</span><span class="cs-track"><span class="cs-knob"></span></span><span class="cs-state">' + (prefs.mode === 'teach' ? 'On' : 'Off') + '</span>';
        b.onclick = function (e) { e.stopPropagation(); $('coachSwitch').click(); };
        panel.insertBefore(b, panel.firstChild);
      }
      document.querySelectorAll('section.coach').forEach(function (panel) {
        addMini(panel);
        new MutationObserver(function () { addMini(panel); }).observe(panel, { childList: true });
      });
      var info = $('modeInfo');
      if (info) info.onclick = function (e) { e.stopPropagation(); info.parentNode.classList.toggle('show-tip'); };
      document.addEventListener('click', function () { var w = document.querySelector('.mode-wrap.show-tip'); if (w) w.classList.remove('show-tip'); });
      window.addEventListener('hashchange', route);
      renderTop(); route();
    },
  };
})(this);
if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) navigator.serviceWorker.register('sw.js').catch(function () {});
