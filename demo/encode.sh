#!/usr/bin/env bash
# Normalize the Playwright webm into a smooth mp4 (landing page) + an optimized
# gif (README). Run from the demo/ directory after record.mjs.
#
#   ./encode.sh [raw_dir]
set -euo pipefail

RAW="${1:-./raw}"
PUBLIC="../frontend/public"
DOCS="../docs"

SRC="$(ls -t "$RAW"/*.webm 2>/dev/null | head -1)"
if [ -z "$SRC" ]; then
  echo "no webm found in $RAW" >&2
  exit 1
fi
echo "source: $SRC"

# Full-quality mp4 for the landing page <video>.
ffmpeg -y -i "$SRC" \
  -vf "fps=30,scale=1280:-2:flags=lanczos,format=yuv420p" \
  -c:v libx264 -crf 23 -preset medium -movflags +faststart \
  "$PUBLIC/demo.mp4"

# Poster frame (~2s in).
ffmpeg -y -ss 2 -i "$SRC" -frames:v 1 -vf "scale=1280:-2" "$PUBLIC/demo-poster.jpg"

# Optimized gif for the README (first 18s, palette, 12 fps, 820px wide).
ffmpeg -y -t 18 -i "$SRC" -vf "fps=12,scale=820:-1:flags=lanczos,palettegen=stats_mode=diff" /tmp/kga_pal.png
ffmpeg -y -t 18 -i "$SRC" -i /tmp/kga_pal.png \
  -lavfi "fps=12,scale=820:-1:flags=lanczos[x];[x][1:v]paletteuse=dither=bayer:bayer_scale=3" \
  "$DOCS/demo.gif"

cp "$PUBLIC/demo.mp4" "$DOCS/demo.mp4"
cp "$PUBLIC/demo.gif" "$PUBLIC/demo.gif" 2>/dev/null || true

echo "== outputs =="
ls -lh "$PUBLIC/demo.mp4" "$PUBLIC/demo-poster.jpg" "$DOCS/demo.gif"
