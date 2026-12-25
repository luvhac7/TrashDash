#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
EXT_DIR="$ROOT_DIR/extension"
DIST_DIR="$ROOT_DIR/dist"
VERSION="$(python3 -c 'import json; print(json.load(open("'"$EXT_DIR/manifest.json"'"))["version"])')"
OUT_ZIP="$DIST_DIR/trashdash-v${VERSION}.zip"

python3 "$ROOT_DIR/tests/validate_extension.py"

mkdir -p "$DIST_DIR"
rm -f "$OUT_ZIP"

(
  cd "$EXT_DIR"
  zip -r "$OUT_ZIP" . -x "*.DS_Store" -x "__MACOSX/*"
)

echo ""
echo "Packaged: $OUT_ZIP"
ls -lh "$OUT_ZIP"
