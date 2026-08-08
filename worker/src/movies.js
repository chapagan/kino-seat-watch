const KINO_UA = "kino-seat-watch-worker/1.0";
const MOVIE_RE =
  /\\"id\\":(\d+),\\"name\\":\\"([^\\"]*)\\",\\"name_rus\\":\\"([^\\"]*)\\",\\"name_origin\\":\\"([^\\"]*)\\"/g;

export function parseMoviesFromHtml(html) {
  const byId = new Map();
  for (const m of html.matchAll(MOVIE_RE)) {
    const id = Number(m[1]);
    if (!Number.isFinite(id) || id < 1000) continue;
    const name = (m[3] || m[2] || "").trim();
    if (!name) continue;
    if (!byId.has(id)) byId.set(id, { id, name });
  }
  return [...byId.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export async function fetchMoviesForDay(cityId, date) {
  const url = `https://kino.kz/ru?date=${encodeURIComponent(date)}`;
  const resp = await fetch(url, {
    headers: {
      Accept: "text/html",
      "User-Agent": KINO_UA,
      Cookie: `city=${cityId}`,
    },
    redirect: "follow",
  });
  if (!resp.ok) {
    throw new Error(`kino.kz html ${resp.status}`);
  }
  const html = await resp.text();
  return parseMoviesFromHtml(html);
}
