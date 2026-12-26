#!/usr/bin/env python3
"""Print "true" when a newer completed regional week exists than the snapshots on disk.

Used by .github/workflows/weekly.yml. Reads GENRANK_API_KEY from the environment.
"""
from __future__ import annotations

import json
import os
import sys
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent


def main() -> None:
    key = os.environ.get("GENRANK_API_KEY")
    if not key:
        print("false")
        return
    req = urllib.request.Request(
        "https://www.genrank.com/api/v2/runs?language=ko&scope=regional&weeks=4",
        headers={"Authorization": f"Bearer {key}", "Accept": "application/json", "User-Agent": "unasked-neighborhood-weekly/1.0"},
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            runs = json.load(r).get("runs", [])
    except Exception as e:  # network hiccup: skip quietly, next week will try again
        print(f"check failed: {e}", file=sys.stderr)
        print("false")
        return
    done = sorted(x["week_start"] for x in runs if x.get("scope") == "regional" and x.get("status") == "completed")
    if not done:
        print("false")
        return
    latest = done[-1]
    have = {p.name for p in (ROOT / "data" / "snapshot").glob("*") if p.is_dir()}
    print(f"latest={latest} have={sorted(have)}", file=sys.stderr)
    print("true" if latest not in have else "false")


if __name__ == "__main__":
    main()
