//! kino.kz client: session parsing, buyability checks, and movie-id parsing.
//! Pure/testable logic lives here; network calls use blocking `reqwest`.

use serde_json::Value;
use std::error::Error;
use std::fmt;

pub const MOVIE_ID: i64 = 12175;
pub const DATE: &str = "2026-07-31";
pub const THEATRE_NAME: &str = "Kinopark 8 IMAX Saryarka";
pub const CITY_ID: i64 = 1;
pub const POLL_SECONDS: u64 = 60;

const TRPC_URL: &str = "https://kino.kz/api/trpc/sessions.getSessions";
const HALL_PLAN_URL: &str = "https://api.kino.kz/new-mediator/seances/hall-plan-prices";
const USER_AGENT: &str = "kino-seat-watch/1.0 (+local; Rust reqwest)";

#[derive(Debug)]
pub struct MovieIdError(String);

impl fmt::Display for MovieIdError {
    fn fmt(&self, f: &mut fmt::Formatter<'_>) -> fmt::Result {
        write!(f, "{}", self.0)
    }
}

impl Error for MovieIdError {}

pub fn parse_movie_id(input: &str) -> Result<i64, MovieIdError> {
    let trimmed = input.trim();
    if let Ok(id) = trimmed.parse::<i64>() {
        return Ok(id);
    }
    let marker = "/movie/";
    let idx = trimmed.find(marker).ok_or_else(|| {
        MovieIdError(format!("invalid movie id or URL: {input}"))
    })?;
    let rest = &trimmed[idx + marker.len()..];
    let digits: String = rest.chars().take_while(|c| c.is_ascii_digit()).collect();
    digits
        .parse::<i64>()
        .map_err(|_| MovieIdError(format!("invalid movie id or URL: {input}")))
}

pub fn build_input(movie_id: i64, date: &str) -> String {
    let payload = serde_json::json!({"0": {"json": {"id": movie_id, "date": date}}});
    let compact = serde_json::to_string(&payload).expect("json payload");
    percent_encode(&compact)
}

fn percent_encode(input: &str) -> String {
    let mut out = String::with_capacity(input.len());
    for b in input.bytes() {
        match b {
            b'A'..=b'Z' | b'a'..=b'z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                use std::fmt::Write;
                write!(out, "%{b:02X}").expect("percent encode");
            }
        }
    }
    out
}

pub fn parse_sessions(payload: &Value) -> Vec<Value> {
    let sessions = payload
        .get(0)
        .and_then(|v| v.get("result"))
        .and_then(|v| v.get("data"))
        .and_then(|v| v.get("json"))
        .and_then(|v| v.get("sessions"));
    match sessions {
        Some(Value::Array(items)) => items.clone(),
        _ => Vec::new(),
    }
}

pub fn sessions_for_theatre<'a>(sessions: &'a [Value], theatre_name: &str) -> Vec<&'a Value> {
    sessions
        .iter()
        .filter(|item| {
            item.get("cinema")
                .and_then(|c| c.get("name"))
                .and_then(|n| n.as_str())
                == Some(theatre_name)
        })
        .collect()
}

#[allow(dead_code)]
pub fn unique_theatre_names(sessions: &[Value]) -> Vec<String> {
    let mut names = Vec::new();
    let mut seen = std::collections::HashSet::new();
    for item in sessions {
        if let Some(name) = item
            .get("cinema")
            .and_then(|c| c.get("name"))
            .and_then(|n| n.as_str())
        {
            if seen.insert(name.to_string()) {
                names.push(name.to_string());
            }
        }
    }
    names
}

pub fn hall_plan_buyable(payload: &Value) -> bool {
    payload.get("status").is_some_and(|v| v == &Value::Bool(true))
}

pub fn session_time_label(session_item: &Value) -> String {
    let sess = match session_item.get("session") {
        Some(s) => s,
        None => return "?".to_string(),
    };
    let hour = sess.get("hour");
    let minutes = sess.get("minutes");
    match (parse_time_field(hour), parse_time_field(minutes)) {
        (Some(h), Some(m)) => format!("{h:02}:{m:02}"),
        _ => format!(
            "{}:{}",
            hour.and_then(|v| v.as_str().map(str::to_string).or_else(|| v.as_i64().map(|n| n.to_string())))
                .unwrap_or_else(|| "?".to_string()),
            minutes
                .and_then(|v| v.as_str().map(str::to_string).or_else(|| v.as_i64().map(|n| n.to_string())))
                .unwrap_or_else(|| "?".to_string())
        ),
    }
}

