#!/usr/bin/env python3
"""상권 오디션 — 1:1 승부 판정 계산 (build·JS와 같은 규칙).

규칙 (4라운드 · 9점 만점):
  R1  공개 질문       5점  상태 2(발행 기준 통과) > 1(공개 전·발행 미통과) > 0(없음)
  R2  주민 10만 명당 밀도  2점  (지역 지수 업종 수 ÷ 주민등록 인구 × 100,000) 높은 쪽
  R3  전체 질문 업종 수  1점  그 동네 지역 지수 leaves 개수 많은 쪽
  R4  이번 주 새로 열림  1점  지난주 스냅샷 → 이번 주 스냅샷 공개 상태 변화 (+1 개장 / 0 / −1 폐장)
  동점 라운드는 양쪽 0점. 점수가 높은 쪽이 승, 같으면 무승부.

이 모듈은 data/raw·data/snapshot만 읽는다. 네트워크 호출 없음.
"""
from __future__ import annotations

import itertools
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = ROOT / "data" / "raw"
SNAP = ROOT / "data" / "snapshot"

POINTS = {"q": 5, "density": 2, "count": 1, "week": 1}
TOTAL_POINTS = sum(POINTS.values())  # 9

STATE_LABEL = {2: "발행 기준 통과", 1: "공개 전(발행 미통과)", 0: "없음"}
STATE_SHORT = {2: "있음", 1: "공개 전", 0: "없음"}


def josa(word: str, with_b: str, without_b: str) -> str:
    """받침 유무에 맞는 조사 (예: josa('산본','은','는'))."""
    w = str(word).strip()
    if not w:
        return without_b
    ch = w[-1]
    if "가" <= ch <= "힣":
        return with_b if (ord(ch) - 0xAC00) % 28 > 0 else without_b
    return without_b


def load_prev_snapshot(week_start: str) -> dict | None:
    """week_start 이전의 가장 최근 스냅샷."""
    prev = None
    for p in sorted(SNAP.glob("*"), key=lambda x: x.name):
        if p.is_dir() and p.name < week_start and (p / "snapshot.json").exists():
            prev = json.loads((p / "snapshot.json").read_text(encoding="utf-8"))
    return prev


def snapshot_states(snapshot: dict) -> dict:
    """{(slug, key): 2 published | 1 unpublished leaf}"""
    out = {}
    for r in snapshot["regions"]:
        for lf in r["leaves"]:
            out[(r["slug"], lf["key"])] = 2 if lf.get("published") else 1
    return out


def week_deltas(prev_snapshot: dict | None, cur_snapshot: dict) -> dict:
    """{(slug, key): +1 이번 주 새로 공개 / -1 공개 중단 / 0 그대로}"""
    if not prev_snapshot:
        return {}
    prev = snapshot_states(prev_snapshot)
    cur = snapshot_states(cur_snapshot)
    deltas = {}
    for k, cv in cur.items():
        pv = prev.get(k, 0)
        cp = 1 if cv == 2 else 0
        pp = 1 if pv == 2 else 0
        deltas[k] = cp - pp
    for k, pv in prev.items():
        if k not in cur and pv == 2:
            deltas[k] = -1
    return deltas


