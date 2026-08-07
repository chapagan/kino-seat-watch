#!/usr/bin/env bash
# Build macOS locally; try Windows .exe via Docker when possible.
# Outputs:
#   dist/kino-seat-watch-macos
#   dist/kino-seat-watch-windows.exe   (Windows PC, GitHub Actions, or Docker on amd64)
set -euo pipefail
cd "$(dirname "$0")/.."

./scripts/build-macos.sh

echo
ARCH="$(uname -m)"
if [[ "$ARCH" == "arm64" ]]; then
  echo "Skipping Windows Docker build on Apple Silicon (Wine/QEMU cannot run PyInstaller for Windows here)."
  echo "Get dist/kino-seat-watch-windows.exe by either:"
  echo "  1) On a Windows PC:  .\\scripts\\build-windows.ps1"
  echo "  2) GitHub Actions:   push a v* tag or run workflow 'Build binaries'"
  echo
  echo "macOS artifact ready:"
  ls -lh dist/kino-seat-watch-macos
  exit 0
fi

echo "Building Windows .exe via Docker…"
if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: docker not found." >&2
  exit 1
fi

docker run --rm --platform linux/amd64 \
  -v "$PWD:/src" \
  -w /src \
  batonogov/pyinstaller-windows:latest \
  pyinstaller --noconfirm --onefile --name kino-seat-watch-windows \
    --distpath dist --workpath build/windows --console watch.py

echo
echo "Artifacts:"
ls -lh dist/kino-seat-watch-macos dist/kino-seat-watch-windows.exe
