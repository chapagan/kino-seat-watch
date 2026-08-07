#!/usr/bin/env bash
# Build a standalone macOS binary: dist/kino-seat-watch-macos
set -euo pipefail
cd "$(dirname "$0")/.."

python3 -m pip install -q -r requirements-build.txt
rm -rf build
# keep other platform binaries in dist/
mkdir -p dist
rm -f dist/kino-seat-watch-macos dist/kino-seat-watch

python3 -m PyInstaller --noconfirm --distpath dist --workpath build/macos kino-seat-watch.spec

echo
echo "Built: $(pwd)/dist/kino-seat-watch-macos"
echo "Try:   ./dist/kino-seat-watch-macos --once"
echo "Note: first run may need right-click → Open (Gatekeeper)."
