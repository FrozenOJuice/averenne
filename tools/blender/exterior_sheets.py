"""Pair the measured images from review_exterior.py and exterior-review.mjs."""

from pathlib import Path
from PIL import Image, ImageOps, ImageDraw, ImageFont

root = Path(__file__).resolve().parents[2] / "docs/reviews/exterior"
font = ImageFont.load_default(size=22)
small = ImageFont.load_default(size=17)
for title, views in [
    (
        "exterior_comparison",
        [
            ("front_three_quarter", "Front quarter"),
            ("rear_three_quarter", "Rear quarter"),
            ("side_profile", "Profile"),
            ("top_down", "Plan"),
        ],
    ),
    (
        "detail_comparison",
        [
            ("wheel", "Front wheel"),
            ("front_fascia", "Front optics and intake"),
            ("rear_diffuser", "Rear transom and diffuser"),
        ],
    ),
    (
        "showroom_comparison",
        [
            ("showroom_architectural", "Architectural"),
            ("showroom_gallery", "Gallery"),
            ("showroom_blackbox", "Blackbox"),
        ],
    ),
]:
    w, h = 800, 500
    sheet = Image.new("RGB", (w * 2, 46 + (h + 32) * len(views)), "#171c19")
    draw = ImageDraw.Draw(sheet)
    for col, (rev, label) in enumerate(
        [("before", "SR1   /   1.2.0"), ("after", "SR1   /   1.3.0")]
    ):
        draw.text((col * w + 14, 8), label, font=font, fill="#eeeae0")
        for i, (file, caption) in enumerate(views):
            y = 46 + i * (h + 32)
            with Image.open(root / rev / (file + ".jpg")) as img:
                sheet.paste(
                    ImageOps.pad(img.convert("RGB"), (w, h), color="#171c19"),
                    (col * w, y),
                )
            draw.text((col * w + 14, y + h + 4), caption, font=small, fill="#e3e1d7")
    sheet.save(root / (title + ".jpg"), quality=91, optimize=True)