fn parse_time_field(value: Option<&Value>) -> Option<i64> {
    let v = value?;
    if let Some(n) = v.as_i64() {
        return Some(n);
    }
    v.as_str()?.parse().ok()
}

pub fn fetch_sessions(
    client: &reqwest::blocking::Client,
    movie_id: i64,
    date: &str,
    city_id: i64,
) -> Result<Vec<Value>, reqwest::Error> {
    let url = format!(
        "{TRPC_URL}?batch=1&input={}",
        build_input(movie_id, date)
    );
    let payload: Value = client
        .get(&url)
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/json")
        .header("Cookie", format!("city={city_id}"))
        .send()?
        .error_for_status()?
        .json()?;
    Ok(parse_sessions(&payload))
}

pub fn fetch_hall_plan(
    client: &reqwest::blocking::Client,
    session_id: i64,
    city_id: i64,
) -> Result<Value, reqwest::Error> {
    let url = format!(
        "{HALL_PLAN_URL}?city_id={city_id}&seance_id={session_id}"
    );
    client
        .get(&url)
        .header("User-Agent", USER_AGENT)
        .header("Accept", "application/json")
        .header("Origin", "https://kino.kz")
        .header("Referer", "https://kino.kz/")
        .send()?
        .error_for_status()?
        .json()
}

#[allow(dead_code)]
pub fn is_buyable(
    client: &reqwest::blocking::Client,
    session_id: i64,
    city_id: i64,
) -> bool {
    fetch_hall_plan(client, session_id, city_id)
        .map(|payload| hall_plan_buyable(&payload))
        .unwrap_or(false)
}

pub fn any_buyable(
    client: &reqwest::blocking::Client,
    theatre_sessions: &[&Value],
    city_id: i64,
) -> (bool, Vec<String>, bool) {
    let mut times = Vec::new();
    let mut errors = 0usize;
    let mut probed = 0usize;
    for item in theatre_sessions {
        let session_id = item
            .get("session")
            .and_then(|s| s.get("session_id"))
            .and_then(|id| id.as_i64());
        let Some(session_id) = session_id else {
            continue;
        };
        probed += 1;
        match fetch_hall_plan(client, session_id, city_id) {
            Ok(payload) => {
                if hall_plan_buyable(&payload) {
                    times.push(session_time_label(item));
                }
            }
            Err(_) => errors += 1,
        }
    }
    let all_failed = probed > 0 && errors == probed;
    (!times.is_empty(), times, all_failed)
}

pub fn check_once(
    client: &reqwest::blocking::Client,
    movie_id: i64,
    date: &str,
    theatre_name: &str,
    city_id: i64,
) -> bool {
    let stamp = chrono_like_stamp();
    let sessions = match fetch_sessions(client, movie_id, date, city_id) {
        Ok(s) => s,
        Err(exc) => {
            println!("[{stamp}] ERROR: {exc}");
            return false;
        }
    };

    let theatre: Vec<&Value> = sessions_for_theatre(&sessions, theatre_name);
    if theatre.is_empty() {
        println!(
            "[{stamp}] not found - {theatre_name} ({} sessions total)",
            sessions.len()
        );
        return false;
    }

    let (found, times, all_failed) = any_buyable(client, &theatre, city_id);
    if found {
        let times_text = times.join(", ");
        let body = format!(
            "{theatre_name} tickets on sale ({} session(s): {times_text}) - movie {movie_id} on {date}",
            times.len()
        );
        if let Err(exc) = crate::notify::notify("kino.kz tickets", &body) {
            println!("[{stamp}] ERROR notify: {exc}");
        }
        println!(
            "[{stamp}] FOUND buyable - {theatre_name} ({}/{}: {times_text})",
            times.len(),
            theatre.len()
        );
        return true;
    }

    if all_failed {
        println!(
            "[{stamp}] ERROR: unable to verify sales for {theatre_name} ({} listed)",
            theatre.len()
        );
    } else {
        println!(
            "[{stamp}] listed but sales closed - {theatre_name} ({} sessions)",
            theatre.len()
        );
    }
    false
}

