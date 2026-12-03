#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""استخراج دارایی‌های برند از بستهٔ رسمی هویت بصری داما.
فایل‌های خروجی فقط برش و بهینه‌سازی‌اند؛ لوگو بازطراحی نمی‌شود.
اجرا: python3 tools/build_brand_assets.py
"""
from PIL import Image
import pathlib, re

SRC = pathlib.Path("work_extract/vi/Dama visual identity package")
DST = pathlib.Path("site/assets/brand")
DST.mkdir(parents=True, exist_ok=True)

# نگاشت فایل رسمی -> نام دارایی سایت + حداکثر عرض
MAP = {
    "Dama/DAMA Vi-01.png": ("dama-logo-vertical-color.png", 700),
    "Dama/DAMA Vi-04.png": ("dama-logo-vertical-white.png", 700),
    "Dama/DAMA Vi-05.png": ("dama-logo-horizontal-color.png", 1400),
    "Dama/DAMA Vi-06.png": ("dama-logo-horizontal-black.png", 1400),
    "Dama/DAMA Vi-08.png": ("dama-logo-horizontal-white.png", 1400),
    "Dama/DAMA Vi-09.png": ("dama-logo-fa-vertical-color.png", 700),
    "Dama/DAMA Vi-13.png": ("dama-logo-fa-horizontal-color.png", 1400),
    "Dama/DAMA Vi_2-01.png": ("dama-mark-color.png", 900),
    "Dama Up/DAMAUp Vi-26.png": ("damaup-logo-horizontal-color.png", 1200),
    "Dama Up/DAMAUp Vi-24.png": ("damaup-logo-horizontal-white.png", 1200),
    "Dama Up/DAMAUp Vi-28.png": ("damaup-icon-color.png", 320),
    "Dama Up/DAMAUp Vi-29.png": ("damaup-icon-black.png", 320),
}


def prepare(src, out, max_w):
    im = Image.open(src).convert("RGBA")
    im = im.crop(im.split()[3].getbbox())
    pad = 6
    canvas = Image.new("RGBA", (im.width + pad * 2, im.height + pad * 2), (0, 0, 0, 0))
    canvas.paste(im, (pad, pad))
    if canvas.width > max_w:
        ratio = max_w / canvas.width
        canvas = canvas.resize((max_w, round(canvas.height * ratio)), Image.LANCZOS)
    canvas.save(DST / out, optimize=True)


for rel, (out, max_w) in MAP.items():
    src = SRC / rel
    if not src.exists():
        print("MISSING", rel)
        continue
    prepare(src, out, max_w)
    print("ok", out, (DST / out).stat().st_size)

# آیکون سایت و تصویر OG از علامت رسمی
mark = Image.open(SRC / "Dama/DAMA Vi_2-01.png").convert("RGBA")
mark = mark.crop(mark.split()[3].getbbox())
mark.resize((256, 256), Image.LANCZOS).save(DST / "favicon.png", optimize=True)
mark.resize((1200, 630), Image.LANCZOS).save(DST / "og-default.png", optimize=True)
print("ok favicon.png / og-default.png")
