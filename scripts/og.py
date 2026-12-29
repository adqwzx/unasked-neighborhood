#!/usr/bin/env python3
"""1200×630 Open Graph cards drawn with PIL using the Noto Serif/Sans KR instances."""
from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
sys_path_fix = None  # instances live in fonts-src/instances via fonts.instance_path

import sys
if str(ROOT / "scripts") not in sys.path:
    sys.path.insert(0, str(ROOT / "scripts"))
import fonts  # noqa: E402

W, H = 1200, 630
PAPER = "#f3efe4"
PAPER_DEEP = "#e8e1cd"
INK = "#16150f"
INK2 = "#3d3a2c"
INK3 = "#6d6956"
HAIR = "#c8c1ac"
VERM = "#bf3625"


@lru_cache(maxsize=None)
def _font(name: str, size: int) -> ImageFont.FreeTypeFont:
    return ImageFont.truetype(str(fonts.instance_path(name)), size)


def _new() -> tuple[Image.Image, ImageDraw.ImageDraw]:
    img = Image.new("RGB", (W, H), PAPER)
    return img, ImageDraw.Draw(img)


def _tw(d: ImageDraw.ImageDraw, text: str, font) -> int:
    b = d.textbbox((0, 0), text, font=font)
    return b[2] - b[0]


def _wrap(d: ImageDraw.ImageDraw, text: str, font, max_w: int) -> list[str]:
    words = text.split(" ")
    lines, cur = [], ""
    for w in words:
        trial = (cur + " " + w).strip()
        if _tw(d, trial, font) <= max_w or not cur:
            cur = trial
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def _fit(d, text: str, name: str, start: int, max_w: int, min_size: int = 28):
    size = start
    while size > min_size:
        f = _font(name, size)
        if _tw(d, text, f) <= max_w:
            return f
        size -= 4
    return _font(name, min_size)


def _chrome(d: ImageDraw.ImageDraw, week_label: str, week_start: str) -> None:
    """Top wordmark row + rules, shared by every card."""
    d.text((64, 30), "상권 오디션", font=_font("serif-900", 34), fill=INK)
    right = f"{week_label} · {week_start} 측정 · 출처: GenRank.com"
    fr = _font("sans-500", 22)
    d.text((W - 64 - _tw(d, right, fr), 42), right, font=fr, fill=INK2)
    d.rectangle([64, 86, W - 64, 88], fill=INK)
    d.rectangle([64, 548, W - 64, 550], fill=INK)
    fl = _font("sans-400", 21)
    left = "출처: GenRank.com  ·  인구: 행정안전부 2026-11-30  ·  adqwzx.github.io/unasked-neighborhood"
    d.text((64, 566), left, font=fl, fill=INK3)


def _big_number(img: Image.Image, d: ImageDraw.ImageDraw, number: str, caption: str, max_right: int = 1136) -> None:
    """Giant serif number on the right with caption beneath it."""
    fnum = _font("serif-900", 270)
    tw = _tw(d, number, fnum)
    x = max_right - tw
    bb = d.textbbox((0, 0), number, font=fnum)
    th = bb[3] - bb[1]
    y = 140 + (320 - th) // 2 - bb[1]
    d.text((x, y), number, font=fnum, fill=VERM)
    fc = _font("sans-500", 30)
    d.text((max_right - _tw(d, caption, fc), 492), caption, font=fc, fill=INK2)


def home(week_label: str, week_start: str, stats: dict) -> Image.Image:
    img, d = _new()
    _chrome(d, week_label, week_start)
    d.text((64, 112), "상가 계약 도장 전날 · 1인 매장 사장님 · 1:1 블라인드 오디션", font=_font("sans-700", 25), fill=INK3)
    d.text((60, 150), "상권 오디션", font=_font("serif-900", 126), fill=INK)
    ft = _fit(d, "간판 걸 동네, 같은 업종으로 A vs B", "serif-700", 46, 1070)
    d.text((64, 318), "간판 걸 동네, 같은 업종으로 A vs B", font=ft, fill=INK)
    fs = _font("sans-500", 26)
    d.text((64, 392), "4라운드 9점 판정  ·  인구가 같은데 10배 역전 대진  ·  이상 빈칸  ·  감열지 영수증", font=fs, fill=INK2)
    strip = f"{stats['regions']}개 동네  ·  {stats['industries']}개 업종  ·  {stats['pairs']:,}개 질문 쌍  ·  발행 기준 통과 {stats['published']:,}"
    d.text((64, 452), strip, font=fs, fill=INK2)
    return img


def methodology(week_label: str, week_start: str) -> Image.Image:
    img, d = _new()
    _chrome(d, week_label, week_start)
    d.text((64, 118), "방법론과 데이터", font=_font("sans-700", 24), fill=INK3)
    d.text((60, 158), "이 숫자들은", font=_font("serif-900", 104), fill=INK)
    d.text((60, 284), "어디서 왔나", font=_font("serif-900", 104), fill=INK)
    f = _font("sans-500", 27)
    d.text((64, 438), "GenRank.com API v2 — /regions · /categories · /runs · /models · /methodology", font=f, fill=INK2)
    d.text((64, 478), "모든 수치는 API 응답을 저장해 만든 정적 페이지 · AI 추천은 품질·판매 순위가 아님", font=_font("sans-400", 24), fill=INK3)
    return img


