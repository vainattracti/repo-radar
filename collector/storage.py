from __future__ import annotations

import json
import re
import sqlite3
from datetime import date, timedelta
from pathlib import Path
from urllib.parse import urlsplit

from .github import eligible

SCHEMA = """
PRAGMA foreign_keys=ON;
PRAGMA secure_delete=ON;
CREATE TABLE IF NOT EXISTS repos (
  id INTEGER PRIMARY KEY, full_name TEXT NOT NULL, description TEXT NOT NULL,
  language TEXT, topics TEXT NOT NULL, license TEXT, stars INTEGER NOT NULL,
  forks INTEGER NOT NULL, created_at TEXT NOT NULL, pushed_at TEXT,
  archived INTEGER NOT NULL, fork INTEGER NOT NULL, homepage TEXT, avatar_url TEXT,
  seen_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS star_snapshots (
  repo_id INTEGER NOT NULL REFERENCES repos(id) ON DELETE CASCADE,
  date TEXT NOT NULL, stars INTEGER NOT NULL, PRIMARY KEY(repo_id,date)
);
CREATE TABLE IF NOT EXISTS summaries (
  repo_id INTEGER PRIMARY KEY REFERENCES repos(id) ON DELETE CASCADE,
  what TEXT NOT NULL, why TEXT NOT NULL, category TEXT NOT NULL,
  source_hash TEXT NOT NULL, generated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS repos_seen ON repos(seen_at);
"""

SENSITIVE = re.compile(r"(?i)(?:[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:github_pat_|gh[pousr]_|sk-)[a-z0-9_-]{18,}|https?://\S+:[^/\s]+@\S+|(?:api[_-]?key|token|password)=[^ &\s]+)")


def clean(text):
    return SENSITIVE.sub("[скрыто]", " ".join((text or "").split()))


def homepage(value):
    try:
        parts = urlsplit(value or "")
        if parts.scheme in ("https", "http") and parts.hostname and not parts.username:
            return f"{parts.scheme}://{parts.hostname}{parts.path}"
    except ValueError:
        pass
    return None


def connect(path):
    path.parent.mkdir(parents=True, exist_ok=True)
    db = sqlite3.connect(path)
    db.row_factory = sqlite3.Row
    db.executescript(SCHEMA)
    return db


def ingest(db, items, day):
    saved = 0
    for item in items:
        if not eligible(item):
            db.execute("DELETE FROM repos WHERE id=?", (item["id"],))
            continue
        name = item["full_name"]
        if not re.fullmatch(r"[a-zA-Z0-9-]+/[\w.-]+", name):
            continue
        avatar = item["owner"].get("avatar_url", "")
        if not re.fullmatch(r"https://avatars\.githubusercontent\.com/u/\d+(?:\?v=\d+)?", avatar):
            avatar = ""
        license_id = (item.get("license") or {}).get("spdx_id")
        if license_id in ("NOASSERTION", "NONE"):
            license_id = None
        row = dict(id=item["id"], full_name=name, description=clean(item.get("description")),
                   language=item.get("language"), topics=json.dumps(item.get("topics") or []),
                   license=license_id, stars=item["stargazers_count"], forks=item["forks_count"],
                   created_at=item["created_at"], pushed_at=item.get("pushed_at"), archived=0,
                   fork=0, homepage=homepage(item.get("homepage")), avatar_url=avatar,
                   seen_at=day.isoformat())
        fields = ",".join(row)
        values = ",".join(":" + field for field in row)
        update = ",".join(f"{key}=excluded.{key}" for key in row if key != "id")
        db.execute(f"INSERT INTO repos ({fields}) VALUES({values}) ON CONFLICT(id) DO UPDATE SET {update}", row)
        saved += 1
    if not saved:
        raise ValueError("Нет публичных проектов для экспорта")
    return saved


def export(db, path: Path, cfg):
    latest = db.execute("SELECT max(seen_at) FROM repos").fetchone()[0]
    if not latest:
        raise ValueError("Пустая база. Сначала запустите сбор.")
    rows = db.execute("""SELECT r.*, s.what, s.why, s.category, s.source_hash,
        now.stars - week.stars AS growth_7d, now.stars - month.stars AS growth_30d
        FROM repos r LEFT JOIN summaries s ON s.repo_id=r.id
        LEFT JOIN star_snapshots now ON now.repo_id=r.id AND now.date=r.seen_at
        LEFT JOIN star_snapshots week ON week.repo_id=r.id AND week.date=date(r.seen_at,'-7 days')
        LEFT JOIN star_snapshots month ON month.repo_id=r.id AND month.date=date(r.seen_at,'-30 days')
        WHERE r.archived=0 AND r.fork=0 AND r.seen_at=? ORDER BY r.stars DESC, r.id""", (latest,))
    result = []
    for row in rows:
        rec = dict(row)
        topics = json.loads(rec["topics"])
        category = next((v for k, v in cfg["topics"].items() if k in topics), "Другое")
        rec.update(topics=topics, archived=bool(rec["archived"]), fork=bool(rec["fork"]),
                   category=rec["category"] or category, ai=bool(rec.pop("source_hash")),
                   what=rec["what"] or rec["description"] or "Автор пока не добавил описание.",
                   why=rec["why"] or "")
        for key in ("seen_at", "homepage"):
            rec.pop(key)
        result.append(rec)
    payload = {"as_of": latest, "repos": result}
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(payload, ensure_ascii=False, separators=(",", ":"), allow_nan=False),
                   encoding="utf-8")
    tmp.replace(path)
    return len(result)


def snapshot(db, day: date):
    """Last successful observation of the UTC day wins, with no interpolation."""
    db.execute("""INSERT INTO star_snapshots(repo_id, date, stars)
        SELECT id, seen_at, stars FROM repos WHERE seen_at=? AND archived=0 AND fork=0
        ON CONFLICT(repo_id,date) DO UPDATE SET stars=excluded.stars""", (day.isoformat(),))
    db.execute("DELETE FROM star_snapshots WHERE date < ?", ((day-timedelta(days=90)).isoformat(),))
    db.execute("DELETE FROM repos WHERE seen_at < ? AND NOT EXISTS "
               "(SELECT 1 FROM star_snapshots WHERE repo_id=repos.id)",
               ((day-timedelta(days=90)).isoformat(),))
