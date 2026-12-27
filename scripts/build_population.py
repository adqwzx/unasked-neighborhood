#!/usr/bin/env python3
"""Build data/population.json — official 주민등록 인구 (행정안전부, 2026-11-30 기준) joined to
the 75 GenRank neighborhoods, plus OpenStreetMap Nominatim centers for the location finder.

Inputs
  data/raw/mois_population_2026-11.csv   행정안전부 주민등록 인구통계 월간현황(시군구 이상) 2026년 11월
  data/raw/centers_nominatim.json        Nominatim search results (1 req/s, 2026-12-27)
  data/raw/regions.json                  GenRank /regions (75 neighborhoods, name_ko / parent)
Output
  data/population.json                   source metadata + per-slug population + center

Run:  python3 scripts/build_population.py
"""
from __future__ import annotations

import csv
import io
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
OUT = ROOT / "data" / "population.json"

SOURCE = {
    "name": "행정안전부 주민등록 인구통계 — 행정동별 주민등록 인구 및 세대현황(월간현황, 시군구 이상)",
    "publisher": "행정안전부",
    "url": "https://jumin.mois.go.kr/statMonth.do",
    "download_url": "https://jumin.mois.go.kr/downloadCsv.do?searchYearMonth=month&xlsStats=2",
    "as_of": "2026-11-30",
    "as_of_label": "2026년 11월 말일 기준",
    "fetched_at": "2026-12-27",
    "definition": "주민등록 인구(거주자 + 거주불명자 + 재외국민, 외국인 제외). 월간현황 '전체시군구현황' CSV를 내려받아 시군구 줄의 '총인구수'를 썼다.",
    "raw_file": "data/raw/mois_population_2026-11.csv",
    "note": (
        "2026년 행정통합으로 전남광주통합특별시가 출범해 CSV에 광주광역시 시도 줄이 없다. '광주광역시' 동네(genrank slug gwangju)는 "
        "광주 지역 5개 구(동구·서구·남구·북구·광산구) 인구를 합해 썼다. 전라남도 목포·여수·순천은 전남광주통합특별시 산하 줄을 그대로 썼다."
    ),
}

CENTER_SOURCE = {
    "name": "OpenStreetMap Nominatim — 행정구역 경계 중심 좌표",
    "url": "https://nominatim.openstreetmap.org/",
    "licence": "© OpenStreetMap contributors, ODbL 1.0",
    "fetched_at": "2026-12-27",
    "method": "동네의 행정구역 이름(시도 + 시군구)으로 검색한 첫 결과의 위도·경도를 썼다. 1초에 1건씩 요청. 생활권 이름을 쓰는 동탄(slug gg-dongtan)은 동탄구, 일산(slug gg-ilsan)은 일산동구 중심을 썼다.",
    "raw_file": "data/raw/centers_nominatim.json",
    "note": "'내 위치 주변 10초 진단'은 이 좌표들 가운데 가장 가까운 동네를 고르는 용도다. 실제 행정경계 판정이 아니라 직선거리 비교다.",
}

GWANGJU_PARTS = ("전남광주통합특별시 동구", "전남광주통합특별시 서구", "전남광주통합특별시 남구",
                 "전남광주통합특별시 북구", "전남광주통합특별시 광산구")


def parse_mois(text: str) -> list[dict]:
    rows = list(csv.reader(io.StringIO(text)))
    out = []
    for row in rows[1:]:
        if len(row) < 2 or not row[0].strip():
            continue
        m = re.match(r"^(.*?)\s*\((\d{10})\)\s*$", row[0])
        name = m.group(1).strip() if m else row[0].strip()
        code = m.group(2) if m else ""
        pop = int(row[1].replace(",", "")) if row[1].strip() else 0
        out.append({"name": name, "code": code, "population": pop})
    return out


