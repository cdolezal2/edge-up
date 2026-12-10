/*
 * Building blocks for Playbook pages in the Lesson layout: a short answer, a picture,
 * numbered steps, a gold rule, a one-question quick check and tap-to-open questions.
 * Each returns an HTML string. Styles live in learn.css.
 */
'use strict';
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const pc = (x, d) => (x * 100).toFixed(d === undefined ? 0 : d) + '%';

// The short answer box at the top: one or two sentences, or a sentence plus a list.
function answer(html) { return `<div class="answer"><b>Short answer</b>${/^\s*</.test(html) ? html : '<p>' + html + '</p>'}</div>`; }
// Numbered step cards: [[title, text], ...]
function steps(list) { return '<div class="steps">' + list.map(s => `<div class="step"><div><h3>${s[0]}</h3><p>${s[1]}</p></div></div>`).join('') + '</div>'; }
function rule(text) { return `<div class="rule-box"><span class="rule-pill">Rule</span><span>${text}</span></div>`; }
// Groups of cards or labels: [{ label, cls: 'g'|'r'|'y', items: ['2','3'], text: true }]
function strip(groups, aria, stack) {
  return `<div class="upstrip${stack ? ' stack' : ''}" role="img" aria-label="${esc(aria)}">` + groups.map(g =>
    `<div class="zone ${g.cls}"><div class="lab">${g.label}</div><div class="row${g.text ? ' text' : ''}">${g.items.map(x => `<span${/[♥♦]/.test(x) ? ' class="r"' : ''}>${x}</span>`).join('')}</div></div>`).join('') + '</div>';
}
// Column chart: [{ label, value (0..1 or any), text, cls }], max sets the scale.
function cols(rows, caption, opts) {
  opts = opts || {};
  const max = opts.max || Math.max(...rows.map(r => r.value));
  const aria = caption + ': ' + rows.map(r => r.label + ' ' + r.text).join(', ');
  return `<div class="colchart${opts.words ? ' words' : ''}" role="img" aria-label="${esc(aria)}">` + rows.map(r =>
    `<div class="col ${r.cls || ''}"><b>${r.text}</b><i style="height:${Math.max(2, r.value / max * (opts.h || 150)).toFixed(1)}px"></i><span>${r.label}</span></div>`).join('') +
    `</div><p class="small center">${caption}</p>`;
}
// Horizontal bars: [{ name, sub, value, text, cls }]
function bars(rows, caption, max) {
  max = max || Math.max(...rows.map(r => r.value));
  return '<div class="hbars">' + rows.map(r => {
    const f = Math.max(1.2, Math.min(100, r.value / max * 100)), out = f < 30 || r.cls === 'y';
    return `<div class="hb ${r.cls || ''}"><span class="nm">${r.name}${r.sub ? `<small>${r.sub}</small>` : ''}</span><span class="track"><span class="fill" style="width:${f.toFixed(1)}%" ></span><span class="val${out ? ' out' : ''}" style="${out && r.cls !== 'y' ? `left:calc(${f.toFixed(1)}% + 8px)` : ''}">${r.text}</span></span></div>`;
  }).join('') + '</div>' + (caption ? `<p class="small">${caption}</p>` : '');
}
// Win / push / lose rows: [{ name, best, w, p, l }]
function wplRows(rows) {
  return rows.map(r => `<div class="wpl-row"><span class="nm">${r.name}${r.best ? ' <em>Best</em>' : ''}</span><div class="wpl">` +
    [['w', r.w], ['p', r.p], ['l', r.l]].filter(x => x[1] > 0.004).map(x => `<span class="${x[0]}${x[1] < 0.16 ? ' thin' : ''}" style="flex:${(x[1] * 100).toFixed(1)} 1 0">${pc(x[1])}</span>`).join('') + '</div></div>').join('');
}
function wplKey(note) { return `<p class="small"><span class="key w"></span>Win <span class="key p"></span>Push <span class="key l"></span>Lose${note ? '. ' + note : ''}</p>`; }
function vs(cards) { return '<div class="vs">' + cards.map(c => `<div class="vcard"><h3>${c.title}</h3>${c.body}${c.cost ? `<p class="cost${c.close ? ' close' : ''}">${c.cost}</p>` : ''}</div>`).join('') + '</div>'; }
// One-question quick check. opts: [[label, feedback], ...]; right is the index of the right one.
function quiz(q, opts, right) {
  return `<div class="quiz"><b>Quick check</b><p class="q">${q}</p><div class="opts">` +
    opts.map((o, i) => `<button type="button"${i === right ? ' data-r="1"' : ''} data-fb="${esc(o[1])}">${o[0]}</button>`).join('') +
    '</div><p class="fb" aria-live="polite"></p></div>';
}
const QUIZ_JS = `<script>document.querySelectorAll('.quiz').forEach(function(q){q.querySelectorAll('button').forEach(function(b){b.onclick=function(){q.querySelectorAll('button').forEach(function(x){x.classList.remove('right','wrong');});b.classList.add(b.dataset.r?'right':'wrong');q.querySelector('.fb').textContent=(b.dataset.r?'Right. ':'Not quite. ')+b.dataset.fb;};});});</script>`;
// Tap-to-open questions: [[question, answer], ...]; the first starts open.
function faqs(list, title) {
  return `<h2>${title || 'Questions'}</h2>` + list.map((q, i) => `<details class="faq"${i === 0 ? ' open' : ''}><summary>${esc(q[0])}</summary><p>${q[1]}</p></details>`).join('');
}
module.exports = { answer, steps, rule, strip, cols, bars, wplRows, wplKey, vs, quiz, QUIZ_JS, faqs, esc, pc };
