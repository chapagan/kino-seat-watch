import { CITY_THEATRES } from "./theatres.js";

const params = new URLSearchParams(window.location.search);
const API_BASE = params.get("api") ?? "";

const citySelect = document.getElementById("city");
const dateInput = document.getElementById("date");
const movieInput = document.getElementById("movie");
const theatreSelect = document.getElementById("theatre");
const startBtn = document.getElementById("start");
const stopBtn = document.getElementById("stop");
const statusEl = document.getElementById("status");

let pollTimer = null;

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function setStatus(text, className = "") {
  statusEl.textContent = text;
  statusEl.className = "status" + (className ? ` ${className}` : "");
}

function fillTheatres(cityId) {
  const theatres = CITY_THEATRES[cityId] ?? [];
  theatreSelect.innerHTML = "";
  for (const name of theatres) {
    const opt = document.createElement("option");
    opt.value = name;
    opt.textContent = name;
    theatreSelect.appendChild(opt);
  }
}

function parseMovieId(raw) {
  const trimmed = raw.trim();
  const match = trimmed.match(/\/movie\/(\d+)/);
  if (match) return match[1];
  const n = parseInt(trimmed, 10);
  return Number.isFinite(n) ? String(n) : null;
}

async function pollBuyable() {
  const movieId = parseMovieId(movieInput.value);
  const date = dateInput.value;
  const cityId = citySelect.value;
  const theatre = theatreSelect.value;

  if (!movieId || !date || !theatre) {
    setStatus("error", "error");
    return;
  }

  const qs = new URLSearchParams({
    movieId,
    date,
    cityId,
    theatre,
  });
  const url = `${API_BASE}/api/buyable?${qs}`;

  try {
    const resp = await fetch(url);
    if (!resp.ok) {
      setStatus("error", "error");
      return;
    }
    const data = await resp.json();
    if (data.error) {
      setStatus("error", "error");
      return;
    }

    if (!data.listed) {
      setStatus("not listed");
      return;
    }

    if (!data.buyable) {
      setStatus("listed but sales closed");
      return;
    }

    const times = data.times ?? [];
    setStatus(`buyable: ${times.join(", ")}`, "buyable");

    if (Notification.permission === "granted") {
      new Notification("kino.kz seats", {
        body: `${theatre}: ${times.join(", ")}`,
      });
    }
  } catch {
    setStatus("error", "error");
  }
}

function setWatching(watching) {
  startBtn.disabled = watching;
  stopBtn.disabled = !watching;
  citySelect.disabled = watching;
  dateInput.disabled = watching;
  movieInput.disabled = watching;
  theatreSelect.disabled = watching;
}

async function startWatching() {
  const movieId = parseMovieId(movieInput.value);
  if (!movieId) {
    setStatus("error: invalid movie id", "error");
    return;
  }

  if (Notification.permission === "default") {
    await Notification.requestPermission();
  }

  setWatching(true);
  await pollBuyable();
  pollTimer = setInterval(pollBuyable, 60_000);
}

function stopWatching() {
  if (pollTimer != null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  setWatching(false);
  setStatus("idle");
}

citySelect.addEventListener("change", () => fillTheatres(citySelect.value));
startBtn.addEventListener("click", () => startWatching());
stopBtn.addEventListener("click", () => stopWatching());

dateInput.value = todayIso();
fillTheatres(citySelect.value);
