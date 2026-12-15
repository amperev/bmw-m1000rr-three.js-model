#!/usr/bin/env bash
# Download the full-resolution BMW Group press photos used as references into refs/photos/.
# They are BMW Group copyright, released for editorial use, so they are not committed to this repo.
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p photos
B=https://content.presspage.com/uploads/3228
get() { [ -s "photos/$1" ] || curl -fsSL --http1.1 -A "Mozilla/5.0" -o "photos/$1" "$B/$2"; echo "photos/$1"; }
get side-right-white_P90572599.jpg      7e6e8652-6316-4c4b-a6dc-fc847cdee7d0/P90572599_highRes_the-new-bmw-m-1000-r.jpg
get side-white_P90572597.jpg            d4474bfa-4b01-4866-b787-bfa5fe15b22a/P90572597_highRes_the-new-bmw-m-1000-r.jpg
get side-blackstorm_P90572596.jpg       d2ce81c6-8def-42a3-a296-25964dc0759c/P90572596_highRes_the-new-bmw-m-1000-r.jpg
get side-blackstorm_P90572598.jpg       ab41dd70-f8a4-4e89-9d05-f2d503a95d60/P90572598_highRes_the-new-bmw-m-1000-r.jpg
get front34-white_P90572593.jpg         a13e36b0-0b56-4eff-a43a-03f2a5729dd4/P90572593_highRes_the-new-bmw-m-1000-r.jpg
get front34-blackstorm_P90572592.jpg    805f7d25-d462-4c6a-a33e-4aeea8f0e77c/P90572592_highRes_the-new-bmw-m-1000-r.jpg
get front-stand_P90572495.jpg           a73974a8-9ae0-4950-b49b-bcf0d95996b2/P90572495_highRes_the-new-bmw-m-1000-r.jpg
get front-left34-stand_P90572497.jpg    e7ac1ed5-3753-49fc-8183-0bba497431c8/P90572497_highRes_the-new-bmw-m-1000-r.jpg
get side-left-stand_P90572500.jpg       10ecf4d4-6a60-4ff5-92ef-ef17b51ebe96/P90572500_highRes_the-new-bmw-m-1000-r.jpg
get rear34-track_P90572499.jpg          0330df32-8b9f-4d74-b955-9e4763441e8d/P90572499_highRes_the-new-bmw-m-1000-r.jpg
get rear-closeup_P90572503.jpg          b01ad052-d5d4-4695-b043-49318a5489cd/P90572503_highRes_the-new-bmw-m-1000-r.jpg
get cockpit-white_P90572595.jpg         fa3aed41-2877-49bd-b5a7-3fd0e3424075/P90572595_highRes_the-new-bmw-m-1000-r.jpg
get cockpit-blackstorm_P90572594.jpg    2ae4d43c-6f65-476a-acb5-3e3627ac78cf/P90572594_highRes_the-new-bmw-m-1000-r.jpg
get closeup-winglet_P90572501.jpg       f93f978f-3870-4a45-9ece-5cf7f2942123/P90572501_highRes_the-new-bmw-m-1000-r.jpg
get closeup-fender_P90572591.jpg        4c0b61a7-fb2a-4c10-91d4-368f90a9182c/P90572591_highRes_the-new-bmw-m-1000-r.jpg
get closeup-screen_P90572590.jpg        8432facc-400b-4065-b0e1-a719b268203a/P90572590_highRes_the-new-bmw-m-1000-r.jpg
get side-left-track_P90572496.jpg       679a8bd3-44fd-4dc3-aaa7-2f4d862be7c0/P90572496_highRes_the-new-bmw-m-1000-r.jpg
get front-right34-track_P90572498.jpg   5539be9e-8120-4d4c-93bb-2ff1c9628abc/P90572498_highRes_the-new-bmw-m-1000-r.jpg
# 1600 px studio side view whose framing tools/compare.py and tools/silhouette.py expect
python3 - <<'PY'
from PIL import Image
im = Image.open('photos/side-right-white_P90572599.jpg'); im.resize((1600, round(1600 * im.height / im.width))).save('photos/side-right-1600.jpg', quality=92)
print('photos/side-right-1600.jpg')
PY