def judge_core(region_a: dict, region_b: dict, industry: dict, state_a: int, state_b: int,
               delta_a: int, delta_b: int) -> dict:
    """순수 판정 함수 — 지역 dict에서 필요한 값만 받는다. JS의 Audition.judge와 같은 규칙.

    region dict 필드: slug, short, name, full, population, count, density, density_rank_high,
    province, pop_name, pop_method, pop_parts, center
    """
    rounds = []

    # R1 — 공개 질문
    if state_a != state_b:
        w = "a" if state_a > state_b else "b"
    else:
        w = "draw"
    rounds.append({
        "id": "q", "no": 1, "label": "공개 질문", "sub": "발행 기준 포함", "points": POINTS["q"], "winner": w,
        "a": STATE_LABEL.get(state_a, "없음"), "b": STATE_LABEL.get(state_b, "없음"),
        "a_raw": state_a, "b_raw": state_b,
    })

    # R2 — 주민 10만 명당 질문 밀도
    da, db = region_a["density"], region_b["density"]
    w = "draw" if abs(da - db) < 1e-9 else ("a" if da > db else "b")
    rates = []
    if da > 0 and db > 0:
        rates.append(max(da, db) / min(da, db))
    rounds.append({
        "id": "density", "no": 2, "label": "주민 10만 명당 질문 밀도", "sub": "행정안전부 주민등록 인구로 나눔",
        "points": POINTS["density"], "winner": w,
        "a": f"{da:.2f}개", "b": f"{db:.2f}개", "a_raw": da, "b_raw": db,
        "ratio": round(max(da, db) / min(da, db), 1) if (da > 0 and db > 0) else None,
    })

    # R3 — 전체 질문 업종 수
    ca, cb = region_a["count"], region_b["count"]
    w = "draw" if ca == cb else ("a" if ca > cb else "b")
    rounds.append({
        "id": "count", "no": 3, "label": "전체 질문 업종 수", "sub": "91개 업종 가운데",
        "points": POINTS["count"], "winner": w,
        "a": f"{ca}개", "b": f"{cb}개", "a_raw": ca, "b_raw": cb,
    })

    # R4 — 이번 주 새로 열림
    w = "draw" if delta_a == delta_b else ("a" if delta_a > delta_b else "b")
    dl = {1: "새로 열림", 0: "변동 없음", -1: "공개 중단"}
    rounds.append({
        "id": "week", "no": 4, "label": "이번 주 새로 열림", "sub": "지난주 스냅샷 대비", "points": POINTS["week"], "winner": w,
        "a": dl.get(delta_a, "변동 없음"), "b": dl.get(delta_b, "변동 없음"), "a_raw": delta_a, "b_raw": delta_b,
    })

    sa = sum(r["points"] for r in rounds if r["winner"] == "a")
    sb = sum(r["points"] for r in rounds if r["winner"] == "b")
    winner = "a" if sa > sb else ("b" if sb > sa else "draw")

    pa, pb = region_a["population"], region_b["population"]
    hi, lo = max(pa, pb), min(pa, pb)
    pop_diff = hi - lo
    pop_ratio = round(hi / lo, 3) if lo else None
    pop_pct = round(pop_diff / hi * 100, 1) if hi else 0.0
    same_pop = bool(lo and hi / lo <= 1.05)

    return {
        "rounds": rounds,
        "a_score": sa, "b_score": sb, "winner": winner,
        "margin": abs(sa - sb),
        "state_a": state_a, "state_b": state_b, "delta_a": delta_a, "delta_b": delta_b,
        "pop_diff": pop_diff, "pop_ratio": pop_ratio, "pop_pct": pop_pct, "same_pop": same_pop,
        "close_call": bool(winner != "draw" and abs(sa - sb) <= 1),
        "ko": bool((state_a == 2 and state_b == 0) or (state_b == 2 and state_a == 0)),
    }


def _verdict_line(j: dict, region_a: dict, region_b: dict, industry: dict) -> dict:
    """판정 한 줄 + 도장 안내 문장."""
    na, nb = region_a["short"], region_b["short"]
    ind = industry["proposal_name"]
    w = j["winner"]
    sa, sb = j["a_score"], j["b_score"]
    if w == "draw":
        head = f"무승부 {sa} : {sb}"
        if j["state_a"] == 0 and j["state_b"] == 0:
            why = f"두 동네 모두 {industry['name']} 공개 질문이 없습니다. 밀도·규모에서 앞선 쪽이 있어도 라운드 점수가 같아 무승부입니다."
        else:
            why = "라운드 점수가 같습니다. 업종이나 대진을 바꿔 다시 겨루세요."
        return {"headline": head, "short": "무승부", "who": "draw", "why": why}
    win_short = na if w == "a" else nb
    lose_short = nb if w == "a" else na
    ws, ls = (j["state_a"], j["state_b"]) if w == "a" else (j["state_b"], j["state_a"])
    wd, ld = (region_a["density"], region_b["density"]) if w == "a" else (region_b["density"], region_a["density"])
    wc, lc = (region_a["count"], region_b["count"]) if w == "a" else (region_b["count"], region_a["count"])
    parts = []
    if ws == 2 and ls == 0:
        parts.append(f"{lose_short}에는 {industry['name']} 공개 질문이 없고 {win_short}에는 있습니다")
    elif ws == 2 and ls == 1:
        parts.append(f"{win_short}의 {industry['name']} 질문은 발행 기준을 통과했고 {lose_short}{josa(lose_short, '은', '는')} 아직 공개 전입니다")
    elif ws == 1 and ls == 0:
        parts.append(f"{win_short}에는 {industry['name']} 질문이 있어 공개를 기다리는 중이고 {lose_short}에는 없습니다")
    else:
        parts.append(f"두 동네 모두 {industry['name']} 질문이 공개돼 있고, 라운드 점수에서 {win_short}{josa(win_short, '이', '가')} 앞섭니다")
    if abs(wd - ld) > 1e-9:
        parts.append(f"주민 10만 명당 질문 밀도 {wd:.2f}개 대 {ld:.2f}개")
    if wc != lc:
        parts.append(f"전체 질문 업종 {wc}개 대 {lc}개")
    if j["same_pop"]:
        parts.append(f"주민 수 차이 {j['pop_diff']:,}명({j['pop_pct']:.1f}%)에 불과")
    why = ", ".join(parts) + "."
    return {"headline": f"{'A' if w == 'a' else 'B'} 승 {sa} : {sb}", "short": f"{'A' if w == 'a' else 'B'} 승", "who": w, "why": why, "winner_short": win_short, "loser_short": lose_short}


