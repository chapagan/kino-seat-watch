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
const lastCheckEl = document.getElementById("last-check");

let pollTimer = null;
let moviesRequestId = 0;

function todayIso() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function markLastCheck() {
  const d = new Date();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  const ss = String(d.getSeconds()).padStart(2, "0");
  lastCheckEl.textContent = `Last check: ${hh}:${mm}:${ss}`;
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
    markLastCheck();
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
    markLastCheck();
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
    const note =
      Notification.permission === "granted"
        ? ""
        : " (browser banner blocked — beep still plays)";
    setStatus(`buyable: ${times.join(", ")}${note}`, "buyable");
    notifyBuyable(theatre, times);
  } catch {
    markLastCheck();
    setStatus("error", "error");
  }
}

function playAlertBeep() {
  try {
    const ctx = new AudioContext();
    const now = ctx.currentTime;
    const master = ctx.createGain();
    // Near-max; browsers still clamp to avoid clipping damage
    master.gain.value = 1;
    master.connect(ctx.destination);

    const beep = (start, freq, dur) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "square";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(1, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + dur + 0.02);
    };

    // Three-tone "alert" pattern
    beep(now, 880, 0.12);
    beep(now + 0.16, 1175, 0.12);
    beep(now + 0.32, 1480, 0.18);

    setTimeout(() => ctx.close(), 700);
  } catch {
    // Audio may be blocked; banner still attempted below.
  }
}

function notifyBuyable(theatre, times) {
  playAlertBeep();
  if (Notification.permission !== "granted") return;
  try {
    new Notification("kino.kz seats", {
      body: `${theatre}: ${times.join(", ")}`,
      silent: false,
    });
  } catch {
    // Some browsers only allow notifications via service worker.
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
    setStatus("error: pick a movie", "error");
    return;
  }

  if (Notification.permission === "default") {
    await Notification.requestPermission();
  }
  if (Notification.permission !== "granted") {
    setStatus("watching (notifications blocked — check site settings)", "error");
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
  lastCheckEl.textContent = "Last check: —";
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
