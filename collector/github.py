"""Public data only. Credentials are sent exclusively to the GitHub API."""
from __future__ import annotations

import json
import math
import os
import time
from datetime import date, timedelta
from email.utils import parsedate_to_datetime
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, Request, build_opener


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


class Incomplete(RuntimeError):
    pass


class GitHub:
    def __init__(self):
        self.token = os.environ.get("GH_SEARCH_TOKEN") or os.environ.get("GITHUB_TOKEN")
        self.interval = 2.1 if self.token else 6.2
        self.next_request = {}
        self.opener = build_opener(NoRedirect)
        self.requests = 0

    def get(self, path, params=None, *, raw=False):
        resource = "search" if path == "/search/repositories" else "core"
        url = "https://api.github.com" + path
        if params:
            url += "?" + urlencode(params)
        headers = {"Accept": "application/vnd.github.raw+json" if raw else "application/vnd.github+json",
                   "User-Agent": "RepoRadar-collector", "X-GitHub-Api-Version": "2022-11-28"}
        if self.token:
            headers["Authorization"] = "Bearer " + self.token
        incomplete = 0
        for attempt in range(6):
            wait = self.next_request.get(resource, 0) - time.monotonic()
            if wait > 0:
                time.sleep(wait)
            self.next_request[resource] = time.monotonic() + (self.interval if resource == "search" else .25)
            self.requests += 1
            try:
                with self.opener.open(Request(url, headers=headers), timeout=35) as res:
                    if res.headers.get("X-RateLimit-Remaining") == "0":
                        self.next_request[resource] = time.monotonic() + cooldown(res.headers, attempt)
                    if raw:
                        return res.read(14000).decode("utf-8", "replace")[:3000]
                    data = json.load(res)
                if resource != "search" or not data.get("incomplete_results"):
                    return data
                incomplete += 1
                if incomplete >= 3 or attempt == 5:
                    raise Incomplete("GitHub вернул неполные данные")
                delay = 2 ** attempt
            except HTTPError as exc:
                if exc.code not in (403, 429, 500, 502, 503, 504):
                    raise
                delay = cooldown(exc.headers, attempt) if exc.code in (403, 429) else 2 ** attempt
            except (TimeoutError, URLError, ConnectionError, json.JSONDecodeError):
                delay = 2 ** attempt
            if attempt < 5:
                print(f"Повтор запроса через {math.ceil(delay)} с", flush=True)
                time.sleep(delay)
        raise RuntimeError(f"GitHub {resource} недоступен после повторов")

    def search(self, scope, start, end, lower, limit=None, upper=None):
        """Exhaustive ranges split by creation date, then stars for a single day.
        A small top-N sample only needs the first N hits, even for large ranges.
        """
        stars = f"{lower}..{upper}" if upper is not None else f">={lower}"
        q = f"{scope} is:public archived:false fork:false stars:{stars} created:{start}..{end}".strip()
        page_size = min(100, limit or 100)

        def fetch(page):
            return self.get("/search/repositories", {"q": q, "sort": "stars", "order": "desc",
                                                     "per_page": page_size, "page": page})

        try:
            first = fetch(1)
            total = first["total_count"]
            count = min(limit, total) if limit else total
            if count <= 1000:
                items = list(first["items"])
                for p in range(2, math.ceil(count / page_size) + 1):
                    items.extend(fetch(p)["items"])
                return items[:count]
        except Incomplete:
            first = None
        if start < end:
            mid = start + timedelta(days=(end - start).days // 2)
            a = self.search(scope, start, mid, lower, limit, upper)
            b = self.search(scope, mid + timedelta(days=1), end, lower, limit, upper)
        else:
            top = upper if upper is not None else (first["items"][0]["stargazers_count"]
                                                   if first and first["items"] else 100_000_000)
            if lower >= top:
                raise Incomplete(f"Слишком плотная выборка за {start}. Уточните топик или язык.")
            mid = (lower + top) // 2
            a = self.search(scope, start, end, lower, limit, mid)
            b = self.search(scope, start, end, mid + 1, limit, top)
        return sorted(a + b, key=lambda x: -x["stargazers_count"])[:limit]


def cooldown(headers, attempt):
    retry = headers.get("Retry-After")
    if retry:
        try:
            return max(float(retry), 1)
        except ValueError:
            return max(1, parsedate_to_datetime(retry).timestamp() - time.time() + 1)
    if headers.get("X-RateLimit-Remaining") == "0" and headers.get("X-RateLimit-Reset"):
        return max(1, int(headers["X-RateLimit-Reset"]) - time.time() + 2)
    return 60 * 2 ** min(attempt, 3)


def eligible(item):
    return not any(item.get(k) for k in ("fork", "archived", "private", "disabled")) and (
        item.get("visibility", "public") == "public")


def collect(api, cfg, day: date, limit):
    from itertools import zip_longest
    seen = {}
    groups = [
        (["language:" + s for s in cfg["languages"]], day - timedelta(days=29), 20,
         round(limit * cfg["new_share"]) if limit else None),
        (["topic:" + s for s in cfg["topics"]], date(2007, 1, 1), 1000, limit),
    ]
    for scopes, start, minimum, target in groups:
        if target is not None and len(seen) >= target:
            continue
        take = max(25, math.ceil(2 * (target - len(seen)) / len(scopes))) if target else None
        pools = []
        for scope in scopes:
            print(f"{scope} …", flush=True)
            pools.append(api.search(scope, start, day, minimum, take))
        for row in zip_longest(*pools):
            for item in row:
                if item and eligible(item) and item["stargazers_count"] >= minimum:
                    seen[item["id"]] = item
                    if target and len(seen) == target:
                        break
            if target and len(seen) >= target:
                break
    if not seen:
        raise RuntimeError("Выборка пуста. Предыдущий каталог сохранён.")
    return list(seen.values())