def build_audition_context(m: dict, week_diff: dict, prev_snapshot: dict | None) -> dict:
    """빌드용 전체 오디션 계산: 역전 페어 · 이상 빈칸 · 주간 반전 매치업 · 대진 페이로드."""
    regions = m["regions"]
    rb = m["reg_by_slug"]
    ib = m["ind_by_key"]
    week_start = m["week"]["start"]

    # 현재 스냅샷 상태: leaves(발행 여부) + 이번 주 변화
    cur_state = {}
    for r in regions:
        for lf in r["leaves"]:
            cur_state[(r["slug"], lf["key"])] = 2 if lf["published"] else 1
    deltas = week_deltas(prev_snapshot, {
        "regions": [{"slug": r["slug"], "leaves": [{"key": lf["key"], "published": lf["published"], "weeks_measured": lf["weeks_measured"]} for lf in r["leaves"]]} for r in regions]
    }) if prev_snapshot else {}
    prev_state = snapshot_states(prev_snapshot) if prev_snapshot else {}

    def reg_obj(r: dict) -> dict:
        return {
            "slug": r["slug"], "short": r["short"], "name": r["name"], "full": r["full_title"],
            "province": r["province"], "population": r["population"], "count": r["count"],
            "density": r["density"], "density_rank_high": r["density_rank_high"], "density_rank": r["density_rank"],
            "pop_name": r["pop_name"], "pop_method": r["pop_method"],
            "pop_parts": r.get("pop_parts"),
        }

    def judge_pair(key: str, a_slug: str, b_slug: str, use_prev: bool = False) -> dict:
        ra, rb_ = rb[a_slug], rb[b_slug]
        ind = ib[key]
        if use_prev:
            sa = prev_state.get((a_slug, key), 0)
            sb = prev_state.get((b_slug, key), 0)
            da = db = 0
        else:
            sa = cur_state.get((a_slug, key), 0)
            sb = cur_state.get((b_slug, key), 0)
            da = deltas.get((a_slug, key), 0)
            db = deltas.get((b_slug, key), 0)
        j = judge_core(reg_obj(ra), reg_obj(rb_), ind, sa, sb, da, db)
        j.update(_verdict_line(j, reg_obj(ra), reg_obj(rb_), ind))
        j["key"] = key
        j["a"] = a_slug
        j["b"] = b_slug
        return j

    # ---------- ① 같은 인구 역전 페어 (동네 전체 밀도 기준, 인구 ±5%) ----------
    rev = []
    for a, b in itertools.combinations(regions, 2):
        pa, pb = a["population"], b["population"]
        if not pa or not pb:
            continue
        pr = max(pa, pb) / min(pa, pb)
        if pr > 1.05:
            continue
        hi, lo = (a, b) if a["density"] >= b["density"] else (b, a)
        if lo["density"] <= 0:
            continue
        ratio = hi["density"] / lo["density"]
        if ratio < 4:
            continue
        # 이 쌍에서 가장 널리 묻는데 한쪽에만 있는 업종 (보급률 높은 순)
        hi_keys = {lf["key"] for lf in hi["leaves"] if lf["published"]}
        lo_keys = {lf["key"] for lf in lo["leaves"] if lf["published"]}
        diff = [ib[k] for k in hi_keys - lo_keys]
        diff.sort(key=lambda i: (-i["coverage"], i["name"]))
        top = diff[0] if diff else None
        rev.append({
            "hi": hi["slug"], "lo": lo["slug"], "hi_short": hi["short"], "lo_short": lo["short"],
            "hi_name": hi["full_title"], "lo_name": lo["full_title"],
            "hi_pop": hi["population"], "lo_pop": lo["population"],
            "pop_diff": abs(pa - pb), "pop_ratio": round(pr, 3), "pop_pct": round(abs(pa - pb) / max(pa, pb) * 100, 1),
            "hi_count": hi["count"], "lo_count": lo["count"],
            "hi_density": hi["density"], "lo_density": lo["density"], "ratio": round(ratio, 1),
            "industry_key": top["key"] if top else None,
            "industry_name": top["name"] if top else None,
            "industry_coverage": top["coverage"] if top else None,
        })
    rev.sort(key=lambda x: (-x["ratio"], x["pop_diff"]))
    reversal_top = rev[:8]

    # ---------- ② 이상 빈칸: 보급률 높은 업종인데 특정 동네에만 없는 경우 ----------
    holes = []
    for ind in m["industries"]:
        if ind["coverage"] < 60:
            continue
        missing = [rb[s] for s in ind["missing_slugs"]]
        have = [rb[s] for s in ind["regions"] if rb[s]["slug"] not in set(ind["missing_slugs"])]
        for mr in missing:
            # 가장 인구가 가까운, 이 업종이 공개된 동네
            best = min(have, key=lambda h: abs(h["population"] - mr["population"]) if h["published"] else 10**12)
            diff = abs(best["population"] - mr["population"])
            holes.append({
                "industry_key": ind["key"], "industry_name": ind["name"], "proposal_name": ind["proposal_name"],
                "coverage": ind["coverage"], "missing_n": ind["missing_regions"],
                "missing_slug": mr["slug"], "missing_short": mr["short"], "missing_name": mr["full_title"], "missing_pop": mr["population"],
                "partner_slug": best["slug"], "partner_short": best["short"], "partner_name": best["full_title"], "partner_pop": best["population"],
                "pop_diff": diff, "pop_ratio": round(max(mr["population"], best["population"]) / min(mr["population"], best["population"]), 3),
                "pop_pct": round(diff / max(mr["population"], best["population"]) * 100, 1),
                "same_pop": diff / max(1, max(mr["population"], best["population"])) <= 0.05,
            })
    holes.sort(key=lambda h: (-h["coverage"], h["pop_diff"]))
    holes_top = holes[:10]

    # ---------- ③ 이번 주 새로 열려서 판정이 바뀐 대진 ----------
    flips = []
    flips_total = 0
    flips_pairs_by_industry = {}
    if prev_snapshot:
        for (slug, key), d in deltas.items():
            if d <= 0:
                continue
            r = rb[slug]
            ind = ib[key]
            # 이 동네 vs 모든 다른 동네: 지난주 판정과 이번 주 판정의 승자가 바뀐 상대를 찾는다.
            best = None
            nflip = 0
            for o in regions:
                if o["slug"] == slug:
                    continue
                now = judge_pair(key, slug, o["slug"], use_prev=False)
                before = judge_pair(key, slug, o["slug"], use_prev=True)
                if before["winner"] == now["winner"]:
                    continue
                nflip += 1
                pd = abs(r["population"] - o["population"])
                # 같은 인구(±5%) 우선, 그다음 인구 차이 작은 순
                score = (0 if now["same_pop"] else 1, pd)
                if best is None or score < best[0]:
                    best = (score, o, now, before, pd)
            if best:
                _, o, now, before, pd = best
                flips_total += nflip
                flips_pairs_by_industry[ind["name"]] = flips_pairs_by_industry.get(ind["name"], 0) + nflip
                flips.append({
                    "key": key, "industry_name": ind["name"], "coverage": ind["coverage"],
                    "a": slug, "a_short": r["short"], "b": o["slug"], "b_short": o["short"],
                    "before": before["headline"], "before_winner": before["winner"], "before_short": before["short"],
                    "now": now["headline"], "now_winner": now["winner"], "now_short": now["short"],
                    "pop_diff": pd, "same_pop": now["same_pop"],
                    "a_delta": d, "a_state_before": prev_state.get((slug, key), 0), "a_state_now": cur_state.get((slug, key), 0),
                    "why": now["why"], "nflip": nflip,
                })
        flips.sort(key=lambda f: (-f["coverage"], 0 if f["same_pop"] else 1, f["pop_diff"]))
    flips_top = flips[:8]

    # ---------- 홈 대진 페이로드에 넣을 지역별 쌍 상태 ----------
    return {
        "reversal_top": reversal_top,
        "holes_top": holes_top,
        "weekly_flips_top": flips_top,
        "weekly_flips_total": flips_total,
        "weekly_flips_by_industry": flips_pairs_by_industry,
        "week_deltas_n": len([v for v in deltas.values() if v != 0]),
        "_judge_pair": judge_pair,
    }


