#!/usr/bin/env python3
"""Build the static site 「묻지 않은 동네」 into docs/ (GitHub Pages: main branch /docs)."""
from __future__ import annotations

import hashlib
import json
import shutil
import sys
from collections import Counter
from datetime import date, datetime, timezone, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import jinja2  # noqa: E402

import fonts  # noqa: E402
import og  # noqa: E402
import charts  # noqa: E402
from model import FIELD_ORDER, build_model, week_label_of  # noqa: E402

SITE_URL = "https://adqwzx.github.io/unasked-neighborhood"
SNAPSHOT_DATE = "2026-12-27"
OUT = ROOT / "docs"
TEMPLATES = ROOT / "templates"
SRC = ROOT / "src"
GENRANK = "https://www.genrank.com/ko-kr"
WD_KO = "월화수목금토일"


def compute_week_diff(prev_snap: dict | None, m: dict) -> dict:
    """지난주 스냅샷(디스크에 남은 실제 응답)과 이번 주 모델을 견줘 바뀐 점을 센다."""
    s = m["stats"]
    w = m["week"]
    if not prev_snap:
        return {"has_prev": False, "prev_label": None, "prev_start": None, "changes_by_region": {}}
    prev_regions = {r["slug"]: r for r in prev_snap["regions"]}
    cur_regions = {r["slug"]: r for r in m["regions"]}
    ind_name = {i["key"]: i["name"] for i in m["industries"]}
    newly_pub, newly_unpub, wm_changed = [], [], []
    for slug, cr in cur_regions.items():
        pr = prev_regions.get(slug)
        if not pr:
            continue
        pl = {lf["key"]: lf for lf in pr["leaves"]}
        ck = {lf["key"] for lf in cr["leaves"]}
        for lf in cr["leaves"]:
            p = pl.get(lf["key"])
            if p is None:
                newly_pub.append({"slug": slug, "short": cr["short"], "region": cr["name"], "key": lf["key"], "name": ind_name.get(lf["key"], lf["key"]), "kind": "new"})
                continue
            if not p["published"] and lf["published"]:
                newly_pub.append({"slug": slug, "short": cr["short"], "region": cr["name"], "key": lf["key"], "name": ind_name.get(lf["key"], lf["key"]), "kind": "published"})
            if p["published"] and not lf["published"]:
                newly_unpub.append({"slug": slug, "short": cr["short"], "region": cr["name"], "key": lf["key"], "name": ind_name.get(lf["key"], lf["key"]), "kind": "unpublished"})
            if p["weeks_measured"] != lf["weeks_measured"]:
                wm_changed.append({"slug": slug, "key": lf["key"], "before": p["weeks_measured"], "after": lf["weeks_measured"]})
        for k in pl:
            if k not in ck:
                newly_unpub.append({"slug": slug, "short": cr["short"], "region": cr["name"], "key": k, "name": ind_name.get(k, k), "kind": "removed"})
    by_ind = Counter(x["key"] for x in newly_pub)
    ind_where = {}
    for x in newly_pub:
        ind_where.setdefault(x["key"], x["region"])
    newly_by_industry = [{"key": k, "name": ind_name.get(k, k), "n": n, "where": ind_where.get(k, "")} for k, n in by_ind.most_common()]
    by_reg = Counter(x["slug"] for x in newly_pub)
    changes_by_region: dict[str, list] = {}
    for x in newly_pub:
        changes_by_region.setdefault(x["slug"], []).append([x["key"], x["name"], 1])
    for x in newly_unpub:
        changes_by_region.setdefault(x["slug"], []).append([x["key"], x["name"], -1])
    wm_counts = Counter(x["after"] for x in wm_changed)
    wm_before = Counter(x["before"] for x in wm_changed)
    return {
        "has_prev": True,
        "prev_label": prev_snap["week"]["week_label"],
        "prev_start": prev_snap["week"]["week_start"],
        "prev_published": prev_snap["stats"]["published"],
        "prev_unpublished": prev_snap["stats"]["unpublished"],
        "prev_pairs": prev_snap["stats"]["pairs"],
        "prev_published_pct": prev_snap["stats"].get("published_pct"),
        "published_delta": s["published"] - prev_snap["stats"]["published"],
        "pairs_delta": s["pairs"] - prev_snap["stats"]["pairs"],
        "newly_published_n": len(newly_pub),
        "newly_unpublished_n": len(newly_unpub),
        "newly_published": newly_pub,
        "newly_unpublished": newly_unpub,
        "newly_by_industry": newly_by_industry,
        "by_region": dict(by_reg),
        "changes_by_region": changes_by_region,
        "wm_changed_n": len(wm_changed),
        "wm_changed_to": [{"after": k, "n": v} for k, v in sorted(wm_counts.items())],
        "wm_from": wm_before.most_common(1)[0][0] if wm_changed else None,
        "regions_affected": len(by_reg),
        "max_per_region": max(by_reg.values()) if by_reg else 0,
        "min_per_region": min(by_reg.values()) if by_reg else 0,
        "top_regions": [{"slug": sl, "short": m["reg_by_slug"][sl]["short"], "n": n} for sl, n in by_reg.most_common(6)],
        "questions_delta": w.get("delta", 0),
        "prev_total": w.get("prev_total"),
        "total": w.get("questions_total"),
    }


