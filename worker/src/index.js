/*
 * Edge Up API: Deck Dash percentiles.
 *
 * POST /dash  { day, cid, checks: [{ ans, split }, x4] }
 *   The browser sends only its four answers and the dealing time at each check. The server rebuilds the
 *   day's deck from the same seed, scores the answers itself, and adds the penalties, so a sent "time"
 *   can't be faked. The first result per browser per day counts.
 * GET  /dash?day=YYYY-MM-DD&cid=...
 *   How everyone did that day, and where this browser landed.
 */

const ORIGINS = ['https://edge-up.com', 'https://www.edge-up.com', 'http://localhost:8765'];
const N = 52, CHECKS = [13, 26, 39, 52], NEAR = 3000, FAR = 10000, MIN_GAP = 120;
const TIERS = [15000, 20000, 25000, 40000]; // Legend, Casino fast, Pro tryout, Home game, then Warming up
const PER_IP_PER_DAY = 25;

// ---- the same deck as js/dailycount.js ----
function seedFrom(str) { let h = 1779033703 ^ str.length; for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = h << 13 | h >>> 19; } return h >>> 0; }
function mulberry(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
function buildDeck(seedStr) {
  const rnd = mulberry(seedFrom(seedStr)), cards = [];
  for (let d = 0; d < 6; d++) for (let c = 0; c < 52; c++) cards.push(c);
  for (let i = cards.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [cards[i], cards[j]] = [cards[j], cards[i]]; }
  return cards.slice(0, N);
}
function tag(c) { const r = c >> 2; return r <= 4 ? 1 : r <= 7 ? 0 : -1; }

// ---- helpers ----
function cors(req) {
  const o = req.headers.get('Origin');
  return {
    'Access-Control-Allow-Origin': ORIGINS.includes(o) ? o : ORIGINS[0],
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  };
}
function json(req, body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', ...cors(req) } });
}
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/, CID_RE = /^[a-z0-9-]{8,40}$/;
// Local dates run from UTC-12 to UTC+14, so "today" somewhere is within a day of the UTC date.
function dayOk(day) {
  if (!DAY_RE.test(day)) return false;
  const t = Date.parse(day + 'T12:00:00Z'), now = Date.now();
  return Math.abs(t - now) <= 1.6 * 864e5;
}
async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
}

// Score four answers against the day's deck. Returns null if the run isn't believable.
function score(day, checks) {
  if (!Array.isArray(checks) || checks.length !== 4) return null;
  const cards = buildDeck('dash' + day);
  let pen = 0, exact = 0, prev = 0;
  for (let i = 0; i < 4; i++) {
    const c = checks[i], ans = c && c.ans, split = c && c.split;
    if (!Number.isInteger(ans) || Math.abs(ans) > 60 || !Number.isFinite(split)) return null;
    // each quarter is 13 deals with at least MIN_GAP between them (the first card starts the clock)
    if (split - prev < 12 * MIN_GAP || split > 3600e3) return null;
    prev = split;
    let truth = 0; for (let k = 0; k < CHECKS[i]; k++) truth += tag(cards[k]);
    const diff = Math.abs(ans - truth);
    if (diff === 0) exact++; else pen += diff === 1 ? NEAR : FAR;
  }
  return { time: Math.round(prev + pen), exact };
}

async function dayStats(env, day, cid) {
  const all = await env.DB.prepare('SELECT COUNT(*) AS n, SUM(exact = 4) AS perfect, ' +
    'SUM(time_ms <= ?2) AS t0, SUM(time_ms > ?2 AND time_ms <= ?3) AS t1, SUM(time_ms > ?3 AND time_ms <= ?4) AS t2, ' +
    'SUM(time_ms > ?4 AND time_ms <= ?5) AS t3, SUM(time_ms > ?5) AS t4 FROM dash WHERE day = ?1')
    .bind(day, ...TIERS).first();
  const n = all.n || 0, out = { day, n, perfectPct: n ? Math.round((all.perfect || 0) / n * 100) : 0, tiers: [all.t0, all.t1, all.t2, all.t3, all.t4].map((x) => x || 0) };
  if (n) {
    const mid = await env.DB.prepare('SELECT time_ms FROM dash WHERE day = ? ORDER BY time_ms LIMIT 1 OFFSET ?').bind(day, Math.floor((n - 1) / 2)).first();
    out.median = mid ? mid.time_ms : null;
  }
  if (cid) {
    const me = await env.DB.prepare('SELECT time_ms, exact FROM dash WHERE day = ? AND cid = ?').bind(day, cid).first();
    if (me) {
      const r = await env.DB.prepare('SELECT SUM(time_ms < ?2) AS faster, SUM(time_ms > ?2) AS slower FROM dash WHERE day = ?1').bind(day, me.time_ms).first();
      out.me = { time: me.time_ms, exact: me.exact, rank: (r.faster || 0) + 1, beat: n > 1 ? Math.round((r.slower || 0) / (n - 1) * 100) : null };
    }
  }
  return out;
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
    if (url.pathname !== '/dash') return json(req, { error: 'not found' }, 404);

    if (req.method === 'GET') {
      const day = url.searchParams.get('day') || '', cid = url.searchParams.get('cid') || '';
      if (!DAY_RE.test(day)) return json(req, { error: 'bad day' }, 400);
      return json(req, await dayStats(env, day, CID_RE.test(cid) ? cid : null));
    }

    if (req.method === 'POST') {
      let body;
      try { body = await req.json(); } catch (e) { return json(req, { error: 'bad json' }, 400); }
      const { day, cid, checks } = body || {};
      if (!dayOk(day)) return json(req, { error: 'that deck is closed' }, 400);
      if (!CID_RE.test(cid || '')) return json(req, { error: 'bad id' }, 400);
      const s = score(day, checks);
      if (!s) return json(req, { error: 'run not accepted' }, 422);
      const ip = req.headers.get('CF-Connecting-IP') || '';
      const iph = await sha(ip + '|' + day + '|' + (env.SALT || 'edge-up'));
      const hits = await env.DB.prepare('SELECT COUNT(*) AS c FROM dash WHERE day = ? AND iph = ?').bind(day, iph).first();
      if (hits.c >= PER_IP_PER_DAY) return json(req, { error: 'too many results from this network today' }, 429);
      // first result per browser per day counts; a repeat just returns the stats
      await env.DB.prepare('INSERT OR IGNORE INTO dash (day, cid, time_ms, exact, iph, created) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(day, cid, s.time, s.exact, iph, Date.now()).run();
      return json(req, await dayStats(env, day, cid));
    }
    return json(req, { error: 'method not allowed' }, 405);
  },
};
