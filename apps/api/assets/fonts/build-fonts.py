"""Builds the font of the PDF documents. See README.md in this folder.

    python build-fonts.py Regular arabic.woff2 latin.woff2 latin-ext.woff2
    python build-fonts.py Bold    arabic.woff2 latin.woff2 latin-ext.woff2

Needs fontTools and brotli.
"""

import sys
import tempfile
from pathlib import Path

from fontTools import merge, subset
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

FAMILY = "Klasso Arabic"
ENGLISH_ON_WINDOWS = (3, 1, 0x409)
ZERO_WIDTH_JOINER = 0x200D

# Every rule here replaces one glyph by one glyph. The rules left out draw
# several letters as one glyph, which @react-pdf loses or repeats in
# right-to-left text.
ONE_FOR_ONE = ["init", "medi", "fina", "locl", "calt", "kern", "mark", "mkmk", "curs"]


def merged(parts: list[str]) -> TTFont:
    with tempfile.TemporaryDirectory() as folder:
        files = []
        for number, part in enumerate(parts):
            font = TTFont(part)
            font.flavor = None
            files.append(str(Path(folder) / f"{number}.ttf"))
            font.save(files[-1])
        return merge.Merger().merge(files)


def add_joiner(font: TTFont) -> None:
    """An empty glyph. Without one, @react-pdf changes font in the middle of the word."""
    font["glyf"]["uni200D"] = TTGlyphPen(None).glyph()
    font["hmtx"]["uni200D"] = (0, 0)
    font.setGlyphOrder([*dict.fromkeys([*font.getGlyphOrder(), "uni200D"])])
    for table in font["cmap"].tables:
        if table.isUnicode():
            table.cmap[ZERO_WIDTH_JOINER] = "uni200D"


def keep_one_for_one_rules(font: TTFont) -> None:
    options = subset.Options(
        layout_features=ONE_FOR_ONE, name_IDs=["*"], notdef_outline=True, glyph_names=False
    )
    subsetter = subset.Subsetter(options)
    subsetter.populate(unicodes=font.getBestCmap().keys())
    subsetter.subset(font)


def rename(font: TTFont, style: str) -> None:
    postscript = f"{FAMILY.replace(' ', '')}-{style}"
    for name_id, value in {
        1: FAMILY,
        2: style,
        3: postscript,
        4: f"{FAMILY} {style}",
        6: postscript,
    }.items():
        font["name"].removeNames(nameID=name_id)
        font["name"].setName(value, name_id, *ENGLISH_ON_WINDOWS)


def main() -> None:
    style, *parts = sys.argv[1:]
    font = merged(parts)
    add_joiner(font)
    keep_one_for_one_rules(font)
    rename(font, style)
    font.save(Path(__file__).with_name(f"{FAMILY.replace(' ', '')}-{style}.ttf"))


if __name__ == "__main__":
    main()
