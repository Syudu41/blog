#!/usr/bin/env bash
# Makes a post's share image (1200×630 PNG) from tools/og-card.html.
#
#   tools/make-og.sh post-name "Post title" "One-line subtitle"
#
# Saves assets/og/post-name.png. Needs Google Chrome or Chromium and an internet
# connection (for the fonts). Run it from the top folder of the blog.
set -euo pipefail

name="${1:?usage: tools/make-og.sh post-name \"Title\" \"Subtitle\"}"
title="${2:?missing title}"
subtitle="${3:-}"

chrome="$(command -v google-chrome || command -v chromium || command -v chromium-browser || true)"
[ -n "$chrome" ] || { echo "Chrome or Chromium not found" >&2; exit 1; }

enc() { python3 -c 'import sys, urllib.parse; print(urllib.parse.quote(sys.argv[1]))' "$1"; }
url="file://$(pwd)/tools/og-card.html?title=$(enc "$title")&subtitle=$(enc "$subtitle")"

mkdir -p assets/og
"$chrome" --headless=new --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
  --window-size=1200,630 --virtual-time-budget=8000 \
  --screenshot="assets/og/$name.png" "$url" 2>/dev/null
echo "saved assets/og/$name.png"
