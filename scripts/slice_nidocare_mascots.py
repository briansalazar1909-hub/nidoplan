"""Recorta las mascotas oficiales NidoCare (Mochi, Bunny, Dango, Tofu) de sus hojas de stickers.

Uso:  python scripts/slice_nidocare_mascots.py
Entrada: public/mascots/nidocare_sheets/{mochi,dango,bunny,tofu}.webp
Salida : public/mascots/{pet}-{pose}.png (transparente, <=512px) + tribu-group.png

Fondo exterior: flood-fill desde el borde (negro opaco en Mochi, transparente en Dango,
casi-blanco en Bunny/Tofu). En las hojas blancas el borde troquelado se regenera dilatando
la silueta, para que todos los stickers tengan el mismo contorno blanco suave.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi

ROOT = Path(__file__).resolve().parent.parent
SHEETS = ROOT / "scripts" / "source" / "nidocare_sheets"
OUT = ROOT / "public" / "mascots"
SIZE = 512


def border_connected(mask: np.ndarray) -> np.ndarray:
    """Píxeles de `mask` conectados al borde de la imagen (flood-fill)."""
    lab, _ = ndi.label(mask)
    edge = np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))
    return np.isin(lab, edge[edge > 0])


def foreground(name: str, rgba: np.ndarray) -> tuple[np.ndarray, bool]:
    """Devuelve (máscara de primer plano, regenerar_borde_blanco)."""
    rgb = rgba[..., :3].astype(int)
    mx, mn = rgb.max(-1), rgb.min(-1)
    if name == "dango":  # ya trae alfa y contorno blanco
        return rgba[..., 3] > 24, False
    if name == "mochi":  # fondo negro opaco; el contorno blanco ya existe
        bg = border_connected(mx < 48)
        fg = ndi.binary_erosion(~bg, iterations=2)
        return fg, False
    bg = border_connected((mn >= 226) & (mx - mn <= 20))  # blanco/sombra suave
    return ~bg, True


def sprite(rgba, fg, box, ring, clip=False):
    """Extrae un sticker: componentes cuyo centroide cae en `box` (clip: recorta a la caja)."""
    x0, y0, x1, y1 = box
    if clip:  # stickers que se tocan: separa por la caja
        cut = np.zeros_like(fg)
        cut[y0:y1, x0:x1] = fg[y0:y1, x0:x1]
        fg = cut
    lab, n = ndi.label(fg)
    if n == 0:
        raise SystemExit("sin componentes")
    idx = np.arange(1, n + 1)
    area = ndi.sum(fg, lab, idx)
    cm = np.array(ndi.center_of_mass(fg, lab, idx))
    keep = [
        i for i, a, (cy, cx) in zip(idx, area, cm)
        if x0 <= cx < x1 and y0 <= cy < y1 and a >= 40
    ]
    if not keep:
        raise SystemExit(f"nada en {box}")
    m = np.isin(lab, keep)
    # Descarta fragmentos sueltos (restos de stickers vecinos) lejos del cuerpo principal.
    main = keep[int(np.argmax([area[i - 1] for i in keep]))]
    near = ndi.distance_transform_edt(lab != main) <= 20
    drop = [i for i in keep if i != main and not (near & (lab == i)).any()]
    if clip:  # astillas de vecinos que quedan pegadas al borde de la caja
        for i in keep:
            if i == main:
                continue
            ys_i, xs_i = np.where(lab == i)
            if ys_i.min() <= y0 or ys_i.max() >= y1 - 1:
                drop.append(i)
    m = np.isin(lab, [i for i in keep if i not in drop])
    m = ndi.binary_fill_holes(m)
    ys, xs = np.where(m)
    pad = 14
    t, b = max(ys.min() - pad, 0), min(ys.max() + pad + 1, m.shape[0])
    l, r = max(xs.min() - pad, 0), min(xs.max() + pad + 1, m.shape[1])
    m, px = m[t:b, l:r], rgba[t:b, l:r]
    if ring:
        soft = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
        halo = ndi.binary_dilation(m, structure=np.ones((3, 3)), iterations=7)
        halo = Image.fromarray((halo * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))
        a_s = np.asarray(soft, float)[..., None] / 255
        rgb = px[..., :3] * a_s + 255 * (1 - a_s)
        alpha = np.maximum(np.asarray(halo, float), np.asarray(soft, float))
    else:
        soft = Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7))
        rgb = px[..., :3].astype(float)
        alpha = np.asarray(soft, float)
        if px.shape[-1] == 4:
            alpha = np.minimum(alpha, px[..., 3].astype(float) + 255 * (1 - m))
    out = np.dstack([rgb, alpha]).clip(0, 255).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def fit(im: Image.Image, size=SIZE) -> Image.Image:
    s = size / max(im.size)
    return im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)


# Cajas (x0, y0, x1, y1) en píxeles de la hoja original.
MOCHI_Y = [0, 270, 525, 790, 1050]
DANGO_Y = [round(i * 1277 / 5) for i in range(6)]
MAP = {
    "mochi": {
        "feliz": (0, MOCHI_Y[0], 310, MOCHI_Y[1]),
        "durmiendo": (619, MOCHI_Y[0], 928, MOCHI_Y[1]),
        "calendario": (928, MOCHI_Y[0], 1238, MOCHI_Y[1]),
        "celebrando": (928, MOCHI_Y[2], 1238, MOCHI_Y[3]),
        "asomado": (0, MOCHI_Y[3], 310, MOCHI_Y[4]),
    },
    "dango": {
        "feliz": (0, DANGO_Y[0], 308, DANGO_Y[1]),
        "celebrando": (923, DANGO_Y[2] - 16, 1231, DANGO_Y[3] - 8),
        "calendario": (0, DANGO_Y[3], 308, DANGO_Y[4]),
        "asomado": (615, DANGO_Y[3], 923, DANGO_Y[4]),
    },
    "bunny": {
        "feliz": (0, 0, 235, 262),
        "calendario": (240, 0, 470, 262),
        "reloj": (880, 0, 1090, 262),
        "asomado": (230, 690, 500, 915),
    },
    "tofu": {
        "feliz": (20, 118, 300, 350),
        "calendario": (10, 585, 290, 815),
        "libro": (535, 815, 780, 1010),
        "corazon": (810, 70, 1050, 340),
    },
}


def tribu(felices: dict[str, Image.Image]) -> Image.Image:
    """Los cuatro juntos, apoyados en el suelo; papás atrás-grandes, niños adelante."""
    order = [("mochi", 1.0), ("bunny", 1.12), ("dango", 0.86), ("tofu", 0.84)]
    base = 560
    parts = []
    for n, k in order:
        im = felices[n]
        h = round(base * k)
        parts.append(im.resize((round(im.width * h / im.height), h), Image.LANCZOS))
    overlap = 0.14
    width = int(sum(p.width for p in parts) - overlap * sum(p.width for p in parts[1:]))
    canvas = Image.new("RGBA", (width + 8, max(p.height for p in parts) + 8), (0, 0, 0, 0))
    x = 4
    for p in parts:
        canvas.alpha_composite(p, (x, canvas.height - p.height - 4))
        x += round(p.width * (1 - overlap))
    canvas = canvas.crop(canvas.getbbox())
    s = 768 / canvas.width
    return canvas.resize((768, round(canvas.height * s)), Image.LANCZOS)


def main():
    felices = {}
    for name, poses in MAP.items():
        rgba = np.array(Image.open(SHEETS / f"{name}.webp").convert("RGBA"))
        fg, ring = foreground(name, rgba)
        for pose, box in poses.items():
            im = sprite(rgba, fg, box, ring, clip=(name, pose) == ("dango", "celebrando"))
            if pose == "feliz":
                felices[name] = im
            fit(im).save(OUT / f"{name}-{pose}.png", optimize=True)
            print("ok", name, pose, im.size)
    tribu(felices).save(OUT / "tribu-group.png", optimize=True)
    print("ok tribu-group")


if __name__ == "__main__":
    main()
