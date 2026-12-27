#!/usr/bin/env python3
"""Fetch GenRank.com API v2 data needed by 「묻지 않은 동네」.

Reads the API key from the GENRANK_API_KEY environment variable (never stored).
Caches raw JSON responses with their ETag under data/raw/ so a re-run uses
If-None-Match and gets 304 when nothing changed.

Usage:
  python3 scripts/fetch.py            # fetch core endpoints
  python3 scripts/fetch.py sample     # also fetch a few sample gap-detail questions
"""
from __future__ import annotations

import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
RAW.mkdir(parents=True, exist_ok=True)
ERROR_FILE = ROOT / "data" / "snapshot" / "fetch_error.json"
BASE = "https://www.genrank.com/api/v2"


def write_fetch_error(endpoint: str, message: str) -> None:
    """Record the last failed fetch so the built site can tell users (docs/status.json)."""
    ERROR_FILE.parent.mkdir(parents=True, exist_ok=True)
    ERROR_FILE.write_text(json.dumps({
        "at": time.strftime("%Y-%m-%dT%H:%M:%S%z"),
        "endpoint": endpoint,
        "error": message[:300],
    }, ensure_ascii=False, indent=1), encoding="utf-8")


def clear_fetch_error() -> None:
    if ERROR_FILE.exists():
        ERROR_FILE.unlink()


def load_state() -> dict:
    p = RAW / "_etags.json"
    if p.exists():
        return json.loads(p.read_text(encoding="utf-8"))
    return {}


def save_state(state: dict) -> None:
    (RAW / "_etags.json").write_text(json.dumps(state, ensure_ascii=False, indent=1), encoding="utf-8")


def get(name: str, path: str, params: dict | None = None, state: dict | None = None):
    """GET one endpoint, caching body under data/raw/<name>.json."""
    key = os.environ.get("GENRANK_API_KEY")
    if not key:
        raise SystemExit("GENRANK_API_KEY is not set in the environment")
    q = dict(params or {})
    q.setdefault("language", "ko")
    url = f"{BASE}{path}?{urllib.parse.urlencode(q)}"
    headers = {"Authorization": f"Bearer {key}", "Accept": "application/json", "User-Agent": "unasked-neighborhood-build/1.0"}
    etag = (state or {}).get(name, {}).get("etag")
    if etag:
        headers["If-None-Match"] = etag
    req = urllib.request.Request(url, headers=headers)
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                body = r.read()
                hdrs = dict(r.headers)
                (RAW / f"{name}.json").write_bytes(body)
                meta = {"url_path": path, "params": q, "etag": hdrs.get("ETag"), "fetched_at": time.strftime("%Y-%m-%dT%H:%M:%S%z"), "status": r.status}
                if state is not None:
                    state[name] = meta
                return json.loads(body)
        except urllib.error.HTTPError as e:
            if e.code == 304:
                print(f"[304] {name}: not modified")
                return json.loads((RAW / f"{name}.json").read_text(encoding="utf-8"))
            if e.code == 429 or e.code == 503:
                ra = int(e.headers.get("Retry-After") or 10)
                print(f"[{e.code}] {name}: waiting {ra}s")
                time.sleep(ra + 1)
                continue
            detail = e.read().decode("utf-8", "replace")[:500]
            raise SystemExit(f"HTTP {e.code} for {name}: {detail}")
        except urllib.error.URLError as e:
            print(f"[net] {name}: {e}; retry")
            time.sleep(5)
    raise SystemExit(f"failed to fetch {name}")


def main() -> None:
    state = load_state()
    calls = [
        ("runs_regional", "/runs", {"scope": "regional", "weeks": 12}),
        ("regions", "/regions", {}),
        ("categories", "/categories", {"limit": 1000}),
        ("methodology", "/methodology", {}),
        ("models_regional", "/models", {"scope": "regional"}),
        ("models_national", "/models", {"scope": "national"}),
    ]
    current = "runs_regional"
    try:
        for name, path, params in calls:
            current = name
            data = get(name, path, params, state)
            save_state(state)
            n = len(data.get("regions", data.get("categories", data.get("runs", [])))) if isinstance(data, dict) else 0
            print(f"[ok] {name}: {n} rows, week? {data.get('week_start', '')}")
            time.sleep(2.2)
    except SystemExit as e:
        write_fetch_error(current, str(e))
        raise
    clear_fetch_error()

    # 대표 대진(data/featured.json)의 (업종·동네) 쌍 질문 원문 — 실제 질문 문장과 발행 기준을 확인한다.
    featured_path = ROOT / "data" / "featured.json"
    if featured_path.exists():
        regions = json.loads((RAW / "regions.json").read_text(encoding="utf-8"))["regions"]
        leaves_by_slug = {r["slug"]: {lf["key"] for lf in r["leaves"]} for r in regions}
        seen_pairs = set()
        for mu in json.loads(featured_path.read_text(encoding="utf-8")).get("matchups", []):
            for slug in (mu["a"], mu["b"]):
                key = mu["key"]
                if (key, slug) in seen_pairs or key not in leaves_by_slug.get(slug, set()):
                    continue
                seen_pairs.add((key, slug))
                name = f"q_{key}__{slug}"
                try:
                    data = get(name, f"/categories/{key}/questions", {"region_id": slug}, state)
                    save_state(state)
                    qs = data.get("questions") or []
                    print(f"[ok] {name}: {len(qs)} questions" + (f" — {qs[0].get('text', '')}" if qs else ""))
                except SystemExit as e:
                    write_fetch_error(name, str(e))
                    print(f"[warn] {name}: {e}")
                time.sleep(2.2)
        clear_fetch_error()

    if len(sys.argv) > 1 and sys.argv[1] == "sample":
        # a handful of (leaf, region) pairs to learn the gate / question shape
        regions = json.loads((RAW / "regions.json").read_text(encoding="utf-8"))["regions"]
        by_slug = {r["slug"]: r for r in regions}
        samples = []
        for slug in ["seoul-seongbuk", "seoul-gangnam", "busan-haeundae"]:
            r = by_slug.get(slug)
            if not r:
                continue
            for lf in r["leaves"][:1] + r["leaves"][-1:]:
                samples.append((lf["key"], slug))
        # also one published=true sample and one published=false sample
        for r in regions:
            for lf in r["leaves"]:
                if lf.get("published") and not any(s[0] == lf["key"] for s in samples):
                    samples.append((lf["key"], r["slug"]))
                    break
            if len(samples) >= 7:
                break
        for leaf, slug in samples[:8]:
            name = f"q_{leaf}__{slug}"
            if (RAW / f"{name}.json").exists() and "--force" not in sys.argv:
                print(f"[skip] {name} cached")
                continue
            data = get(name, f"/categories/{leaf}/questions", {"region_id": slug}, state)
            save_state(state)
            print(f"[ok] {name}: {data.get('total')} questions")
            time.sleep(2.2)
            clear_fetch_error()


if __name__ == "__main__":
    main()
