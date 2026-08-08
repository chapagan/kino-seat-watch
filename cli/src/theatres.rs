//! Static theatre map mirroring `web/theatres.js`. Used only for `--list-theatres`
//! (no live API call), matching the resolved brief.

/// (city_id, city_name, theatre_names) — order matches `web/theatres.js`.
pub const CITY_THEATRES: &[(i64, &str, &[&str])] = &[
    (
        1,
        "Astana",
        &[
            "Aru Cinema",
            "Kinopark 6 Keruencity Astana",
            "Chaplin Khan Shatyr",
            "Chaplin MEGA Silk Way",
            "Eurasia Cinema7",
            "Grand Cinema",
            "Kinopark 7 IMAX Keruen",
            "Arsenal",
            "Keruen Cinema (Talan Gallery)",
            "Arman Asia Park (Астана)",
            "Kinopark 8 IMAX Saryarka",
            "Dostar Cinema",
        ],
    ),
    (
        2,
        "Almaty",
        &[
            "Kinoplexx 12 Alatau Plaza",
            "Chaplin MEGA Alma-Ata (ул. Розыбакиева)",
            "Halyk IMAX Aport Cinema East",
            "Киноцентр Арман (ТРЦ Asia Park Алматы)",
            "Cinemax Dostyk Multiplex",
            "Chaplin ADK",
            "Lumiera Cinema (ЦУМ)",
            "Арман 3D (пр. Достык)",
            "Chaplin MEGA Park (ул. Макатаева)",
            "Kinopark 11 (Есентай) IMAX",
            "Kinoforum 15 (ТРЦ Forum)",
            "Арман 3D (ТРЦ МART, Алматы)",
            "Saryarqa Cinema",
            "Aport Cinema",
            "Kinoplexx 5 Maxima",
        ],
    ),
];

/// Theatre names for a city id, or `None` if the city is unknown to the static map.
pub fn theatres_for_city(city_id: i64) -> Option<&'static [&'static str]> {
    CITY_THEATRES
        .iter()
        .find(|(id, _, _)| *id == city_id)
        .map(|(_, _, names)| *names)
}

/// City display name for a city id, falling back to `id=<n>` like the Python CLI.
pub fn city_name(city_id: i64) -> String {
    CITY_THEATRES
        .iter()
        .find(|(id, _, _)| *id == city_id)
        .map(|(_, name, _)| name.to_string())
        .unwrap_or_else(|| format!("id={city_id}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn astana_matches_web_theatres_js() {
        let names = theatres_for_city(1).expect("city 1 present");
        assert_eq!(names.len(), 12);
        assert_eq!(names[0], "Aru Cinema");
        assert!(names.contains(&"Kinopark 8 IMAX Saryarka"));
        assert_eq!(names[names.len() - 1], "Dostar Cinema");
    }

    #[test]
    fn almaty_matches_web_theatres_js() {
        let names = theatres_for_city(2).expect("city 2 present");
        assert_eq!(names.len(), 15);
        assert_eq!(names[0], "Kinoplexx 12 Alatau Plaza");
        assert_eq!(names[names.len() - 1], "Kinoplexx 5 Maxima");
    }

    #[test]
    fn unknown_city_is_none() {
        assert!(theatres_for_city(999).is_none());
    }

    #[test]
    fn city_name_falls_back_to_id() {
        assert_eq!(city_name(1), "Astana");
        assert_eq!(city_name(999), "id=999");
    }
}
