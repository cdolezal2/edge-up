# Edge Up

A free casino strategy trainer: blackjack, card counting, craps, roulette, baccarat, Three Card Poker and Texas Hold'em, played with play money and a coach that shows the odds.

Live site: https://cdolezal2.github.io/edge-up/

## Running it locally

It's a static site with no build step for the app itself:

```bash
python3 -m http.server 8765
```

Then open http://localhost:8765.

## The Playbook

The articles and odds tables in `playbook/` are generated from the game engines:

```bash
SITE_URL=https://cdolezal2.github.io/edge-up node tools/build-pages.js
```

Run it again after changing `tools/articles.js`, `tools/tables-extra.js` or any game math, and whenever the site moves to a new domain.

## License

Copyright (c) 2026 Edge Up. All rights reserved. See [LICENSE](LICENSE).
