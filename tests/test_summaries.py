from datetime import date
import io
import json
import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch, Mock

from collector.storage import connect, ingest
from collector.summaries import generate, refresh, validate

TEXT = {"what": "Редактор схем.", "why": "Нарисовать план проекта.", "category": "Дизайн"}


class Explanations(unittest.TestCase):
    def setUp(self):
        tmp = tempfile.TemporaryDirectory(dir=Path.cwd())
        self.addCleanup(tmp.cleanup)
        self.db = connect(Path(tmp.name)/"test.sqlite3")
        self.addCleanup(self.db.close)
        self.day = date(2026,1,1)
        self.item = {"id":5, "owner":{}, "full_name":"sample/app","topics":["design"],
                     "stargazers_count":1000, "created_at":"2020-03-01T10:00:00Z",
                     "forks_count":2,"description":"Diagram editor"}
        self.api = Mock()
        self.api.get.return_value="ж" * 4120
        self.cfg={"topics":{"design":"Дизайн"}}
        ingest(self.db, [self.item], self.day)

    def update(self):
        refresh(self.db, self.api, self.cfg, self.day)

    @patch.dict(os.environ, {"LLM_API_KEY":""})
    @patch("collector.summaries.generate")
    def test_no_key(self, generate_mock):
        self.update()
        self.api.get.assert_not_called()
        generate_mock.assert_not_called()

    @patch.dict(os.environ, {"LLM_API_KEY":"test", "LLM_MAX_PER_RUN":"10"})
    @patch("collector.summaries.generate", return_value=TEXT)
    def test_cache(self, generate_mock):
        self.update()
        self.update()
        generate_mock.assert_called_once()
        self.assertEqual(len(generate_mock.call_args.args[2]["readme"]),3000)
        self.api.get.return_value = "Новая версия"
        self.update()
        self.assertEqual(generate_mock.call_count,2)
        ingest(self.db,[dict(self.item,description="Changed")], self.day)
        with patch.dict(os.environ, {"LLM_API_KEY":""}):
            self.update()
        self.assertIsNone(self.db.execute("SELECT what FROM summaries").fetchone())

    def test_reject_invalid(self):
        for bad in [dict(TEXT,why="No Russian"),dict(TEXT,what="Один. Два. Три."),
                    dict(TEXT,x=1),dict(TEXT,why="Я"*200),dict(TEXT,what="<div>Текст</div>")]:
            with self.assertRaises(ValueError):
                validate(bad,["Дизайн"])

    @patch("collector.summaries.build_opener")
    def test_contract(self, opener):
        fake = {"choices":[{"message":{"content": json.dumps(TEXT)}}]}
        opener.return_value.open.return_value = io.BytesIO(json.dumps(fake).encode())
        self.assertEqual(generate("test","example",{},["Дизайн"]), TEXT)
        req = opener.return_value.open.call_args.args[0]
        body = json.loads(req.data)
        self.assertTrue(body["response_format"]["json_schema"]["strict"])
        self.assertFalse(body["store"])
        self.assertNotIn("Authorization",body)
