# kino-seat-watch

Browser alerts when seats on [kino.kz](https://kino.kz) become buyable for your cinema — not just when the show is listed.

**Defaults:** Astana · Kinopark 8 IMAX Saryarka · today's date in the UI (pick city and date, then a movie from the day's list).

## Run locally

```bash
cd worker && npm install && npx wrangler dev
```

Open the URL wrangler prints (usually `http://127.0.0.1:8787`). Pick city and date — the **movie name** dropdown is filled by `GET /api/movies` for that day. Choose a title, theatre → Start. Keep the tab open and allow notifications.

Serves `web/` and `GET /api/buyable` as configured in `worker/wrangler.toml`.

## Deploy

Push to `main` runs `.github/workflows/deploy-worker.yml`. Add a repository secret:

| Secret | Purpose |
|---|---|
| `CLOUDFLARE_API_TOKEN` | Wrangler deploy (Workers + assets) |

Manual: `cd worker && npx wrangler deploy`

After deploy, use your `*.workers.dev` URL (or custom domain).
