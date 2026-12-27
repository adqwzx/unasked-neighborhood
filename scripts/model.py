#!/usr/bin/env python3
"""Build the derived data model for 「묻지 않은 동네」 from cached GenRank API JSON.

Inputs : data/raw/{runs_regional,regions,categories,methodology,models_regional}.json
Output : in-memory model dict consumed by build.py (and written to data/snapshot/<week>/model.json)
"""
from __future__ import annotations

import json
from collections import Counter, defaultdict
from datetime import date, timedelta
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"

# 질문 초안에 쓰는 짧은 업종 이름 (실제 GenRank 지역 질문 문장은 "{동네} {업종} 추천해 줘" 꼴이다)
PROPOSAL_NAME = {
    "places-cafes": "카페",
    "places-dining": "맛집",
    "places-dining-korean": "한식당",
    "places-dining-western": "양식당",
    "places-dining-chinese": "중식당",
    "places-dining-japanese": "일식당",
    "places-study-cafes": "스터디카페",
    "services-beauty-hair": "미용실",
    "services-health-dental": "치과",
    "services-health-oriental": "한의원",
    "services-health-dermatology": "피부과",
    "services-health-orthopedics": "정형외과",
    "services-beauty-spa": "스파",
    "services-health-ent": "이비인후과",
    "services-health-obgyn": "산부인과",
    "services-health-ophthalmology": "안과",
    "services-events-florists": "꽃집",
    "services-fitness-gyms": "헬스장",
    "services-fitness-yoga": "요가",
    "services-beauty-skincare": "에스테틱",
    "services-events-photography": "사진관",
    "services-health-urology": "비뇨의학과",
    "services-beauty-waxing": "왁싱",
    "services-beauty-nails": "네일샵",
    "services-beauty-barber": "바버샵",
    "services-events-wedding": "웨딩홀",
    "services-pets-vets": "동물병원",
    "services-realestate-agents": "부동산",
    "services-health-mental": "정신건강의학과",
    "services-health-plastic-surgery": "성형외과",
    "services-home-cleaning": "청소업체",
    "services-education-english": "영어학원",
    "services-auto-wash": "세차장",
    "services-fitness-pt": "PT",
    "services-care-postpartum": "산후조리원",
    "services-care-senior": "요양원",
    "services-health-checkup": "건강검진센터",
    "services-home-remodeling": "인테리어",
    "services-education-driving": "운전면허학원",
    "services-health-pediatrics": "소아과",
    "services-pets-grooming": "애견미용",
    "services-professional-accounting": "세무사",
    "services-education-math": "수학학원",
    "services-legal": "변호사",
    "services-auto-tires": "타이어",
    "services-care-childcare": "어린이집",
    "services-care-funeral": "장례식장",
    "places-campsites": "캠핑장",
    "services-legal-scriveners": "법무사",
    "services-education-art": "미술학원",
    "services-health-hair-transplant": "탈모병원",
    "services-auto-dealers": "중고차",
    "services-fitness-golf": "골프연습장",
    "services-pets-boarding": "펫시팅",
    "places-golf-courses": "골프장",
    "services-auto-repair": "자동차정비",
    "services-home-hvac": "에어컨설치",
    "services-logistics-moving": "이삿짐센터",
    "services-beauty-tattoo": "타투",
    "services-legal-divorce": "이혼변호사",
    "services-home-laundry": "세탁소",
    "services-professional-labor": "노무사",
    "services-fitness-martial-arts": "태권도장",
    "services-health-fertility": "난임병원",
    "services-legal-criminal": "형사변호사",
    "services-education-certification": "공무원학원",
    "services-events-catering": "케이터링",
    "services-home-roofing": "지붕공사",
    "services-education-language": "외국어학원",
    "services-health-obesity": "다이어트클리닉",
    "services-home-electrical": "전기공사",
    "services-legal-personal-injury": "교통사고변호사",
    "services-care-homecare": "방문요양",
    "services-education-music": "음악학원",
    "services-legal-realestate": "부동산변호사",
    "services-home-move-in": "입주시공",
    "services-legal-bankruptcy": "개인회생",
    "services-pets-funeral": "반려동물장례",
    "services-home-pest-control": "방역업체",
    "services-beauty-lashes": "속눈썹",
    "services-education-study-abroad": "유학원",
    "services-home-plumbing": "배관공사",
    "services-legal-estate": "상속변호사",
    "services-legal-school-violence": "학교폭력변호사",
    "services-events-banquet": "돌잔치",
    "services-auto-body": "판금도색",
    "services-education-tutoring": "과외",
    "services-professional-architecture": "건축설계",
    "services-health-opticians": "안경원",
    "services-education-test-prep": "입시학원",
    "services-home-landscaping": "조경",
}

