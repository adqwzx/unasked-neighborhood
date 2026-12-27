#!/usr/bin/env python3
"""Inline SVG charts for 「묻지 않은 동네」 v3 — no external chart library.

Charts are plain static SVG so they render without JavaScript and every value has a <title>.
Palette matches the editorial print style: paper, ink, one vermilion accent.
"""
from __future__ import annotations

import math
from html import escape

PAPER = "#f3efe4"
PAPER_DEEP = "#e8e1cd"
INK = "#16150f"
INK2 = "#3d3a2c"
INK3 = "#6d6956"
HAIR = "#c8c1ac"
VERM = "#bf3625"

SERIF = "'Noto Serif KR', serif"
SANS = "'Noto Sans KR', -apple-system, sans-serif"


def _fmt(n: float) -> str:
    n = float(n)
    if abs(n - round(n)) < 1e-9:
        return f"{int(round(n)):,}"
    return f"{n:,.2f}".rstrip("0").rstrip(".")


def _nice_range(values: list[float], pad_lo: float, pad_hi: float, step: float) -> tuple[float, float, list[float]]:
    lo = math.floor((min(values) - pad_lo) / step) * step
    hi = math.ceil((max(values) + pad_hi) / step) * step
    if hi <= lo:
        hi = lo + step
    ticks = []
    v = lo
    while v <= hi + 1e-9:
        ticks.append(v)
        v += step
    return lo, hi, ticks


def line_chart_svg(points: list[dict], *, width: int = 380, height: int = 230, compact: bool = False,
                   title: str = "발행 기준 통과 쌍 추적", unit: str = "쌍", value_key: str = "published",
                   accent: str = INK) -> str:
    """Weekly line chart. points: [{label, start, published, unpublished, ...}] oldest → newest."""
    if not points:
        return ""
    n = len(points)
    vals = [float(p[value_key]) for p in points]
    step = 100 if max(vals) - min(vals) < 800 else 500
    lo, hi, ticks = _nice_range(vals, pad_lo=step * 0.75, pad_hi=step * 0.75, step=step)
    pad_l = 58 if not compact else 50
    pad_r = 18 if not compact else 12
    pad_t = 34
    pad_b = 40
    plot_w = width - pad_l - pad_r
    plot_h = height - pad_t - pad_b

    def X(i: int) -> float:
        if n == 1:
            return pad_l + plot_w / 2
        return pad_l + plot_w * i / (n - 1)

    def Y(v: float) -> float:
        return pad_t + plot_h * (1 - (v - lo) / (hi - lo))

    fs = 11 if compact else 12.5
    fs_small = 10 if compact else 11
    out = [f'<svg class="chart-svg" viewBox="0 0 {width} {height}" role="img" aria-label="{escape(title)} — {escape(", ".join(p["label"] + " " + _fmt(p[value_key]) + unit for p in points))}" xmlns="http://www.w3.org/2000/svg">']
    out.append(f'<title>{escape(title)}</title>')
    # grid + y labels
    for tv in ticks:
        y = Y(tv)
        out.append(f'<line x1="{pad_l}" y1="{y:.1f}" x2="{width - pad_r}" y2="{y:.1f}" stroke="{HAIR}" stroke-width="1" stroke-dasharray="{ "2 3" if tv not in (lo, hi) else "none" }"/>')
        out.append(f'<text x="{pad_l - 6}" y="{y + 4:.1f}" text-anchor="end" font-family="{SANS}" font-size="{fs_small}" fill="{INK3}">{_fmt(tv)}</text>')
    # area under the line
    pts = " ".join(f"{X(i):.1f},{Y(v):.1f}" for i, v in enumerate(vals))
    out.append(f'<polygon points="{X(0):.1f},{Y(lo):.1f} {pts} {X(n - 1):.1f},{Y(lo):.1f}" fill="{PAPER_DEEP}" opacity="0.85"/>')
    # line
    out.append(f'<polyline points="{pts}" fill="none" stroke="{accent}" stroke-width="{3 if compact else 3.5}" stroke-linejoin="round" stroke-linecap="round"/>')
    # dots + labels
    for i, p in enumerate(points):
        x, y = X(i), Y(float(p[value_key]))
        anchor = "middle"
        if n > 1 and i == 0:
            anchor = "start"
        elif n > 1 and i == n - 1:
            anchor = "end"
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{5.5 if compact else 6.5}" fill="{PAPER}" stroke="{accent}" stroke-width="3"/>')
        # value above dot
        out.append(f'<text x="{x:.1f}" y="{y - 12:.1f}" text-anchor="{anchor}" font-family="{SERIF}" font-weight="900" font-size="{15 if compact else 18}" fill="{INK}">{_fmt(p[value_key])}</text>')
        # x label below axis
        out.append(f'<text x="{x:.1f}" y="{height - pad_b + 18}" text-anchor="{anchor}" font-family="{SANS}" font-weight="700" font-size="{fs}" fill="{INK}">{escape(str(p["label"]))}</text>')
        out.append(f'<text x="{x:.1f}" y="{height - pad_b + 32}" text-anchor="{anchor}" font-family="{SANS}" font-size="{fs_small}" fill="{INK3}">{escape(str(p.get("start", "")))}</text>')
        if i > 0:
            prev = float(points[i - 1][value_key])
            d = float(p[value_key]) - prev
            sign = "+" if d >= 0 else "−"
            # delta annotation to the right of the segment midpoint
            mx = (X(i - 1) + x) / 2
            my = (Y(prev) + y) / 2
            out.append(f'<text x="{mx:.1f}" y="{my - 10:.1f}" text-anchor="middle" font-family="{SANS}" font-weight="700" font-size="{fs if compact else fs + 1}" fill="{VERM if d < 0 else accent}">{sign}{_fmt(abs(d))}{unit}</text>')
    out.append("</svg>")
    return "".join(out)