def has_batchim(word: str) -> bool:
    ch = word.strip()[-1]
    if "가" <= ch <= "힣":
        return (ord(ch) - 0xAC00) % 28 > 0
    return False


def josa(word: str, with_b: str, without_b: str) -> str:
    return with_b if has_batchim(word) else without_b


def comma(n) -> str:
    try:
        return f"{int(n):,}"
    except Exception:
        return str(n)


def build():
    m = build_model()
    s = m["stats"]
    w = m["week"]
    pop = m["population"]
    regions = m["regions"]
    industries = m["industries"]
    reg_by_slug = m["reg_by_slug"]
    ind_by_key = m["ind_by_key"]

    fields = m["fields"]
    provinces = m["provinces"]
    kst = timezone(timedelta(hours=9))
    now_kst = datetime.now(kst)
    snapshot_date = now_kst.strftime("%Y-%m-%d")

    # ---------- 지난 주 스냅샷과 비교 + 다음 갱신 + 데이터 점검 ----------
    snap_root = ROOT / "data" / "snapshot"
    prev_snap = None
    for p in sorted(snap_root.glob("*"), key=lambda x: x.name):
        if p.is_dir() and p.name < w["start"] and (p / "snapshot.json").exists():
            prev_snap = json.loads((p / "snapshot.json").read_text(encoding="utf-8"))
    week_diff = compute_week_diff(prev_snap, m)
    next_week_start = date.fromisoformat(w["start"]) + timedelta(days=7)
    next_update_date = next_week_start + timedelta(days=1)
    next_update = {
        "week_start": next_week_start.isoformat(),
        "date": next_update_date.isoformat(),
        "label": f"{next_update_date.isoformat()} ({WD_KO[next_update_date.weekday()]}) 06:00 KST",
        "short": f"{next_update_date.month}월 {next_update_date.day}일({WD_KO[next_update_date.weekday()]}) 06:00 KST",
        "iso": f"{next_update_date.isoformat()}T06:00:00+09:00",
    }

    fetch_error_path = snap_root / "fetch_error.json"
    fetch_error = None
    if fetch_error_path.exists():
        try:
            fetch_error = json.loads(fetch_error_path.read_text(encoding="utf-8"))
        except Exception:
            fetch_error = {"error": "읽을 수 없는 오류 기록"}

    checks = []

    def add_check(cid, ok, label, detail):
        checks.append({"id": cid, "ok": bool(ok), "label": label, "detail": detail})

    regions_with_questions = sum(1 for r in regions if r["count"] > 0)
    add_check("regions", s["regions"] == 75 and regions_with_questions == 75, "동네 75곳 · 모두 질문 1개 이상", f"{s['regions']}곳 중 {regions_with_questions}곳에 질문 쌍 있음")
    add_check("industries", s["industries"] == 91, "업종 91개", f"{s['industries']}개 업종")
    add_check("pairs", s["pairs"] == s["published"] + s["unpublished"] and s["pairs"] > 0, "(동네·업종) 쌍 합계가 안 맞지 않음", f"{comma(s['pairs'])}쌍 = 발행 {comma(s['published'])} + 미통과 {s['unpublished']}")
    pop_rows_ok = pop["applied"] == s["regions"] and all(r.get("population", 0) > 0 and r.get("center") for r in regions)
    add_check("population", pop_rows_ok and pop["national_pop"] > 0, "인구 데이터 75곳 결합 · 좌표 75곳", f"행정안전부 주민등록 인구통계({pop['source']['as_of_label']}) {pop['applied']}곳 · 전국 {comma(pop['national_pop'])}명 · 기준선 {pop['national_density']}개/10만 명")
    add_check("runs", bool(w.get("completed_at")) and w.get("questions_total", 0) > 0, "이번 주 측정 완료", f"{w['label']} · /runs 문항 {comma(w['questions_total'])}개 · completed")
    add_check("prev_snapshot", week_diff["has_prev"], "직전 주 스냅샷과 비교", f"{week_diff.get('prev_label')} → {w['label']}" if week_diff["has_prev"] else "직전 스냅샷이 없어 비교할 수 없음")
    add_check("fetch_error", fetch_error is None, "마지막 API 수집 오류 없음", "오류 기록 없음" if fetch_error is None else f"{fetch_error.get('at', '')} · {fetch_error.get('error', '')}")
    checks_ok = sum(1 for c in checks if c["ok"])
    messages = []
    if fetch_error:
        messages.append("마지막 API 수집 실패: " + str(fetch_error.get("error", ""))[:140])
    for c in checks:
        if not c["ok"] and c["id"] != "fetch_error":
            messages.append(c["label"] + " — " + c["detail"])
    status = {
        "status": "ok" if checks_ok == len(checks) else "error",
        "checked_at": now_kst.isoformat(timespec="seconds"),
        "checked_short": now_kst.strftime("%m-%d %H:%M KST"),
        "week_start": w["start"],
        "week_label": w["label"],
        "snapshot_date": snapshot_date,
        "checks": checks,
        "checks_ok": checks_ok,
        "checks_total": len(checks),
        "messages": messages,
        "population": {"source": pop["source"]["name"], "as_of": pop["source"]["as_of"], "url": pop["source"]["url"], "applied": pop["applied"], "national_pop": pop["national_pop"]},
        "next_update": next_update,
    }

    # ---------- derived lookups ----------
    ind_index = {ind["key"]: i for i, ind in enumerate(industries)}
    regions_in_province_order = [r for p in provinces for r in p["regions"]]

    seoul_regions = []
    korea_regions = []
    for r in regions_in_province_order:
        r["meas_set"] = {lf["key"] for lf in r["leaves"]}
    for r in regions:
        r["pair"] = {lf["key"]: lf for lf in r["leaves"]}
        if r["slug"] in m["seoul_layout"]:
            r["col"], r["row"] = m["seoul_layout"][r["slug"]]
            seoul_regions.append(r)
        else:
            c0, r0 = m["korea_layout"][r["slug"]]
            r["col"], r["row"] = c0 + 1, r0 + 1  # CSS grid is 1-indexed
            korea_regions.append(r)

    seoul_regions.sort(key=lambda r: (r["row"], r["col"]))
    korea_regions.sort(key=lambda r: (r["row"], r["col"]))
    assert len(seoul_regions) == 25 and len(korea_regions) == 50, (len(seoul_regions), len(korea_regions))

    top_region = regions[0]
    low_region = regions[-1]
    seongbuk = reg_by_slug["seoul-seongbuk"]
    gangnam = reg_by_slug["seoul-gangnam"]
    seongbuk_keys = seongbuk["meas_set"]

    # ---------- statements ----------
    for r in regions:
        popular = r["popular_missing"]
        base = f"{r['name']}에서는 {s['industries']}개 업종 가운데 {r['count']}개를 묻는다."
        if r["missing_count"] == 0:
            r["statement"] = f"{r['name']}{josa(r['name'], '은', '는')} {s['industries']}개 업종을 모두 묻는다."
        elif len(popular) >= 2:
            r["statement"] = base + f" 빠진 {r['missing_count']}개에는 {popular[0]['name']}·{popular[1]['name']}처럼 50곳 넘는 동네가 묻는 업종이 {len(popular)}개 들어 있다."
        elif len(popular) == 1:
            r["statement"] = base + f" 빠진 {r['missing_count']}개에는 {popular[0]['name']}처럼 50곳 넘는 동네가 묻는 업종도 들어 있다."
        else:
            r["statement"] = base + f" 빠진 {r['missing_count']}개는 모두 50곳 미만이 묻는 업종이다."
        # leaves_view: field order, then coverage
        lv = []
        for fk in FIELD_ORDER:
            items = [ind_by_key[lf["key"]] for lf in r["leaves"] if ind_by_key[lf["key"]]["field"] == fk]
            items.sort(key=lambda i: (-i["coverage"], i["name"]))
            for i in items:
                lf = r["pair"][i["key"]]
                lv.append({"key": i["key"], "name": i["name"], "field_label": i["field_label"],
                           "weeks_measured": lf["weeks_measured"], "published": lf["published"], "coverage": i["coverage"]})
        r["leaves_view"] = lv

    prov_by_name = {p["name"]: p for p in provinces}
    for r in regions:
        p = prov_by_name[r["province"]]
        r["province_obj"] = p
        r["within_rank"] = [x["slug"] for x in p["regions"]].index(r["slug"]) + 1

    for i in industries:
        names = [reg_by_slug[sl]["name"] for sl in i["missing_slugs"]]
        if i["coverage"] == s["regions"]:
            i["statement"] = f"{i['name']}{josa(i['name'], '은', '는')} {s['regions']}개 동네 모두가 묻는다."
        else:
            tail_names = "·".join(names[:4])
            if i["missing_regions"] <= 4:
                tail = f" 안 묻는 곳은 {tail_names} {i['missing_regions']}곳이다."
            else:
                tail = f" 안 묻는 곳은 {i['missing_regions']}곳이다."
            i["statement"] = f"{i['name']}{josa(i['name'], '은', '는')} {s['regions']}개 동네 가운데 {i['coverage']}곳이 묻는다." + tail

    # ---------- runs for methodology ----------
    runs_raw = json.loads((ROOT / "data" / "raw" / "runs_regional.json").read_text(encoding="utf-8"))["runs"]
    seen_weeks = {}
    for rn in runs_raw:
        if rn["scope"] != "regional":
            continue
        ws = rn["week_start"]
        if ws not in seen_weeks or rn["status"] == "completed":
            seen_weeks[ws] = rn
    runs_recent = []
    for ws in sorted(seen_weeks, reverse=True)[:5]:
        rn = seen_weeks[ws]
        runs_recent.append({"label": week_label_of(ws), "start": ws, "total": rn["questions_total"], "status": rn["status"]})

    # ---------- week history (all saved snapshots) → SVG line / bar charts ----------
    history = []
    for sd in sorted(snap_root.glob("*"), key=lambda x: x.name):
        if sd.is_dir() and (sd / "snapshot.json").exists() and sd.name < w["start"]:
            sn = json.loads((sd / "snapshot.json").read_text(encoding="utf-8"))
            ws = sn["week"]["week_start"]
            history.append({"start": ws, "label": sn["week"]["week_label"], "published": sn["stats"]["published"],
                            "unpublished": sn["stats"]["unpublished"], "pairs": sn["stats"]["pairs"],
                            "questions_total": (seen_weeks.get(ws) or {}).get("questions_total")})
    history.append({"start": w["start"], "label": w["label"], "published": s["published"], "unpublished": s["unpublished"],
                    "pairs": s["pairs"], "questions_total": w["questions_total"]})
    charts_ctx = {
        "week_line_wide": charts.line_chart_svg(history, width=760, height=236, compact=False, title="발행 기준 통과 쌍 주간 추적"),
        "week_line_narrow": charts.line_chart_svg(history, width=360, height=208, compact=True, title="발행 기준 통과 쌍 주간 추적"),
        "week_bar_wide": charts.bar_pair_svg(history, width=360, height=196, compact=False),
        "week_bar_narrow": charts.bar_pair_svg(history, width=360, height=170, compact=True),
        "top10_wide": charts.top10_bars_svg(pop["top10_low"], pop["national_density"], width=760, height=404, compact=False),
        "top10_narrow": charts.top10_bars_svg(pop["top10_low"], pop["national_density"], width=360, height=404, compact=True),
        "scatter_wide": charts.scatter_svg(pop["scatter"], pop["national_density"], width=760, height=420, compact=False),
        "scatter_narrow": charts.scatter_svg(pop["scatter"], pop["national_density"], width=360, height=340, compact=True),
        "history": history,
    }

    # unpub sentence
    u = m["summaries"]["unpub_by_industry"]
    main = [x for x in u if x["n"] > 1]
    unpub_pairs = m["summaries"]["unpub_pairs"]
    if s["unpublished"] == 0:
        unpub_sentence = "발행 기준을 아직 통과하지 못한 쌍은 없다."
    elif len(unpub_pairs) <= 8:
        unpub_sentence = f"발행 기준을 아직 통과하지 못한 {s['unpublished']}쌍은 " + ", ".join(
            f"{reg_by_slug[p['region']]['name']}의 {p['industry']}" for p in unpub_pairs) + "다."
    elif len(main) == 5 and sum(x["n"] for x in main) == s["unpublished"] - 1:
        other = [x for x in u if x["n"] == 1]
        other_txt = ", ".join(f"{reg_by_slug[p['region']]['name']}의 {p['industry']}" for p in unpub_pairs if p["key"] in {o["key"] for o in other})
        unpub_sentence = (
            f"{s['unpublished']}쌍 가운데 {sum(x['n'] for x in main)}쌍이 식당 분야("
            + ", ".join(f"{x['name']} {x['n']}" for x in main)
            + ")이고, 나머지 1쌍은 " + other_txt + "다."
        )
    else:
        unpub_sentence = f"발행 기준을 아직 통과하지 못한 {s['unpublished']}쌍은 " + ", ".join(f"{x['name']} {x['n']}쌍" for x in u) + "이다."

    # ---------- jinja ----------
    env = jinja2.Environment(loader=jinja2.FileSystemLoader(str(TEMPLATES)), autoescape=True, trim_blocks=False, lstrip_blocks=False)
    env.filters["comma"] = comma

    def render(name: str, ctx: dict) -> str:
        return env.get_template(name).render(**ctx)

    asset_v = hashlib.sha1((SRC / "style.css").read_bytes() + (SRC / "app.js").read_bytes()).hexdigest()[:8]
    base_ctx = {
        "m": m, "s": s, "w": w, "pop": pop, "charts": charts_ctx, "fields": fields, "provinces": provinces, "industries": industries, "regions": regions,
        "top_region": top_region, "low_region": low_region, "seongbuk": seongbuk, "gangnam": gangnam, "gwangju": m["reg_by_slug"]["gwangju"],
        "SITE_URL": SITE_URL, "SNAPSHOT_DATE": snapshot_date, "ASSET_V": asset_v,
        "status": status, "next_update": next_update, "week_diff": week_diff, "GENRANK": GENRANK,
    }
    written: list[str] = []
    texts: list[str] = []

    def write(rel: str, content: str) -> None:
        p = OUT / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content, encoding="utf-8")
        written.append(rel)
        if rel.endswith(".html"):
            texts.append(content)

    # ---------- assets ----------
    def copy_assets() -> None:
        (OUT / "assets").mkdir(parents=True, exist_ok=True)
        shutil.copyfile(SRC / "style.css", OUT / "assets" / "style.css")
        shutil.copyfile(SRC / "app.js", OUT / "assets" / "app.js")
        texts.append((SRC / "app.js").read_text(encoding="utf-8"))
        (OUT / "assets" / "favicon.svg").write_text(
            '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">'
            '<rect width="64" height="64" fill="#16150f"/>'
            '<rect x="14" y="14" width="36" height="36" fill="none" stroke="#f3efe4" stroke-width="4"/>'
            '<rect x="26" y="26" width="12" height="12" fill="#bf3625"/>'
            "</svg>", encoding="utf-8")
        (OUT / ".nojekyll").write_text("", encoding="utf-8")

    copy_assets()

    # ---------- home ----------
    atlas = {}
    for r in regions:
        ms = [[x["name"], x["coverage"]] for x in r["missing_sorted"][:4]]
        atlas[r["slug"]] = {
            "short": r["short"], "full": r["full_title"], "count": r["count"], "missing": r["missing_count"],
            "published": r["published"], "unpublished": r["unpublished"], "miss": ms,
            "missMore": max(0, r["missing_count"] - len(ms)),
        }
    gap_regions = {}
    for r in regions_in_province_order:
        gap_regions[r["slug"]] = {
            "short": r["short"], "name": r["name"], "full": r["full_title"], "province": r["province"],
            "count": r["count"], "missing": r["missing_count"], "pub": r["published"],
            "rank": r["rank"], "topPct": r["top_pct"], "seoulRank": r.get("seoul_rank"),
            "emptyFields": r["empty_fields"], "fieldFilled": r["field_filled"],
            "l": [[ind_index[lf["key"]], 1 if lf["published"] else 0, lf["weeks_measured"]] for lf in r["leaves"]],
            "miss": [[ind_index[i["key"]], i["name"], i["proposal_name"], i["coverage"]] for i in r["missing_sorted"][:5]],
            "pop": r["population"], "mois": r["pop_name"], "popMethod": r["pop_method"],
            "popParts": [[p["name"], p["population"]] for p in r["pop_parts"]] if r.get("pop_parts") else None,
            "dens": r["density"], "densRank": r["density_rank"], "densRankHigh": r["density_rank_high"],
            "densRatio": r["density_ratio"], "exp": r["expected"], "deficit": r["deficit"], "deficitRank": r["deficit_rank"],
            "c": [r["center"]["lat"], r["center"]["lon"]] if r.get("center") else None,
        }
    gap_payload = {
        "root": "",
        "gr": GENRANK,
        "week": {"label": w["label"], "start": w["start"], "prevLabel": week_diff.get("prev_label"), "prevStart": week_diff.get("prev_start")},
        "stats": {"regions": s["regions"], "industries": s["industries"], "pairs": s["pairs"], "mean": s["mean"], "median": s["median"],
                  "seoulAvg": s["seoul_avg"], "seoulN": s["seoul_n"], "nonseoulAvg": s["nonseoul_avg"], "fieldsLen": len(fields)},
        "pop": {"asOf": pop["source"]["as_of"], "asOfLabel": pop["source"]["as_of_label"], "nationalPop": pop["national_pop"],
                "nationalDensity": pop["national_density"], "seoulPop": pop["seoul_pop"], "seoulDensity": pop["seoul_density"],
                "meanDensity": pop["mean_density"], "belowNational": pop["below_national"], "seoulBelowNational": pop["seoul_below_national"],
                "top10Low": [x["slug"] for x in pop["top10_low"]], "sourceName": pop["source"]["name"], "sourceUrl": pop["source"]["url"],
                "centerSource": pop["center_source"]["name"]},
        "nextUpdate": next_update["iso"], "nextUpdateLabel": next_update["short"],
        "regions": gap_regions,
        "industries": [[i["key"], i["name"], i["proposal_name"], i["coverage"], i["field_label"], i["seoul_coverage"]] for i in industries],
        "changes": week_diff.get("changes_by_region", {}),
    }
    page = {
        "title": "묻지 않은 동네 — 간판 걸기 전날 10초 진단 · 우리 동네 내 업종 AI 질문",
        "description": f"상가 계약·간판 전날 1인 매장 사장님이 10초 만에 우리 동네·내 업종이 GenRank.com AI 질문에 있는지(측정 중/사각지대) 진단하고, 빠진 질문 제안을 바로 접수한다. GenRank.com 지역 지수 {w["label"]}({s['regions']}개 동네 × {s['industries']}개 업종, {comma(s['pairs'])}쌍) + 행정안전부 주민등록 인구로 주민 10만 명당 질문 수(전국 기준선 {pop['national_density']}개)까지. 출처: GenRank.com · 행정안전부",
        "canonical": SITE_URL + "/",
        "og_image": SITE_URL + "/og/home.png",
        "og_title": "묻지 않은 동네 — 간판 걸기 전날 10초 진단",
    }
    home_html = render("index.html", dict(base_ctx, root="", page=page, seoul_regions=seoul_regions, korea_regions=korea_regions,
                                           top_region=top_region, low_region=low_region, seongbuk=seongbuk, seongbuk_keys=seongbuk_keys,
                                           gangnam=gangnam, atlas_json=json.dumps(atlas, ensure_ascii=False, separators=(",", ":")),
                                           gap_json=json.dumps(gap_payload, ensure_ascii=False, separators=(",", ":")),
                                           unpub_sentence=unpub_sentence))
    write("index.html", home_html)

    # ---------- regions ----------
    for r in regions:
        root = "../../"
        page = {
            "title": f"{r['list_name']} — {s['industries']}개 업종 가운데 {r['count']}개를 묻는다 | 묻지 않은 동네",
            "description": f"{r['full_title']}{josa(r['full_title'], '은', '는')} GenRank.com 지역 지수 {s['industries']}개 업종 가운데 {r['count']}개 업종 질문을 갖고 있다. 빠진 {r['missing_count']}개 업종 목록과 GenRank.com 질문 제안용 문장 초안. {w["label"]} · 출처: GenRank.com",
            "canonical": f"{SITE_URL}/r/{r['slug']}/",
            "og_image": f"{SITE_URL}/og/r-{r['slug']}.png",
            "og_type": "article",
            "og_title": f"{r['list_name']} — {s['industries']}개 업종 가운데 {r['count']}개를 묻는다",
        }
        propose = {"short": r["short"], "drafts": {i["key"]: f"{r['short']} {i['proposal_name']} 추천해 줘" for i in r["missing_sorted"]}}
        html = render("region.html", dict(base_ctx, root=root, page=page, r=r, region_keys=r["meas_set"],
                                          province=r["province_obj"], within_rank=r["within_rank"], province_top=max(x["count"] for x in r["province_obj"]["regions"]),
                                          propose_json=json.dumps(propose, ensure_ascii=False, separators=(",", ":"))))
        write(f"r/{r['slug']}/index.html", html)

    # ---------- industries ----------
    simple_pop_total = sum(r["population"] for r in regions)  # 75개 동네 인구 단순 합(광역시·산하 구 겹침 포함) — 페이지에 그렇게 밝힌다
    for i in industries:
        root = "../../"
        page = {
            "title": f"{i['name']} — {s['regions']}개 동네 가운데 {i['coverage']}곳이 묻는다 | 묻지 않은 동네",
            "description": f"{i['name']}{josa(i['name'], '은', '는')} GenRank.com 지역 지수에 {s['regions']}개 동네 가운데 {i['coverage']}곳이 질문을 갖고 있다. 안 묻는 동네 {i['missing_regions']}곳과 질문 제안 안내. {w["label"]} · 출처: GenRank.com",
            "canonical": f"{SITE_URL}/u/{i['key']}/",
            "og_image": f"{SITE_URL}/og/u-{i['key']}.png",
            "og_type": "article",
            "og_title": f"{i['name']} — {s['regions']}개 동네 가운데 {i['coverage']}곳이 묻는다",
        }
        covered_set = set(i["regions"])
        cover_cells = [{"slug": r["slug"], "short": r["short"], "name": r["name"], "covered": r["slug"] in covered_set} for r in regions_in_province_order]
        cover_rows = [{"slug": r["slug"], "short": r["short"], "list_name": r["list_name"], "province": r["province"], "covered": r["slug"] in covered_set} for r in regions_in_province_order]
        missing_list = [r for r in regions_in_province_order if r["slug"] in set(i["missing_slugs"])]
        prov_cover = []
        for p in provinces:
            tot = len(p["regions"])
            cov = sum(1 for r in p["regions"] if r["slug"] in covered_set)
            prov_cover.append({"name": p["name"], "covered": cov, "total": tot, "pct": round(cov / tot * 100)})
        html = render("industry.html", dict(base_ctx, root=root, page=page, i=i, cover_cells=cover_cells, cover_rows=cover_rows,
                                            missing_list=missing_list, province_cover=prov_cover,
                                            missing_pop=sum(r["population"] for r in missing_list), simple_pop_total=simple_pop_total))
        write(f"u/{i['key']}/index.html", html)

    # ---------- matrix ----------
    field_max = {}
    field_counts = {}
    for r in regions:
        c = Counter(ind_by_key[lf["key"]]["field"] for lf in r["leaves"])
        field_counts[r["slug"]] = c
        for fk, n in c.items():
            field_max[fk] = max(field_max.get(fk, 0), n)
    field_cols = [{"key": f["key"], "short": f["short"], "label": f["label"], "n": f["n"], "gr_key": "" if f["key"] == "food" else f["key"]} for f in fields]
    matrix_groups = []
    for p in provinces:
        rows = []
        for r in p["regions"]:
            cells = []
            for f in fields:
                n = field_counts[r["slug"]].get(f["key"], 0)
                if n == 0:
                    cls = "mx-h0"
                else:
                    ratio = n / max(1, field_max[f["key"]])
                    cls = "mx-h1" if ratio <= 0.25 else "mx-h2" if ratio <= 0.5 else "mx-h3" if ratio <= 0.75 else "mx-h4"
                cells.append({"n": n, "cls": cls})
            rows.append({"slug": r["slug"], "list_name": r["list_name"], "count": r["count"], "cells": cells})
        matrix_groups.append({"province": p["name"], "avg": p["avg"], "regions": rows})
    page = {
        "title": f"커버리지 매트릭스 — {s['regions']}개 동네 × {len(fields)}개 분야 | 묻지 않은 동네",
        "description": f"동네 {s['regions']}곳과 분야 {len(fields)}개(의료·뷰티·교육·홈·법률·자동차·돌봄·웨딩·피트니스·반려동물·전문·카페·식당·여행·장소·부동산·이사)의 커버리지 표. 칸의 숫자는 그 동네가 그 분야에서 묻는 업종 수. GenRank.com 지역 지수 {w["label"]} · 출처: GenRank.com",
        "canonical": f"{SITE_URL}/matrix/",
        "og_image": f"{SITE_URL}/og/matrix.png",
    }
    write("matrix/index.html", render("matrix.html", dict(base_ctx, root="../", page=page, field_cols=field_cols, matrix_groups=matrix_groups)))

    # ---------- methodology ----------
    page = {
        "title": "방법론과 데이터 — GenRank.com API v2로 세는 법 | 묻지 않은 동네",
        "description": f"{s['regions']}개 동네·{s['industries']}개 업종·{comma(s['pairs'])}쌍은 어떻게 셌나. 쓴 GenRank.com API v2 경로, 측정 주 {w["label"]}, 방법론 v{m['methodology']['version']}, 한계, 주간 갱신, AI 사용 범위.",
        "canonical": f"{SITE_URL}/methodology/",
        "og_image": f"{SITE_URL}/og/methodology.png",
    }
    try:
        completed_kst = datetime.fromisoformat(str(w.get("completed_at", "")).replace("Z", "+00:00")).astimezone(kst).strftime("%Y-%m-%d %H:%M KST")
    except Exception:
        completed_kst = str(w.get("completed_at", ""))
    write("methodology/index.html", render("methodology.html", dict(base_ctx, root="../", page=page, runs_recent=runs_recent,
                                                                    top_region=top_region, low_region=low_region, unpub_sentence=unpub_sentence,
                                                                    completed_kst=completed_kst)))

    # ---------- 404 ----------
    page = {
        "title": "404 — 그런 동네는 없습니다 | 묻지 않은 동네",
        "description": "찾으신 주소는 이 지도에 없습니다.",
        "canonical": SITE_URL + "/404.html",
        "og_image": SITE_URL + "/og/home.png",
        "robots": "noindex,follow",
    }
    write("404.html", render("404.html", dict(base_ctx, root="/unasked-neighborhood/", page=page, seoul_regions=seoul_regions)))

    # ---------- sitemap / robots ----------
    urls = [SITE_URL + "/", f"{SITE_URL}/matrix/", f"{SITE_URL}/methodology/"]
    urls += [f"{SITE_URL}/r/{r['slug']}/" for r in regions]
    urls += [f"{SITE_URL}/u/{i['key']}/" for i in industries]
    sm = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u in urls:
        sm.append(f"<url><loc>{u}</loc><lastmod>{snapshot_date}</lastmod></url>")
    sm.append("</urlset>")
    (OUT / "sitemap.xml").write_text("\n".join(sm) + "\n", encoding="utf-8")
    (OUT / "robots.txt").write_text(f"User-agent: *\nAllow: /\n\nSitemap: {SITE_URL}/sitemap.xml\n", encoding="utf-8")

    # ---------- fonts (subset to characters actually used) + OG cards ----------
    have_fonts = all((ROOT / "fonts-src" / f).exists() for f in ("NotoSerifKR-VF.ttf", "NotoSansKR-VF.ttf"))
    if have_fonts:
        all_text = "\n".join(texts)
        sizes = fonts.subset_woff2(all_text, OUT / "assets")
        print("[fonts]", {k: f"{v // 1024} KB" for k, v in sizes.items()})

        og_dir = OUT / "og"
        if og_dir.exists():
            shutil.rmtree(og_dir)
        og.save(og.home(w["label"], w["start"], s), og_dir / "home.png")
        og.save(og.methodology(w["label"], w["start"]), og_dir / "methodology.png")
        og.save(og.matrix_card(w["label"], w["start"], s, len(fields)), og_dir / "matrix.png")
        for r in regions:
            kicker = f"동네 · {r['province']}"
            og.save(og.region(r["short"], r["full_title"], r["count"], s["industries"], r["missing_count"], w["label"], w["start"], kicker), og_dir / f"r-{r['slug']}.png")
        for i in industries:
            og.save(og.industry(i["name"], i["field_label"], i["coverage"], s["regions"], w["label"], w["start"]), og_dir / f"u-{i['key']}.png")
        print(f"[og] {len(list(og_dir.glob('*.png')))} cards")
    else:
        print("[fonts+og] fonts-src variable fonts missing — kept existing docs/assets/fonts and docs/og (see README)")

    # ---------- snapshot ----------
    snap_dir = ROOT / "data" / "snapshot" / w["start"]
    snap_dir.mkdir(parents=True, exist_ok=True)
    snap = {
        "week": {"week_start": w["start"], "week_label": w["label"], "methodology_version": m["methodology"]["version"]},
        "stats": s,
        "regions": [{"slug": r["slug"], "name": r["name"], "count": r["count"], "published": r["published"],
                     "leaves": [{"key": lf["key"], "published": lf["published"], "weeks_measured": lf["weeks_measured"]} for lf in r["leaves"]]} for r in regions],
        "industries": [{"key": i["key"], "name": i["name"], "coverage": i["coverage"], "published": i["published"]} for i in industries],
    }
    (snap_dir / "snapshot.json").write_text(json.dumps(snap, ensure_ascii=False, indent=1), encoding="utf-8")
    if week_diff.get("has_prev"):
        (snap_dir / "week_diff.json").write_text(json.dumps(week_diff, ensure_ascii=False, indent=1), encoding="utf-8")
    raw_dir = ROOT / "data" / "raw"
    etags = json.loads((raw_dir / "_etags.json").read_text(encoding="utf-8")) if (raw_dir / "_etags.json").exists() else {}
    meta = {
        "week_start": w["start"], "week_label": w["label"], "snapshot_date": snapshot_date,
        "methodology_version": m["methodology"]["version"],
        "fetched_at": {k: v.get("fetched_at") for k, v in etags.items() if isinstance(v, dict)},
        "endpoints": ["GET /api/v2/runs?language=ko&scope=regional&weeks=12", "GET /api/v2/regions?language=ko",
                      "GET /api/v2/categories?language=ko&limit=1000", "GET /api/v2/models?language=ko&scope=regional",
                      "GET /api/v2/models?language=ko&scope=national", "GET /api/v2/methodology?language=ko",
                      "GET /api/v2/categories/{key}/questions?language=ko&region_id={slug} (5 samples)"],
        "raw_files": {p.name: {"sha256": hashlib.sha256(p.read_bytes()).hexdigest()[:16], "bytes": p.stat().st_size} for p in sorted(raw_dir.glob("*.json")) if p.name != "_etags.json"},
        "etag_fetched_at": {k: v.get("fetched_at") for k, v in etags.items() if isinstance(v, dict)},
        "health": {"status": status["status"], "checks_ok": status["checks_ok"], "checks_total": status["checks_total"]},
        "population": {"source": pop["source"]["name"], "as_of": pop["source"]["as_of"], "url": pop["source"]["url"]},
    }
    (snap_dir / "meta.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1), encoding="utf-8")

    # ---------- runtime status files (docs/status.json + week diff + population table) ----------
    (OUT / "status.json").write_text(json.dumps(status, ensure_ascii=False, indent=1), encoding="utf-8")
    (OUT / "data").mkdir(parents=True, exist_ok=True)
    (OUT / "data" / "week-diff.json").write_text(json.dumps(week_diff, ensure_ascii=False, indent=1), encoding="utf-8")
    out_pop = {
        "source": pop["source"], "center_source": pop["center_source"], "national": pop["national"],
        "baselines": {"national_density": pop["national_density"], "seoul_density": pop["seoul_density"],
                      "seoul_pop": pop["seoul_pop"], "seoul_pairs": pop["seoul_pairs"], "mean_density": pop["mean_density"],
                      "formula": "density = question_pairs / population * 100000"},
        "week": {"week_start": w["start"], "week_label": w["label"]},
        "rows": [{"density_rank": r["density_rank"], "slug": r["slug"], "name": r["name"], "province": r["province"],
                  "population": r["population"], "mois_name": r["pop_name"], "question_pairs": r["count"],
                  "density_per_100k": r["density"], "expected_at_national_density": r["expected"], "deficit": r["deficit"],
                  "genrank_url": f"https://www.genrank.com/ko-kr/r/{r['slug']}"} for r in sorted(regions, key=lambda x: x["density_rank"])],
    }
    (OUT / "data" / "population.json").write_text(json.dumps(out_pop, ensure_ascii=False, indent=1), encoding="utf-8")

    # ---------- report ----------
    total_bytes = sum(p.stat().st_size for p in OUT.rglob("*") if p.is_file())
    print(f"[build] wrote {len(written)} html files, {len(urls)} sitemap urls, total {total_bytes / 1024 / 1024:.1f} MB in docs/")
    print(f"[status] {status['status']} — {status['checks_ok']}/{status['checks_total']} checks · {w['label']} · week_diff={'yes' if week_diff.get('has_prev') else 'no'}")
    return m


if __name__ == "__main__":
    build()
