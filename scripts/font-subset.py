# /// script
# requires-python = ">=3.10"
# dependencies = ["fonttools==4.69.1", "brotli==1.2.1"]
# ///
"""Makes public/fonts/minjun-sans.woff2 from Pretendard's PretendardVariable.woff2. DESIGN.md 「글자」 says where to get it.

  uv run scripts/font-subset.py <PretendardVariable.woff2> [--out <file>]
"""
import argparse
import os
import subprocess
import tempfile
from pathlib import Path

from fontTools import subset

ROOT = Path(__file__).resolve().parent.parent
FAMILY, POSTSCRIPT = "Minjun Sans", "MinjunSans"
SOURCE_POSTSCRIPT = "PretendardVariable"
COPYRIGHT = "Subset of Pretendard. Copyright (c) 2021, Kil Hyung-jin. SIL Open Font License 1.1"
WINDOWS_ENGLISH = (3, 1, 0x409)


def used_chars():
    """font.mjs owns the list, so the check and this script cannot disagree."""
    return subprocess.run(["node", ROOT / "scripts/font.mjs"], check=True, capture_output=True, encoding="utf-8").stdout


def subset_font(source, chars):
    options = subset.Options()
    options.flavor = "woff2"
    # License names only. The names that the weight axis and STAT point to stay on their own; Safari needs them.
    options.name_IDs = [2, 13, 14]
    # The site's font has never carried layout features, so kerning and tabular-nums in the CSS have no effect. Keep it so.
    options.layout_features = []
    options.drop_tables += ["GDEF", "GPOS", "GSUB"]
    options.prune_unicode_ranges = False
    options.prune_codepage_ranges = False
    font = subset.load_font(source, options)
    if "fvar" not in font or "STAT" not in font:
        raise SystemExit(f"{source}: 굵기 축이나 STAT 표가 없다. PretendardVariable.woff2를 넘긴다")
    subsetter = subset.Subsetter(options)
    subsetter.populate(text=chars)
    subsetter.subset(font)
    return font, options


def rename(font):
    """The OFL does not let a modified font keep the reserved name."""
    table = font["name"]
    for record in table.names:
        text = record.toUnicode()
        if text.startswith(SOURCE_POSTSCRIPT):
            record.string = POSTSCRIPT + text.removeprefix(SOURCE_POSTSCRIPT)
    for name_id, text in {0: COPYRIGHT, 1: FAMILY, 4: FAMILY, 6: POSTSCRIPT, 25: POSTSCRIPT}.items():
        table.setName(text, name_id, *WINDOWS_ENGLISH)
    left = [str(r) for r in table.names if r.nameID != 0 and "pretendard" in str(r).lower()]
    if left:
        raise SystemExit(f"글꼴 이름에 Pretendard가 남아 있다: {left}")


def save(font, out, options):
    """Replaces the file only when the new one is complete, so a stopped run leaves the old font as it was."""
    handle, name = tempfile.mkstemp(dir=out.parent, prefix=f".{out.name}.")
    os.close(handle)
    temporary = Path(name)
    try:
        subset.save_font(font, temporary, options)
        temporary.chmod(0o644)
        temporary.replace(out)
    finally:
        temporary.unlink(missing_ok=True)


def main():
    parser = argparse.ArgumentParser(description="Pretendard에서 이 사이트가 쓰는 글자만 뽑아 글꼴 파일을 만든다")
    parser.add_argument("source", type=Path, help="PretendardVariable.woff2의 경로")
    parser.add_argument("--out", type=Path, default=ROOT / "public/fonts/minjun-sans.woff2", help="만들 파일(기본: 사이트의 글꼴 파일)")
    args = parser.parse_args()

    chars = used_chars()
    font, options = subset_font(args.source, chars)
    missing = sorted(set(chars) - {chr(c) for c in font.getBestCmap()})
    if missing:
        raise SystemExit(f"원본 글꼴에 없는 글자가 있다: {''.join(missing)}")
    rename(font)
    save(font, args.out, options)
    print(f"{args.out}: 글자 {len(font.getBestCmap())}개, {args.out.stat().st_size}바이트")


if __name__ == "__main__":
    main()
