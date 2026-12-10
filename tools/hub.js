/*
 * The Playbook home: a search box that answers from the Playbook's own pages, a topic index,
 * and every guide grouped by game next to that game's odds tables.
 * The search runs in the browser over playbook/search.json, which build-pages.js writes.
 */
'use strict';

const TOPICS = [
  // [kicker, anchor, label, reference link [href, title, text] or null]
  ['Start here', 'start', 'Start here', ['house-edge-of-every-casino-bet.html', 'House edge of every bet', 'Every bet in the casino in one table, cheapest first.']],
  ['Blackjack', 'blackjack', 'Blackjack', ['blackjack/index.html', 'Blackjack strategy chart', 'Printable chart, with a page for all 330 hands.']],
  ['Card counting', 'counting', 'Card counting', null],
  ["Texas Hold'em", 'holdem', "Hold'em", ['holdem/index.html', 'All 169 starting hands', 'Every Hold\'em starting hand and how often it wins.']],
  ['Video poker', 'videopoker', 'Video poker', ['videopoker/index.html', 'Video poker odds', 'Pay tables, the strategy list and every hold.']],
  ['Craps', 'craps', 'Craps', ['craps/index.html', 'Every craps bet', 'All the bets on the layout, best to worst.']],
  ['Roulette', 'roulette', 'Roulette', ['roulette/index.html', 'Every roulette bet', 'Payouts and odds on every wheel.']],
  ['Baccarat', 'baccarat', 'Baccarat', ['baccarat/index.html', 'Baccarat odds', 'Banker, Player, Tie and the third-card rules.']],
  ['Three Card Poker', 'threecard', 'Three Card', ['threecard/index.html', 'Three Card Poker odds', 'Hand odds, Q-6-4 and every Pair Plus pay table.']],
  ['Side bets', 'sidebets', 'Side bets', ['side-bets/index.html', 'Side bets, ranked', 'What every common side bet really costs.']],
  ['Best bets', 'bestbets', 'Best bets', null],
  ['Money and time', 'money', 'Money and time', null],
];

const POPULAR = ['Hit or stand on 16?', 'Should I take insurance?', 'Can I start counting mid-shoe?', 'Best bet in craps', 'Is the Martingale worth it?', 'Hold a low pair or high cards?', 'How long will $200 last?'];

function firstSentence(html, textOnly) {
  const t = textOnly(html || '');
  const m = t.match(/^.*?[.!?](\s|$)/);
  return (m ? m[0] : t).trim();
}