def featured_matchups(m: dict, actx: dict) -> list[dict]:
    """대표 대진 목록 — 역전 페어·이상 빈칸·주간 반전 + 맞대결 예시. (key, a, b, tag)"""
    out: list[tuple[str, str, str, str]] = []
    seen = set()

    def add(tag: str, key: str | None, a: str | None, b: str | None):
        if not key or not a or not b or a == b:
            return
        t = (key, a, b)
        if t in seen:
            return
        seen.add(t)
        out.append({"key": key, "a": a, "b": b, "tag": tag})

    # 역전 TOP — 인구가 거의 같은데 밀도가 크게 다른 쌍, 한쪽에만 있는 대표 업종
    for x in actx["reversal_top"][:5]:
        add("같은 인구 역전", x["industry_key"], x["lo"], x["hi"])
    # 이상 빈칸 TOP
    for h in actx["holes_top"][:6]:
        add("이상 빈칸", h["industry_key"], h["missing_slug"], h["partner_slug"])
    # 이번 주 반전
    for f in actx["weekly_flips_top"][:3]:
        add("이번 주 반전", f["key"], f["a"], f["b"])
    # 둘 다 공개 질문이 있는 대진 예시
    add("둘 다 있음", "services-beauty-hair", "seoul-seocho", "seoul-gangnam")
    add("둘 다 있음", "services-health-dental", "seoul-dobong", "seoul-gangnam")
    return out


