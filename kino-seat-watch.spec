# -*- mode: python ; coding: utf-8 -*-
# Build on the target OS (or Docker Wine for Windows from macOS):
#   macOS:   ./scripts/build-macos.sh
#   Windows: .\scripts\build-windows.ps1
#   both:    ./scripts/build-all.sh

import sys

block_cipher = None

if sys.platform == "darwin":
    app_name = "kino-seat-watch-macos"
elif sys.platform == "win32":
    # PyInstaller appends .exe on Windows
    app_name = "kino-seat-watch-windows"
else:
    app_name = "kino-seat-watch-linux"

a = Analysis(
    ["watch.py"],
    pathex=[],
    binaries=[],
    datas=[],
    hiddenimports=[],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name=app_name,
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,
    upx_exclude=[],
    runtime_tmpdir=None,
    console=True,  # keep a terminal so poll logs are visible
    disable_windowed_traceback=False,
    argv_emulation=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
)
