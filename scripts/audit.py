"""Stop a release on unexpected files, common secrets, private paths or bad SQLite."""
import json
from pathlib import Path
import re
import sqlite3
import sys

SECRET = re.compile(
    rb"(?i)(?:gh[pousr]_[0-9a-z]{28,}|github_pat_[\w]{28,}|sk-[a-z0-9_-]{26,}|"
    rb"(?:ASIA|AKIA)[A-Z0-9]{16}|-----BEGIN [A-Z ]*PRIVATE KEY|"
    rb"https?://[^/\s:@]+:[^/\s@]+@|[A-Z]:[\\/]+Users[\\/]+|/(?:Users|home)/[\w.-]+/|"
    rb"(?:api_key|access_token|password|secret|authorization)[\"']?\s*[:=]\s*[\"'][\w+/=-]{18,})"
)
STATIC = re.compile(r"(?:index\.html|repos\.json|radar\.svg|assets/[\w.-]+\.(?:js|css|woff2))")


def check_bytes(raw, name):
    if SECRET.search(raw):
        raise SystemExit(f"Possible credential or private path in {name}. Publication stopped.")


def audit(target):
    if target.is_symlink():
        raise SystemExit("Unexpected symlink")
    if target.is_dir():
        for path in target.rglob("*"):
            if path.is_symlink():
                raise SystemExit("Unexpected symlink")
            if path.is_file():
                if not STATIC.fullmatch(path.relative_to(target).as_posix()):
                    raise SystemExit("Unexpected file in static build")
                audit(path)
        for name in ("index.html", "repos.json"):
            if not (target / name).is_file():
                raise SystemExit(f"Missing {name}")
        return
    raw = target.read_bytes()
    check_bytes(raw, target.name)
    if target.name == "repos.json":
        items = json.loads(raw)["repos"]
        if not items or len(items) != len({r["id"] for r in items}):
            raise SystemExit("Empty or duplicate catalog")
        if any(r["fork"] or r["archived"] or {"readme", "token", "owner", "private"}.intersection(r) for r in items):
            raise SystemExit("Disallowed public record")
    if target.suffix == ".sqlite3":
        db = sqlite3.connect(target.resolve().as_uri() + "?mode=ro", uri=True)
        try:
            tables = set(r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table'"))
            if tables != {"repos", "summaries", "star_snapshots"} or db.execute("PRAGMA integrity_check").fetchone()[0] != "ok":
                raise SystemExit("Unexpected database")
            if db.execute("PRAGMA foreign_key_check").fetchone():
                raise SystemExit("Broken snapshot or summary")
        finally:
            db.close()


if __name__ == "__main__":
    for argument in sys.argv[1:]:
        audit(Path(argument))
    print("Public artifact checks passed")
