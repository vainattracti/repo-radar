from datetime import date, timedelta
from pathlib import Path
import tempfile
import json
import unittest

from collector.storage import connect, ingest, snapshot, export


def example(stars):
    return {"id":22,"owner":{},"full_name":"sample/app","topics":["web"],"stargazers_count":stars,
            "created_at":"2020-03-01T10:00:00Z","forks_count":2,"description":"Описание проекта"}


class Growth(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(dir=Path.cwd())
        self.addCleanup(tmp.cleanup)
        self.file = Path(tmp.name)/"repos.json"
        self.db = connect(Path(tmp.name)/"test.sqlite3")
        self.addCleanup(self.db.close)
        self.today = date(2026, 8, 24)

    def update(self, days, stars):
        day = self.today - timedelta(days=days)
        with self.db:
            ingest(self.db, [example(stars)], day)
            snapshot(self.db,day)

    def read(self):
        export(self.db,self.file,{"topics":{"web":"Веб"}})
        return json.loads(self.file.read_text(encoding="utf-8"))["repos"][0]

    def test_exact_and_repeated(self):
        for days,stars in [(30,9),(7,55),(0,56),(0,52)]:
            self.update(days, stars)
        item = self.read()
        self.assertEqual(item["growth_7d"],-3)
        self.assertEqual(item["growth_30d"],43)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM star_snapshots").fetchone()[0],3)

    def test_missing_is_not_zero(self):
        self.update(8,33)
        self.update(0,40)
        item=self.read()
        self.assertIsNone(item["growth_7d"])
        self.assertIsNone(item["growth_30d"])
        self.assertEqual(item["what"],"Описание проекта")
        self.assertFalse(item["ai"])

    def test_expiration(self):
        self.update(91,100)
        self.update(0,200)
        self.assertEqual(self.db.execute("SELECT COUNT(*) FROM star_snapshots").fetchone()[0],1)
