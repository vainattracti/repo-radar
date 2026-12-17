import argparse
from datetime import datetime, UTC
from pathlib import Path

import yaml

from .github import GitHub, collect
from .storage import connect, export, ingest, snapshot
from .summaries import refresh


def main():
    parser = argparse.ArgumentParser(description="Собрать публичные проекты GitHub")
    parser.add_argument("--db", type=Path, default=Path("data/catalog.sqlite3"))
    parser.add_argument("--output", type=Path, default=Path("public/repos.json"))
    parser.add_argument("--config", type=Path, default=Path("config.yaml"))
    modes = parser.add_mutually_exclusive_group()
    modes.add_argument("--limit", type=int, help="Сколько проектов взять в выборку")
    modes.add_argument("--all", action="store_true", help="Обойти все совпадения, включая окна created")
    modes.add_argument("--export-only", action="store_true", help="Без сети, из готовой БД")
    args = parser.parse_args()
    cfg = yaml.safe_load(args.config.read_text(encoding="utf-8"))
    limit = None if args.all else (cfg["sample_size"] if args.limit is None else args.limit)
    if limit is not None and limit < 1:
        parser.error("--limit должен быть положительным")
    if not cfg["topics"] or not cfg["languages"] or not 0 <= cfg["new_share"] <= 1:
        parser.error("Проверьте config.yaml")
    day = datetime.now(UTC).date()
    db = connect(args.db)
    try:
        if not args.export_only:
            api = GitHub()
            items = collect(api, cfg, day, limit)
            with db:
                db.execute("UPDATE repos SET seen_at='' WHERE seen_at=?", (day.isoformat(),))
                ingest(db, items, day)
                snapshot(db, day)
                refresh(db, api, cfg, day)
            print(f"Запросов к GitHub: {api.requests}")
        count = export(db, args.output, cfg)
        print(f"Экспортировано {count} проектов в {args.output}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
