#!/usr/bin/env python3
"""Poll kino.kz and notify when theatre tickets are actually buyable."""

from __future__ import annotations

import argparse
import json
import platform
import shutil
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from datetime import datetime
from typing import Any

# Defaults (override via CLI flags — see README)
MOVIE_ID = 12175  # The Odyssey
DATE = "2026-07-31"  # Friday
THEATRE_NAME = "Kinopark 8 IMAX Saryarka"
CITY_ID = 1  # Astana
POLL_SECONDS = 60

TRPC_URL = "https://kino.kz/api/trpc/sessions.getSessions"
HALL_PLAN_URL = "https://api.kino.kz/new-mediator/seances/hall-plan-prices"

# Common city IDs from kino.kz (pass --city-id). Not exhaustive.
CITY_IDS = {
    1: "Astana",
    2: "Almaty",
}


def build_input(movie_id: int, date: str) -> str:
    payload = {"0": {"json": {"id": movie_id, "date": date}}}
    return urllib.parse.quote(json.dumps(payload, separators=(",", ":")))


def parse_sessions(payload: Any) -> list:
    try:
        sessions = payload[0]["result"]["data"]["json"]["sessions"]
    except (KeyError, IndexError, TypeError):
        return []
    return sessions if isinstance(sessions, list) else []


def theatre_present(sessions: list | None, theatre_name: str) -> bool:
    return bool(sessions_for_theatre(sessions, theatre_name))


def sessions_for_theatre(sessions: list | None, theatre_name: str) -> list:
    if not sessions:
        return []
    return [
        item
        for item in sessions
        if isinstance(item, dict)
        and isinstance(item.get("cinema"), dict)
        and item["cinema"].get("name") == theatre_name
    ]


def unique_theatre_names(sessions: list | None) -> list[str]:
    names: list[str] = []
    seen: set[str] = set()
    for item in sessions or []:
        if not isinstance(item, dict):
            continue
        cinema = item.get("cinema")
        if not isinstance(cinema, dict):
            continue
        name = cinema.get("name")
        if isinstance(name, str) and name not in seen:
            seen.add(name)
            names.append(name)
    return names


def hall_plan_buyable(payload: dict | None) -> bool:
    return isinstance(payload, dict) and payload.get("status") is True


def session_time_label(session_item: dict) -> str:
    sess = session_item.get("session") if isinstance(session_item, dict) else None
    if not isinstance(sess, dict):
        return "?"
    try:
        return f"{int(sess['hour']):02d}:{int(sess['minutes']):02d}"
    except (KeyError, TypeError, ValueError):
        return f"{sess.get('hour', '?')}:{sess.get('minutes', '?')}"


def fetch_sessions(movie_id: int, date: str, city_id: int) -> list:
    url = f"{TRPC_URL}?batch=1&input={build_input(movie_id, date)}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "kino-seat-watch/1.0 (+local; Python urllib)",
            "Accept": "application/json",
            "Cookie": f"city={city_id}",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        payload = json.loads(resp.read().decode("utf-8"))
    return parse_sessions(payload)


