"""Recorta las hojas 4x4 de stickers en poses sueltas con fondo transparente.

Uso: python scripts/slice_mascots.py
Entrada : public/mascots/sheets/{pet}.(webp|jpg|png)
Salida  : public/mascots/{pet}-{pose}.png  (máx. 512px, borde blanco die-cut intacto)
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
SHEETS = ROOT / "public" / "mascots" / "sheets"
OUT = ROOT / "public" / "mascots"
MAX = 512
LAVENDER = np.array([201, 149, 252], dtype=np.float32)  # ~#C594F5 (la hoja real varía ±3)

# pose -> (fila, columna), base 1
POSES = {
    "radiante": (4, 1),
    "feliz": (1, 1),
    "guino": (1, 2),
    "corriendo": (2, 3),
    "pensando": (3, 3),
    "cool": (3, 4),
    "asomado": (3, 2),
    "durmiendo": (3, 1),
}


def to_rgba(im: Image.Image) -> Image.Image:
    """Devuelve RGBA; si la hoja trae fondo lavanda lo convierte en alfa suave."""
    im = im.convert("RGBA")
    a = np.asarray(im).astype(np.float32)
    if a[..., 3].min() < 250:  # ya trae transparencia
        return im
    d = np.linalg.norm(a[..., :3] - LAVENDER, axis=-1)
    alpha = np.clip((d - 22) / (70 - 22), 0, 1)  # 0 = fondo, 1 = sticker
    rgb = a[..., :3].copy()
    edge = alpha < 1
    rgb[edge] = 255  # el borde die-cut es blanco: evita halo lavanda
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def slice_sheet(path: Path) -> None:
    pet = path.stem
    im = to_rgba(Image.open(path))
    arr = np.asarray(im)
    h, w = arr.shape[:2]
    solid = arr[..., 3] > 128
    # Erosión separa stickers que se tocan por el borde blanco; luego cada pixel
    # sólido se reasigna al núcleo más cercano (así el borde die-cut queda completo).
    core = ndimage.binary_erosion(solid, structure=np.ones((3, 3)), iterations=6)
    labels, n = ndimage.label(core, structure=np.ones((3, 3)))
    _, (iy, ix) = ndimage.distance_transform_edt(labels == 0, return_indices=True)
    labels = np.where(solid, labels[iy, ix], 0)
    cells: dict[tuple[int, int], list[int]] = {}
    for i, sl in enumerate(ndimage.find_objects(labels), start=1):
        if sl is None:
            continue
        area = int((labels[sl] == i).sum())
        if area < 400:
            continue
        cy, cx = ndimage.center_of_mass(labels == i)
        cells.setdefault((int(cy // (h / 4)) + 1, int(cx // (w / 4)) + 1), []).append(i)
    for pose, rc in POSES.items():
        ids = cells.get(rc)
        if not ids:
            print(f"  !! {pet}: celda {rc} vacía")
            continue
        keep = np.isin(labels, ids)
        # descarta restos sueltos de stickers vecinos: sólo se conserva lo cercano al cuerpo principal
        parts, m = ndimage.label(keep, structure=np.ones((3, 3)))
        if m > 1:
            sizes = ndimage.sum(keep, parts, range(1, m + 1))
            body = parts == (int(np.argmax(sizes)) + 1)
            near = ndimage.distance_transform_edt(~body) < max(h, w) * 0.03
            keep = keep & near
        # incluye el halo suave (alfa parcial) pegado a los componentes elegidos
        grown = ndimage.binary_dilation(keep, iterations=3)
        cell = arr.copy()
        cell[..., 3] = np.where(grown, arr[..., 3], 0)
        img = Image.fromarray(cell, "RGBA")
        img = img.crop(img.getbbox())
        img.thumbnail((MAX, MAX), Image.LANCZOS)
        dst = OUT / f"{pet}-{pose}.png"
        img.save(dst, optimize=True)
        print(f"  {dst.name}: {img.size}, {dst.stat().st_size // 1024}KB")


if __name__ == "__main__":
    for p in sorted(SHEETS.iterdir()):
        if p.suffix.lower() in {".png", ".jpg", ".jpeg", ".webp"}:
            print(p.name)
            slice_sheet(p)
