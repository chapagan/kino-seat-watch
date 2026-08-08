# kino-seat-watch

Browser alerts when seats on [kino.kz](https://kino.kz) become buyable for your cinema — not just when the show is listed.

**Defaults:** The Odyssey (`12175`) · Kinopark 8 IMAX Saryarka · Astana · `2026-07-31`

## Run locally

```bash
cd worker && npm install && npx wrangler dev
```

Open the URL wrangler prints (usually `http://127.0.0.1:8787`). Pick city and date — the movie dropdown loads titles for that day (pick a name, not an id or URL). Choose theatre → Start. Keep the tab open and allow notifications.

Serves `web/` and `GET /api/buyable` as configured in `worker/wrangler.toml`.

## Deploy

Push to `main` runs `.github/workflows/deploy-worker.yml`. Add a repository secret:

| Secret | Purpose |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Wrangler deploy (Workers + assets) |

Manual: `cd worker && npx wrangler deploy`

After deploy, use your `*.workers.dev` URL (or custom domain).
