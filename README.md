# kino-seat-watch

Desktop alerts when seats on [kino.kz](https://kino.kz) become buyable for your cinema — not just when the show is listed.

**Default:** The Odyssey (`12175`) · Kinopark 8 IMAX Saryarka · Astana · `2026-07-31`

## Run (needs Python)

```bash
python3 watch.py
python3 watch.py --once
```

Ctrl+C to stop.

## Run (no Python)

| OS | File |
|---|---|
| macOS | `dist/kino-seat-watch-macos` |
| Windows | `dist/kino-seat-watch-windows.exe` |

Same flags as below. macOS: right-click → Open the first time if Gatekeeper blocks it.

## Options

```bash
python3 watch.py --list-theatres
python3 watch.py --movie-id 12175 --date 2026-07-31 --city-id 1 \
  --theatre "Kinopark 8 IMAX Saryarka" --interval 60
```

| Flag | Default |
|---|---|
| `--movie-id` | `12175` (from `/movie/<id>`) |
| `--date` | `2026-07-31` |
| `--theatre` | exact name from `--list-theatres` |
| `--city-id` | `1` Astana · `2` Almaty |
| `--interval` | `60` seconds |
| `--once` | single check |

## Build binaries

```bash
./scripts/build-macos.sh                 # → dist/kino-seat-watch-macos
.\scripts\build-windows.ps1              # on Windows → dist\kino-seat-watch-windows.exe
```