# 분야 표시 순서와 이름 (레벨2 분류를 쓰되, 레벨2에 바로 붙은 4개 업종은 '카페·식당·스터디카페'로 묶는다)
FIELD_OVERRIDE = {
    "places-cafes": "food",
    "places-study-cafes": "food",
    "places-dining": "food",
    "places-dining-korean": "food",
    "places-dining-western": "food",
    "places-dining-chinese": "food",
    "places-dining-japanese": "food",
}
FIELD_ORDER = [
    "services-health",
    "services-beauty",
    "services-education",
    "services-home",
    "services-legal",
    "services-auto",
    "services-care",
    "services-events",
    "services-fitness",
    "services-pets",
    "services-professional",
    "food",
    "services-travel",
    "places",
    "services-realestate",
    "services-logistics",
]
FIELD_LABEL = {"food": "카페·식당·스터디카페"}
FIELD_SHORT = {
    "services-health": "의료",
    "services-beauty": "뷰티",
    "services-education": "교육",
    "services-home": "홈",
    "services-legal": "법률",
    "services-auto": "자동차",
    "services-care": "돌봄",
    "services-events": "웨딩",
    "services-fitness": "피트니스",
    "services-pets": "반려동물",
    "services-professional": "전문",
    "food": "카페·식당",
    "services-travel": "여행",
    "places": "장소",
    "services-realestate": "부동산",
    "services-logistics": "이사",
}

# 시도 표시 순서 (대한민국 행정구역 통상 순)
PROVINCE_ORDER = [
    "서울특별시", "부산광역시", "대구광역시", "인천광역시", "광주광역시", "대전광역시", "울산광역시",
    "세종특별자치시", "경기도", "강원특별자치도", "충청북도", "충청남도", "전북특별자치도",
    "전라남도", "경상북도", "경상남도", "제주특별자치도",
]

# 서울 25개 구 타일 배치 (col, row) — 6열, 4행은 한강
SEOUL_LAYOUT = {
    "seoul-eunpyeong": (1, 1), "seoul-jongno": (2, 1), "seoul-gangbuk": (3, 1), "seoul-dobong": (4, 1), "seoul-nowon": (5, 1),
    "seoul-seodaemun": (1, 2), "seoul-jung": (2, 2), "seoul-seongbuk": (3, 2), "seoul-dongdaemun": (4, 2), "seoul-jungnang": (5, 2),
    "seoul-mapo": (1, 3), "seoul-yongsan": (2, 3), "seoul-seongdong": (3, 3), "seoul-gwangjin": (4, 3),
    "seoul-gangseo": (1, 5), "seoul-yangcheon": (2, 5), "seoul-yeongdeungpo": (3, 5), "seoul-dongjak": (4, 5), "seoul-seocho": (5, 5), "seoul-gangnam": (6, 5),
    "seoul-guro": (2, 6), "seoul-geumcheon": (3, 6), "seoul-gwanak": (4, 6), "seoul-songpa": (5, 6), "seoul-gangdong": (6, 6),
}

