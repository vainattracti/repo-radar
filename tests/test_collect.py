from datetime import date
import unittest
from unittest.mock import patch, Mock
from urllib.error import HTTPError

from collector.github import GitHub, eligible, collect


class SearchTests(unittest.TestCase):
    def test_partition(self):
        client = GitHub()
        days = date(2026, 1, 1), date(2026, 1, 2)
        with patch.object(client, "get", side_effect=[
            {"total_count": 1100, "items": []},
            {"total_count": 1, "items": [{"stargazers_count": 55}]},
            {"total_count": 1, "items": [{"stargazers_count": 150}]},
        ]) as get:
            found = client.search("language:Go", *days, 20)
        self.assertEqual(found[0]["stargazers_count"], 150)
        self.assertIn("created:2026-01-02..2026-01-02", get.call_args.args[1]["q"])

    def test_guard(self):
        for flag in ["private", "fork", "disabled", "archived"]:
            self.assertFalse(eligible({flag: True}))
        self.assertFalse(eligible({"visibility": "internal"}))
        self.assertTrue(eligible({"visibility": "public"}))

    @patch("collector.github.time.sleep")
    def test_retry(self, sleep):
        client = GitHub()
        def response(incomplete):
            from io import BytesIO
            obj = BytesIO(b'{"incomplete_results":true}' if incomplete else b'{"items":[1]}')
            obj.headers = {}
            return obj
        client.opener.open = Mock(side_effect=[
            HTTPError("https://api.github.com", c, "", {"Retry-After": "9"}, None)
            for c in [403, 429]] + [response(True), response(False)])
        self.assertEqual(client.get("/search/repositories")["items"], [1])
        self.assertEqual(client.requests, 4)
        sleep.assert_any_call(9)

    def test_sample(self):
        client = Mock()
        item = {"id": 7, "stargazers_count": 1010}
        client.search.side_effect = [[item, dict(item, id=1, fork=True)], [item, dict(item, id=9)]]
        cfg = {"languages": ["Go"], "topics": {"web":"Веб"}, "new_share": 0.5}
        self.assertEqual([it["id"] for it in collect(client, cfg, date(2026,1,1), 2)], [7,9])