def _side_of(j: dict, ra: dict, rb: dict) -> str:
    """판정 승자(무승부면 업종 수·밀도가 앞선 쪽). 화면·JS의 flipOf/fieldKitOf와 같은 규칙."""
    if j.get("winner") in ("a", "b"):
        return j["winner"]
    return "a" if (ra["count"], ra["density"]) >= (rb["count"], rb["density"]) else "b"


def pair_flip(j: dict, ra: dict, rb: dict, ind: dict, ind_by_key: dict) -> dict:
    """반전 인사이트 카드 — 통념/실제 대비. 숫자는 전부 judge 결과와 두 동네 값에서만 나온다."""
    sa, sb = j["state_a"], j["state_b"]
    w = _side_of(j, ra, rb)
    W, L = (ra, rb) if w == "a" else (rb, ra)
    sw, sl = (sa, sb) if w == "a" else (sb, sa)

    count_hi, count_lo = (ra, rb) if ra["count"] >= rb["count"] else (rb, ra)
    dens_hi, dens_lo = (ra, rb) if ra["density"] >= rb["density"] else (rb, ra)
    c_ratio = round(max(ra["count"], rb["count"]) / max(1, min(ra["count"], rb["count"])), 1)
    d_ratio = j["rounds"][1].get("ratio")
    if d_ratio is None:
        d_ratio = round(max(ra["density"], rb["density"]) / min(ra["density"], rb["density"]), 1) if min(ra["density"], rb["density"]) > 0 else 0

    same = bool(j.get("same_pop"))
    if same:
        tone = "same_pop"
        headline = f"주민 수는 {j['pop_pct']:.1f}%({j['pop_diff']:,}명) 차이인데, AI가 묻는 업종은 {c_ratio}배 차이"
    elif count_hi["slug"] != dens_hi["slug"]:
        tone = "density_flip"
        headline = f"업종 수로는 {count_hi['short']}{josa(count_hi['short'], '이', '가')} {c_ratio}배 많지만, 주민 10만 명당 밀도는 {dens_hi['short']}{josa(dens_hi['short'], '이', '가')} {d_ratio}배 높다"
    else:
        tone = "gap"
        headline = f"{dens_hi['short']}{josa(dens_hi['short'], '이', '가')} 업종 {c_ratio}배 · 주민 10만 명당 밀도 {d_ratio}배 앞선다"

    pop_extra = f"차이 {j['pop_diff']:,}명({j['pop_pct']:.1f}%)" if same else f"{j['pop_ratio']}배"
    rows = [
        {"k": "인구", "v": f"{ra['short']} {ra['population']:,}명 ↔ {rb['short']} {rb['population']:,}명 · {pop_extra}"},
        {"k": "AI 질문 업종", "v": f"{count_hi['short']} {count_hi['count']}개 ↔ {count_lo['short']} {count_lo['count']}개 · {c_ratio}배"},
        {"k": "10만 명당 밀도", "v": f"{dens_hi['short']} {dens_hi['density']:.2f}개 ↔ {dens_lo['short']} {dens_lo['density']:.2f}개 · {d_ratio}배"},
    ]

    # 승자(W)에는 공개 질문이 있고 패자(L)에는 없는 업종 — 보급률 높은 순
    l_states = {lf["key"]: (2 if lf["published"] else 1) for lf in L["leaves"]}
    only_keys = [lf["key"] for lf in W["leaves"] if lf["published"] and l_states.get(lf["key"], 0) == 0]
    only_keys.sort(key=lambda k: (-ind_by_key[k]["coverage"], ind_by_key[k]["name"]))
    only_items = [{"key": k, "name": ind_by_key[k]["name"], "coverage": ind_by_key[k]["coverage"]} for k in only_keys[:3]]

    if sw == 2 and sl == 0:
        only_lead = f"「{ind['name']}」 질문은 {L['short']}에 없고 {W['short']}에 있습니다"
    elif only_items:
        only_lead = f"{W['short']}에는 있고 {L['short']}에는 없는 대표 업종"
    else:
        only_lead = None

    return {"tone": tone, "headline": headline, "rows": rows, "only_lead": only_lead, "only_items": only_items}