# 전국 50개 동네 타일 배치 (col, row) — 14열 × 15행, 서울은 1칸 짜리 블록으로 표시
KOREA_LAYOUT = {
    "chuncheon": (6, 0),
    "gg-paju": (2, 1), "gg-uijeongbu": (4, 1), "gg-namyangju": (5, 1), "gangneung": (11, 1),
    "gg-gimpo": (1, 2), "gg-ilsan": (2, 2), "gg-guri": (4, 2), "gg-hanam": (5, 2), "wonju": (8, 2),
    "incheon": (0, 3), "incheon-bupyeong": (1, 3), "gg-bucheon": (2, 3), "gg-bundang": (5, 3),
    "incheon-songdo": (0, 4), "gg-siheung": (1, 4), "gg-gwangmyeong": (2, 4), "gg-yongin": (5, 4),
    "gg-ansan": (0, 5), "gg-gunpo": (1, 5), "gg-anyang": (2, 5), "gg-suwon": (3, 5),
    "gg-dongtan": (3, 6),
    "gg-pyeongtaek": (4, 7),
    "asan": (3, 8), "cheonan": (4, 8), "cheongju": (5, 8),
    "sejong": (4, 9), "daejeon": (5, 9), "daejeon-dunsan": (6, 9),
    "gumi": (8, 10), "daegu": (9, 10), "daegu-suseong": (10, 10), "pohang": (13, 10),
    "iksan": (3, 11), "jeonju": (4, 11), "ulsan": (13, 11),
    "gwangju": (1, 12), "gwangju-sangmu": (2, 12), "jinju": (8, 12), "changwon": (10, 12), "yangsan": (11, 12),
    "busan": (12, 12), "busan-haeundae": (13, 12),
    "mokpo": (0, 13), "suncheon": (5, 13), "yeosu": (6, 13), "gimhae": (11, 13), "busan-seomyeon": (12, 13),
    "jeju": (1, 14),
}
KOREA_GRID = {"cols": 14, "rows": 15}
SEOUL_GRID = {"cols": 6, "rows": 6}


def week_label_of(week_start: str) -> str:
    """GenRank week number: ISO week of the Monday that ends the Sunday-started week."""
    d = date.fromisoformat(week_start) + timedelta(days=1)
    iso = d.isocalendar()
    return f"{iso.year}-{iso.week:02d}주"


def tier_of(count: int) -> int:
    if count <= 9:
        return 1
    if count <= 24:
        return 2
    if count <= 39:
        return 3
    if count <= 54:
        return 4
    return 5


TIER_LABEL = {1: "9개 이하 — 구멍", 2: "10–24개", 3: "25–39개", 4: "40–54개", 5: "55개 이상"}


def load_json(name: str):
    return json.loads((RAW / f"{name}.json").read_text(encoding="utf-8"))


