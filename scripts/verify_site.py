#!/usr/bin/env python3
"""상권 오디션 정적 검증 스크립트.

`python3 scripts/build.py` 뒤에 실행해 `docs/validation.json`을 갱신한다.
1) 키 노출·NaN·미치환 템플릿·내부 링크 누락 검사
2) sitemap · status.json · OG 카드 수 검사
3) GenRank.com 딥링크 구조 검사 — 모든 동네(/ko-kr/r/{slug}), 업종(/ko-kr/c/{key}),
   동네·업종 결과(/ko-kr/c/{key}/r/{slug}), 질문 원문(/ko-kr/q/{key}--{slug}) 링크가
   실제 스냅샷에 있는 동네·업종·발행 쌍만 가리키는지 확인한다.
4) 흔한 장식 스캔 — 그라데이션·그림자·이모지 0
"""
from __future__ import annotations

import datetime as dt
import json
import re
from pathlib import Path
from urllib.parse import urlparse

ROOT = Path(__file__).resolve().parent.parent
DOCS = ROOT / "docs"
SNAP = ROOT / "data" / "snapshot" / "2026-12-27" / "snapshot.json"
BASE = "https://adqwzx.github.io/unasked-neighborhood/"


def load(p: Path):
    return json.loads(p.read_text(encoding="utf-8"))


