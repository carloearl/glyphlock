#!/usr/bin/env bash
# Makes the phone-ready copies of Astra's art: meshopt geometry + WebP textures (max 1024 px).
# Source files stay in public/models/<name>.glb and public/textures/ground_*.png;
# the game loads public/models/art/<name>.glb and ground_*.webp (falls back to the source GLB).
# Usage: bash scripts/optimize-art.sh   (needs network once: npx @gltf-transform/cli, python3 + Pillow)
set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p public/models/art
for name in $(python3 -c "import json;print(' '.join(json.load(open('public/models/art.json'))['models']))") bld_corner bld_gate prop_wreckage; do
  src="public/models/$name.glb"; [ -f "$src" ] || continue
  npx -y @gltf-transform/cli@4 optimize "$src" "public/models/art/$name.glb" \
    --compress meshopt --texture-compress webp --texture-size 1024 --simplify false
done
python3 - <<'PY'
from PIL import Image
import glob
for f in glob.glob('public/textures/ground_*.png'):
    im = Image.open(f)
    if max(im.size) > 1024: im = im.resize((1024, 1024), Image.LANCZOS)
    im.save(f[:-4] + '.webp', 'WEBP', quality=90 if 'normal' in f else 82, method=6)
PY
echo "done: set \"textures\" entries in public/models/art.json to \"webp\""
