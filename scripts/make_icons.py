"""Genera los íconos de la PWA desde public/nidoplan-icon.png.  Uso: python scripts/make_icons.py"""
from pathlib import Path
from statistics import median

from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
master = Image.open(ROOT / "public" / "nidoplan-icon.png").convert("RGB")
w, h = master.size

# Color del borde: mediana de los píxeles del contorno.
edge = [master.getpixel((x, y)) for x in range(w) for y in (0, h - 1)]
edge += [master.getpixel((x, y)) for y in range(h) for x in (0, w - 1)]
border = tuple(int(median(c)) for c in zip(*edge))

# Maskable: 12 % de margen por lado, con el borde difuminado para que no se vea la costura.
pad, feather = round(w * 0.12), w // 40
canvas = Image.new("RGB", (w + 2 * pad, h + 2 * pad), border)
mask = Image.new("L", master.size, 0)
ImageDraw.Draw(mask).rectangle((feather, feather, w - feather, h - feather), fill=255)
canvas.paste(master, (pad, pad), mask.filter(ImageFilter.GaussianBlur(feather / 2)))


def save(img, size, path):
    img.resize((size, size), Image.LANCZOS).save(ROOT / path, optimize=True)


save(master, 192, "public/icon-192.png")
save(master, 512, "public/icon-512.png")
save(canvas, 512, "public/icon-maskable-512.png")
save(master, 180, "public/apple-touch-icon.png")
save(master, 512, "src/app/icon.png")
save(master, 180, "src/app/apple-icon.png")
master.convert("RGBA").save(ROOT / "src/app/favicon.ico", sizes=[(16, 16), (32, 32), (48, 48)])
print("borde: #%02X%02X%02X" % border)