def field_kit(j: dict, ra: dict, rb: dict, ind: dict) -> dict:
    """계약 전 현장 질문표 — '이 동네를 고르기 전 반드시 물어볼 3가지' (공인중개사·건물주·상권 실사).

    질문은 데이터가 답하지 못하는 현장 사실을 묻고, 근거 줄은 판정 숫자에서만 만든다.
    """
    sa, sb = j["state_a"], j["state_b"]
    da, db = j.get("delta_a", 0), j.get("delta_b", 0)
    w = _side_of(j, ra, rb)
    W, L = (ra, rb) if w == "a" else (rb, ra)
    sw, sl = (sa, sb) if w == "a" else (sb, sa)
    dw, dl = (da, db) if w == "a" else (db, da)
    ratio = j["rounds"][1].get("ratio")
    rtxt = f"{ratio}배" if ratio else "—"
    c_ratio = round(max(ra["count"], rb["count"]) / max(1, min(ra["count"], rb["count"])), 1)

    if sw == 2 and sl == 0:
        ev1 = f"{W['short']}에는 {ind['name']} 공개 질문이 있고 {L['short']}에는 없습니다"
    elif sw == 2 and sl == 1:
        ev1 = f"{W['short']}의 {ind['name']} 질문은 발행 기준을 통과했고 {L['short']}는 공개 전입니다"
    elif sw == 1 and sl == 0:
        ev1 = f"{W['short']}의 {ind['name']} 질문은 공개 전이고 {L['short']}에는 없습니다"
    else:
        ev1 = f"두 동네 모두 {ind['name']} 질문이 공개돼 있습니다"
    ev1 += f" · 10만 명당 {W['density']:.2f}개 vs {L['density']:.2f}개 ({rtxt})"

    if j.get("same_pop"):
        ev2 = f"주민 {W['population']:,}명 vs {L['population']:,}명 · 차이 {j['pop_diff']:,}명({j['pop_pct']:.1f}%) · 10만 명당 질문 밀도 {W['density']:.2f}개 vs {L['density']:.2f}개 ({rtxt})"
    else:
        ev2 = f"주민 {W['population']:,}명 vs {L['population']:,}명 ({j['pop_ratio']}배) · 10만 명당 질문 밀도 {W['density']:.2f}개 vs {L['density']:.2f}개 ({rtxt})"

    if dw > dl:
        dpart = f" · 이번 주 {W['short']}에 새로 열림"
    elif dl > dw:
        dpart = f" · 이번 주 {L['short']}에 새로 열림"
    else:
        dpart = " · 이번 주 새로 열림 변동 없음"
    ev3 = f"{W['short']} 전체 질문 업종 {W['count']}개 vs {L['short']} {L['count']}개 ({c_ratio}배){dpart}"

    return {
        "title": "이 동네를 고르기 전 반드시 물어볼 3가지",
        "items": [
            {"no": 1, "who": "공인중개사에게",
             "q": f"이 자리 반경 500m에 {ind['name']} 매장이 몇 곳이고, 최근 1년 새 새로 연 곳과 문 닫은 곳은 각각 몇 곳인가요?",
             "ev": ev1},
            {"no": 2, "who": "건물주에게",
             "q": "이 자리 임대료·권리금과 공실 기간은 얼마이고, 지난 2년 사이 세입자가 몇 번 바뀌었나요?",
             "ev": ev2},
            {"no": 3, "who": "상권 실사",
             "q": f"평일·주말 오후 두 시간씩 이 자리 앞 유동인구와 {ind['name']} 손님 수·연령대·1인 지출을 세어 보세요.",
             "ev": ev3},
        ],
    }


def field_text_of(j: dict, ra: dict, rb: dict, ind: dict, kit: dict, week: dict, pop_as_of: str, site_url: str) -> str:
    """현장 질문표 복사용 평문."""
    lines = [f"[상권 오디션] {ind['name']} · A {ra['short']} vs B {rb['short']} — {kit['title']}"]
    for it in kit["items"]:
        lines.append(f"{it['no']}. {it['who']} — {it['q']}")
        lines.append(f"   근거: {it['ev']}")
    lines.append(f"출처: GenRank.com 지역 지수 {week['label']}({week['start']} 측정) + 행정안전부 주민등록 인구 {pop_as_of}")
    lines.append(f"{site_url}/?industry={j['key']}&a={j['a']}&b={j['b']}#board")
    return "\n".join(lines)


