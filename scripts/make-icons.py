from __future__ import annotations
"""Génère les icônes de l'app (assets/) à partir d'un dessin de bouteille.

Usage : python3 scripts/make-icons.py   (nécessite Pillow)
"""
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
INK, BG, WATER, WATER_LIGHT, PINK, GLASS = (
    "#111111", "#FFD23F", "#2E9BFF", "#7CC4FF", "#FF5DA2", "#FFF8E7")
SIZE = 1024


def bottle(img: Image.Image, cx: float, cy: float, s: float, mono: bool = False) -> None:
    """Dessine la bouteille centrée en (cx, cy) ; s = hauteur totale en px."""
    draw = ImageDraw.Draw(img)
    u = s / 100  # unité : 1/100e de la hauteur
    line = round(4 * u)
    body_w, body_h, neck_w, neck_h, cap_w, cap_h = 56 * u, 70 * u, 24 * u, 12 * u, 32 * u, 15 * u
    top = cy - s / 2
    cap = (cx - cap_w / 2, top, cx + cap_w / 2, top + cap_h)
    neck = (cx - neck_w / 2, top + cap_h - line, cx + neck_w / 2, top + cap_h + neck_h)
    body = (cx - body_w / 2, top + cap_h + neck_h - line, cx + body_w / 2, top + s)
    shadow = 4 * u

    def fill(c: str) -> str:
        return "white" if mono else c

    if not mono:  # ombre portée « dure »
        draw.rounded_rectangle([v + shadow for v in body], radius=18 * u, fill=INK)
    draw.rectangle(neck, fill=fill(GLASS), outline=fill(INK), width=line)
    draw.rounded_rectangle(body, radius=18 * u, fill=None if mono else GLASS,
                           outline=fill(INK), width=line)
    # Eau : un masque arrondi pour rester dans le corps de la bouteille.
    water_top = body[1] + body_h * 0.38
    mask = Image.new("L", img.size, 0)
    m = ImageDraw.Draw(mask)
    inner = (body[0] + line, body[1] + line, body[2] - line, body[3] - line)
    m.rounded_rectangle(inner, radius=18 * u - line, fill=255)
    m.rectangle((0, 0, img.size[0], water_top), fill=0)
    water = Image.new("RGBA", img.size, fill(WATER))
    img.paste(water, (0, 0), mask)
    if not mono:
        draw.rectangle((inner[0], water_top, inner[2], water_top + 4 * u), fill=WATER_LIGHT)
        draw.line((inner[0], water_top + 4 * u, inner[2], water_top + 4 * u), fill=INK, width=round(2.5 * u))
    draw.rounded_rectangle(body, radius=18 * u, outline=fill(INK), width=line)
    draw.rounded_rectangle(cap, radius=4 * u, fill=fill(PINK), outline=fill(INK), width=line)


def make(path: str, bg: str | None, height: float, mono: bool = False, size: int = SIZE) -> None:
    img = Image.new("RGBA", (size, size), bg or (0, 0, 0, 0))
    bottle(img, size / 2 - height * 0.02, size / 2, height, mono)
    img.save(ROOT / path)


make("assets/icon.png", BG, 760)
make("assets/android-icon-foreground.png", None, 560)  # zone sûre des icônes adaptatives : 66 %
make("assets/android-icon-monochrome.png", None, 560, mono=True)
Image.new("RGBA", (SIZE, SIZE), BG).save(ROOT / "assets/android-icon-background.png")
make("assets/favicon.png", BG, 40, size=48)
make("assets/splash-icon.png", None, 760)