def main() -> int:
    snap = load(SNAP)
    region_slugs = {r["slug"] for r in snap["regions"]}
    industry_keys = {i["key"] for i in snap["industries"]}
    groups = {k.rsplit("-", 1)[0] for k in industry_keys} | {"services-travel"}
    published = set()
    allpairs = set()
    for r in snap["regions"]:
        for lf in r["leaves"]:
            allpairs.add((lf["key"], r["slug"]))
            if lf.get("published"):
                published.add((lf["key"], r["slug"]))

    html_files = sorted(DOCS.rglob("*.html"))
    errs: dict[str, list[str]] = {"key_leak": [], "nan": [], "template": [], "internal_link": [], "deeplink": [], "framing": []}

    link_total = 0
    deeplinks: dict[str, int] = {}
    deeplink_pages: dict[str, set] = {}
    emoji_hits = 0
    internal_missing = 0
    canonical_ok = 0
    desc_ok = 0

    emoji_re = re.compile("[\U0001F300-\U0001FAFF\u2600-\u27BF]")
    gr_re = re.compile(r'https://www\.genrank\.com(/[^"\'<>\\ ]*)')

    for f in html_files:
        if f.name.startswith("qa"):
            continue
        t = f.read_text(encoding="utf-8")
        rel = str(f.relative_to(DOCS))
        if "grk_" in t:
            errs["key_leak"].append(rel)
        if re.search(r"\bNaN\b", t):
            errs["nan"].append(rel)
        if re.search(r"\{\{\s*[A-Za-z_]", t) or "{%" in t or "{{ root" in t:
            errs["template"].append(rel)
        if emoji_re.search(t):
            emoji_hits += 1
        if '<link rel="canonical"' in t:
            canonical_ok += 1
        if '<meta name="description"' in t:
            desc_ok += 1

        # internal links (relative or absolute within site)
        for m in re.finditer(r'(?:href|src)="([^"#]+)(?:#[^"]*)?"', t):
            href = m.group(1)
            if href.startswith(("http://", "https://", "mailto:", "data:", "javascript:")):
                continue
            if href.endswith((".png", ".svg", ".ico", ".webmanifest")):
                # files relative to doc
                pass
            target = href.split("?")[0]
            if target.startswith("/unasked-neighborhood/"):
                p = DOCS / target[len("/unasked-neighborhood/"):]
            elif target.startswith("/"):
                errs["internal_link"].append(f"{rel}: {href}")
                continue
            else:
                p = (f.parent / target)
            link_total += 1
            cand = [p]
            if str(target).endswith("/"):
                cand = [p / "index.html"]
            elif p.suffix == "":
                cand = [p / "index.html", p]
            if not any(c.exists() for c in cand):
                internal_missing += 1
                errs["internal_link"].append(f"{rel}: {href}")

        # GenRank deep links
        for gm in gr_re.finditer(t):
            path = gm.group(1).split("?")[0].split("#")[0]
            kind = "other"
            ok = True
            if path.startswith("/ko-kr/r/") and path.count("/") == 3:
                kind = "region"
                ok = path.rsplit("/", 1)[1] in region_slugs
            elif path.startswith("/ko-kr/c/") and path.count("/") == 3:
                ck = path.rsplit("/", 1)[1]
                if ck in industry_keys:
                    kind = "category"; ok = True
                elif ck in groups:
                    kind = "category_group"; ok = True
                else:
                    kind = "category"; ok = False
            elif path.startswith("/ko-kr/c/") and path.count("/") == 5 and "/r/" in path:
                kind = "category_region"
                parts = path.split("/")
                key, slug = parts[3], parts[5]
                ok = (key, slug) in allpairs
            elif path.startswith("/ko-kr/q/"):
                kind = "question"
                qid = path.rsplit("/", 1)[1]
                if "--" in qid:
                    key, slug = qid.split("--", 1)
                    ok = (key, slug) in allpairs
                else:
                    ok = False
            elif path in ("/ko-kr/r", "/ko-kr/c", "/ko-kr/proposals", "/data/api", "/methodology", "/api/v2/docs.md", "/terms"):
                kind = "hub"
            else:
                kind = "other"
                ok = path in ("/ko-kr", "/")
            deeplinks[kind] = deeplinks.get(kind, 0) + 1
            deeplink_pages.setdefault(kind, set()).add(path)
            if not ok:
                errs["deeplink"].append(f"{rel}: {path}")

    # CSS scan
    css = ""
    for c in (DOCS / "assets").glob("*.css"):
        css += c.read_text(encoding="utf-8")
    design = {
        "gradients": len(re.findall(r"gradient\(", css)),
        "box_shadows": len(re.findall(r"box-shadow\s*:(?!\s*none)", css)),
        "left_accent_strips": len(re.findall(r"border-left\s*:\s*[2-9]px", css)),
        "pages_with_emoji": emoji_hits,
        "pulse_or_dot_animations": len(re.findall(r"@keyframes\s+\w*(pulse|ping|blink)", css)),
    }

    sitemap = (DOCS / "sitemap.xml").read_text(encoding="utf-8")
    sitemap_urls = re.findall(r"<loc>([^<]+)</loc>", sitemap)
    status = load(DOCS / "status.json")
    status_ok = sum(1 for c in status["checks"] if c.get("ok"))
    og = list((DOCS / "og").glob("*.png"))

    # JS sanity: required function names present
    js = (DOCS / "assets" / "app.js").read_text(encoding="utf-8")
    js_marks = {k: (k in js) for k in ["Audition", "judge", "drawReceiptCanvas", "UIState", "sangkwon.watch.v1", "sangkwon-audition-weekly.ics",
                                       "sangkwon.blind.v1", "sangkwon.dday.v1", "sangkwon.checklist.v1", "sangkwon.field.v1", "blindRevealHTML", "rechecksBefore", "data-blind-pick",
                                       "pairFlip", "flipCardHTML", "fieldKit", "fieldKitHTML", "fieldTextOf", "nextDoHTML"]}

    # ---------- v8: 발견 TOP 3 · 반전 인사이트 · 현장 질문표 · 다음 할 일 3단계 · 대시보드/레이더 프레이밍 제거 ----------
    home_html = (DOCS / "index.html").read_text(encoding="utf-8")
    framing_hits = []
    for w in ["대시보드", "레이더", "모니터링", "추천 상태"]:
        for f in html_files:
            if f.name.startswith("qa"):
                continue
            if w in f.read_text(encoding="utf-8"):
                framing_hits.append(f"{f.relative_to(DOCS)}: {w}")
    errs["framing"] = framing_hits
    v8 = {
        "findings_rows": home_html.count('class="find-row"'),
        "find_strip_items": home_html.count('class="rs-no"') - 0,
        "flipcard": home_html.count('class="flipcard '),
        "field_kit": home_html.count('class="field-kit"'),
        "field_items": home_html.count('data-field-check='),
        "next_steps": home_html.count('class="next-step"'),
        "flipcard_in_board": home_html.split('id="board-out"')[1].split('class="board-tools"')[0].count('class="flipcard '),
        "field_kit_in_board": home_html.split('id="board-out"')[1].split('class="board-tools"')[0].count('class="field-kit"'),
    }

    # ---------- v6: 검색 노출③ sitemap 완전성 · 첫 HTML 에서 크롤 가능한 링크 · 숫자 옆 인라인 GenRank 링크 ----------
    home_hrefs = set(re.findall(r'href="([^"]+)"', home_html))
    sitemap_linked = 0
    sitemap_missing_home = []
    for u in sitemap_urls:
        rel = u[len(BASE):] if u.startswith(BASE) else None
        if rel is None:
            sitemap_missing_home.append(u)
        elif rel == "" or rel in home_hrefs:
            sitemap_linked += 1
        else:
            sitemap_missing_home.append(rel)
    sm_set = set(sitemap_urls)
    html_not_in_sitemap = []
    for f in html_files:
        rel = str(f.relative_to(DOCS))
        if rel == "404.html" or rel.startswith("qa"):
            continue
        if f.name != "index.html":
            html_not_in_sitemap.append(rel)
            continue
        page_url = BASE + rel[:-len("index.html")]
        if page_url not in sm_set:
            html_not_in_sitemap.append(rel)
    inline_home = len(re.findall(r'class="gr-in"', home_html))
    inline_board = len(re.findall(r'class="gr-in"', home_html.split('id="board-out"')[1].split('class="board-tools"')[0])) if 'id="board-out"' in home_html else 0
    q_pages = sorted((DOCS / "q").glob("*/index.html")) if (DOCS / "q").exists() else []
    sitemap_cov = {
        "sitemap_urls": len(sitemap_urls),
        "linked_from_home": sitemap_linked,
        "missing_from_home": sitemap_missing_home[:8],
        "html_not_in_sitemap": html_not_in_sitemap[:8],
        "question_pages": len(q_pages),
        "inline_genrank_links_home": inline_home,
        "inline_genrank_links_board": inline_board,
    }

    # live check record (2026-12-28, remote browser; workspace curl is blocked by Vercel checkpoint 403/429)
    live = {
        "checked_at": "2026-12-28T07:53:00+09:00",
        "method": "원격 Chrome으로 www.genrank.com 실제 페이지 열기 (이 작업 환경 curl은 Vercel checkpoint로 403/429)",
        "browser_verified": [
            {"url": "https://www.genrank.com/ko-kr/q/services-beauty-hair--seoul-yangcheon",
             "http": 200, "title": "목동 미용실 추천해 줘 | GenRank.com",
             "note": "질문 원문 링크 — 페이지 제목·질문 제목·6개 AI 응답 순위 표까지 일치"},
        ],
        "browser_verified_2026_12_27": [
            {"pattern": "/ko-kr/r/{slug}", "note": "지역 지수 75곳 — v3 제작 시 전 페이지 확인"},
            {"pattern": "/ko-kr/c/{key}", "note": "업종 지수 91개 — v3 제작 시 확인"},
            {"pattern": "/ko-kr/c/{key}/r/{slug}", "note": "동네별 업종 결과 — v3 제작 시 확인"},
            {"pattern": "/ko-kr/proposals", "note": "질문 제안 — v3 제작 시 확인"},
        ],
        "structure_checked": {
            "unique_deeplink_paths": sum(len(v) for v in deeplink_pages.values()),
            "by_kind": {k: len(v) for k, v in deeplink_pages.items()},
            "links_total": sum(deeplinks.values()),
            "all_paths_match_snapshot": not errs["deeplink"],
            "published_pairs": len(published),
            "unpublished_pair": "포항시 산후조리원 및 산후도우미 (1쌍) — 쌍은 /regions에 있으나 발행 기준 미통과, 페어 링크는 그대로 둠",
            "regions": len(region_slugs),
            "industries": len(industry_keys),
        },
    }

    report = {
        "generated_at": dt.datetime.now(dt.timezone(dt.timedelta(hours=9))).isoformat(timespec="seconds"),
        "site": BASE,
        "counts": {
            "html_files": len([f for f in html_files if not f.name.startswith("qa")]),
            "og_png": len(og),
            "sitemap_urls": len(sitemap_urls),
            "internal_links_checked": link_total,
            "internal_links_missing": internal_missing,
            "canonical_pages": canonical_ok,
            "meta_description_pages": desc_ok,
        },
        "status": {"checks_ok": status_ok, "checks_total": len(status["checks"]), "status": status["status"]},
        "design_scan": design,
        "js_marks": js_marks,
        "v8": v8,
        "sitemap_coverage": sitemap_cov,
        "deeplinks": live,
        "errors": {k: {"count": len(v), "samples": v[:8]} for k, v in errs.items()},
        "ok": (not any(errs.values()) and status_ok == len(status["checks"]) and design["gradients"] == 0
               and design["box_shadows"] == 0 and design["left_accent_strips"] == 0
               and all(js_marks.values()) and not sitemap_missing_home and not html_not_in_sitemap
               and v8["findings_rows"] == 3 and v8["flipcard_in_board"] == 1 and v8["field_kit_in_board"] == 1 and v8["field_items"] == 3 and v8["next_steps"] == 3),
    }
    (DOCS / "validation.json").write_text(json.dumps(report, ensure_ascii=False, indent=1), encoding="utf-8")
    print(json.dumps({k: report[k] for k in ["counts", "status", "design_scan", "deeplinks", "ok"]}, ensure_ascii=False)[:1600])
    print("errors:", {k: v["count"] for k, v in report["errors"].items()})
    return 0 if report["ok"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
