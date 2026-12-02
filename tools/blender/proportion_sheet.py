"""Compose the final orthographic renders at their original camera scales (Pillow 12+)."""

import argparse
import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("render_dir", type=Path)
    parser.add_argument("output", type=Path)
    args = parser.parse_args()
    data = json.loads((args.render_dir / "inventory.json").read_text())
    width, length, height = data["dimensions_excluding_mirrors_m"]
    positions = {obj["id"]: obj["matrix"][7] for obj in data["objects"]}
    wheelbase = positions["wheel_socket_lr"] - positions["wheel_socket_lf"]
    page = Image.new("RGB", (1480, 1070), "#172420")
    draw = ImageDraw.Draw(page)
    title = ImageFont.load_default(size=40)
    label = ImageFont.load_default(size=22)
    small = ImageFont.load_default(size=18)
    ink = "#e7e6db"
    draw.text((32, 20), "Averenne SR1", fill=ink, font=title)
    draw.text(
        (1448, 38), "Prototype package  /  metres", anchor="ra", fill=ink, font=label
    )
    panels = [
        ("side_profile", "Side elevation"),
        ("top_down", "Plan"),
        ("front_ortho", "Front elevation"),
        ("rear_ortho", "Rear elevation"),
    ]
    for i, (view, name) in enumerate(panels):
        x = 32 + 718 * (i % 2)
        y = 112 + 454 * (i // 2)
        draw.text((x, y - 32), name, fill=ink, font=label)
        with Image.open(args.render_dir / (view + ".jpg")) as img:
            page.paste(
                ImageOps.fit(img, (698, 416), method=Image.Resampling.LANCZOS), (x, y)
            )
        if view == "side_profile":
            center = x + 349
            scale = 698 / 5.28
            line_y = y + 326
            a = center + scale * positions["wheel_socket_lf"]
            b = center + scale * positions["wheel_socket_lr"]
            draw.line((a, line_y, b, line_y), fill=ink, width=1)
            for cx in (a, b):
                draw.line((cx, line_y - 6, cx, line_y + 5), fill=ink, width=2)
            draw.text(
                (center, line_y + 6),
                f"{wheelbase:.3f} wheelbase",
                fill=ink,
                font=small,
                anchor="ma",
            )
    draw.text(
        (32, 1031),
        f"Overall length  {length:.3f} m      Width excluding mirrors  {width:.3f} m      Height  {height:.3f} m",
        font=label,
        fill=ink,
    )
    page.save(args.output, quality=93, subsampling=0)


if __name__ == "__main__":
    main()