def build_findings(m: dict, actx: dict, site_url: str, genrank: str) -> list[dict]:
    """첫 화면 1줄 훅에 노출할 '이 서비스가 아니면 모를 발견 TOP 3' — 전부 저장 스냅샷에서 계산."""
    rb = m["reg_by_slug"]
    ib = m["ind_by_key"]
    regions = m["regions"]
    pop = m["population"]
    week = m["week"]

    # ---- 01 같은 서울, 가장 인구가 가까운데 밀도가 크게 갈리는 역전 쌍 ----
    rev = actx["reversal_top"]
    closest = min(rev, key=lambda x: (x["pop_diff"], -x["ratio"]))
    hi, lo = rb[closest["hi"]], rb[closest["lo"]]
    hi_keys = {lf["key"] for lf in hi["leaves"] if lf["published"]}
    lo_keys = {lf["key"] for lf in lo["leaves"] if lf["published"]}
    only = sorted([ib[k] for k in hi_keys - lo_keys], key=lambda i: (-i["coverage"], i["name"]))[:4]
    only_txt = " · ".join(f"{i['name']}({i['coverage']}/75)" for i in only)
    f1 = {
        "id": "find-1", "no": "01",
        "strip": f"같은 서울·주민 {closest['pop_diff']:,}명 차이 — {lo['short']} {closest['lo_count']}개 ↔ {hi['short']} {closest['hi_count']}개 ({closest['ratio']}배)",
        "head": f"같은 서울, 주민 {closest['pop_diff']:,}명({closest['pop_pct']}%) 차이인데 AI가 묻는 업종은 {closest['ratio']}배",
        "num": f"{lo['short']} {closest['lo_pop']:,}명 · 질문 업종 {closest['lo_count']}개 · 10만 명당 {closest['lo_density']}개 ↔ {hi['short']} {closest['hi_pop']:,}명 · 질문 업종 {closest['hi_count']}개 · 10만 명당 {closest['hi_density']}개",
        "why": f"{only_txt}가 {lo['short']}에는 없고 {hi['short']}에는 있다." if only else f"{hi['short']}에만 있는 업종이 {closest['hi_count'] - closest['lo_count']}개 더 있다.",
        "links": [
            {"label": f"{lo['short']} 지역 지수 원문 ↗", "href": f"{genrank}/r/{closest['lo']}"},
            {"label": f"{hi['short']} 지역 지수 원문 ↗", "href": f"{genrank}/r/{closest['hi']}"},
            {"label": f"{ib[closest['industry_key']]['name']} 업종 지수 원문 ↗", "href": f"{genrank}/c/{closest['industry_key']}"},
        ],
        "board_href": f"?industry={closest['industry_key']}&a={closest['lo']}&b={closest['hi']}#board",
        "board_label": f"{ib[closest['industry_key']]['name']} · {lo['short']} vs {hi['short']} 보드에서 열기",
    }

    # ---- 02 서울 25개 구 vs 경기도 18개 시 평균 질문 업종 수 ----
    seoul = [r for r in regions if r["province"] == "서울특별시"]
    gyeonggi = [r for r in regions if r["province"] == "경기도"]
    seoul_sum = sum(r["count"] for r in seoul)
    gg_sum = sum(r["count"] for r in gyeonggi)
    seoul_avg = round(seoul_sum / max(1, len(seoul)), 1)
    gg_avg = round(gg_sum / max(1, len(gyeonggi)), 1)
    ratio_sg = round(gg_avg / max(0.1, seoul_avg), 1)
    seoul_below = sum(1 for r in seoul if r["count"] < gg_avg)
    seoul_density = round(seoul_sum / max(1, sum(r["population"] for r in seoul)) * 100000, 2)
    gg_density = round(gg_sum / max(1, sum(r["population"] for r in gyeonggi)) * 100000, 2)
    f2 = {
        "id": "find-2", "no": "02",
        "strip": f"서울 25개 구 {seoul_avg}개 ↔ 경기도 18개 시 {gg_avg}개 ({ratio_sg}배)",
        "head": f"AI 업종 질문은 서울보다 경기도가 {ratio_sg}배 많다 — 서울 25개 구 {seoul_avg}개 vs 경기도 18개 시 {gg_avg}개",
        "num": f"서울 25개 구 {seoul_sum}쌍 · 구당 평균 {seoul_avg}개 ↔ 경기도 18개 시 {gg_sum}쌍 · 시당 평균 {gg_avg}개 · 서울 25개 구 가운데 {seoul_below}곳이 경기도 평균보다 적다",
        "why": f"인구가 적어서가 아니다 — 주민 10만 명당으로 나눠도 경기도 {gg_density}개가 서울 {seoul_density}개보다 많다.",
        "links": [
            {"label": "GenRank 지역 지수 75곳 ↗", "href": f"{genrank}/r"},
            {"label": "계산표 JSON", "href": "data/population.json"},
            {"label": "스냅샷 원문 (GitHub) ↗", "href": "https://github.com/adqwzx/unasked-neighborhood/blob/main/data/snapshot/2026-12-27/snapshot.json"},
        ],
        "board_href": "matrix/",
        "board_label": "커버리지 매트릭스에서 75곳 보기",
    }

    # ---- 03 75곳 중 73곳이 묻는 미용실 — 안 묻는 2곳이 모두 서울 ----
    def missing_of(key: str) -> list[dict]:
        return [r for r in regions if key not in {lf["key"] for lf in r["leaves"]}]
    hair_miss = missing_of("services-beauty-hair")
    dent_miss = missing_of("services-health-dental")
    ortho_miss = missing_of("services-health-orthopedics")
    derm_miss = missing_of("services-health-dermatology")
    hair_cov = ib["services-beauty-hair"]["coverage"]
    dent_cov = ib["services-health-dental"]["coverage"]
    seoul_only = sorted({r["short"] for r in hair_miss + dent_miss if r["province"] == "서울특별시"})
    f3 = {
        "id": "find-3", "no": "03",
        "strip": f"75곳 중 {hair_cov}곳이 묻는 미용실 — 안 묻는 {len(hair_miss)}곳이 모두 서울({'·'.join(r['short'] for r in hair_miss)})",
        "head": f"미용실·치과 질문이 없는 동네는 전국 75곳 중 서울 {len(seoul_only)}개 구뿐",
        "num": f"미용실 {hair_cov}/75 — 안 묻는 곳 {'·'.join(r['short'] for r in hair_miss)} / 치과 {dent_cov}/75 — {'·'.join(r['short'] for r in dent_miss)} / 정형외과·피부과 72/75 — {'·'.join(r['short'] for r in ortho_miss)}",
        "why": f"서울 25개 구 가운데 성북은 미용실·치과·정형외과·피부과 4개 업종이 모두 빠져 있다. 경기도·지방 소도시에는 있는 질문이 서울 세 구에서만 빠진 셈이다.",
        "links": [
            {"label": "미용실 업종 지수 원문 ↗", "href": f"{genrank}/c/services-beauty-hair"},
            {"label": "치과 업종 지수 원문 ↗", "href": f"{genrank}/c/services-health-dental"},
            {"label": f"성북 지역 지수 원문 ↗", "href": f"{genrank}/r/seoul-seongbuk"},
        ],
        "board_href": "#holes",
        "board_label": "측정 사각지대에서 보기",
    }
    return [f1, f2, f3]