def bar_pair_svg(points: list[dict], *, width: int = 360, height: int = 170, compact: bool = False,
                 title: str = "발행 기준 미통과 쌍", unit: str = "쌍", value_key: str = "unpublished") -> str:
    """Simple vertical bars across weeks (e.g., 미통과 265 → 1)."""
    if not points:
        return ""
    vals = [float(p[value_key]) for p in points]
    hi = max(vals + [1.0])
    hi = math.ceil(hi * 1.25 / 50) * 50 if hi > 50 else 10
    pad_l = 44 if not compact else 36
    pad_r = 12
    pad_t = 30
    pad_b = 40
    w = width - pad_l - pad_r
    h = height - pad_t - pad_b
    n = len(points)
    slot = w / n
    bw = min(slot * 0.42, 84 if not compact else 58)

    def Y(v: float) -> float:
        return pad_t + h * (1 - v / hi)

    fs = 11 if compact else 12.5
    out = [f'<svg class="chart-svg" viewBox="0 0 {width} {height}" role="img" aria-label="{escape(title)} — {escape(", ".join(p["label"] + " " + _fmt(p[value_key]) + unit for p in points))}" xmlns="http://www.w3.org/2000/svg">']
    out.append(f'<title>{escape(title)}</title>')
    for f in (0, 0.5, 1.0):
        y = Y(hi * f)
        out.append(f'<line x1="{pad_l}" y1="{y:.1f}" x2="{width - pad_r}" y2="{y:.1f}" stroke="{HAIR}" stroke-width="1" stroke-dasharray="{ "none" if f == 0 else "2 3" }"/>')
        out.append(f'<text x="{pad_l - 6}" y="{y + 4:.1f}" text-anchor="end" font-family="{SANS}" font-size="{10 if compact else 11}" fill="{INK3}">{_fmt(hi * f)}</text>')
    for i, p in enumerate(points):
        v = float(p[value_key])
        cx = pad_l + slot * (i + 0.5)
        y = Y(v)
        out.append(f'<rect x="{cx - bw / 2:.1f}" y="{y:.1f}" width="{bw:.1f}" height="{max(1.5, pad_t + h - y):.1f}" fill="{VERM}" opacity="{0.92 if v > 10 else 1}"/>')
        out.append(f'<text x="{cx:.1f}" y="{y - 8:.1f}" text-anchor="middle" font-family="{SERIF}" font-weight="900" font-size="{15 if compact else 17}" fill="{INK}">{_fmt(v)}</text>')
        out.append(f'<text x="{cx:.1f}" y="{height - pad_b + 18}" text-anchor="middle" font-family="{SANS}" font-weight="700" font-size="{fs}" fill="{INK}">{escape(str(p["label"]))}</text>')
    out.append("</svg>")
    return "".join(out)


