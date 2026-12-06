#!/bin/sh
# Renders the share images (1200x630 PNG) in img/og/ from tools/og-card.html using headless Chrome.
#   sh tools/build-og.sh
cd "$(dirname "$0")/.." || exit 1
CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
PROFILE="${TMPDIR:-/tmp}/edgeup-og-chrome"
mkdir -p img/og
for key in site playbook blackjack counting craps roulette baccarat threecard holdem sidebets daily videopoker; do
  "$CHROME" --headless=new --disable-gpu --hide-scrollbars --user-data-dir="$PROFILE" \
    --window-size=1200,630 --virtual-time-budget=4000 \
    --screenshot="$PROFILE-$key.png" "file://$PWD/tools/og-card.html#$key" >/dev/null 2>&1
  sips -s format jpeg -s formatOptions 86 "$PROFILE-$key.png" --out "img/og/$key.jpg" >/dev/null
  echo "img/og/$key.jpg"
done
