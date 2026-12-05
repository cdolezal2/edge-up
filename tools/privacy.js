// The privacy page (playbook/privacy.html). Keep this accurate: when the site adds a
// service that sees visitor data (ads, a new analytics tool, accounts), update it first.
const UPDATED = 'December 5, 2026';

module.exports = function privacyPage() {
  const body = `
<p class="post-meta">Last updated ${UPDATED}</p>
<p>Edge Up is a free casino strategy trainer that uses play money. There are no accounts, no sign-ups and no real-money gambling. This page explains exactly what data is involved when you use the site.</p>

<h2>The short version</h2>
<ul>
<li>Your games, bankroll, stats and settings stay in your own browser. We never receive them.</li>
<li>We use Cloudflare Web Analytics to count visits. It uses no cookies and doesn't track you across other sites.</li>
<li>We don't sell or share personal information, and there's no advertising on the site today.</li>
</ul>

<h2>What stays on your device</h2>
<p>Edge Up saves your bankroll, game history, stats, Daily results, card counting progress and settings in your browser's local storage, so you can pick up where you left off. This data never leaves your device unless you choose to export a backup file yourself. The site also keeps a copy of its own files on your device so it loads quickly and works offline.</p>
<p>To delete all of it, clear this site's data in your browser settings (for example, in Chrome: Settings, Privacy and security, Site data). <b>Reset all stats</b> on the app's Stats screen clears just your stats.</p>

<h2>Analytics</h2>
<p>We use <a href="https://www.cloudflare.com/web-analytics/" rel="nofollow">Cloudflare Web Analytics</a> to understand how many people visit and which pages are useful. It records things like the page you viewed, the site that linked you here, your browser and device type, your general location (country) and how fast the page loaded. It doesn't use cookies or local storage, doesn't fingerprint your browser and doesn't follow you to other websites. We only see totals, never individual visitors. See <a href="https://www.cloudflare.com/privacypolicy/" rel="nofollow">Cloudflare's privacy policy</a>.</p>

<h2>Services that load the site</h2>
<ul>
<li><b>GitHub Pages</b> hosts the site. Like any web host, GitHub's servers receive your IP address when you load a page and may keep it in security logs. See the <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="nofollow">GitHub privacy statement</a>.</li>
<li><b>Google Fonts</b> supplies the headline typeface, so your browser requests it from Google, which receives your IP address and browser details. See <a href="https://developers.google.com/fonts/faq/privacy" rel="nofollow">Google Fonts privacy</a>.</li>
</ul>

<h2>When you contact us</h2>
<p>If you send feedback, it goes by email to feedback@edge-up.com. We receive your email address and anything you write, plus the screen size and browser details the feedback form adds to help fix bugs. We use it only to read and reply to your message, and we don't add you to any mailing list.</p>

<h2>Advertising</h2>
<p>Edge Up shows no ads today. If we add advertising in the future, ad providers may use cookies, and we'll update this page and ask for your consent where the law requires it before any ad cookies are set.</p>

<h2>Children</h2>
<p>Edge Up is meant for adults learning casino games. It isn't directed to children under 13, and we don't knowingly collect personal information from anyone.</p>

<h2>Your rights</h2>
<p>Because your game data lives on your device, you control it completely. If you've emailed us and want that correspondence deleted, or you have any question about your privacy, email <a href="mailto:feedback@edge-up.com">feedback@edge-up.com</a>. We don't sell or share personal information as defined by U.S. state privacy laws such as the CCPA.</p>

<h2>Changes</h2>
<p>If this policy changes, we'll update this page and the date at the top.</p>
`;
  return {
    path: 'privacy.html',
    title: 'Privacy Policy | Edge Up',
    desc: 'How Edge Up handles your data: progress stays on your device, cookie-free analytics, no accounts and no data sold.',
    h1: 'Privacy policy',
    noCrumbs: true,
    body,
    ctaTitle: 'Questions about your data?',
    ctaText: 'Email us any time and a real person will reply.',
    ctaButton: 'Email us',
    ctaHref: 'mailto:feedback@edge-up.com',
  };
};