def top10_bars_svg(rows: list[dict], baseline: float, *, width: int = 760, height: int = 400,
                   compact: bool = False, max_density: float = 8.0) -> str:
    """Horizontal bars — the 10 thinnest neighborhoods by questions per 100k residents."""
    n = len(rows)
    pad_l = 150 if not compact else 104
    pad_r = 30 if not compact else 16
    pad_t = 46 if not compact else 40
    pad_b = 34 if not compact else 28
    plot_w = width - pad_l - pad_r
    row_h = (height - pad_t - pad_b) / n
    bar_h = row_h * 0.46
    fs = 13 if not compact else 11
    fs_val = 12.5 if not compact else 10.5
    fs_rank = 11 if not compact else 9.5
    label_w = pad_l - (10 if compact else 14)

    def X(v: float) -> float:
        return pad_l + plot_w * (v / max_density)

    out = [f'<svg class="chart-svg" viewBox="0 0 {width} {height}" role="img" aria-label="가장 얇은 동네 10곳 — 주민 10만 명당 AI 업종 질문 수, 전국 기준선 {baseline:.2f}개" xmlns="http://www.w3.org/2000/svg">']
    out.append('<title>가장 얇은 동네 10곳 — 주민 10만 명당 AI 업종 질문 수</title>')
    # top axis + baseline
    for tv in (0, 2, 4, 6, 8):
        x = X(tv)
        out.append(f'<line x1="{x:.1f}" y1="{pad_t - 8}" x2="{x:.1f}" y2="{height - pad_b}" stroke="{HAIR}" stroke-width="1" stroke-dasharray="2 3"/>')
        out.append(f'<text x="{x:.1f}" y="{height - pad_b + 16}" text-anchor="middle" font-family="{SANS}" font-size="{10 if compact else 11}" fill="{INK3}">{tv}</text>')
    bx = X(baseline)
    out.append(f'<line x1="{bx:.1f}" y1="{pad_t - 10}" x2="{bx:.1f}" y2="{height - pad_b}" stroke="{VERM}" stroke-width="1.5" stroke-dasharray="4 3"/>')
    bl_label = f"전국 기준선 {baseline:.2f}"
    out.append(f'<text x="{bx - 4:.1f}" y="{pad_t - 16}" text-anchor="end" font-family="{SANS}" font-weight="700" font-size="{11 if compact else 12}" fill="{VERM}">{escape(bl_label)}</text>')
    out.append(f'<text x="{pad_l}" y="{pad_t - 16}" text-anchor="start" font-family="{SANS}" font-size="{10.5 if compact else 11.5}" fill="{INK3}">개 / 주민 10만 명</text>')
    for i, r in enumerate(rows):
        cy = pad_t + row_h * (i + 0.5)
        color = VERM if r["seoul"] else INK
        # rank
        out.append(f'<text x="0" y="{cy + fs_rank * 0.36:.1f}" font-family="{SERIF}" font-weight="900" font-size="{fs_rank + 1}" fill="{VERM}">{i + 1}</text>')
        # name
        nm = r["short"]
        out.append(f'<text x="{18 if compact else 22}" y="{cy + fs * 0.36:.1f}" font-family="{SANS}" font-weight="700" font-size="{fs}" fill="{INK}">{escape(nm)}</text>')
        # bar
        bx0 = pad_l
        bw = max(2.0, X(r["density"]) - pad_l)
        out.append(f'<rect x="{bx0}" y="{cy - bar_h / 2:.1f}" width="{plot_w}" height="{bar_h:.1f}" fill="{PAPER_DEEP}"/>')
        out.append(f'<rect x="{bx0}" y="{cy - bar_h / 2:.1f}" width="{bw:.1f}" height="{bar_h:.1f}" fill="{color}"><title>{escape(r["name"])} · 주민 {_fmt(r["population"])}명 · 질문 {r["count"]}개 · 10만 명당 {r["density"]:.2f}개</title></rect>')
        # value after bar
        vx = bx0 + bw + 6
        anchor = "start"
        if vx > width - pad_r - (36 if compact else 44):
            vx = bx0 + bw - 6
            anchor = "end"
        out.append(f'<text x="{vx:.1f}" y="{cy + fs_val * 0.36:.1f}" text-anchor="{anchor}" font-family="{SANS}" font-weight="700" font-size="{fs_val}" fill="{color}">{r["density"]:.2f}</text>')
    out.append(f'<text x="{width - pad_r}" y="{height - 4}" text-anchor="end" font-family="{SANS}" font-size="{9.5 if compact else 10.5}" fill="{INK3}">붉은 막대 = 서울 25개 구 · 검은 막대 = 그 외 50곳</text>')
    out.append("</svg>")
    return "".join(out)


