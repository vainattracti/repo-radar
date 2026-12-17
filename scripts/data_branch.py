"""Synchronize one SQLite blob. No checkout of untrusted data and no broad git add."""
import argparse
import os
from pathlib import Path
import subprocess

from audit import audit

DB = Path("data/catalog.sqlite3")
REF = "refs/remotes/origin/data"


def git(*args, stdin=None):
    cmd = ["git"]
    if os.getenv("GH_TOKEN"):
        cmd += ["-c", "credential.helper=", "-c", "credential.helper=!gh auth git-credential"]
    return subprocess.run(cmd + list(args), input=stdin, stdout=subprocess.PIPE, check=True).stdout


def read():
    if not git("ls-remote", "--heads", "origin", "refs/heads/data").strip():
        print("No data branch yet")
        return
    git("fetch", "--no-tags", "--depth=1", "origin", f"refs/heads/data:{REF}")
    if git("ls-tree", "--name-only", REF).splitlines() != [b"catalog.sqlite3"]:
        raise SystemExit("Unexpected contents in data")
    DB.parent.mkdir(exist_ok=True)
    if DB.exists():
        raise SystemExit("Refusing to overwrite an existing local database")
    DB.write_bytes(git("show", f"{REF}:catalog.sqlite3"))
    audit(DB)


def commit():
    audit(DB)
    blob = git("hash-object", "-w", "--", str(DB)).strip()
    tree = git("mktree", stdin=b"100644 blob " + blob + b"\tcatalog.sqlite3\n").strip().decode()
    parent = git("for-each-ref", "--format=%(objectname)", REF).strip().decode()
    if parent and git("rev-parse", parent+"^{tree}").strip().decode() == tree:
        print("Database unchanged")
        return
    args = ["-p", parent] if parent else []
    oid = git("-c", "user.name=github-actions[bot]", "-c",
              "user.email=41898282+github-actions[bot]@users.noreply.github.com",
              "commit-tree", tree, *args, "-m", "Update public catalog").strip().decode()
    git("update-ref", "refs/heads/data", oid)
    print("Prepared local data branch")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["read", "prepare", "publish"])
    action = parser.parse_args().command
    if action == "read":
        read()
    else:
        commit()
        if action == "publish":
            git("push", "origin", "refs/heads/data:refs/heads/data")
