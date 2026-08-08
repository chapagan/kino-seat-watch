import { CITY_THEATRES } from "./theatres.js";

const params = new URLSearchParams(window.location.search);
const API_BASE = params.get("api") ?? "";

const citySelect = document.getElementById("city");
const dateInput = document.getElementById("date");
const movieSelect = document.getElementById("movie");
const theatreSelect = document.getElementById("theatre");
const startBtn = document.getElementById("start");
const stopBtn = document.getElementById("stop");
const statusEl = document.getElementById("status");

let pollTimer = null;
let moviesRequestId = 0;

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

async function loadMovies() {
  const reqId = ++moviesRequestId;
  const cityId = citySelect.value;
  const date = dateInput.value;
  movieSelect.disabled = true;
  movieSelect.innerHTML = "";
  const loading = document.createElement("option");
  loading.value = "";
  loading.textContent = "Loading…";
  movieSelect.appendChild(loading);
  startBtn.disabled = true;

  if (!date) {
    loading.textContent = "Pick a date";
    return;
  }

  try {
    const qs = new URLSearchParams({ cityId, date });
    const resp = await fetch(`${API_BASE}/api/movies?${qs}`);
    const data = await resp.json();
    if (reqId !== moviesRequestId) return;
    movieSelect.innerHTML = "";
    if (!resp.ok || data.error) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "Failed to load movies";
      movieSelect.appendChild(opt);
      setStatus("error", "error");
      return;
    }
    const movies = data.movies ?? [];
    if (movies.length === 0) {
      const opt = document.createElement("option");
      opt.value = "";
      opt.textContent = "No movies for this day";
      movieSelect.appendChild(opt);
      setStatus("No movies for this day");
      return;
    }
    for (const m of movies) {
      const opt = document.createElement("option");
      opt.value = String(m.id);
      opt.textContent = m.name;
      movieSelect.appendChild(opt);
    }
    movieSelect.disabled = false;
    startBtn.disabled = false;
    setStatus("idle");
  } catch {
    if (reqId !== moviesRequestId) return;
    movieSelect.innerHTML = "";
    const opt = document.createElement("option");
    opt.value = "";
    opt.textContent = "Failed to load movies";
    movieSelect.appendChild(opt);
    setStatus("error", "error");
  }
}

async function pollBuyable() {
  const movieId = movieSelect.value;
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
  startBtn.disabled = watching || !movieSelect.value;
  stopBtn.disabled = !watching;
  citySelect.disabled = watching;
  dateInput.disabled = watching;
  movieSelect.disabled = watching;
  theatreSelect.disabled = watching;
}

async function startWatching() {
  const movieId = movieSelect.value;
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

citySelect.addEventListener("change", () => {
  fillTheatres(citySelect.value);
  loadMovies();
});
dateInput.addEventListener("change", () => loadMovies());
startBtn.addEventListener("click", () => startWatching());
stopBtn.addEventListener("click", () => stopWatching());

dateInput.value = todayIso();
fillTheatres(citySelect.value);
loadMovies();