SCATTER_LABELS = {
    "seoul-seongbuk": (8, 16, "start"),
    "seoul-dobong": (-8, 16, "end"),
    "daejeon-dunsan": (8, -8, "start"),
    "seoul-jungnang": (-8, -8, "end"),
    "seoul-eunpyeong": (-8, -10, "end"),
    "seoul-gangnam": (9, 4, "start"),
    "incheon": (-10, 18, "end"),
    "busan": (-10, -8, "end"),
    "daegu": (-10, 16, "end"),
    "gg-yongin": (9, 14, "start"),
    "gangneung": (9, 4, "start"),
    "sejong": (9, 4, "start"),
}


def scatter_svg(points: list[dict], baseline: float, *, width: int = 760, height: int = 420,
                compact: bool = False) -> str:
    """Population (log x) × GenRank question pairs (y), 75 dots. Seoul in vermilion."""
    pad_l = 48 if not compact else 34
    pad_r = 16
    pad_t = 30 if not compact else 26
    pad_b = 46 if not compact else 38
    plot_w = width - pad_l - pad_r
    plot_h = height - pad_t - pad_b
    pop_min, pop_max = 100000.0, 3550000.0
    q_max = 95.0

    def X(pop: float) -> float:
        t = (math.log10(pop) - math.log10(pop_min)) / (math.log10(pop_max) - math.log10(pop_min))
        return pad_l + plot_w * max(0.0, min(1.0, t))

    def Y(q: float) -> float:
        return pad_t + plot_h * (1 - q / q_max)

    fs_tick = 10 if compact else 11
    fs_lbl = 10.5 if compact else 12
    out = [f'<svg class="chart-svg" viewBox="0 0 {width} {height}" role="img" aria-label="인구와 AI 업종 질문 수 산점도 — 75개 동네, 가로축 주민등록 인구(로그), 세로축 GenRank.com 지역 지수에 오른 업종 수" xmlns="http://www.w3.org/2000/svg">']
    out.append('<title>인구 × AI 업종 질문 수 — 75개 동네 산점도</title>')
    # y grid + ticks
    for q in (0, 20, 40, 60, 80):
        y = Y(q)
        out.append(f'<line x1="{pad_l}" y1="{y:.1f}" x2="{width - pad_r}" y2="{y:.1f}" stroke="{HAIR}" stroke-width="1" stroke-dasharray="{ "none" if q == 0 else "2 3" }"/>')
        out.append(f'<text x="{pad_l - 6}" y="{y + 4:.1f}" text-anchor="end" font-family="{SANS}" font-size="{fs_tick}" fill="{INK3}">{q}</text>')
    out.append(f'<text x="{pad_l - 6}" y="{pad_t - 10}" text-anchor="end" font-family="{SANS}" font-size="{fs_tick}" fill="{INK3}">업종 수</text>')
    # x ticks (log)
    xticks = [(100000, "10만"), (200000, "20만"), (500000, "50만"), (1000000, "100만"), (2000000, "200만"), (3000000, "300만")]
    for pv, lb in xticks:
        x = X(pv)
        out.append(f'<line x1="{x:.1f}" y1="{pad_t}" x2="{x:.1f}" y2="{pad_t + plot_h}" stroke="{HAIR}" stroke-width="1" stroke-dasharray="2 3"/>')
        out.append(f'<text x="{x:.1f}" y="{pad_t + plot_h + 18}" text-anchor="middle" font-family="{SANS}" font-size="{fs_tick}" fill="{INK3}">{lb}</text>')
    out.append(f'<text x="{width - pad_r}" y="{pad_t + plot_h + 34}" text-anchor="end" font-family="{SANS}" font-size="{fs_tick}" fill="{INK3}">주민등록 인구(명, 로그 눈금)</text>')

    # baseline curve: q = baseline * pop / 100000 (a straight line on log-linear? it curves)
    curve = []
    steps = 40
    for i in range(steps + 1):
        pv = pop_min * (pop_max / pop_min) ** (i / steps)
        qv = baseline * pv / 100000
        if qv <= q_max:
            curve.append(f"{X(pv):.1f},{Y(qv):.1f}")
    if len(curve) > 1:
        out.append(f'<polyline points="{" ".join(curve)}" fill="none" stroke="{VERM}" stroke-width="1.3" stroke-dasharray="5 4" opacity="0.75"/>')
        # label near where curve exits the right/top
        last = curve[-1].split(",")
        out.append(f'<text x="{float(last[0]) - 4:.1f}" y="{float(last[1]) + 14:.1f}" text-anchor="end" font-family="{SANS}" font-weight="700" font-size="{fs_tick - 0.5 if compact else fs_tick}" fill="{VERM}">전국 기준선 {baseline:.2f}개/10만 명</text>')

    # dots (others first, Seoul on top)
    dot_r = 3.6 if compact else 4.6
    ordered = sorted(points, key=lambda p: (p["seoul"], p["density"]))
    for p in ordered:
        x, y = X(p["population"]), Y(p["count"])
        color = VERM if p["seoul"] else INK
        out.append(f'<circle cx="{x:.1f}" cy="{y:.1f}" r="{dot_r}" fill="{color}" fill-opacity="{0.9 if p["seoul"] else 0.72}"><title>{escape(p["name"])} · 주민 {_fmt(p["population"])}명 · 질문 {p["count"]}개 · 10만 명당 {p["density"]:.2f}개</title></circle>')
    # labels for outliers
    label_keys = list(SCATTER_LABELS.keys())
    if compact:
        label_keys = ["seoul-seongbuk", "seoul-gangnam", "busan", "daegu"]
    for p in points:
        if p["slug"] not in label_keys:
            continue
        dx, dy, anchor = SCATTER_LABELS[p["slug"]]
        if compact:
            dx, dy, anchor = (6, -7, "start") if p["slug"] == "seoul-gangnam" else (-6, 12, "end") if p["slug"] in ("busan", "daegu") else (6, -7, "start")
        x, y = X(p["population"]) + dx, Y(p["count"]) + dy
        out.append(f'<text x="{x:.1f}" y="{y:.1f}" text-anchor="{anchor}" font-family="{SANS}" font-weight="700" font-size="{fs_lbl}" fill="{INK}" paint-order="stroke" stroke="{PAPER}" stroke-width="{3 if compact else 3.5}" stroke-linejoin="round">{escape(p["short"])}</text>')
    out.append("</svg>")
    return "".join(out)
