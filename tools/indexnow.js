#!/usr/bin/env node
/*
 * Tells search engines that use IndexNow (Bing, Yandex, Seznam, Naver and others) which pages changed,
 * so they recrawl them now instead of whenever their crawler comes around.
 *
 *   node tools/indexnow.js            pages whose content changed in the last commit (from tools/lastmod.json)
 *   node tools/indexnow.js --since <git ref>   pages changed since that commit
 *   node tools/indexnow.js --all      every page in sitemap.xml
 *   add --dry to print the list without sending
 *
 * Runs on its own after each GitHub Pages publish (.github/workflows/indexnow.yml).
 * The key file at the site root proves the site is ours; its name and contents are the key.
 */
'use strict';
const fs = require('fs'), path = require('path'), { execSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const SITE = 'https://edge-up.com';
const KEY = 'f0f47d9380663edcae7ea8bccf496ac2';
// Paused while Bing reviews the domain (support ticket opened 2026-12-10). Set to false once Bing lifts the block.
const PAUSED = true;

const args = process.argv.slice(2), dry = args.includes('--dry');
const since = args.includes('--since') ? args[args.indexOf('--since') + 1] : 'HEAD~1';

function changedUrls() {
  if (args.includes('--all')) {
    return (fs.readFileSync(path.join(ROOT, 'sitemap.xml'), 'utf8').match(/<loc>[^<]+<\/loc>/g) || []).map(x => x.slice(5, -6));
  }
  const now = JSON.parse(fs.readFileSync(path.join(ROOT, 'tools/lastmod.json'), 'utf8'));
  let before = {};
  try { before = JSON.parse(execSync(`git show ${since}:tools/lastmod.json`, { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'] }).toString()); } catch (e) { /* first run: everything is new */ }
  const urls = Object.keys(now).filter(u => !before[u] || before[u][0] !== now[u][0]);
  // The app's home page isn't in lastmod.json; include it when index.html changed.
  try { if (execSync(`git diff --name-only ${since} HEAD -- index.html`, { cwd: ROOT }).toString().trim()) urls.unshift(SITE + '/'); } catch (e) { /* no git history */ }
  return urls;
}

async function main() {
  const urls = changedUrls().slice(0, 10000);
  console.log(urls.length + ' changed page' + (urls.length === 1 ? '' : 's'));
  if (dry) { urls.forEach(u => console.log('  ' + u)); return; }
  if (!urls.length) return;
  if (PAUSED && !args.includes('--force')) { console.log('IndexNow is paused (see PAUSED in tools/indexnow.js). Nothing sent.'); return; }
  const keyUrl = `${SITE}/${KEY}.txt`;
  const live = await fetch(keyUrl + '?t=' + Date.now()).then(r => r.ok ? r.text() : '').catch(() => '');
  if (live.trim() !== KEY) { console.error('The key file isn\'t live yet at ' + keyUrl + '. Nothing sent.'); process.exit(1); }
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST', headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({ host: new URL(SITE).host, key: KEY, keyLocation: keyUrl, urlList: urls }),
  });
  // 200 and 202 both mean accepted. 403: key not found. 422: a URL isn't on this host. 429: too many requests.
  console.log('IndexNow answered ' + res.status + (res.ok ? ' (accepted)' : ' ' + (await res.text()).slice(0, 200)));
  if (!res.ok) process.exit(1);
}
main();