def build() -> dict:
    text = (RAW / "mois_population_2026-11.csv").read_text(encoding="utf-8-sig")
    mois = parse_mois(text)
    centers = json.loads((RAW / "centers_nominatim.json").read_text(encoding="utf-8"))
    regions_raw = json.loads((RAW / "regions.json").read_text(encoding="utf-8"))["regions"]
    by_id = {r["id"]: r for r in regions_raw}
    regions = [r for r in regions_raw if r["leaves"]]

    # 시도 줄(이름이 시도명과 같은 줄)을 시도별로 하나씩만 더해 전국 인구를 만든다. CSV에는 전국 줄이 없고, 세종은 시도 줄(3600000000)과
    # 산하 줄(3611000000)이 이름이 같아 두 번 잡히므로 이름으로 중복을 없앤다. 합계 51,064,455명은 jumin.mois.go.kr 화면의 전국 값과 같다.
    SIDO = ["서울특별시", "부산광역시", "대구광역시", "인천광역시", "대전광역시", "울산광역시", "세종특별자치시", "경기도",
            "강원특별자치도", "충청북도", "충청남도", "전북특별자치도", "전남광주통합특별시", "경상북도", "경상남도", "제주특별자치도"]
    sido_rows = {}
    for x in mois:
        if x["name"] in SIDO and x["name"] not in sido_rows:
            sido_rows[x["name"]] = x
    national = {"population": sum(x["population"] for x in sido_rows.values())}
    national_population = national["population"]

    def find(name: str) -> dict | None:
        for x in mois:
            if x["name"] == name:
                return x
        return None

    entries = {}
    unmatched = []
    for r in regions:
        parent = by_id.get(r.get("parent_id"))
        prov = parent["name_ko"] if parent and parent["id"] != r["id"] else r["name_ko"]
        slug = r["slug"]
        nm = r["name_ko"]
        if slug == "gwangju":
            parts = [find(p) for p in GWANGJU_PARTS]
            assert all(parts), "광주 5개 구를 찾지 못함"
            pop = sum(p["population"] for p in parts)
            mo, method, parts_out = "전남광주통합특별시 광주 5개 구 합", "sum", [{"name": p["name"], "code": p["code"], "population": p["population"]} for p in parts]
        else:
            desc = nm if r["level"] == "sido" else f"{prov} {nm}"
            if prov in ("광주광역시", "전라남도"):
                desc = f"전남광주통합특별시 {nm}"
            hit = find(desc)
            if not hit:
                unmatched.append((slug, desc))
                continue
            mo, method, parts_out = hit["name"], "direct", None
            pop = hit["population"]
        c = centers.get(slug, {})
        entries[slug] = {
            "slug": slug,
            "name": r["name_ko"],
            "province": prov,
            "level": r["level"],
            "population": pop,
            "mois_name": mo,
            "mois_code": next((x["code"] for x in mois if x["name"] == mo), ""),
            "method": method,
            **({"parts": parts_out} if parts_out else {}),
            "center": {"lat": round(c.get("lat", 0), 5), "lon": round(c.get("lon", 0), 5)} if c.get("lat") else None,
            "center_source": c.get("display", ""),
            "center_osm": f"{c.get('osm_type','')}/{c.get('osm_id','')}" if c.get("osm_id") else "",
        }
    if unmatched:
        raise SystemExit(f"인구를 맞추지 못한 동네: {unmatched}")
    missing_center = [s for s, e in entries.items() if not e["center"]]
    if missing_center:
        raise SystemExit(f"좌표가 없는 동네: {missing_center}")

    data = {
        "source": SOURCE,
        "center_source": CENTER_SOURCE,
        "national": {
            "population": national_population,
            "as_of": "2026-11-30",
            "note": "16개 시도 줄(전남광주통합특별시 포함, 세종 중복 줄 제외)의 총인구수 합. jumin.mois.go.kr 화면의 2026년 11월 전국 51,064,455명과 일치한다.",
        },
        "regions": entries,
    }
    return data


if __name__ == "__main__":
    d = build()
    OUT.write_text(json.dumps(d, ensure_ascii=False, indent=1), encoding="utf-8")
    pops = [v["population"] for v in d["regions"].values()]
    print(f"[population] {len(d['regions'])} 동네 · 인구 합계(중복 포함) {sum(pops):,}명 · 최소 {min(pops):,} · 최대 {max(pops):,} · 전국 {d['national']['population']:,}")
    for slug in ("seoul-seongbuk", "seoul-gangnam", "gwangju", "gg-dongtan", "gg-ilsan", "mokpo"):
        e = d["regions"][slug]
        print(f"  {slug:15s} {e['population']:>10,}  {e['mois_name']}  center={e['center']}")
