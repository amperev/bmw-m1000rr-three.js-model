#!/usr/bin/env bash
# Full asset pipeline: traced procedural model -> headless Blender -> web .glb
#   bash build.sh            build public/m1000rr.glb + public/parts.json
#   RENDER=1 bash build.sh   also Cycles CPU verification renders into review/blender/
set -euo pipefail
cd "$(dirname "$0")"
[ -d tools/node_modules ] || (cd tools && npm install)
node tools/export_glb.js build/raw                                   # 1. geometry + livery textures + part metadata
if command -v blender >/dev/null; then BL="blender --background --factory-startup --python"; else BL="python3"; fi
$BL blender/build_and_export.py -- --raw build/raw/raw.glb --parts build/raw/parts.json \
    --out build/m1000rr_blender.glb ${RENDER:+--render review/blender}   # 2. Blender: materials, join, Explode, export
node tools/finalize.mjs build/m1000rr_blender.glb build/raw public  # 3. variants, WebP, Draco
