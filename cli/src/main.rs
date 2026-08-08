mod kino;
mod notify;
mod theatres;

use clap::Parser;
use kino::{
    check_once, parse_movie_id, CITY_ID, DATE, MOVIE_ID, POLL_SECONDS, THEATRE_NAME,
};
use std::process;
use std::thread;
use std::time::Duration;

#[derive(Parser, Debug)]
#[command(
    name = "kino-seat-watch",
    about = "Notify when kino.kz tickets become buyable for a theatre."
)]
struct Args {
    /// Movie id from the URL /movie/<id> (bare number or full URL).
    #[arg(long = "movie-id", default_value_t = MOVIE_ID, value_parser = parse_movie_id_arg)]
    movie_id: i64,

    /// Show date YYYY-MM-DD.
    #[arg(long, default_value = DATE)]
    date: String,

    /// Exact cinema name as on kino.kz (use --list-theatres).
    #[arg(long, default_value = THEATRE_NAME)]
    theatre: String,

    /// City id cookie/param (1=Astana, 2=Almaty, …).
    #[arg(long = "city-id", default_value_t = CITY_ID)]
    city_id: i64,

    /// Seconds between checks.
    #[arg(long, default_value_t = POLL_SECONDS)]
    interval: u64,

    /// Run a single check and exit.
    #[arg(long)]
    once: bool,

    /// Print known cinema names for the city and exit (static map).
    #[arg(long = "list-theatres")]
    list_theatres: bool,
}

fn parse_movie_id_arg(s: &str) -> Result<i64, String> {
    parse_movie_id(s).map_err(|e| e.to_string())
}

fn list_theatres(movie_id: i64, date: &str, city_id: i64) -> i32 {
    let city = theatres::city_name(city_id);
    let Some(names) = theatres::theatres_for_city(city_id) else {
        eprintln!("ERROR: unknown city id {city_id} (no static theatre map)");
        return 1;
    };
    println!("Movie {movie_id} on {date} (city {city}): {} known theatres", names.len());
    for name in names {
        println!("  {name}");
    }
    println!("\nCopy a name into --theatre \"…\" (exact match).");
    0
}

fn main() {
    let args = Args::parse();

    if args.interval < 1 {
        eprintln!("ERROR: --interval must be >= 1");
        process::exit(2);
    }

    if args.list_theatres {
        process::exit(list_theatres(args.movie_id, &args.date, args.city_id));
    }

    let city = theatres::city_name(args.city_id);
    let mode = if args.once {
        "One check."
    } else {
        "Ctrl+C to stop."
    };
    println!(
        "Watching movie {} on {} for buyable tickets at {:?} (city={}/{}, every {}s). {}",
        args.movie_id, args.date, args.theatre, city, args.city_id, args.interval, mode
    );

    let client = reqwest::blocking::Client::builder()
        .timeout(Duration::from_secs(30))
        .build()
        .expect("http client");

    loop {
        check_once(
            &client,
            args.movie_id,
            &args.date,
            &args.theatre,
            args.city_id,
        );
        if args.once {
            break;
        }
        thread::sleep(Duration::from_secs(args.interval));
    }
}