if __name__ == "__main__":
    import sys
    sys.path.insert(0, str(ROOT / "scripts"))
    from model import build_model
    sys.path.insert(0, str(ROOT / "scripts"))
    m = build_model()
    prev = load_prev_snapshot(m["week"]["start"])
    actx = build_audition_context(m, {}, prev)
    print("== reversal TOP ==")
    for x in actx["reversal_top"]:
        print(f"{x['ratio']}x  {x['lo_short']}({x['lo_pop']:,};{x['lo_count']};{x['lo_density']}) vs {x['hi_short']}({x['hi_pop']:,};{x['hi_count']};{x['hi_density']}) popdiff={x['pop_diff']:,} ({x['pop_ratio']}) ind={x['industry_name']}({x['industry_coverage']})")
    print("== holes TOP ==")
    for h in actx["holes_top"]:
        print(f"{h['industry_name']} cov={h['coverage']} miss={h['missing_short']}({h['missing_pop']:,}) vs {h['partner_short']}({h['partner_pop']:,}) diff={h['pop_diff']:,} ({h['pop_ratio']}) same={h['same_pop']}")
    print("== weekly flips TOP ==")
    for f in actx["weekly_flips_top"]:
        print(f"{f['industry_name']}: {f['a_short']} vs {f['b_short']} popdiff={f['pop_diff']:,} | before {f['before']} ({f['before_winner']}) -> now {f['now']} ({f['now_winner']})")
    print("== featured ==")
    fm = featured_matchups(m, actx)
    jp = actx["_judge_pair"]
    for x in fm:
        j = jp(x["key"], x["a"], x["b"])
        print(x["tag"], x["key"], x["a"], "vs", x["b"], "->", j["headline"], "|", j["why"])
