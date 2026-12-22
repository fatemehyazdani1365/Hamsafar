#!/usr/bin/env bash
# Download the Vazirmatn webfonts into public/fonts/ (optional).
# دانلود فایل‌های فونت وزیرمتن (اختیاری)
#
# The site already falls back to the jsdelivr CDN for these fonts
# (see the @font-face rules in app/globals.css), so this script is
# only needed for fully offline local builds.
set -euo pipefail
cd "$(dirname "$0")/../public/fonts"
base="https://cdn.jsdelivr.net/gh/rastikerdar/vazirmatn@v33.003/fonts/webfonts"
for w in Regular Medium Bold; do
  curl -fsSL -o "Vazirmatn-${w}.woff2" "${base}/Vazirmatn-${w}.woff2"
done
echo "Done. / تمام شد."
