# kino-seat-watch

Browser alerts when seats on [kino.kz](https://kino.kz) become buyable for your cinema — not just when the show is listed.

**Defaults:** Astana · Kinopark 8 IMAX Saryarka · today's date in the UI (pick city and date, then a movie from the day's list).

## Run locally

```bash
cd worker && npm install && npx wrangler dev
```

Open the URL wrangler prints (usually `http://127.0.0.1:8787`). Pick city and date — the **movie name** dropdown is filled by `GET /api/movies` for that day. Choose a title, theatre → Start. Keep the tab open and allow notifications.

Serves `web/` and `GET /api/movies` + `GET /api/buyable` as configured in `worker/wrangler.toml`.
