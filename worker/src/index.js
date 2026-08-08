import { fetchMoviesForDay } from "./movies.js";

const TRPC_URL = "https://kino.kz/api/trpc/sessions.getSessions";
const HALL_PLAN_URL =
  "https://api.kino.kz/new-mediator/seances/hall-plan-prices";
const UA = "kino-seat-watch-worker/1.0";

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    ...extra,
  };
}

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...corsHeaders(),
    },
  });
}

function badRequest(message) {
  return jsonResponse({ error: message }, 400);
}

function parseSessions(payload) {
  try {
    const sessions = payload[0].result.data.json.sessions;
    return sessions ?? [];
  } catch {
    return [];
  }
}

function sessionsForTheatre(sessions, theatreName) {
  return sessions.filter((item) => item?.cinema?.name === theatreName);
}

function sessionTimeLabel(item) {
  const sess = item?.session;
  if (!sess) return "?";
  try {
    return `${String(sess.hour).padStart(2, "0")}:${String(sess.minutes).padStart(2, "0")}`;
  } catch {
    return `${sess.hour ?? "?"}:${sess.minutes ?? "?"}`;
  }
}

async function fetchHallPlan(sessionId, cityId) {
  const url = `${HALL_PLAN_URL}?city_id=${cityId}&seance_id=${sessionId}`;
  const resp = await fetch(url, {
    headers: {
      Accept: "application/json",
      "User-Agent": UA,
      Origin: "https://kino.kz",
      Referer: "https://kino.kz/",
    },
  });
  if (!resp.ok) return null;
  return resp.json();
}

function hallPlanBuyable(payload) {
  return payload?.status === true;
}

async function handleBuyable(url) {
  const params = url.searchParams;
  const movieId = params.get("movieId");
  const date = params.get("date");
  const cityId = params.get("cityId");
  const theatre = params.get("theatre");

  if (!movieId || !date || !cityId || !theatre) {
    return badRequest("missing movieId, date, cityId, or theatre");
  }

  const input = encodeURIComponent(
    JSON.stringify({ 0: { json: { id: Number(movieId), date } } }),
  );
  const sessionsUrl = `${TRPC_URL}?batch=1&input=${input}`;

  let payload;
  try {
    const resp = await fetch(sessionsUrl, {
      headers: {
        Accept: "application/json",
        "User-Agent": UA,
        Cookie: `city=${cityId}`,
      },
    });
    if (!resp.ok) {
      return jsonResponse({ error: "sessions fetch failed" }, 502);
    }
    payload = await resp.json();
  } catch {
    return jsonResponse({ error: "sessions fetch failed" }, 502);
  }

  const sessions = parseSessions(payload);
  const theatreSessions = sessionsForTheatre(sessions, theatre);

  if (theatreSessions.length === 0) {
    return jsonResponse({ listed: false, buyable: false, times: [] });
  }

  const times = [];
  for (const item of theatreSessions) {
    const sessionId = item?.session?.session_id;
    if (sessionId == null) continue;
    try {
      const plan = await fetchHallPlan(Number(sessionId), cityId);
      if (hallPlanBuyable(plan)) {
        times.push(sessionTimeLabel(item));
      }
    } catch {
      // Hall-plan failure for one session → not buyable; continue others.
    }
  }

  return jsonResponse({
    listed: true,
    buyable: times.length > 0,
    times,
  });
}

async function handleMovies(url) {
  const cityId = url.searchParams.get("cityId");
  const date = url.searchParams.get("date");
  if (!cityId || !date) {
    return badRequest("missing cityId or date");
  }
  try {
    const movies = await fetchMoviesForDay(cityId, date);
    return jsonResponse({ movies });
  } catch {
    return jsonResponse({ error: "movies fetch failed" }, 502);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders() });
    }

    if (url.pathname === "/api/buyable" && request.method === "GET") {
      return handleBuyable(url);
    }

    if (url.pathname === "/api/movies" && request.method === "GET") {
      return handleMovies(url);
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response("Not found", { status: 404 });
  },
};
