"""Pair actual 7B and 7C captures. Optionally regenerate the three room selectors."""

import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps

root = Path(__file__).resolve().parents[2]
review = root / "docs/reviews/lighting"
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--swatches", action="store_true")
args = parser.parse_args()
if args.swatches:
    for room, crop in {
        "architectural": (50, 90, 380, 302),
        "gallery": (0, 94, 347, 317),
        "blackbox": (536, 194, 908, 433),
    }.items():
        with Image.open(review / "after" / (room + "_desktop.jpg")) as im:
            im.crop(crop).resize((112, 72), Image.Resampling.LANCZOS).save(
                root / "src/showroom/swatches" / (room + ".webp"), quality=86
            )
    raise SystemExit

title = ImageFont.load_default(size=22)
caption = ImageFont.load_default(size=18)
rooms = ["Architectural", "Gallery", "Blackbox"]
plates = {
    "showroom_front": [(r.lower() + "_desktop", r + " · front quarter") for r in rooms],
    "showroom_rear": [(r.lower() + "_rear", r + " · rear quarter") for r in rooms],
    "studio": [
        ("configure_wheel", "Wheels and brakes"),
        ("configure_pearl", "Pearlescent finish"),
        ("technical", "X-ray and illustrative airflow"),
        ("exploded", "Assembly separation"),
    ],
    "photography": [
        ("photography", "Live composition"),
        ("photograph", "Downloaded 3840 px JPEG"),
    ],
}
for name, rows in plates.items():
    width, height = 820, 520
    sheet = Image.new("RGB", (2 * width, 48 + len(rows) * (height + 30)), "#131816")
    draw = ImageDraw.Draw(sheet)
    for col, (stage, phase) in enumerate([("before", "Phase 7B"), ("after", "Phase 7C")]):
        x = col * width
        draw.text((x + 15, 8), phase, font=title, fill="#f2efe6")
        for i, (file, label) in enumerate(rows):
            y = 48 + i * (height + 30)
            with Image.open(review / stage / (file + ".jpg")) as im:
                fitted = ImageOps.pad(
                    im, (width, height), color="#131816", method=Image.Resampling.LANCZOS
                )
                sheet.paste(fitted, (x, y))
            draw.text((x + 15, y + height + 2), label, font=caption, fill="#e0dfd6")
    sheet.save(review / (name + "_comparison.jpg"), quality=91, optimize=True)
