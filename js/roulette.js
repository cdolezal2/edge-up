/* Roulette table: American, European and triple-zero wheels with exact live odds with the coach on. */
(function () {
  'use strict';
  var C = Core, $ = C.$, money = C.money, wallet = C.wallet;

  var RED = [1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36];
  var ORDER = {
    double: ['0', '28', '9', '26', '30', '11', '7', '20', '32', '17', '5', '22', '34', '15', '3', '24', '36', '13', '1', '00', '27', '10', '25', '29', '12', '8', '19', '31', '18', '6', '21', '33', '16', '4', '23', '35', '14', '2'],
    single: ['0', '32', '15', '19', '4', '21', '2', '25', '17', '34', '6', '27', '13', '36', '11', '30', '8', '23', '10', '5', '24', '16', '33', '1', '20', '14', '31', '9', '22', '18', '29', '7', '28', '12', '35', '3', '26'],
  };
  // Triple-zero wheels add a 000 pocket; its position on the wheel is cosmetic and doesn't affect any odds.
  ORDER.triple = ORDER.double.slice(0, 19).concat(['000']).concat(ORDER.double.slice(19));
  var ZEROS = { single: ['0'], double: ['0', '00'], triple: ['0', '00', '000'] };
  var WHEEL_NAMES = { single: 'European (single zero)', double: 'American (double zero)', triple: 'Triple zero' };

  var wheelType = C.load('rlWheel', 'double');
  var bets = {};        // key -> { key, label, nums, amount, kind }
  var undo = [];        // [{key, amount}]
  var lastBets = null;  // for Rebet
  var history = C.load('rlHistory', []);
  var spinning = false, rotation = 0, visible = false, chips;

  function color(p) { return p === '0' || p === '00' || p === '000' ? 'green' : RED.indexOf(+p) >= 0 ? 'red' : 'black'; }
  function pockets() { return ORDER[wheelType]; }
  function N() { return pockets().length; }
  function payFor(bet) {
    if (bet.kind === 'basket') return 6;                 // 0-00-1-2-3 pays 6:1 (American)
    return 36 / bet.nums.length - 1;                      // straight 35, split 17, street 11, corner 8, line 5, dozen 2, even 1
  }
  function edgeFor(bet) { return 1 - bet.nums.length * (payFor(bet) + 1) / N(); }
  function winChance(bet) { return bet.nums.length / N(); }

  // ---------- bet definitions ----------
  function numAt(c, r) { return 3 * c + 3 - r; } // c 0..11 columns, r 0 (top: 3,6..) .. 2 (bottom: 1,4..)
  function range(a, b) { var o = []; for (var i = a; i <= b; i++) o.push(String(i)); return o; }
  var OUTSIDE = {
    low: { label: '1 to 18', nums: range(1, 18) }, high: { label: '19 to 36', nums: range(19, 36) },
    even: { label: 'Even', nums: range(1, 36).filter(function (n) { return n % 2 === 0; }) },
    odd: { label: 'Odd', nums: range(1, 36).filter(function (n) { return n % 2 === 1; }) },
    red: { label: 'Red', nums: RED.map(String) },
    black: { label: 'Black', nums: range(1, 36).filter(function (n) { return RED.indexOf(+n) < 0; }) },
    dz1: { label: '1st 12', nums: range(1, 12) }, dz2: { label: '2nd 12', nums: range(13, 24) }, dz3: { label: '3rd 12', nums: range(25, 36) },
    col1: { label: 'Column (1, 4, 7…)', nums: range(1, 36).filter(function (n) { return n % 3 === 1; }) },
    col2: { label: 'Column (2, 5, 8…)', nums: range(1, 36).filter(function (n) { return n % 3 === 2; }) },
    col3: { label: 'Column (3, 6, 9…)', nums: range(1, 36).filter(function (n) { return n % 3 === 0; }) },
  };
  function kindName(n, kind) {
    if (kind === 'basket') return 'Basket';
    return { 1: 'Straight up', 2: 'Split', 3: 'Street', 4: wheelType === 'single' && kind === 'four' ? 'First four' : 'Corner', 6: 'Six line', 12: 'Dozen/column', 18: 'Even money' }[n] || n + ' numbers';
  }

  // ---------- board ----------
  var COLS = 14, ROWS = 5;
  // On phones the board stands upright: zeros on top, 1-2-3 across the first row,
  // outside bets down the left. Same 14x5 grid, turned a quarter and mirrored.
  var narrow = window.matchMedia ? window.matchMedia('(max-width: 560px)') : null;
  var vertical = !!(narrow && narrow.matches);
  function pos(x, y) {
    if (vertical) return 'left:' + ((ROWS - y) / ROWS * 100) + '%;top:' + (x / COLS * 100) + '%;';
    return 'left:' + (x / COLS * 100) + '%;top:' + (y / ROWS * 100) + '%;';
  }
  function box(x, y, w, h) {
    if (vertical) return 'left:' + ((ROWS - y - h) / ROWS * 100) + '%;top:' + (x / COLS * 100) + '%;width:' + (h / ROWS * 100) + '%;height:' + (w / COLS * 100) + '%;';
    return pos(x, y) + 'width:' + (w / COLS * 100) + '%;height:' + (h / ROWS * 100) + '%;';
  }
  var spots = {}; // key -> {x,y} for chip placement

  function buildBoard() {
    var html = '', z = ZEROS[wheelType];
    spots = {};
    // zero column
    z.forEach(function (p, i) {
      var h = 3 / z.length, y = 3 - h * (i + 1); // 0 at bottom, then 00, then 000
      html += cell('s:' + p, p, box(0, y, 1, h), 'green');
      spots['s:' + p] = { x: 0.5, y: y + h / 2 };
    });
    for (var c = 0; c < 12; c++) for (var r = 0; r < 3; r++) {
      var n = numAt(c, r);
      html += cell('s:' + n, String(n), box(1 + c, r, 1, 1), color(String(n)));
      spots['s:' + n] = { x: 1.5 + c, y: r + 0.5 };
    }
    // columns (2 to 1)
    ['col3', 'col2', 'col1'].forEach(function (k, r) { html += cell(k, '2 to 1', box(13, r, 1, 1), 'out'); spots[k] = { x: 13.5, y: r + 0.5 }; });
    ['dz1', 'dz2', 'dz3'].forEach(function (k, i) { html += cell(k, OUTSIDE[k].label, box(1 + 4 * i, 3, 4, 1), 'out'); spots[k] = { x: 3 + 4 * i, y: 3.5 }; });
    ['low', 'even', 'red', 'black', 'odd', 'high'].forEach(function (k, i) {
      var lbl = k === 'red' || k === 'black' ? '<span class="diamond ' + k + '"></span>' : OUTSIDE[k].label;
      html += cell(k, lbl, box(1 + 2 * i, 4, 2, 1), 'out ' + (k === 'red' || k === 'black' ? k + '-out' : ''));
      spots[k] = { x: 2 + 2 * i, y: 4.5 };
    });
    // inside hotspots
    var hs = '';
    for (c = 0; c < 12; c++) {
      for (r = 0; r < 3; r++) {
        if (c < 11) addHot('sp', [numAt(c, r), numAt(c + 1, r)], 2 + c, r + 0.5);
        if (r < 2) addHot('sp', [numAt(c, r), numAt(c, r + 1)], 1.5 + c, r + 1);
        if (c < 11 && r < 2) addHot('co', [numAt(c, r), numAt(c + 1, r), numAt(c, r + 1), numAt(c + 1, r + 1)], 2 + c, r + 1);
      }
      addHot('st', [numAt(c, 2), numAt(c, 1), numAt(c, 0)], 1.5 + c, 3);
      if (c < 11) addHot('sl', [numAt(c, 2), numAt(c, 1), numAt(c, 0), numAt(c + 1, 2), numAt(c + 1, 1), numAt(c + 1, 0)], 2 + c, 3);
    }
    if (wheelType === 'double') { addHot('basket', ['0', '00', '1', '2', '3'], 1, 3, 'basket'); addHot('sp', ['0', '00'], 0.5, 1.5); }
    if (wheelType === 'single') addHot('four', ['0', '1', '2', '3'], 1, 3, 'four');
    function addHot(prefix, nums, x, y, kind) {
      nums = nums.map(String);
      var key = prefix + ':' + nums.slice().sort().join('-');
      spots[key] = { x: x, y: y, nums: nums, kind: kind };
      hs += '<button class="hot" data-bet="' + key + '" style="' + pos(x, y) + '" aria-label="' + kindName(nums.length, kind) + ' ' + nums.join(', ') + '"></button>';
    }
    function cell(key, label, style, cls) {
      return '<button class="cell ' + cls + '" data-bet="' + key + '" style="' + style + '">' + label + '</button>';
    }
    $('rlBoard').classList.toggle('vertical', vertical);
    $('rlBoard').innerHTML = html + hs + '<div class="chip-layer" id="rlChipLayer"></div>';
    $('rlBoard').querySelectorAll('[data-bet]').forEach(function (b) {
      b.onclick = function () { place(b.dataset.bet); };
      b.onmouseenter = function () { highlight(b.dataset.bet, true); };
      b.onmouseleave = function () { highlight(b.dataset.bet, false); };
    });
  }
  function numsFor(key) {
    if (OUTSIDE[key]) return OUTSIDE[key].nums;
    if (key.indexOf('s:') === 0) return [key.slice(2)];
    return spots[key].nums;
  }
  function highlight(key, on) {
    numsFor(key).forEach(function (n) { var el = $('rlBoard').querySelector('[data-bet="s:' + n + '"]'); if (el) el.classList.toggle('lit', on); });
  }

  function place(key) {
    if (spinning) return;
    var amt = chips.value();
    if (!wallet.take(amt)) { C.toast('Not enough chips.', 'bad', 1600); return; }
    var nums = numsFor(key), kind = spots[key] && spots[key].kind;
    if (!bets[key]) bets[key] = { key: key, nums: nums, amount: 0, kind: kind, label: OUTSIDE[key] ? OUTSIDE[key].label : kindName(nums.length, kind) + ' ' + nums.join('-') };
    bets[key].amount += amt;
    undo.push({ key: key, amount: amt });
    landKey = key; render();
    C.flyChip($('rlChips').querySelector('.chip.selected'), $('rlChipLayer').querySelector('[data-k="' + key + '"]'), amt);
  }
  var landKey = null;
  function removeAll() { Object.keys(bets).forEach(function (k) { wallet.give(bets[k].amount); }); bets = {}; undo = []; render(); }
  function total() { return Object.keys(bets).reduce(function (s, k) { return s + bets[k].amount; }, 0); }

  // ---------- wheel ----------
  function buildWheel() {
    var p = pockets(), n = p.length, svg = '', R = 100, r2 = 70;
    svg += '<circle r="108" fill="#5a3418"/><circle r="103" fill="#2b1608"/>';
    svg += '<g id="rlWheelG">';
    for (var i = 0; i < n; i++) {
      var a0 = (i - 0.5) * 2 * Math.PI / n - Math.PI / 2, a1 = (i + 0.5) * 2 * Math.PI / n - Math.PI / 2;
      var col = { red: '#c0302b', black: '#1c1c1c', green: '#178a3e' }[color(p[i])];
      svg += '<path d="M' + (r2 * Math.cos(a0)) + ' ' + (r2 * Math.sin(a0)) + ' L' + (R * Math.cos(a0)) + ' ' + (R * Math.sin(a0)) +
        ' A' + R + ' ' + R + ' 0 0 1 ' + (R * Math.cos(a1)) + ' ' + (R * Math.sin(a1)) + ' L' + (r2 * Math.cos(a1)) + ' ' + (r2 * Math.sin(a1)) +
        ' A' + r2 + ' ' + r2 + ' 0 0 0 ' + (r2 * Math.cos(a0)) + ' ' + (r2 * Math.sin(a0)) + 'Z" fill="' + col + '" stroke="#d8c48a" stroke-width="0.6"/>';
      var am = i * 360 / n;
      svg += '<text transform="rotate(' + am + ') translate(0 -86)" text-anchor="middle" dominant-baseline="middle" font-size="' + (n > 37 ? 7 : 7.5) + '" fill="#fff" font-family="Georgia,serif" font-weight="700">' + p[i] + '</text>';
    }
    svg += '<circle r="68" fill="#7a4a22"/><circle r="40" fill="#a8722f"/><circle r="10" fill="#d8c48a"/>';
    for (var k = 0; k < 4; k++) svg += '<rect x="-3" y="-58" width="6" height="50" rx="3" fill="#d8c48a" transform="rotate(' + (k * 90 + 45) + ')"/>';
    svg += '</g><path d="M0 -104 L-6 -116 L6 -116Z" fill="#f2c94c"/>';
    $('rlWheelSvg').innerHTML = svg;
    rotation = 0;
  }

  async function spin() {
    if (spinning) return;
    var t = total();
    if (t <= 0) { C.toast('Place a bet first: pick a chip, then tap the board.', 'bad', 2200); return; }
    spinning = true; render();
    // On a phone the wheel sits above a tall board: bring it into view so the spin is seen.
    var wr = document.querySelector('#view-roulette .wheel-wrap');
    if (wr) { var wb = wr.getBoundingClientRect(); if (wb.top < 0 || wb.bottom > window.innerHeight) wr.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
    var p = pockets(), idx = C.randInt(p.length), result = p[idx];
    var target = -idx * 360 / p.length;
    var current = ((rotation % 360) + 360) % 360;
    rotation = rotation - current + 360 * 5 + ((target % 360) + 360) % 360;
    var g = $('rlWheelG');
    g.style.transition = 'transform ' + (4 / (C.prefs.speed || 1)) + 's cubic-bezier(.12,.6,.18,1)';
    g.style.transform = 'rotate(' + rotation + 'deg)';
    $('rlResult').className = 'wheel-ball'; $('rlResult').textContent = '';
    await C.sleep(4100);
    $('rlResult').textContent = result; $('rlResult').className = 'wheel-ball show ' + color(result);
    var N = p.length; C.tally('roulette', 'spins' + N); C.tally('roulette', color(result) + N);
    settle(result);
    spinning = false; render();
  }

  function settle(result) {
    var paid = 0, wagered = total(), edgeMoney = 0, wins = [];
    Object.keys(bets).forEach(function (k) {
      var b = bets[k];
      edgeMoney += edgeFor(b) * b.amount;
      if (b.nums.indexOf(result) >= 0) { var pay = b.amount * (payFor(b) + 1); paid += pay; wins.push(b.label + ' pays ' + money(b.amount * payFor(b))); }
    });
    wallet.give(paid);
    var net = paid - wagered;
    C.recordRound('roulette', { wagered: wagered, net: net, edge: edgeMoney / wagered });
    history.unshift(result); history = history.slice(0, 16); C.save('rlHistory', history);
    lastBets = Object.keys(bets).map(function (k) { return { key: k, amount: bets[k].amount }; });
    bets = {}; undo = [];
    var msg = '<b>' + result + ' ' + color(result) + '.</b> ' + (net > 0 ? 'You won ' + money(net) + '.' : net < 0 ? (paid > 0 ? 'You got ' + money(paid) + ' back, down ' + money(-net) + ' overall.' : 'You lost ' + money(-net) + '.') : 'You broke even.');
    C.toast(msg, net > 0 ? 'good' : net < 0 ? 'bad' : '', 3500);
    C.checkBroke(1);
  }

  // ---------- teaching ----------
  function analysis() {
    var p = pockets(), t = total(), keys = Object.keys(bets);
    var outcomes = p.map(function (pk) {
      var back = 0;
      keys.forEach(function (k) { var b = bets[k]; if (b.nums.indexOf(pk) >= 0) back += b.amount * (payFor(b) + 1); });
      return back - t;
    });
    var ahead = outcomes.filter(function (x) { return x > 0.0001; }).length;
    var even = outcomes.filter(function (x) { return Math.abs(x) <= 0.0001; }).length;
    var allLost = outcomes.filter(function (x) { return x <= -t + 0.0001; }).length;
    var covered = {}; keys.forEach(function (k) { bets[k].nums.forEach(function (n) { covered[n] = 1; }); });
    var edgeMoney = keys.reduce(function (s, k) { return s + edgeFor(bets[k]) * bets[k].amount; }, 0);
    return { t: t, n: p.length, ahead: ahead, even: even, allLost: allLost, best: Math.max.apply(null, outcomes), worst: Math.min.apply(null, outcomes), covered: Object.keys(covered).length, edge: edgeMoney / t };
  }

  function advice(a) {
    var tips = [], k = function (x) { return !!bets[x]; };
    var pairs = [['red', 'black'], ['odd', 'even'], ['low', 'high']];
    pairs.forEach(function (pr) {
      if (k(pr[0]) && k(pr[1])) tips.push('<b>' + OUTSIDE[pr[0]].label + ' and ' + OUTSIDE[pr[1]].label + ' cancel each other out.</b> One wins, one loses, and when a zero hits you lose both. It\'s a guaranteed slow loss with no upside.');
    });
    if (Object.keys(bets).some(function (x) { return bets[x].kind === 'basket'; })) tips.push('<b>Skip the basket bet.</b> It\'s the worst bet on the table: a 7.89% house edge instead of 5.26%.');
    if (a.covered >= 24) tips.push('<b>You\'re covering ' + a.covered + ' of ' + a.n + ' numbers.</b> Something will hit most spins, but each win is small next to everything you put out. Spreading chips never changes the house edge.');
    var hasBig = Object.keys(bets).some(function (x) { return bets[x].nums.length >= 12; });
    var hasSmall = Object.keys(bets).some(function (x) { return bets[x].nums.length <= 4; });
    if (hasBig && hasSmall) tips.push('<b>Hedging</b> (mixing safe outside bets with long-shot inside bets) smooths out your swings, but every chip still carries the same house edge. Hedging changes how bumpy the ride is, not who wins in the long run.');
    if (wheelType !== 'single') tips.push('<b>Look for a single-zero wheel.</b> It cuts the house edge from ' + (wheelType === 'double' ? '5.26%' : '7.69%') + ' to 2.70% on every bet. Many Vegas casinos have one at higher-minimum tables.');
    return tips;
  }

  function renderCoach() {
    var el = $('rlCoach');
    if (!C.teach()) { el.hidden = true; return; }
    el.hidden = false;
    var keys = Object.keys(bets), edgeTxt = (wheelType === 'single' ? 2.70 : wheelType === 'double' ? 5.26 : 7.69).toFixed(2) + '%';
    if (!keys.length) {
      el.innerHTML = '<div class="coach-head"><span class="rec">How roulette odds work</span></div>' +
        '<p>On this wheel almost every bet has the same house edge: <b>' + edgeTxt + '</b>. That means for every $100 you bet, the casino keeps about $' + parseFloat(edgeTxt).toFixed(2) + ' on average, no matter which bet you choose.</p>' +
        '<p>So pick bets by how much risk you want. <b>Red/black</b> wins ' + C.pct(18 / N()) + ' of spins and pays 1 to 1. A <b>single number</b> wins ' + C.pct(1 / N(), 1) + ' of spins and pays 35 to 1.</p>' +
        '<p class="ins">Pick a chip, then tap the board. Tap the lines between numbers for splits, corners and streets.</p>';
      return;
    }
    var a = analysis();
    var rows = keys.map(function (k) {
      var b = bets[k];
      return '<tr><td>' + b.label + '</td><td>' + money(b.amount) + '</td><td>' + payFor(b) + ' to 1</td><td>' + C.pct(winChance(b), 1) + '</td><td class="' + (edgeFor(b) > 0.06 ? 'warn' : '') + '">' + C.pct(edgeFor(b), 2) + '</td></tr>';
    }).join('');
    var tips = advice(a);
    el.innerHTML = '<div class="coach-head"><span class="rec">Your bets: ' + money(a.t) + '</span><span class="sub">covering ' + a.covered + ' of ' + a.n + ' numbers</span></div>' +
      '<div class="odds dark"><div class="stack"><span class="w" style="width:' + (a.ahead / a.n * 100) + '%"></span><span class="p" style="width:' + (a.even / a.n * 100) + '%"></span><span class="l" style="width:' + ((a.n - a.ahead - a.even) / a.n * 100) + '%"></span></div>' +
      '<div class="odds-nums"><span class="tw">Finish ahead ' + C.pct(a.ahead / a.n) + '</span>' + (a.even ? '<span class="tp">Break even ' + C.pct(a.even / a.n) + '</span>' : '') + '<span class="tl">Finish behind ' + C.pct((a.n - a.ahead - a.even) / a.n) + '</span></div></div>' +
      '<p>Best case <b>' + money(a.best, { plus: true }) + '</b>, worst case <b>' + money(a.worst) + '</b>. Over the long run the casino keeps about <b>' + C.pct(a.edge, 2) + '</b> of what you bet here.</p>' +
      '<table class="moves"><thead><tr><th>Bet</th><th>Amount</th><th>Pays</th><th>Win chance</th><th>House edge</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      (tips.length ? '<ul class="tips">' + tips.map(function (t) { return '<li>' + t + '</li>'; }).join('') + '</ul>' : '');
  }

  function renderChips() {
    var layer = $('rlChipLayer'); if (!layer) return;
    layer.innerHTML = Object.keys(bets).map(function (k) {
      var s = spots[k], amt = bets[k].amount;
      return '<div class="table-chip ' + chipClass(amt) + (k === landKey ? ' land' : '') + '" data-k="' + k + '" style="' + pos(s.x, s.y) + '">' + shortMoney(amt) + '</div>';
    }).join('');
    landKey = null;
  }
  function chipClass(a) { return a >= 500 ? 'c500' : a >= 100 ? 'c100' : a >= 25 ? 'c25' : a >= 5 ? 'c5' : 'c1'; }
  function shortMoney(a) { return a >= 1000 ? (a / 1000).toFixed(a % 1000 ? 1 : 0) + 'k' : String(a); }

  function render() {
    renderChips();
    $('rlTotal').textContent = money(total());
    $('rlSpin').disabled = spinning || total() <= 0;
    $('rlUndo').disabled = spinning || !undo.length;
    $('rlClear').disabled = spinning || !undo.length;
    $('rlRebet').disabled = spinning || !lastBets || total() > 0;
    $('rlWheel').disabled = spinning || total() > 0;
    $('rlEdge').textContent = 'House edge ' + (wheelType === 'single' ? '2.70' : wheelType === 'double' ? '5.26' : '7.69') + '%';
    $('rlHistory').innerHTML = history.map(function (h) { return '<span class="hist ' + color(h) + '">' + h + '</span>'; }).join('');
    renderCoach();
  }

  // ---------- wiring ----------
  chips = C.chipRack($('rlChips'), [1, 5, 25, 100, 500], null, 5);
  $('rlWheel').value = wheelType;
  $('rlWheel').onchange = function (e) { wheelType = e.target.value; C.save('rlWheel', wheelType); lastBets = null; buildBoard(); buildWheel(); render(); };
  $('rlSpin').onclick = spin;
  $('rlClear').onclick = function () { if (!spinning) removeAll(); };
  $('rlUndo').onclick = function () {
    if (spinning || !undo.length) return;
    var u = undo.pop(); wallet.give(u.amount); bets[u.key].amount -= u.amount;
    if (bets[u.key].amount <= 0) delete bets[u.key];
    render();
  };
  $('rlRebet').onclick = function () {
    if (!lastBets) return;
    var need = lastBets.reduce(function (s, b) { return s + b.amount; }, 0);
    if (need > wallet.balance) { C.toast('Not enough chips to repeat that bet.', 'bad'); return; }
    lastBets.forEach(function (b) {
      wallet.take(b.amount);
      var nums = numsFor(b.key), kind = spots[b.key] && spots[b.key].kind;
      bets[b.key] = { key: b.key, nums: nums, amount: b.amount, kind: kind, label: OUTSIDE[b.key] ? OUTSIDE[b.key].label : kindName(nums.length, kind) + ' ' + nums.join('-') };
      undo.push({ key: b.key, amount: b.amount });
    });
    render();
  };
  C.onChange(function () { if (visible) render(); });
  document.addEventListener('keydown', function (e) { if (visible && !$('modal').open && e.key === 'Enter') { e.preventDefault(); spin(); } });

  // Closing or reloading the page returns chips still on the layout.
  window.addEventListener('pagehide', function () { if (total()) removeAll(); });

  buildBoard(); buildWheel();
  if (narrow) {
    var flip = function () { if (narrow.matches !== vertical) { vertical = narrow.matches; buildBoard(); render(); } };
    if (narrow.addEventListener) narrow.addEventListener('change', flip); else if (narrow.addListener) narrow.addListener(flip);
  }
  C.register('roulette', {
    enter: function () { visible = true; render(); C.firstVisitGuide('roulette'); },
    // Leaving the table returns any chips still on the layout.
    leave: function () { visible = false; if (!spinning && total()) removeAll(); },
    fresh: function () { if (spinning) return; if (total()) removeAll(); lastBets = null; undo = []; var r = $('rlResult'); if (r) { r.className = 'wheel-ball'; r.textContent = ''; } },
    canLeave: function () { return !spinning; },
    busy: function () { return spinning; },
  });
})();