function body(ARTICLES, esc, textOnly) {
  const groups = TOPICS.map(t => ({ t, list: ARTICLES.filter(a => a.kicker === t[0]) })).filter(g => g.list.length || g.t[3]);
  const known = new Set(TOPICS.map(t => t[0]));
  const extra = ARTICLES.filter(a => !known.has(a.kicker));
  if (extra.length) groups.push({ t: ['More', 'more', 'More', null], list: extra });

  const index = groups.map(g => `<a href="#${g.t[1]}"><b>${esc(g.t[2])}</b><span>${g.list.length} guide${g.list.length === 1 ? '' : 's'}${g.t[3] ? ' + odds' : ''}</span></a>`).join('');
  const sections = groups.map(g => `<section class="pb-sec" id="${g.t[1]}"><h2>${esc(g.t[0] === 'Start here' ? 'Start here' : g.t[0])}</h2>
<ul class="pb-list">${g.list.map(a => `<li><a href="${a.slug}.html"><b>${esc(textOnly(a.h1))}</b><span>${esc(firstSentence(a.answer || a.desc, textOnly))}</span></a></li>`).join('')}</ul>
${g.t[3] ? `<a class="pb-ref" href="${g.t[3][0]}"><span class="pb-ref-tag">Odds tables</span><b>${esc(g.t[3][1])}</b><span>${esc(g.t[3][2])}</span></a>` : ''}</section>`).join('\n');
  const reference = TOPICS.filter(t => t[3]).map(t => `<a href="${t[3][0]}"><b>${esc(t[3][1])}</b><span>${esc(t[3][2])}</span></a>`).join('\n');

  return `<section class="pb-hero">
<h1>The Playbook</h1>
<p>Plain-English casino strategy with the real odds. Ask a question or pick a game.</p>
<form class="pb-search" role="search" action="./" onsubmit="return false">
<label for="pbq" class="sr">Search the Playbook</label>
<input id="pbq" name="q" type="search" autocomplete="off" placeholder="Ask anything, like “should I split 8s against a 10?”" aria-controls="pbResults">
</form>
<div class="pb-pop">${POPULAR.map(q => `<button type="button" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
</section>
<div id="pbResults" class="pb-results" aria-live="polite" hidden></div>
<nav class="pb-index" aria-label="Topics">${index}</nav>
${sections}
<section class="pb-sec" id="reference"><h2>All odds tables</h2>
<p class="small">Every number is calculated, not copied: exact odds for blackjack and the table games, and simulation for poker.</p>
<div class="hub">${reference}</div></section>
<script>${SEARCH_JS}</script>`;
}

// Runs in the browser. Small and dependency-free: tokens, a few synonyms, weighted fields.
const SEARCH_JS = `(function(){
var q=document.getElementById('pbq'),out=document.getElementById('pbResults'),idx=null,loading=null;
var STOP={the:1,a:1,an:1,to:1,of:1,in:1,on:1,is:1,i:1,you:1,should:1,do:1,does:1,what:1,how:1,and:1,or:1,my:1,with:1,for:1,it:1,can:1,when:1,vs:1,versus:1,against:1,dealer:1,are:1,be:1,me:1,if:1,at:1,there:1,good:1,bad:1,worth:1,much:1,why:1,whats:1,play:1};
var SYN={bj:'blackjack',holdem:'holdem',poker:'poker',counting:'count',counter:'count',counted:'count',hi:'hilo',lo:'hilo',ace:'ace',aces:'ace',eight:'8',eights:'8',sixteen:'16',fifteen:'15',twelve:'12',eleven:'11',ten:'10',tens:'10',face:'10',king:'k',queen:'q',jack:'j',martingale:'martingale',doubling:'martingale',insure:'insurance',odd:'odds',chance:'odds',probability:'odds',edge:'edge',house:'edge',splitting:'split',splits:'split',doubled:'double',doubles:'double',hitting:'hit',standing:'stand',shoe:'shoe',shuffle:'shoe',midshoe:'shoe',mid:'shoe',roullete:'roulette',bacarat:'baccarat',baccarrat:'baccarat',crap:'craps'};
function norm(s){return (' '+s.toLowerCase().replace(/hold.?em/g,'holdem').replace(/hi-?lo/g,'hilo').replace(/[’']/g,'').replace(/[^a-z0-9+]+/g,' ')+' ');}
function stem(w){if(SYN[w])return SYN[w];if(w.length>4)w=w.replace(/(ing|es|s)$/,'');return SYN[w]||w;}
function toks(s,keepStop){return norm(s).trim().split(' ').filter(function(w){return w&&(keepStop||!STOP[w]);}).map(stem);}
function prep(){idx.forEach(function(p){p.f=[[toks(p.t,1),6],[toks(p.k||'',1),3],[toks(p.q||'',1),3],[toks(p.h||'',1),2.5],[toks(p.a||'',1),2],[toks(p.d||'',1),1]];p.nt=' '+toks(p.t,1).join(' ')+' ';});}
function score(p,qt,last){var s=0,hit=0;qt.forEach(function(w,i){var best=0;p.f.forEach(function(f){var wt=f[1];for(var j=0;j<f[0].length;j++){var x=f[0][j];if(x===w||(i===last&&w.length>2&&x.indexOf(w)===0)){if(x!==w)wt*=0.7;if(wt>best)best=wt;break;}}});if(best){hit++;s+=best;}});
if(!hit)return 0;s*=hit/qt.length;if(hit===qt.length)s*=1.5;if(qt.length>1&&p.nt.indexOf(' '+qt.join(' ')+' ')>=0)s+=8;if(p.a)s*=1.35;return s;}
function esc(s){return String(s).replace(/[&<>"]/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c];});}
function render(){var v=q.value.trim();if(!v){out.hidden=true;out.innerHTML='';return;}
var qt=toks(v);if(!qt.length)qt=toks(v,1);var res=idx.map(function(p,i){return{p:p,s:score(p,qt,qt.length-1),i:i};}).filter(function(r){return r.s>0;}).sort(function(a,b){return b.s-a.s||a.i-b.i;}).slice(0,8);
out.hidden=false;if(!res.length){out.innerHTML='<p class="pb-none">Nothing matched “'+esc(v)+'”. Try a game or a hand, like <b>insurance</b>, <b>16 vs 10</b> or <b>pair plus</b>.</p>';return;}
var top=res[0].p,h='<a class="pb-best" href="'+top.u+'"><span class="pb-ref-tag">Best answer</span><b>'+esc(top.t)+'</b><span>'+esc(top.a||top.d)+'</span><em>Read the full answer</em></a>';
if(res.length>1)h+='<ul class="pb-hits">'+res.slice(1).map(function(r){return '<li><a href="'+r.p.u+'"><b>'+esc(r.p.t)+'</b><span>'+esc(r.p.k||'')+'</span></a></li>';}).join('')+'</ul>';out.innerHTML=h;}
function load(){if(idx)return Promise.resolve();if(!loading)loading=fetch('search.json').then(function(r){return r.json();}).then(function(d){idx=d;prep();});return loading;}
var timer;q.addEventListener('input',function(){clearTimeout(timer);timer=setTimeout(function(){load().then(render);},90);});
q.addEventListener('focus',load);
document.querySelectorAll('.pb-pop [data-q]').forEach(function(b){b.onclick=function(){q.value=b.dataset.q;load().then(render);};});
var m=location.search.match(/[?&]q=([^&]*)/);if(m){q.value=decodeURIComponent(m[1].replace(/\\+/g,' '));load().then(render);}
})();`;

module.exports = { body, TOPICS };
