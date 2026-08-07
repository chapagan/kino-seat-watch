# Build a standalone Windows .exe: dist\kino-seat-watch-windows.exe
# Run in PowerShell from the repo root: .\scripts\build-windows.ps1
$ErrorActionPreference = "Stop"
Set-Location (Split-Path $PSScriptRoot -Parent)

python -m pip install -q -r requirements-build.txt
if (Test-Path build\windows) { Remove-Item -Recurse -Force build\windows }
New-Item -ItemType Directory -Force -Path dist | Out-Null
Remove-Item -Force -ErrorAction SilentlyContinue dist\kino-seat-watch-windows.exe, dist\kino-seat-watch.exe

python -m PyInstaller --noconfirm --distpath dist --workpath build\windows kino-seat-watch.spec

Write-Host ""
Write-Host "Built: $(Join-Path (Get-Location) 'dist\kino-seat-watch-windows.exe')"
Write-Host "Try:   .\dist\kino-seat-watch-windows.exe --once"
