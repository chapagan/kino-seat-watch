import json
import unittest
import urllib.parse

import watch


class TheatrePresentTests(unittest.TestCase):
    def test_none_and_empty(self):
        self.assertFalse(watch.theatre_present(None, "Kinopark 8 IMAX Saryarka"))
        self.assertFalse(watch.theatre_present([], "Kinopark 8 IMAX Saryarka"))

    def test_exact_match(self):
        sessions = [{"cinema": {"name": "Kinopark 8 IMAX Saryarka"}}]
        self.assertTrue(watch.theatre_present(sessions, "Kinopark 8 IMAX Saryarka"))

    def test_no_partial_match(self):
        sessions = [{"cinema": {"name": "Kinopark 7 IMAX Keruen"}}]
        self.assertFalse(watch.theatre_present(sessions, "Kinopark 8 IMAX Saryarka"))


class SessionsForTheatreTests(unittest.TestCase):
    def test_filters_exact(self):
        sessions = [
            {
                "cinema": {"name": "Kinopark 7 IMAX Keruen"},
                "session": {"hour": "10", "minutes": "00"},
            },
            {
                "cinema": {"name": "Kinopark 8 IMAX Saryarka"},
                "session": {"hour": "11", "minutes": "30"},
            },
        ]
        out = watch.sessions_for_theatre(sessions, "Kinopark 8 IMAX Saryarka")
        self.assertEqual(len(out), 1)
        self.assertEqual(out[0]["session"]["hour"], "11")

    def test_none(self):
        self.assertEqual(watch.sessions_for_theatre(None, "X"), [])


class HallPlanBuyableTests(unittest.TestCase):
    def test_true(self):
        self.assertTrue(watch.hall_plan_buyable({"status": True, "message": "success"}))

    def test_false(self):
        self.assertFalse(watch.hall_plan_buyable({"status": False, "message": "closed"}))
        self.assertFalse(watch.hall_plan_buyable(None))
        self.assertFalse(watch.hall_plan_buyable({}))


class SessionTimeLabelTests(unittest.TestCase):
    def test_label(self):
        item = {"session": {"hour": "10", "minutes": "30"}}
        self.assertEqual(watch.session_time_label(item), "10:30")


class ParseSessionsTests(unittest.TestCase):
    def test_null_sessions(self):
        payload = [{"result": {"data": {"json": {"sessions": None, "available_dates": []}}}}]
        self.assertEqual(watch.parse_sessions(payload), [])

    def test_list_sessions(self):
        payload = [{"result": {"data": {"json": {"sessions": [{"cinema": {"name": "X"}}]}}}}]
        self.assertEqual(len(watch.parse_sessions(payload)), 1)


class BuildInputTests(unittest.TestCase):
    def test_shape(self):
        encoded = watch.build_input(12175, "2026-07-30")
        decoded = json.loads(urllib.parse.unquote(encoded))
        self.assertEqual(decoded, {"0": {"json": {"id": 12175, "date": "2026-07-30"}}})
        self.assertNotIn("lang", decoded["0"]["json"])


class UniqueTheatreNamesTests(unittest.TestCase):
    def test_unique_order(self):
        sessions = [
            {"cinema": {"name": "A"}},
            {"cinema": {"name": "B"}},
            {"cinema": {"name": "A"}},
        ]
        self.assertEqual(watch.unique_theatre_names(sessions), ["A", "B"])


class ParseArgsTests(unittest.TestCase):
    def test_defaults_include_friday(self):
        args = watch.parse_args([])
        self.assertEqual(args.date, "2026-07-31")
        self.assertEqual(args.movie_id, 12175)
        self.assertEqual(args.theatre, "Kinopark 8 IMAX Saryarka")
        self.assertEqual(args.city_id, 1)


if __name__ == "__main__":
    unittest.main()
