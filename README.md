# kino-seat-watch

Alerts when seats on [kino.kz](https://kino.kz) become buyable for your cinema — not just when the show is listed.

**Defaults:** The Odyssey (`12175`) · Kinopark 8 IMAX Saryarka · Astana · `2026-07-31`

## Web

Open the deployed Worker URL (static UI + `/api/buyable` proxy). After first deploy, use your `*.workers.dev` URL or custom domain.

Local dev:

```bash
cd worker && npm install && npx wrangler dev
```

Serves `web/` assets and the buyable API as configured in `worker/wrangler.toml`.

### Deploy (GitHub Actions)

Push to `main` runs `.github/workflows/deploy-worker.yml`. Add a repository secret:

| Secret | Purpose |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Wrangler deploy (Workers + assets) |

Manual deploy: `cd worker && npx wrangler deploy`

## CLI

```bash
cd cli
cargo run -- --once
cargo run -- --list-theatres
```

Release binaries: tag `v*` (e.g. `v0.1.0`) or run **Build CLI** workflow manually. Artifacts: `kino-seat-watch-macos`, `kino-seat-watch-windows.exe`.

Build locally: `cd cli && cargo build --release` → `target/release/kino-seat-watch` (`.exe` on Windows).

### Options

| Flag | Default |
|---|---|
| `--movie-id` | `12175` (bare id or `/movie/<id>` URL) |
| `--date` | `2026-07-31` |
| `--theatre` | `Kinopark 8 IMAX Saryarka` (exact name from `--list-theatres`) |
| `--city-id` | `1` Astana · `2` Almaty |
| `--interval` | `60` seconds |
| `--once` | single check and exit |
| `--list-theatres` | print static cinema list for `--city-id` |

Example:

```bash
cargo run -- --movie-id 12175 --date 2026-07-31 --city-id 1 \
  --theatre "Kinopark 8 IMAX Saryarka" --interval 60
```
