#!/usr/bin/env python3
"""Font helpers: static instances from the variable Noto KR fonts, and woff2 subsets for the site.

Fonts: Noto Serif KR / Noto Sans KR (SIL Open Font License 1.1) — see fonts-src/OFL-*.txt.
"""
from __future__ import annotations

from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "fonts-src"
INST = SRC / "instances"

INSTANCES = {
    # name: (source variable font, wght)
    "serif-900": ("NotoSerifKR-VF.ttf", 900),
    "serif-700": ("NotoSerifKR-VF.ttf", 700),
    "sans-400": ("NotoSansKR-VF.ttf", 400),
    "sans-500": ("NotoSansKR-VF.ttf", 500),
    "sans-700": ("NotoSansKR-VF.ttf", 700),
}


def ensure_instances() -> None:
    """Create static TTF instances from the variable fonts (once)."""
    from fontTools.ttLib import TTFont
    from fontTools.varLib.instancer import instantiateVariableFont

    INST.mkdir(parents=True, exist_ok=True)
    for name, (src, wght) in INSTANCES.items():
        out = INST / f"{name}.ttf"
        if out.exists() and out.stat().st_size > 1000:
            continue
        font = TTFont(SRC / src)
        inst = instantiateVariableFont(font, {"wght": wght}, inplace=False, updateFontNames=False)
        inst.save(out)
        print(f"[font] instance {name} <- {src} wght={wght} ({out.stat().st_size // 1024} KB)")


def instance_path(name: str) -> Path:
    ensure_instances()
    return INST / f"{name}.ttf"


def subset_woff2(text: str, out_dir: Path, extra_name: str = "") -> dict:
    """Subset every instance to the characters in `text` and write woff2 into out_dir/fonts."""
    from fontTools.subset import Options, Subsetter
    from fontTools.ttLib import TTFont

    out_dir = Path(out_dir)
    (out_dir / "fonts").mkdir(parents=True, exist_ok=True)
    # ASCII printable + common punctuation always included
    chars = set(text)
    chars.update(chr(c) for c in range(0x20, 0x7F))
    chars.update("·—–…‘’“”×→←↗↑↓※°′″％·．，、。：；！？（）［］｛｝「」『』《》〈〉")
    chars.discard("\n")
    chars.discard("\r")
    chars = {c for c in chars if ord(c) >= 0x20}

    sizes = {}
    for name in INSTANCES:
        font = TTFont(instance_path(name))
        opts = Options()
        opts.flavor = "woff2"
        opts.layout_features = ["kern", "liga", "ccmp", "mark", "mkmk", "tnum", "palt", "vert"]
        opts.name_IDs = ["*"]
        opts.notdef_outline = True
        opts.recalc_bounds = True
        opts.drop_tables += ["DSIG"]
        sub = Subsetter(options=opts)
        sub.populate(text="".join(sorted(chars)))
        sub.subset(font)
        out = out_dir / "fonts" / f"{name}{extra_name}.woff2"
        font.flavor = "woff2"
        font.save(out)
        sizes[name] = out.stat().st_size
        # keep a ttf copy for OG rendering (full instance already in instances/)
    return sizes