def fetch_hall_plan(session_id: int, city_id: int) -> dict:
    qs = urllib.parse.urlencode({"city_id": city_id, "seance_id": session_id})
    url = f"{HALL_PLAN_URL}?{qs}"
    req = urllib.request.Request(
        url,
        headers={
            "User-Agent": "kino-seat-watch/1.0 (+local; Python urllib)",
            "Accept": "application/json",
            "Origin": "https://kino.kz",
            "Referer": "https://kino.kz/",
        },
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
        return json.loads(resp.read().decode("utf-8"))


def is_buyable(session_id: int, city_id: int) -> bool:
    try:
        return hall_plan_buyable(fetch_hall_plan(session_id, city_id))
    except (
        urllib.error.URLError,
        urllib.error.HTTPError,
        TimeoutError,
        json.JSONDecodeError,
        OSError,
    ):
        return False


def any_buyable(theatre_sessions: list, city_id: int) -> tuple[bool, list[str], bool]:
    """Return (has_buyable, buyable_times, all_probes_failed)."""
    times: list[str] = []
    errors = 0
    probed = 0
    for item in theatre_sessions:
        sess = item.get("session") if isinstance(item, dict) else None
        if not isinstance(sess, dict) or sess.get("session_id") is None:
            continue
        probed += 1
        try:
            payload = fetch_hall_plan(int(sess["session_id"]), city_id)
        except (
            urllib.error.URLError,
            urllib.error.HTTPError,
            TimeoutError,
            json.JSONDecodeError,
            OSError,
            TypeError,
            ValueError,
        ):
            errors += 1
            continue
        if hall_plan_buyable(payload):
            times.append(session_time_label(item))
    all_failed = probed > 0 and errors == probed
    return len(times) > 0, times, all_failed


def _json_str(value: str) -> str:
    # ensure_ascii=False: AppleScript rejects JSON \\uXXXX escapes (e.g. em dash).
    return json.dumps(value, ensure_ascii=False)


def notify(title: str, body: str) -> None:
    system = platform.system()
    if system == "Darwin":
        script = (
            f"display notification {_json_str(body)} "
            f'with title {_json_str(title)} sound name "Glass"'
        )
        subprocess.run(["osascript", "-e", script], check=True)
        return

    if system == "Linux":
        if not shutil.which("notify-send"):
            raise OSError("notify-send not found (install libnotify)")
        subprocess.run(["notify-send", "--app-name=kino-seat-watch", title, body], check=True)
        return

    if system == "Windows":
        ps = f"""
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$n = New-Object System.Windows.Forms.NotifyIcon
$n.Icon = [System.Drawing.SystemIcons]::Information
$n.Visible = $true
$n.ShowBalloonTip(
  8000,
  {_json_str(title)},
  {_json_str(body)},
  [System.Windows.Forms.ToolTipIcon]::Info
)
Start-Sleep -Seconds 9
$n.Dispose()
"""
        subprocess.run(
            ["powershell", "-NoProfile", "-NonInteractive", "-Command", ps],
            check=True,
        )
        return

    raise OSError(f"notifications not supported on {system}")


def check_once(
    movie_id: int = MOVIE_ID,
    date: str = DATE,
    theatre_name: str = THEATRE_NAME,
    city_id: int = CITY_ID,
) -> bool:
    stamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
    try:
        sessions = fetch_sessions(movie_id, date, city_id)
    except (
        urllib.error.URLError,
        urllib.error.HTTPError,
        TimeoutError,
        json.JSONDecodeError,
        OSError,
    ) as exc:
        print(f"[{stamp}] ERROR: {exc}", flush=True)
        return False

    theatre = sessions_for_theatre(sessions, theatre_name)
    if not theatre:
        print(
            f"[{stamp}] not found - {theatre_name} ({len(sessions)} sessions total)",
            flush=True,
        )
        return False

    found, times, all_failed = any_buyable(theatre, city_id)
    if found:
        times_text = ", ".join(times)
        body = (
            f"{theatre_name} tickets on sale "
            f"({len(times)} session(s): {times_text}) - movie {movie_id} on {date}"
        )
        try:
            notify("kino.kz tickets", body)
        except (subprocess.CalledProcessError, OSError) as exc:
            print(f"[{stamp}] ERROR notify: {exc}", flush=True)
        print(
            f"[{stamp}] FOUND buyable - {theatre_name} "
            f"({len(times)}/{len(theatre)}: {times_text})",
            flush=True,
        )
        return True

    if all_failed:
        print(
            f"[{stamp}] ERROR: unable to verify sales for {theatre_name} "
            f"({len(theatre)} listed)",
            flush=True,
        )
    else:
        print(
            f"[{stamp}] listed but sales closed - {theatre_name} "
            f"({len(theatre)} sessions)",
            flush=True,
        )
    return False


def parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    cities = ", ".join(f"{i}={n}" for i, n in CITY_IDS.items())
    p = argparse.ArgumentParser(
        description="Notify when kino.kz tickets become buyable for a theatre.",
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    p.add_argument("--movie-id", type=int, default=MOVIE_ID, help="Movie id from the URL /movie/<id>")
    p.add_argument("--date", default=DATE, help="Show date YYYY-MM-DD")
    p.add_argument(
        "--theatre",
        default=THEATRE_NAME,
        help="Exact cinema name as on kino.kz (use --list-theatres)",
    )
    p.add_argument(
        "--city-id",
        type=int,
        default=CITY_ID,
        help=f"City id cookie/param ({cities}, …)",
    )
    p.add_argument(
        "--interval",
        type=int,
        default=POLL_SECONDS,
        metavar="SECONDS",
        help="Seconds between checks",
    )
    p.add_argument(
        "--once",
        action="store_true",
        help="Run a single check and exit",
    )
    p.add_argument(
        "--list-theatres",
        action="store_true",
        help="Print cinema names for movie/date/city and exit",
    )
    return p.parse_args(argv)


def list_theatres(movie_id: int, date: str, city_id: int) -> int:
    city = CITY_IDS.get(city_id, f"id={city_id}")
    try:
        sessions = fetch_sessions(movie_id, date, city_id)
    except (
        urllib.error.URLError,
        urllib.error.HTTPError,
        TimeoutError,
        json.JSONDecodeError,
        OSError,
    ) as exc:
        print(f"ERROR: {exc}", file=sys.stderr)
        return 1
    names = unique_theatre_names(sessions)
    print(f"Movie {movie_id} on {date} (city {city}): {len(sessions)} sessions")
    if not names:
        print("No theatres listed for this date/city yet.")
        return 0
    for name in names:
        print(f"  {name}")
    print('\nCopy a name into --theatre "…" (exact match).')
    return 0


def main(argv: list[str] | None = None) -> None:
    args = parse_args(argv)
    if args.interval < 1:
        print("ERROR: --interval must be >= 1", file=sys.stderr)
        sys.exit(2)

    if args.list_theatres:
        sys.exit(list_theatres(args.movie_id, args.date, args.city_id))

    city = CITY_IDS.get(args.city_id, str(args.city_id))
    print(
        f"Watching movie {args.movie_id} on {args.date} for buyable tickets at "
        f"{args.theatre!r} (city={city}/{args.city_id}, every {args.interval}s). "
        f"{'One check.' if args.once else 'Ctrl+C to stop.'}",
        flush=True,
    )
    try:
        while True:
            check_once(
                movie_id=args.movie_id,
                date=args.date,
                theatre_name=args.theatre,
                city_id=args.city_id,
            )
            if args.once:
                break
            time.sleep(args.interval)
    except KeyboardInterrupt:
        print("\nStopped.", flush=True)
        sys.exit(0)


if __name__ == "__main__":
    main()