def build_model() -> dict:
    regions_raw = load_json("regions")["regions"]
    categories_raw = load_json("categories")["categories"]
    runs_raw = load_json("runs_regional")["runs"]
    methodology = load_json("methodology")
    models_regional = load_json("models_regional")["models"]
    models_national = load_json("models_national")["models"]

    cats = {c["key"]: c for c in categories_raw}
    all_regions = {r["id"]: r for r in regions_raw}

    # ---- 측정 주
    done = [r for r in runs_raw if r["scope"] == "regional" and r["status"] == "completed"]
    done.sort(key=lambda r: r["week_start"])
    latest_run, prev_run = done[-1], done[-2]
    week_start = latest_run["week_start"]
    week = {
        "start": week_start,
        "label": week_label_of(week_start),
        "questions_total": latest_run["questions_total"],
        "questions_completed": latest_run["questions_completed"],
        "completed_at": latest_run["completed_at"],
        "prev_start": prev_run["week_start"],
        "prev_label": week_label_of(prev_run["week_start"]),
        "prev_total": prev_run["questions_total"],
        "delta": latest_run["questions_total"] - prev_run["questions_total"],
        "methodology_version": latest_run.get("methodology_version") or methodology["current"]["version"],
    }

    # ---- 업종(지역 지수에 오르는 분류 91개) = /regions leaves 의 key 합집합
    leaf_keys_in_regions = []
    seen = set()
    for r in regions_raw:
        for lf in r["leaves"]:
            if lf["key"] not in seen:
                seen.add(lf["key"])
                leaf_keys_in_regions.append(lf["key"])

    def field_of(key: str) -> str:
        if key in FIELD_OVERRIDE:
            return FIELD_OVERRIDE[key]
        k = key
        while cats[k]["level"] > 2:
            k = cats[k]["parent_key"]
        if k in FIELD_OVERRIDE:
            return FIELD_OVERRIDE[k]
        # '장소 및 위치' 바로 아래에 붙은 레벨2 업종(골프장)은 장소 분야로 묶는다
        if k == key and cats[k]["level"] == 2 and cats[k]["parent_key"] == "places":
            return "places"
        return k

    industries = {}
    for key in leaf_keys_in_regions:
        c = cats[key]
        f = field_of(key)
        industries[key] = {
            "key": key,
            "name": c["name_ko"],
            "proposal_name": PROPOSAL_NAME.get(key, c["name_ko"]),
            "field": f,
            "field_label": FIELD_LABEL.get(f, cats.get(f, {}).get("name_ko", f)),
            "level": c["level"],
            "cat_questions": c.get("questions", 0),
            "regions": [],      # slugs
            "published": 0,
            "weeks": [],
        }

    # ---- 동네 75개
    regions = []
    for r in regions_raw:
        if not r["leaves"]:
            continue
        parent = all_regions.get(r.get("parent_id")) if r.get("parent_id") else None
        if parent and parent["id"] != r["id"]:
            province_name = parent["name_ko"]
            province_slug = parent["slug"]
        else:
            province_name = r["name_ko"]
            province_slug = r["slug"]
        short = (r.get("aliases") or [r["name_ko"]])[0]
        leaves = [{"key": lf["key"], "published": bool(lf.get("published")), "weeks_measured": lf.get("weeks_measured", 0)} for lf in r["leaves"]]
        regions.append({
            "id": r["id"],
            "slug": r["slug"],
            "name": r["name_ko"],
            "name_en": r.get("name_en") or "",
            "short": short,
            "aliases": r.get("aliases") or [],
            "level": r["level"],
            "province": province_name,
            "province_slug": province_slug,
            "is_sido": r["level"] == "sido",
            "full_title": f"{province_name} {r['name_ko']}" if province_name != r["name_ko"] else r["name_ko"],
            "list_name": r["name_ko"] if short in r["name_ko"] else f"{r['name_ko']}({short})",
            "leaves": leaves,
            "count": len(leaves),
            "published": sum(1 for lf in leaves if lf["published"]),
            "unpublished": sum(1 for lf in leaves if not lf["published"]),
        })

    total_industries = len(industries)
    total_regions = len(regions)
    total_pairs = sum(r["count"] for r in regions)
    for r in regions:
        r["missing_count"] = total_industries - r["count"]
        r["tier"] = tier_of(r["count"])
        keys = {lf["key"] for lf in r["leaves"]}
        for lf in r["leaves"]:
            industries[lf["key"]]["regions"].append(r["slug"])
            if lf["published"]:
                industries[lf["key"]]["published"] += 1
            industries[lf["key"]]["weeks"].append(lf["weeks_measured"])
        r["missing"] = [k for k in industries if k not in keys]

    # 업종 통계
    for k, ind in industries.items():
        ind["coverage"] = len(ind["regions"])
        ind["missing_regions"] = total_regions - ind["coverage"]
        ind["missing_slugs"] = [r["slug"] for r in regions if r["slug"] not in ind["regions"]]
        ind["weeks_min"] = min(ind["weeks"]) if ind["weeks"] else 0
        ind["weeks_max"] = max(ind["weeks"]) if ind["weeks"] else 0

    # 순위: 동네(업종 수 내림차순, 이름 가나다), 업종(커버리지 내림차순, 이름 가나다)
    regions.sort(key=lambda r: (-r["count"], r["name"]))
    for i, r in enumerate(regions, 1):
        r["rank"] = i
    ind_sorted = sorted(industries.values(), key=lambda i: (-i["coverage"], i["name"]))
    for i, ind in enumerate(ind_sorted, 1):
        ind["rank"] = i
    ind_sorted_all = ind_sorted

    reg_by_slug = {r["slug"]: r for r in regions}
    # 동네별 빠진 업종: 널리 묻는 순
    for r in regions:
        r["missing_sorted"] = sorted((industries[k] for k in r["missing"]), key=lambda i: (-i["coverage"], i["name"]))
        r["missing_by_field"] = []
        for fk in FIELD_ORDER:
            items = [ind for ind in r["missing_sorted"] if ind["field"] == fk]
            if items:
                r["missing_by_field"].append({"key": fk, "label": FIELD_LABEL.get(fk, cats.get(fk, {}).get("name_ko", fk)), "items": items})
        r["measured_sorted"] = sorted((industries[lf["key"]] for lf in r["leaves"]), key=lambda i: (-i["coverage"], i["name"]))
        r["measured_by_field"] = []
        for fk in FIELD_ORDER:
            items = [ind for ind in r["measured_sorted"] if ind["field"] == fk]
            if items:
                r["measured_by_field"].append({"key": fk, "label": FIELD_LABEL.get(fk, cats.get(fk, {}).get("name_ko", fk)), "items": items})
        r["popular_missing"] = [ind for ind in r["missing_sorted"] if ind["coverage"] >= 50]
        r["fields_measured"] = len(r["measured_by_field"])
        r["fields_missing"] = len([f for f in FIELD_ORDER if any(ind["field"] == f for ind in r["missing_sorted"])])
        r["examples"] = [ind["name"] for ind in r["missing_sorted"][:4]]

    # 분야
    fields = []
    for fk in FIELD_ORDER:
        items = [ind for ind in ind_sorted_all if ind["field"] == fk]
        if not items:
            continue
        cov_sum = sum(i["coverage"] for i in items)
        fields.append({
            "key": fk,
            "label": FIELD_LABEL.get(fk, cats.get(fk, {}).get("name_ko", fk)),
            "short": FIELD_SHORT.get(fk, fk),
            "items": items,
            "n": len(items),
            "avg_per_region": round(cov_sum / total_regions, 1),
        })
    fields_by_key = {f["key"]: f for f in fields}

    # 시도
    prov_map = defaultdict(list)
    for r in regions:
        prov_map[r["province"]].append(r)
    provinces = []
    for pname in PROVINCE_ORDER:
        rs = prov_map.get(pname, [])
        if not rs:
            continue
        pairs = sum(r["count"] for r in rs)
        provinces.append({
            "name": pname,
            "regions": rs,
            "n": len(rs),
            "pairs": pairs,
            "avg": round(pairs / len(rs), 1),
        })
    # 시도 평균 순위
    for i, p in enumerate(sorted(provinces, key=lambda p: -p["avg"]), 1):
        p["avg_rank"] = i

    # ---- 분야별 공백·서울 통계 (v2에서 추가)
    region_keys = {r["slug"]: {lf["key"] for lf in r["leaves"]} for r in regions}
    for f in fields:
        fkeys = [it["key"] for it in f["items"]]
        f["zero_slugs"] = [r["slug"] for r in regions if not any(k in region_keys[r["slug"]] for k in fkeys)]
        f["zero_count"] = len(f["zero_slugs"])
        f["seoul_zero"] = sum(1 for sl in f["zero_slugs"] if sl.startswith("seoul-"))
        f["seoul_max"] = max((sum(1 for k in fkeys if k in region_keys[r["slug"]]) for r in regions if r["slug"].startswith("seoul-")), default=0)
    for r in regions:
        r["empty_fields"] = sum(1 for f in fields if r["slug"] in set(f["zero_slugs"]))
        r["field_filled"] = len(fields) - r["empty_fields"]
        r["coverage_pct"] = round(r["count"] / total_industries * 100, 1)
        r["top_pct"] = round(r["rank"] / total_regions * 100)
    seoul_sorted = sorted([r for r in regions if r["province"] == "서울특별시"], key=lambda r: (-r["count"], r["name"]))
    for i, r in enumerate(seoul_sorted, 1):
        r["seoul_rank"] = i
    for ind in ind_sorted_all:
        ind["seoul_coverage"] = sum(1 for sl in ind["regions"] if sl.startswith("seoul-"))
    seoul_absent = [i for i in ind_sorted_all if i["seoul_coverage"] == 0]
    seoul_fields_zero_most = sorted(fields, key=lambda f: -f["seoul_zero"])[:4]

    # 통계
    counts = [r["count"] for r in regions]
    pub_total = sum(r["published"] for r in regions)
    unpub_total = total_pairs - pub_total
    seoul = prov_map.get("서울특별시", [])
    seoul_pairs = sum(r["count"] for r in seoul)
    gyeonggi = prov_map.get("경기도", [])

    # 분포 (막대 히스토그램)
    hist = Counter(tier_of(c) for c in counts)

    # 공개 전 쌍
    unpub_by_industry = Counter()
    unpub_pairs = []
    for r in regions:
        for lf in r["leaves"]:
            if not lf["published"]:
                unpub_by_industry[lf["key"]] += 1
                unpub_pairs.append({"region": r["slug"], "region_name": r["name"], "key": lf["key"], "industry": industries[lf["key"]]["name"]})
    unpub_industry_list = [{"key": k, "name": industries[k]["name"], "n": n} for k, n in unpub_by_industry.most_common()]

    # 업종 커버리지 상·하
    top_industries = ind_sorted_all[:6]
    bottom_industries = ind_sorted_all[-6:][::-1]
    full_cover = [i for i in ind_sorted_all if i["coverage"] == total_regions]
    rare = [i for i in ind_sorted_all if i["coverage"] <= 3]

    # weeks_measured 분포
    wm = Counter(lf["weeks_measured"] for r in regions for lf in r["leaves"])

    # ---- 인구 교차 결합 (행정안전부 주민등록 인구, data/population.json) ----
    pop_path = ROOT / "data" / "population.json"
    pop_data = json.loads(pop_path.read_text(encoding="utf-8"))
    pop_regions = pop_data["regions"]
    national_pop = int(pop_data["national"]["population"])
    # 질문 쌍 수는 /regions의 leaves 합계(3,591). 전국 기준선 = 질문 쌍 ÷ 전국 주민등록 인구 × 100,000.
    national_density = total_pairs / national_pop * 100000
    for r in regions:
        pe = pop_regions.get(r["slug"])
        if not pe:
            raise KeyError(f"population.json에 없는 동네: {r['slug']}")
        r["population"] = int(pe["population"])
        r["pop_name"] = pe.get("mois_name", "")
        r["pop_code"] = pe.get("mois_code", "")
        r["pop_method"] = pe.get("method", "direct")
        r["pop_parts"] = pe.get("parts")
        r["center"] = pe.get("center")
        r["center_source"] = pe.get("center_source", "")
        r["density"] = round(r["count"] / r["population"] * 100000, 2) if r["population"] else 0.0
        r["density_ratio"] = round(r["density"] / national_density, 2) if r["population"] else 0.0
        r["expected"] = round(r["population"] * national_density / 100000, 1)
        r["deficit"] = round(r["expected"] - r["count"], 1)
    for i, r in enumerate(sorted(regions, key=lambda x: (x["density"], -x["population"], x["name"])), 1):
        r["density_rank"] = i
    for r in regions:
        r["density_rank_high"] = total_regions - r["density_rank"] + 1  # 1위 = 질문 밀도가 가장 촘촘한 곳, 75위 = 가장 낮은 곳
    for i, r in enumerate(sorted(regions, key=lambda x: (-x["deficit"], x["name"])), 1):
        r["deficit_rank"] = i
    seoul_regs_for_pop = [r for r in regions if r["province"] == "서울특별시"]
    seoul_pop = sum(r["population"] for r in seoul_regs_for_pop)
    seoul_pairs_for_pop = sum(r["count"] for r in seoul_regs_for_pop)
    seoul_density = seoul_pairs_for_pop / seoul_pop * 100000 if seoul_pop else 0
    mean_density = sum(r["density"] for r in regions) / len(regions)

    def pop_row(r):
        return {
            "slug": r["slug"], "short": r["short"], "name": r["name"], "list_name": r["list_name"], "province": r["province"],
            "population": r["population"], "count": r["count"], "density": r["density"], "expected": r["expected"], "deficit": r["deficit"],
            "density_rank": r["density_rank"], "density_rank_high": r["density_rank_high"], "deficit_rank": r["deficit_rank"], "density_ratio": r["density_ratio"],
            "seoul": r["province"] == "서울특별시", "mois_name": r["pop_name"], "mois_code": r["pop_code"],
            "pop_method": r["pop_method"], "pop_parts": r["pop_parts"],
            "gr_url": f"https://www.genrank.com/ko-kr/r/{r['slug']}",
        }

    by_density = sorted(regions, key=lambda x: (x["density"], x["name"]))
    by_deficit = sorted(regions, key=lambda x: (-x["deficit"], x["name"]))
    by_density_desc = sorted(regions, key=lambda x: (-x["density"], x["name"]))
    seoul_by_density = sorted(seoul_regs_for_pop, key=lambda x: (x["density"], x["name"]))
    pop_block = {
        "source": pop_data["source"],
        "center_source": pop_data["center_source"],
        "national": pop_data["national"],
        "national_pop": national_pop,
        "national_density": round(national_density, 2),
        "national_density_raw": national_density,
        "seoul_pop": seoul_pop,
        "seoul_pairs": seoul_pairs_for_pop,
        "seoul_density": round(seoul_density, 2),
        "mean_density": round(mean_density, 2),
        "applied": len(regions),
        "top10_low": [pop_row(r) for r in by_density[:10]],
        "top10_deficit": [pop_row(r) for r in by_deficit[:10]],
        "top5_high": [pop_row(r) for r in by_density_desc[:5]],
        "seoul_top5_low": [pop_row(r) for r in seoul_by_density[:5]],
        "below_national": sum(1 for r in regions if r["density"] < national_density),
        "seoul_below_national": sum(1 for r in seoul_regs_for_pop if r["density"] < national_density),
        "scatter": [{"slug": r["slug"], "short": r["short"], "name": r["name"], "population": r["population"], "count": r["count"],
                     "density": r["density"], "seoul": r["province"] == "서울특별시", "density_rank": r["density_rank"]} for r in regions],
    }

    model = {
        "week": week,
        "population": pop_block,
        "methodology": {
            "version": methodology["current"]["version"],
            "effective_from": methodology["current"]["effective_from"],
            "url": methodology.get("url", ""),
            "publish_gate": methodology.get("publish_gate", ""),
        },
        "models": [{"name": m["name"], "weight": m["weight"], "model_id": m.get("model_id", "")} for m in models_regional],
        "models_national_n": len(models_national),
        "regions": regions,
        "industries": ind_sorted_all,
        "fields": fields,
        "provinces": provinces,
        "seoul_layout": SEOUL_LAYOUT,
        "korea_layout": KOREA_LAYOUT,
        "seoul_grid": SEOUL_GRID,
        "korea_grid": KOREA_GRID,
        "tier_label": TIER_LABEL,
        "stats": {
            "regions": total_regions,
            "industries": total_industries,
            "pairs": total_pairs,
            "published": pub_total,
            "unpublished": unpub_total,
            "published_pct": round(pub_total / total_pairs * 100, 1),
            "published_pct2": round(pub_total / total_pairs * 100, 2),
            "unpublished_pct": round(unpub_total / total_pairs * 100, 2),
            "nonseoul_avg": round((total_pairs - seoul_pairs) / (total_regions - len(seoul)), 1) if len(seoul) < total_regions else 0,
            "seoul_share_pct": round(seoul_pairs / total_pairs * 100, 1),
            "seoul_min": min(r["count"] for r in seoul) if seoul else 0,
            "seoul_max": max(r["count"] for r in seoul) if seoul else 0,
            "seoul_ratio": round(max(r["count"] for r in seoul) / min(r["count"] for r in seoul), 1) if seoul else 0,
            "seoul_absent_n": len(seoul_absent),
            "mean": round(total_pairs / total_regions, 1),
            "median": sorted(counts)[len(counts) // 2],
            "min": min(counts),
            "max": max(counts),
            "seoul_n": len(seoul),
            "seoul_pairs": seoul_pairs,
            "seoul_avg": round(seoul_pairs / len(seoul), 1) if seoul else 0,
            "gyeonggi_avg": round(sum(r["count"] for r in gyeonggi) / len(gyeonggi), 1) if gyeonggi else 0,
            "hist": {str(k): hist.get(k, 0) for k in (1, 2, 3, 4, 5)},
            "weeks_dist": {str(k): v for k, v in sorted(wm.items())},
            "weeks3": wm.get(3, 0),
        },
        "summaries": {
            "unpub_by_industry": unpub_industry_list,
            "unpub_pairs": unpub_pairs,
            "top_industries": [{"key": i["key"], "name": i["name"], "coverage": i["coverage"]} for i in top_industries],
            "bottom_industries": [{"key": i["key"], "name": i["name"], "coverage": i["coverage"]} for i in bottom_industries],
            "full_cover": [{"key": i["key"], "name": i["name"]} for i in full_cover],
            "rare": [{"key": i["key"], "name": i["name"], "coverage": i["coverage"]} for i in rare],
            "seoul_absent": [{"key": i["key"], "name": i["name"], "coverage": i["coverage"]} for i in seoul_absent],
            "seoul_absent_top": [{"key": i["key"], "name": i["name"], "coverage": i["coverage"], "seoul_coverage": i["seoul_coverage"]} for i in seoul_absent[:6]],
            "seoul_top": [{"slug": r["slug"], "short": r["short"], "count": r["count"]} for r in seoul_sorted[:5]],
            "seoul_bottom": [{"slug": r["slug"], "short": r["short"], "count": r["count"]} for r in seoul_sorted[-5:]],
            "seoul_fields_zero_most": [{"key": f["key"], "label": f["label"], "short": f["short"], "seoul_zero": f["seoul_zero"], "n": f["n"]} for f in seoul_fields_zero_most],
        },
        "reg_by_slug": reg_by_slug,
        "ind_by_key": industries,
        "fields_by_key": fields_by_key,
    }
    return model


if __name__ == "__main__":
    m = build_model()
    s = m["stats"]
    print(json.dumps({"week": m["week"], "stats": s}, ensure_ascii=False, indent=1))
    print("industries", len(m["industries"]), "fields", [(f["label"], f["n"]) for f in m["fields"]])
    print("provinces", [(p["name"], p["n"], p["avg"], p["avg_rank"]) for p in m["provinces"]])
    print("unpub", m["summaries"]["unpub_by_industry"][:8])
    print("full cover", [x["name"] for x in m["summaries"]["full_cover"]])
    print("rare", [(x["name"], x["coverage"]) for x in m["summaries"]["rare"]])
    print("proposal missing:", [k for k in m["ind_by_key"] if k not in PROPOSAL_NAME])
    print("layout missing:", [r["slug"] for r in m["regions"] if r["slug"].startswith("seoul-") and r["slug"] not in SEOUL_LAYOUT],
          [r["slug"] for r in m["regions"] if not r["slug"].startswith("seoul-") and r["slug"] not in KOREA_LAYOUT])