fn chrono_like_stamp() -> String {
    use std::process::Command;
    #[cfg(target_os = "windows")]
    {
        if let Ok(output) = Command::new("powershell")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                "Get-Date -Format 'yyyy-MM-dd HH:mm:ss'",
            ])
            .output()
        {
            if let Ok(s) = String::from_utf8(output.stdout) {
                let s = s.trim().to_string();
                if !s.is_empty() {
                    return s;
                }
            }
        }
    }
    #[cfg(not(target_os = "windows"))]
    {
        if let Ok(output) = Command::new("date").arg("+%Y-%m-%d %H:%M:%S").output() {
            if let Ok(s) = String::from_utf8(output.stdout) {
                let s = s.trim().to_string();
                if !s.is_empty() {
                    return s;
                }
            }
        }
    }
    "????-??-?? ??:??:??".to_string()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn hall_plan_buyable_true_only_on_bool_true() {
        assert!(hall_plan_buyable(&json!({"status": true, "message": "success"})));
        assert!(!hall_plan_buyable(&json!({"status": false, "message": "closed"})));
        assert!(!hall_plan_buyable(&json!({"status": "true"})));
        assert!(!hall_plan_buyable(&json!({})));
        assert!(!hall_plan_buyable(&serde_json::Value::Null));
    }

    #[test]
    fn parse_movie_id_bare_number() {
        assert_eq!(parse_movie_id("12175").unwrap(), 12175);
    }

    #[test]
    fn parse_movie_id_from_url() {
        assert_eq!(parse_movie_id("https://kino.kz/movie/12175").unwrap(), 12175);
        assert_eq!(
            parse_movie_id("https://kino.kz/movie/12175/the-odyssey").unwrap(),
            12175
        );
        assert_eq!(parse_movie_id("https://kino.kz/movie/12175/").unwrap(), 12175);
    }

    #[test]
    fn parse_movie_id_rejects_garbage() {
        assert!(parse_movie_id("not-a-movie").is_err());
        assert!(parse_movie_id("https://kino.kz/movie/").is_err());
    }

    #[test]
    fn session_time_label_zero_pads() {
        let item = json!({"session": {"hour": 9, "minutes": 5}});
        assert_eq!(session_time_label(&item), "09:05");
    }

    #[test]
    fn session_time_label_handles_string_fields() {
        let item = json!({"session": {"hour": "21", "minutes": "30"}});
        assert_eq!(session_time_label(&item), "21:30");
    }

    #[test]
    fn session_time_label_falls_back_on_missing() {
        assert_eq!(session_time_label(&json!({})), "?");
        assert_eq!(session_time_label(&json!({"session": {}})), "?:?");
    }

    #[test]
    fn parse_sessions_returns_empty_on_null_or_missing() {
        let payload = json!([{"result": {"data": {"json": {"sessions": null}}}}]);
        assert_eq!(parse_sessions(&payload).len(), 0);
        assert_eq!(parse_sessions(&json!({})).len(), 0);
    }

    #[test]
    fn parse_sessions_returns_list() {
        let payload =
            json!([{"result": {"data": {"json": {"sessions": [{"cinema": {"name": "X"}}]}}}}]);
        assert_eq!(parse_sessions(&payload).len(), 1);
    }

    #[test]
    fn sessions_for_theatre_filters_exact_match() {
        let sessions = vec![
            json!({"cinema": {"name": "Kinopark 7 IMAX Keruen"}, "session": {"hour": "10", "minutes": "00"}}),
            json!({"cinema": {"name": "Kinopark 8 IMAX Saryarka"}, "session": {"hour": "11", "minutes": "30"}}),
        ];
        let out = sessions_for_theatre(&sessions, "Kinopark 8 IMAX Saryarka");
        assert_eq!(out.len(), 1);
        assert_eq!(out[0]["session"]["hour"], "11");
    }

    #[test]
    fn unique_theatre_names_preserves_first_seen_order() {
        let sessions = vec![
            json!({"cinema": {"name": "A"}}),
            json!({"cinema": {"name": "B"}}),
            json!({"cinema": {"name": "A"}}),
        ];
        assert_eq!(unique_theatre_names(&sessions), vec!["A", "B"]);
    }

    #[test]
    fn build_input_shape_matches_python() {
        let encoded = build_input(12175, "2026-07-30");
        let decoded_json = percent_decode(&encoded);
        let value: serde_json::Value = serde_json::from_str(&decoded_json).unwrap();
        assert_eq!(value, json!({"0": {"json": {"id": 12175, "date": "2026-07-30"}}}));
    }

    fn percent_decode(input: &str) -> String {
        let bytes = input.as_bytes();
        let mut out = Vec::new();
        let mut i = 0;
        while i < bytes.len() {
            if bytes[i] == b'%' && i + 2 < bytes.len() {
                let hex = std::str::from_utf8(&bytes[i + 1..i + 3]).unwrap_or("");
                if let Ok(byte) = u8::from_str_radix(hex, 16) {
                    out.push(byte);
                    i += 3;
                    continue;
                }
            }
            out.push(bytes[i]);
            i += 1;
        }
        String::from_utf8_lossy(&out).into_owned()
    }
}