def region(short: str, full_title: str, count: int, total: int, missing: int, week_label: str, week_start: str, kicker: str) -> Image.Image:
    img, d = _new()
    _chrome(d, week_label, week_start)
    d.text((64, 112), kicker, font=_font("sans-700", 24), fill=INK3)
    fname = _fit(d, short, "serif-900", 124, 720)
    d.text((60, 140), short, font=fname, fill=INK)
    bb = d.textbbox((60, 140), short, font=fname)
    sub_y = bb[3] + 12
    d.text((64, sub_y), full_title, font=_font("sans-500", 30), fill=INK3)
    line = f"{total}개 업종 가운데 {count}개만 묻는다" if count < total else f"{total}개 업종을 모두 묻는다"
    ft = _fit(d, line, "serif-700", 44, 700)
    d.text((64, 466), line, font=ft, fill=INK)
    _big_number(img, d, str(count), f"개 업종 · 빠진 것 {missing}개")
    return img


def industry(name: str, field_label: str, coverage: int, total: int, week_label: str, week_start: str) -> Image.Image:
    img, d = _new()
    _chrome(d, week_label, week_start)
    d.text((64, 112), f"업종 · {field_label}", font=_font("sans-700", 24), fill=INK3)
    fname = _fit(d, name, "serif-900", 104, 740)
    d.text((60, 150), name, font=fname, fill=INK)
    line = f"{total}개 동네 가운데 {coverage}곳이 묻는다" if coverage < total else f"{total}개 동네 모두가 묻는다"
    ft = _fit(d, line, "serif-700", 42, 720)
    d.text((64, 466), line, font=ft, fill=INK)
    _big_number(img, d, str(coverage), f"개 동네 · 빠진 곳 {total - coverage}곳")
    return img


def matchup(name: str, a_short: str, b_short: str, headline: str, tag: str, week_label: str, week_start: str) -> Image.Image:
    img, d = _new()
    _chrome(d, week_label, week_start)
    d.text((64, 112), f"{name} · {tag}", font=_font("sans-700", 26), fill=INK3)
    line = f"{a_short} vs {b_short}"
    f1 = _fit(d, line, "serif-900", 112, 1070)
    d.text((60, 168), line, font=f1, fill=INK)
    f2 = _fit(d, headline, "serif-900", 88, 1070)
    d.text((64, 360), headline, font=f2, fill=VERM)
    d.text((64, 478), "GenRank.com 지역 지수 + 행정안전부 주민등록 인구 · 4라운드 9점 판정 영수증", font=_font("sans-500", 25), fill=INK2)
    return img


def question(text: str, region_short: str, ind_name: str, models: int, entities: int, week_label: str, week_start: str) -> Image.Image:
    """질문 원문 카드 — /q/{key}--{slug}/"""
    img, d = _new()
    _chrome(d, week_label, week_start)
    d.text((64, 112), f"질문 원문 · {ind_name} · {region_short}", font=_font("sans-700", 26), fill=INK3)
    lines = _wrap(d, f"‘{text}’", _font("serif-900", 64), 1070)[:3]
    y = 168
    for ln in lines:
        ft = _fit(d, ln, "serif-900", 64, 1070, 36)
        d.text((60, y), ln, font=ft, fill=INK)
        y += 82
    d.text((64, 478), f"동의 모델 {models}곳 · 응답 이름 {entities}곳 · GenRank.com 질문 원문 + 1:1 오디션 대진", font=_font("sans-500", 25), fill=INK2)
    return img


def matrix_card(week_label: str, week_start: str, stats: dict, n_fields: int) -> Image.Image:
    img, d = _new()
    _chrome(d, week_label, week_start)
    d.text((64, 118), f"{stats['regions']}개 동네 × {n_fields}개 분야", font=_font("sans-700", 24), fill=INK3)
    d.text((60, 158), "커버리지", font=_font("serif-900", 104), fill=INK)
    d.text((60, 284), "매트릭스", font=_font("serif-900", 104), fill=INK)
    f = _font("sans-500", 27)
    d.text((64, 438), "행은 동네, 열은 분야. 칸의 숫자는 그 동네가 그 분야에서 묻는 업종 수.", font=f, fill=INK2)
    d.text((64, 478), "진할수록 두껍게 덮여 있다 · 출처: GenRank.com", font=_font("sans-400", 24), fill=INK3)
    return img


def save(img: Image.Image, path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    img = img.convert("P", palette=Image.Palette.ADAPTIVE, colors=32, dither=Image.Dither.NONE)
    img.save(path, "PNG", optimize=True)
