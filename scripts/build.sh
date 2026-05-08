#!/usr/bin/env bash
# Build a release zip from src/
# Usage: ./scripts/build.sh
# Output: dist/claude-usage-tracker-v<version>.zip

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
SRC="$ROOT/src"
DIST="$ROOT/dist"

if ! command -v jq >/dev/null 2>&1; then
  # Fallback: grep the version out of manifest.json
  VERSION=$(grep -oE '"version":\s*"[0-9.]+"' "$SRC/manifest.json" | head -1 | grep -oE '[0-9.]+')
else
  VERSION=$(jq -r .version "$SRC/manifest.json")
fi

if [[ -z "$VERSION" ]]; then
  echo "Could not read version from $SRC/manifest.json" >&2
  exit 1
fi

NAME="claude-usage-tracker-v${VERSION}"
OUT="$DIST/${NAME}.zip"

mkdir -p "$DIST"
rm -f "$OUT"

echo "Building $NAME"
cd "$ROOT"
# Zip the contents of src/ at the root of the archive (not src/ itself)
(cd "$SRC" && zip -r "$OUT" . -x '*.DS_Store' -x '__MACOSX/*' >/dev/null)

echo "Wrote $OUT"
ls -lh "$OUT"
