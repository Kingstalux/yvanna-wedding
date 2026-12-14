"""
Builds the site's logo, favicons, Rapa photos and link-preview image from the
originals in brand/. Run from the repo root after changing a source image:

    python3 scripts/brand-assets.py

Needs Pillow (pip install pillow). Outputs go to public/ and are committed.
"""

from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / "brand"
PUB = ROOT / "public"
PURPLE_DEEP = (45, 16, 73)
IVORY = (255, 253, 248)


def white_to_alpha(img: Image.Image, boost: float = 1.35) -> Image.Image:
    """'Colour to alpha' against white: white becomes transparent and the gold
    keeps its true colour once composited on any background."""
    rgb = img.convert("RGB")
    px = rgb.load()
    out = Image.new("RGBA", rgb.size)
    opx = out.load()
    w, h = rgb.size
    for y in range(h):
        for x in range(w):
            r, g, b = px[x, y]
            a = 1 - min(r, g, b) / 255
            a = min(1.0, a * boost)
            if a < 0.04:
                opx[x, y] = (0, 0, 0, 0)
                continue
            # un-premultiply against white: c = a*fg + (1-a)*255
            fg = [max(0, min(255, round((c - (1 - a) * 255) / a))) for c in (r, g, b)]
            opx[x, y] = (*fg, round(a * 255))
    return out


def square_trim(img: Image.Image, pad_ratio: float = 0.02) -> Image.Image:
    """Crops to the visible artwork and centres it on a transparent square."""
    box = img.getchannel("A").point(lambda v: 255 if v > 10 else 0).getbbox()
    if not box:
        return img
    art = img.crop(box)
    side = round(max(art.size) * (1 + 2 * pad_ratio))
    square = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    square.paste(art, ((side - art.width) // 2, (side - art.height) // 2), art)
    return square


def resized(img: Image.Image, size: int) -> Image.Image:
    return img.resize((size, size), Image.LANCZOS)


def on_background(img: Image.Image, colour, size: int, scale: float = 0.86) -> Image.Image:
    bg = Image.new("RGBA", (size, size), (*colour, 255))
    inner = round(size * scale)
    logo = resized(img, inner)
    bg.alpha_composite(logo, ((size - inner) // 2, (size - inner) // 2))
    return bg.convert("RGB")


def main() -> None:
    (PUB / "brand").mkdir(parents=True, exist_ok=True)
    (PUB / "rapa").mkdir(parents=True, exist_ok=True)

    # ---- logo1: the guest site's logo + favicons
    logo1 = square_trim(white_to_alpha(Image.open(SRC / "logo1.jpg")))
    # 320 px covers the largest use (footer / cover card, ~140 CSS px) at 2x.
    big = resized(logo1, 320)
    big.save(PUB / "brand" / "logo.png", optimize=True)
    big.save(PUB / "brand" / "logo.webp", quality=88, method=6)
    resized(logo1, 192).save(PUB / "favicon-192.png", optimize=True)
    resized(logo1, 48).save(PUB / "favicon-48.png", optimize=True)
    resized(logo1, 32).save(PUB / "favicon-32.png", optimize=True)
    on_background(logo1, IVORY, 180).save(PUB / "apple-touch-icon.png", optimize=True)

    # ---- logo2: the studio's favicon. Only the "M&Y" lettering (the circle and
    # ribbon text vanish at tab size), gold on a deep-purple tile so the studio
    # tab is easy to tell from the guest site.
    logo2 = Image.open(SRC / "logo2.jpg")
    letters = square_trim(white_to_alpha(logo2.crop((95, 330, 835, 650))), 0.04)
    rgb = ImageEnhance.Brightness(letters.convert("RGB")).enhance(1.35)
    bright = rgb.convert("RGBA")
    bright.putalpha(letters.getchannel("A"))
    for size in (192, 48, 32):
        art = bright
        if size <= 48:
            # Thicken the hairline script so it survives at tab size.
            big = bright.resize((size * 8, size * 8), Image.LANCZOS)
            alpha = big.getchannel("A").filter(ImageFilter.MaxFilter(9))
            big.putalpha(alpha)
            art = big
        on_background(art, PURPLE_DEEP, size, 0.96).save(PUB / f"studio-favicon-{size}.png", optimize=True)

    # ---- Rapa photos (never upscaled)
    r1 = Image.open(SRC / "rapa1.jpg").convert("RGB")
    r1.save(PUB / "rapa" / "rapa-1.jpg", quality=88, optimize=True, progressive=True)
    r1.save(PUB / "rapa" / "rapa-1.webp", quality=82, method=6)

    r2 = Image.open(SRC / "rapa2.jpg").convert("RGB")
    rw, rh = r2.size
    # Drop the hand at the top-left and most of the red bedspread.
    r2 = r2.crop((round(rw * 0.13), round(rh * 0.24), round(rw * 0.99), round(rh * 0.915)))
    r2.save(PUB / "rapa" / "rapa-2.jpg", quality=88, optimize=True, progressive=True)
    r2.save(PUB / "rapa" / "rapa-2.webp", quality=80, method=6)

    # ---- Link preview (WhatsApp, etc.): the logo on deep purple
    og = Image.new("RGBA", (1200, 630), (*PURPLE_DEEP, 255))
    mark = resized(logo1, 520)
    og.alpha_composite(mark, ((1200 - 520) // 2, (630 - 520) // 2))
    og.convert("RGB").save(PUB / "og-image.jpg", quality=88, optimize=True, progressive=True)

    for name, im in (("rapa-1", r1), ("rapa-2", r2)):
        print(f"{name}: {im.width}x{im.height}")


if __name__ == "__main__":
    main()
